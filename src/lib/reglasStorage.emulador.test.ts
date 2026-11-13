import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { deleteObject, getBytes, listAll, ref, uploadBytes } from 'firebase/storage';

/**
 * Pruebas de `storage.rules` EJECUTADAS contra los emuladores de Storage y de Firestore (las reglas leen allowed_users y
 * allowed_users_privado con firestore.get). Se corren con `npm run test:reglas` (necesita Java 21).
 */

const DOMINIO = 'campuslands.test';

const USUARIOS: Record<string, Record<string, unknown>> = {
  ceo: { roles: ['ceo'] },
  fs: { roles: ['fullservice'] },
  ia: { roles: ['ia-academy'] },
  hubux: { roles: ['hubux'] },
  ti: { roles: ['area-ti'] },
  tlSin: { roles: ['tech-leap'] },
  tlCom: { roles: ['tech-leap'], funcionTechLeap: 'Comercial' },
  tlOp: { roles: ['tech-leap'], funcionTechLeap: 'Operativo' },
  tlFin: { roles: ['tech-leap'], funcionTechLeap: 'Financiera' },
  tlJur: { roles: ['tech-leap'], funcionTechLeap: 'Administrativa/Jurídica' },
  tlLider: { roles: ['tech-leap'], funcionTechLeap: 'Líderes' },
  // Red Campus: una función por persona (allowed_users_privado), como Tech Leap.
  rcLider: { roles: ['red-campus'], funcionRedCampus: 'Líder' },
  rcGestor: { roles: ['red-campus'], funcionRedCampus: 'Gestor de proyectos' },
  rcGestor2: { roles: ['red-campus'], funcionRedCampus: 'Gestor de proyectos' },
  rcFin: { roles: ['red-campus'], funcionRedCampus: 'Dirección Financiera' },
  rcAcad: { roles: ['red-campus'], funcionRedCampus: 'Dirección Académica' },
  rcJunta: { roles: ['red-campus'], funcionRedCampus: 'Junta Directiva' },
  rcSin: { roles: ['red-campus'] },
  // Documento antiguo, sin `roles` (solo el campo `role` legado).
  legado: { role: 'fullservice' },
};

const correo = (clave: string) => `${clave}@${DOMINIO}`.toLowerCase();
const PDF = { contentType: 'application/pdf' };
const contenido = (bytes = 8) => new Uint8Array(bytes).fill(1);

let entorno: RulesTestEnvironment;

beforeAll(async () => {
  if (!process.env.STORAGE_EMULATOR_HOST || !process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Faltan los emuladores: ejecuta `npm run test:reglas` (levanta Firestore y Storage).');
  }
  entorno = await initializeTestEnvironment({
    projectId: 'demo-reglas',
    firestore: { rules: 'service cloud.firestore { match /databases/{d}/documents { match /{all=**} { allow read, write: if false; } } }' },
    storage: { rules: readFileSync(join(process.cwd(), 'storage.rules'), 'utf-8') },
  });
});

afterAll(async () => {
  await entorno?.cleanup();
});

beforeEach(async () => {
  await entorno.clearFirestore();
  await entorno.clearStorage();
  await entorno.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [clave, datos] of Object.entries(USUARIOS)) {
      const { funcionTechLeap, funcionRedCampus, ...cuenta } = datos;
      await setDoc(doc(db, 'allowed_users', correo(clave)), { email: correo(clave), nombre: clave, ...cuenta });
      if (funcionTechLeap !== undefined || funcionRedCampus !== undefined) {
        await setDoc(doc(db, 'allowed_users_privado', correo(clave)), { ...(funcionTechLeap !== undefined ? { funcionTechLeap } : {}), ...(funcionRedCampus !== undefined ? { funcionRedCampus } : {}) });
      }
    }
  });
});

const como = (clave: string) => entorno.authenticatedContext(clave, { email: correo(clave) }).storage();
const forastero = () => entorno.authenticatedContext('forastero', { email: `forastero@${DOMINIO}` }).storage();
const anonimo = () => entorno.unauthenticatedContext().storage();

/** Sube un archivo saltándose las reglas (datos previos de una prueba). */
async function sembrar(ruta: string) {
  await entorno.withSecurityRulesDisabled(async (ctx) => {
    await uploadBytes(ref(ctx.storage(), ruta), contenido(), PDF);
  });
}

describe('storage.rules — nadie sin cuenta autorizada', () => {
  it('un anónimo y un forastero (con sesión pero sin allowed_users) no leen, suben, borran ni listan', async () => {
    await sembrar('empresas/e1/documentos/a.pdf');
    for (const almacen of [anonimo(), forastero()]) {
      await assertFails(getBytes(ref(almacen, 'empresas/e1/documentos/a.pdf')));
      await assertFails(uploadBytes(ref(almacen, 'empresas/e1/documentos/b.pdf'), contenido(), PDF));
      await assertFails(deleteObject(ref(almacen, 'empresas/e1/documentos/a.pdf')));
      await assertFails(listAll(ref(almacen, 'empresas/e1/documentos')));
    }
  });

  it('una ruta que ninguna regla nombra está denegada para todos, incluso el acceso total', async () => {
    await assertFails(uploadBytes(ref(como('ceo'), 'cualquier-cosa/x.pdf'), contenido(), PDF));
    await assertFails(getBytes(ref(como('ceo'), 'cualquier-cosa/x.pdf')));
  });
});

describe('storage.rules — perfil, empresas y clientes', () => {
  it('cada persona sube su avatar (solo imagen, ≤ 5 MB) y no el de otra', async () => {
    await assertSucceeds(uploadBytes(ref(como('ti'), `perfil/${correo('ti')}/avatar_1.png`), contenido(), { contentType: 'image/png' }));
    await assertFails(uploadBytes(ref(como('ti'), `perfil/${correo('ia')}/avatar_1.png`), contenido(), { contentType: 'image/png' }));
    await assertFails(uploadBytes(ref(como('ti'), `perfil/${correo('ti')}/avatar_2.pdf`), contenido(), PDF));
    await assertFails(uploadBytes(ref(como('ti'), `perfil/${correo('ti')}/grande.png`), contenido(5 * 1024 * 1024 + 1), { contentType: 'image/png' }));
  });

  it('empresas y clientes: cualquier cuenta autorizada lee y sube (Empresas es un apartado general); clientes ≤ 10 MB', async () => {
    for (const clave of ['ia', 'hubux', 'tlSin', 'fs']) {
      await assertSucceeds(uploadBytes(ref(como(clave), `empresas/e1/documentos/${clave}.pdf`), contenido(), PDF));
      await assertSucceeds(uploadBytes(ref(como(clave), `clientes/e1/rut/${clave}.pdf`), contenido(), PDF));
    }
    await assertSucceeds(getBytes(ref(como('ti'), 'empresas/e1/documentos/ia.pdf')));
    await assertFails(uploadBytes(ref(como('ia'), 'clientes/e1/rut/grande.pdf'), contenido(10 * 1024 * 1024 + 1), PDF));
  });

  it('una cuenta con el campo `role` antiguo (sin `roles`) sigue funcionando', async () => {
    await assertSucceeds(uploadBytes(ref(como('legado'), 'proyectos/p1/kickoff_1.pdf'), contenido(), PDF));
  });
});

describe('storage.rules — proyectos e IA Academy', () => {
  it('proyectos: FullService y acceso total; las demás áreas no', async () => {
    await assertSucceeds(uploadBytes(ref(como('fs'), 'proyectos/p1/contrato_1.pdf'), contenido(), PDF));
    await assertSucceeds(uploadBytes(ref(como('ceo'), 'proyectos/p1/contrato_2.pdf'), contenido(), PDF));
    await assertSucceeds(getBytes(ref(como('fs'), 'proyectos/p1/contrato_1.pdf')));
    for (const clave of ['ia', 'tlLider', 'hubux', 'ti']) {
      await assertFails(getBytes(ref(como(clave), 'proyectos/p1/contrato_1.pdf')));
      await assertFails(uploadBytes(ref(como(clave), `proyectos/p1/${clave}.pdf`), contenido(), PDF));
    }
    await assertSucceeds(deleteObject(ref(como('fs'), 'proyectos/p1/contrato_2.pdf')));
    await assertFails(deleteObject(ref(como('ia'), 'proyectos/p1/contrato_1.pdf')));
  });

  it('ia-academy: su rol y acceso total; las demás áreas no', async () => {
    await assertSucceeds(uploadBytes(ref(como('ia'), 'ia-academy/formaciones/f1/propuesta_1.pdf'), contenido(), PDF));
    await assertSucceeds(getBytes(ref(como('ceo'), 'ia-academy/formaciones/f1/propuesta_1.pdf')));
    await assertFails(getBytes(ref(como('fs'), 'ia-academy/formaciones/f1/propuesta_1.pdf')));
    await assertFails(uploadBytes(ref(como('tlOp'), 'ia-academy/sesiones/s1/planeacion_1.pdf'), contenido(), PDF));
  });

  it('la carpeta heredada requerimientos/ es solo lectura', async () => {
    await sembrar('requerimientos/r1/a.pdf');
    await assertSucceeds(getBytes(ref(como('ti'), 'requerimientos/r1/a.pdf')));
    await assertFails(uploadBytes(ref(como('ceo'), 'requerimientos/r1/b.pdf'), contenido(), PDF));
    await assertFails(deleteObject(ref(como('ceo'), 'requerimientos/r1/a.pdf')));
  });
});

describe('storage.rules — Tech Leap por función', () => {
  it('hojas de vida y soportes de candidatos (datos personales): Operativo, Líderes y acceso total', async () => {
    await assertSucceeds(uploadBytes(ref(como('tlOp'), 'tech-leap/candidatos/c1/cv_1.pdf'), contenido(), PDF));
    await assertSucceeds(uploadBytes(ref(como('tlLider'), 'tech-leap/candidatos/c1/soportes/s_1.pdf'), contenido(), PDF));
    await assertSucceeds(getBytes(ref(como('ceo'), 'tech-leap/candidatos/c1/cv_1.pdf')));
    for (const clave of ['tlCom', 'tlFin', 'tlJur', 'tlSin', 'ia', 'fs']) {
      await assertFails(getBytes(ref(como(clave), 'tech-leap/candidatos/c1/cv_1.pdf')));
      await assertFails(uploadBytes(ref(como(clave), `tech-leap/candidatos/c1/${clave}.pdf`), contenido(), PDF));
    }
    await assertFails(deleteObject(ref(como('tlCom'), 'tech-leap/candidatos/c1/cv_1.pdf')));
    await assertSucceeds(deleteObject(ref(como('tlOp'), 'tech-leap/candidatos/c1/cv_1.pdf')));
  });

  it('documentos de formalización: Comercial, Administrativa/Jurídica, Líderes y acceso total; Operativo y Financiera no', async () => {
    for (const clave of ['tlCom', 'tlJur', 'tlLider', 'ceo']) {
      await assertSucceeds(uploadBytes(ref(como(clave), `tech-leap/documentos-formalizacion/v1/v1_${clave}.pdf`), contenido(), PDF));
    }
    await assertSucceeds(getBytes(ref(como('tlJur'), 'tech-leap/documentos-formalizacion/v1/v1_tlCom.pdf')));
    for (const clave of ['tlOp', 'tlFin', 'tlSin']) {
      await assertFails(getBytes(ref(como(clave), 'tech-leap/documentos-formalizacion/v1/v1_tlCom.pdf')));
      await assertFails(uploadBytes(ref(como(clave), `tech-leap/documentos-formalizacion/v1/${clave}.pdf`), contenido(), PDF));
    }
  });

  it('comprobantes de pago: los ven quienes ven valores de vinculación; los suben Financiera y Líderes', async () => {
    await assertSucceeds(uploadBytes(ref(como('tlFin'), 'tech-leap/recaudos/f1/1_comprobante.pdf'), contenido(), PDF));
    await assertSucceeds(uploadBytes(ref(como('tlLider'), 'tech-leap/recaudos/f1/2_comprobante.pdf'), contenido(), PDF));
    for (const clave of ['tlCom', 'tlJur', 'tlFin', 'tlLider', 'ceo']) {
      await assertSucceeds(getBytes(ref(como(clave), 'tech-leap/recaudos/f1/1_comprobante.pdf')));
    }
    for (const clave of ['tlOp', 'tlSin', 'ia']) await assertFails(getBytes(ref(como(clave), 'tech-leap/recaudos/f1/1_comprobante.pdf')));
    for (const clave of ['tlCom', 'tlJur', 'tlOp']) await assertFails(uploadBytes(ref(como(clave), `tech-leap/recaudos/f1/${clave}.pdf`), contenido(), PDF));
  });

  it('un tech-leap sin función asignada no lee ni sube nada sensible (solo el acceso total lo hace sin función)', async () => {
    await sembrar('tech-leap/recaudos/f1/x.pdf');
    await assertFails(getBytes(ref(como('tlSin'), 'tech-leap/recaudos/f1/x.pdf')));
    await assertFails(uploadBytes(ref(como('tlSin'), 'tech-leap/candidatos/c1/y.pdf'), contenido(), PDF));
  });
});

describe('storage.rules — Red Campus: archivos de los documentos', () => {
  const ruta = (id: string, nombre = '1_archivo.pdf') => `red-campus/documentos/${id}/${nombre}`;
  const doc_ = (extra: Record<string, unknown> = {}) => ({ aliadoId: 'a1', tipo: 'Convenio', nombre: 'Doc', estado: 'Borrador', versiones: [], visiblePara: [correo('rcGestor')], ...extra });

  async function documento(id: string, extra: Record<string, unknown> = {}, conArchivo = true) {
    await entorno.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'red_campus_documentos', id), doc_(extra));
    });
    if (conArchivo) await sembrar(ruta(id));
  }

  beforeEach(async () => {
    await documento('conv');                                                           // convenio en borrador, lo ve rcGestor
    await documento('conv2', { visiblePara: [correo('rcGestor2')] });                  // convenio de otro equipo
    await documento('pres', { tipo: 'Presupuesto', visiblePara: [] });                 // presupuesto
    await documento('info', { tipo: 'Informe' });                                      // informe
    await documento('prop', { tipo: 'Propuesta' });                                    // propuesta
    // Un presupuesto que, por error de datos, lleva a un Gestor en `visiblePara` (las reglas de Firestore no lo dejan, pero Storage no debe depender de eso).
    await documento('presVisible', { tipo: 'Presupuesto', visiblePara: [correo('rcGestor')] });
    for (const e of ['Aprobado', 'Pendiente de firma', 'Firmado']) await documento(`b-${e.replace(/ /g, '')}`, { estado: e });
    await documento('presAprob', { tipo: 'Presupuesto', estado: 'Aprobado', visiblePara: [] });
  });

  describe('leer', () => {
    it('el acceso total y el Líder leen los de todos los tipos', async () => {
      for (const quien of ['ceo', 'rcLider']) {
        for (const id of ['conv', 'conv2', 'pres', 'info', 'prop']) await assertSucceeds(getBytes(ref(como(quien), ruta(id))));
      }
    });

    it('el Gestor lee los que ve, y nunca un presupuesto', async () => {
      await assertSucceeds(getBytes(ref(como('rcGestor'), ruta('conv'))));
      await assertSucceeds(getBytes(ref(como('rcGestor'), ruta('info'))));
      await assertFails(getBytes(ref(como('rcGestor'), ruta('conv2'))));
      await assertFails(getBytes(ref(como('rcGestor'), ruta('pres'))));
      await assertFails(getBytes(ref(como('rcGestor'), ruta('presVisible'))));
      await assertSucceeds(getBytes(ref(como('rcGestor2'), ruta('conv2'))));
    });

    it('Dirección Financiera lee los presupuestos; Dirección Académica, propuestas e informes; ninguna lee lo demás', async () => {
      await assertSucceeds(getBytes(ref(como('rcFin'), ruta('pres'))));
      await assertFails(getBytes(ref(como('rcFin'), ruta('conv'))));
      await assertFails(getBytes(ref(como('rcFin'), ruta('info'))));
      await assertSucceeds(getBytes(ref(como('rcAcad'), ruta('info'))));
      await assertSucceeds(getBytes(ref(como('rcAcad'), ruta('prop'))));
      await assertFails(getBytes(ref(como('rcAcad'), ruta('pres'))));
      await assertFails(getBytes(ref(como('rcAcad'), ruta('conv'))));
    });

    it('la Junta, quien no tiene función, otras áreas, forasteros y anónimos no leen nada; un archivo sin documento tampoco', async () => {
      for (const quien of ['rcJunta', 'rcSin', 'ia', 'tlLider', 'fs']) await assertFails(getBytes(ref(como(quien), ruta('conv'))));
      await assertFails(getBytes(ref(forastero(), ruta('conv'))));
      await assertFails(getBytes(ref(anonimo(), ruta('conv'))));
      await sembrar(ruta('sinDocumento'));
      await assertFails(getBytes(ref(como('rcLider'), ruta('sinDocumento'))));
      await assertFails(getBytes(ref(como('ceo'), ruta('sinDocumento'))));
    });

    it('listar la carpeta de un documento sigue la misma regla que leerlo: quien no puede leerlo no ve ni los nombres', async () => {
      for (const quien of ['rcLider', 'ceo', 'rcGestor']) await assertSucceeds(listAll(ref(como(quien), 'red-campus/documentos/conv')));
      for (const quien of ['rcGestor2', 'rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(listAll(ref(como(quien), 'red-campus/documentos/conv')));
      await assertFails(listAll(ref(como('rcGestor'), 'red-campus/documentos/pres')));
      await assertFails(listAll(ref(anonimo(), 'red-campus/documentos/conv')));
    });
  });

  describe('subir', () => {
    it('el Líder y el Gestor (de lo que ve) suben a un documento sin bloquear; el Gestor no a otro equipo', async () => {
      await assertSucceeds(uploadBytes(ref(como('rcLider'), ruta('conv', '2_nuevo.pdf')), contenido(), PDF));
      await assertSucceeds(uploadBytes(ref(como('rcGestor'), ruta('conv', '3_nuevo.pdf')), contenido(), PDF));
      await assertFails(uploadBytes(ref(como('rcGestor'), ruta('conv2', '2_nuevo.pdf')), contenido(), PDF));
      await assertSucceeds(uploadBytes(ref(como('ceo'), ruta('conv2', '2_nuevo.pdf')), contenido(), PDF));
    });

    it('el presupuesto lo sube Dirección Financiera (y el acceso total), no el Líder ni el Gestor', async () => {
      await assertSucceeds(uploadBytes(ref(como('rcFin'), ruta('pres', '2_nuevo.pdf')), contenido(), PDF));
      await assertSucceeds(uploadBytes(ref(como('ceo'), ruta('pres', '3_nuevo.pdf')), contenido(), PDF));
      await assertFails(uploadBytes(ref(como('rcLider'), ruta('pres', '4_nuevo.pdf')), contenido(), PDF));
      await assertFails(uploadBytes(ref(como('rcGestor'), ruta('pres', '5_nuevo.pdf')), contenido(), PDF));
    });

    it('Dirección Financiera no sube a lo que no es presupuesto; Dirección Académica, la Junta y los demás no suben', async () => {
      await assertFails(uploadBytes(ref(como('rcFin'), ruta('conv', '2_x.pdf')), contenido(), PDF));
      for (const quien of ['rcAcad', 'rcJunta', 'rcSin', 'ia', 'tlLider']) await assertFails(uploadBytes(ref(como(quien), ruta('conv', `2_${quien}.pdf`)), contenido(), PDF));
      await assertFails(uploadBytes(ref(forastero(), ruta('conv', '2_f.pdf')), contenido(), PDF));
      await assertFails(uploadBytes(ref(anonimo(), ruta('conv', '2_g.pdf')), contenido(), PDF));
    });

    it('un documento aprobado, pendiente de firma o firmado no recibe archivos nuevos, ni del acceso total', async () => {
      for (const id of ['b-Aprobado', 'b-Pendientedefirma', 'b-Firmado']) {
        await assertFails(uploadBytes(ref(como('rcLider'), ruta(id, '9_nuevo.pdf')), contenido(), PDF));
        await assertFails(uploadBytes(ref(como('ceo'), ruta(id, '9_nuevo.pdf')), contenido(), PDF));
      }
      await assertFails(uploadBytes(ref(como('rcFin'), ruta('presAprob', '9_nuevo.pdf')), contenido(), PDF));
    });

    it('no se sube a una carpeta cuyo documento no existe, ni algo de 25 MB o más', async () => {
      await assertFails(uploadBytes(ref(como('rcLider'), ruta('inexistente', '1_x.pdf')), contenido(), PDF));
      await assertFails(uploadBytes(ref(como('ceo'), ruta('inexistente', '1_x.pdf')), contenido(), PDF));
      await assertFails(uploadBytes(ref(como('rcLider'), ruta('conv', '2_grande.pdf')), contenido(25 * 1024 * 1024), PDF));
      await assertSucceeds(uploadBytes(ref(como('rcLider'), ruta('conv', '2_justo.pdf')), contenido(25 * 1024 * 1024 - 1), PDF));
    });

    it('un archivo ya subido no se borra mientras el documento exista: las versiones no se tocan', async () => {
      await assertFails(deleteObject(ref(como('rcLider'), ruta('conv'))));
      await assertFails(deleteObject(ref(como('ceo'), ruta('conv'))));
      await assertFails(deleteObject(ref(como('rcGestor'), ruta('conv'))));
      await assertFails(deleteObject(ref(como('rcFin'), ruta('pres'))));
    });
  });

  describe('borrar los archivos de un documento ya eliminado', () => {
    async function eliminarDocumento(id: string) {
      await entorno.withSecurityRulesDisabled(async (ctx) => {
        await deleteDoc(doc(ctx.firestore(), 'red_campus_documentos', id));
      });
    }

    it('el Líder, Dirección Financiera y el acceso total borran los archivos cuando el documento ya no existe', async () => {
      await eliminarDocumento('conv');
      await eliminarDocumento('pres');
      await assertSucceeds(deleteObject(ref(como('rcLider'), ruta('conv'))));
      await assertSucceeds(deleteObject(ref(como('rcFin'), ruta('pres'))));
      await sembrar(ruta('conv'));
      await assertSucceeds(deleteObject(ref(como('ceo'), ruta('conv'))));
    });

    it('el Gestor, Dirección Académica, la Junta y los demás no', async () => {
      await eliminarDocumento('conv');
      for (const quien of ['rcGestor', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(deleteObject(ref(como(quien), ruta('conv'))));
      await assertFails(deleteObject(ref(anonimo(), ruta('conv'))));
    });
  });
});
