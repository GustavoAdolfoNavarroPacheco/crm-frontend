import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, addDoc, collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';

/**
 * Pruebas de `firestore.rules` EJECUTADAS contra el emulador de Firestore (a diferencia de
 * `reglasFirestore.test.ts`, que solo lee el archivo como texto). Verifican quién puede y quién no.
 * Se corren con `npm run test:reglas` (necesita Java 21; el script levanta el emulador).
 */

const DOMINIO = 'campuslands.test';

/** Documentos de `allowed_users` de cada persona de prueba (la clave es también su correo local). */
const USUARIOS: Record<string, Record<string, unknown>> = {
  ceo: { roles: ['ceo'] },
  dev: { roles: ['dev'] },
  coord: { roles: ['coordinador-operaciones'] },
  fs: { roles: ['fullservice'] },
  ia: { roles: ['ia-academy'] },
  iaAdmin: { roles: ['ia-academy'], adminUsuariosIaAcademy: true },
  ti: { roles: ['area-ti'] },
  hubux: { roles: ['hubux'] },
  tlSin: { roles: ['tech-leap'] },
  tlCom: { roles: ['tech-leap'], funcionTechLeap: 'Comercial' },
  tlOp: { roles: ['tech-leap'], funcionTechLeap: 'Operativo' },
  tlFin: { roles: ['tech-leap'], funcionTechLeap: 'Financiera' },
  tlJur: { roles: ['tech-leap'], funcionTechLeap: 'Administrativa/Jurídica' },
  tlLider: { roles: ['tech-leap'], funcionTechLeap: 'Líderes' },
  tlAdmin: { roles: ['tech-leap'], funcionTechLeap: 'Operativo', adminUsuariosTechLeap: true },
};

/** Los ids de `allowed_users` son el correo EN MINÚSCULAS (las reglas lo normalizan con `.lower()`). */
const correo = (clave: string) => `${clave}@${DOMINIO}`.toLowerCase();

let entorno: RulesTestEnvironment;

beforeAll(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Falta el emulador de Firestore: ejecuta `npm run test:reglas` (levanta el emulador y define FIRESTORE_EMULATOR_HOST).');
  }
  entorno = await initializeTestEnvironment({
    projectId: 'demo-reglas',
    firestore: { rules: readFileSync(join(process.cwd(), 'firestore.rules'), 'utf-8') },
  });
});

afterAll(async () => {
  await entorno?.cleanup();
});

beforeEach(async () => {
  await entorno.clearFirestore();
  await entorno.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [clave, datos] of Object.entries(USUARIOS)) {
      await setDoc(doc(db, 'allowed_users', correo(clave)), { email: correo(clave), nombre: clave, ...datos });
    }
  });
});

/** Cliente de Firestore de una persona de prueba con sesión iniciada. */
const como = (clave: string) => entorno.authenticatedContext(clave, { email: correo(clave) }).firestore();
/** Con sesión de Firebase, pero sin documento en `allowed_users` (no autorizada). */
const forastero = () => entorno.authenticatedContext('forastero', { email: `forastero@${DOMINIO}` }).firestore();
const anonimo = () => entorno.unauthenticatedContext().firestore();

/** Escribe un documento saltándose las reglas (datos previos de una prueba). */
async function sembrar(ruta: string, datos: Record<string, unknown>) {
  await entorno.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), ruta), datos);
  });
}

describe('allowed_users — gestión de usuarios', () => {
  const nuevo = (roles: string[]) => ({ email: `nuevo@${DOMINIO}`, nombre: 'Nuevo', roles });

  it('quien tiene acceso total (ceo, dev, coordinador) puede crear usuarios', async () => {
    for (const clave of ['ceo', 'dev', 'coord']) {
      await assertSucceeds(setDoc(doc(como(clave), 'allowed_users', `n-${clave}@${DOMINIO}`), nuevo(['ia-academy'])));
    }
  });

  it('un rol de área, FullService o un forastero NO pueden crear usuarios', async () => {
    for (const clave of ['ia', 'fs', 'tlLider', 'ti']) {
      await assertFails(setDoc(doc(como(clave), 'allowed_users', `n-${clave}@${DOMINIO}`), nuevo(['ia-academy'])));
    }
    await assertFails(setDoc(doc(forastero(), 'allowed_users', `n@${DOMINIO}`), nuevo(['ceo'])));
    await assertFails(setDoc(doc(anonimo(), 'allowed_users', `n@${DOMINIO}`), nuevo(['ceo'])));
  });

  it('un coordinador de operaciones «puro» no puede crear, editar ni borrar a un CEO', async () => {
    await assertFails(setDoc(doc(como('coord'), 'allowed_users', `otro@${DOMINIO}`), nuevo(['ceo'])));
    await assertFails(updateDoc(doc(como('coord'), 'allowed_users', correo('ceo')), { nombre: 'X' }));
    await assertFails(deleteDoc(doc(como('coord'), 'allowed_users', correo('ceo'))));
    // …pero sí gestiona a los demás.
    await assertSucceeds(updateDoc(doc(como('coord'), 'allowed_users', correo('ia')), { nombre: 'Nuevo nombre' }));
    // Y el CEO sí puede gestionar a otro CEO.
    await assertSucceeds(updateDoc(doc(como('ceo'), 'allowed_users', correo('dev')), { nombre: 'Dev 2' }));
  });

  it('nadie puede quitarse a sí mismo el rol de gestión ni borrar su propio documento', async () => {
    await assertFails(updateDoc(doc(como('ceo'), 'allowed_users', correo('ceo')), { roles: ['ia-academy'] }));
    await assertFails(deleteDoc(doc(como('ceo'), 'allowed_users', correo('ceo'))));
    await assertSucceeds(updateDoc(doc(como('ceo'), 'allowed_users', correo('ceo')), { nombre: 'Nuevo nombre' }));
  });

  it('lectura: gestión y roles de solo-vista leen/listan; un forastero y un anónimo no', async () => {
    await assertSucceeds(getDocs(collection(como('ceo'), 'allowed_users')));
    await assertSucceeds(getDocs(collection(como('ia'), 'allowed_users')));
    await assertSucceeds(getDoc(doc(como('ti'), 'allowed_users', correo('ceo'))));
    await assertFails(getDocs(collection(forastero(), 'allowed_users')));
    await assertFails(getDocs(collection(anonimo(), 'allowed_users')));
    // Cualquiera puede leer SU propio documento (AuthContext determina así sus roles)…
    await assertSucceeds(getDoc(doc(como('fs'), 'allowed_users', correo('fs'))));
    // …pero FullService no puede leer el de otra persona.
    await assertFails(getDoc(doc(como('fs'), 'allowed_users', correo('ceo'))));
  });

  it('autoservicio de Perfil: solo nombre y fotoUrl de SU propio documento', async () => {
    const db = como('ia');
    await assertSucceeds(updateDoc(doc(db, 'allowed_users', correo('ia')), { nombre: 'Ana', fotoUrl: 'https://x/y.png' }));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('ia')), { roles: ['ceo'] }));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('ia')), { isCotizador: true }));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('ia')), { adminUsuariosIaAcademy: true }));
    // El perfil de OTRA persona no es editable.
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('ti')), { nombre: 'Hackeado' }));
  });

  it('administrador de Usuarios de Tech Leap: solo función/celular de alguien que ya es de Tech Leap', async () => {
    const db = como('tlAdmin');
    await assertSucceeds(updateDoc(doc(db, 'allowed_users', correo('tlCom')), { funcionTechLeap: 'Líderes' }));
    await assertSucceeds(updateDoc(doc(db, 'allowed_users', correo('tlCom')), { celular: '3001234567' }));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('tlCom')), { roles: ['ceo'] }));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('tlCom')), { funcionTechLeap: 'Líderes', isCotizador: true }));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('ia')), { funcionTechLeap: 'Líderes' }));
    // Un compañero de Tech Leap SIN la marca de administrador no puede.
    await assertFails(updateDoc(doc(como('tlCom'), 'allowed_users', correo('tlOp')), { funcionTechLeap: 'Líderes' }));
  });
});

describe('datos de negocio', () => {
  it('Empresas: cualquier usuario autorizado lee y escribe; un forastero y un anónimo no', async () => {
    for (const clave of ['ia', 'ti', 'fs', 'tlSin', 'ceo']) {
      await assertSucceeds(setDoc(doc(como(clave), 'empresas', `e-${clave}`), { nombre: 'Acme' }));
      await assertSucceeds(getDoc(doc(como(clave), 'empresas', `e-${clave}`)));
    }
    await assertFails(getDoc(doc(forastero(), 'empresas', 'e-ia')));
    await assertFails(setDoc(doc(forastero(), 'empresas', 'x'), { nombre: 'X' }));
    await assertFails(getDoc(doc(anonimo(), 'empresas', 'e-ia')));
  });

  it('Proyectos y Facturación: lee cualquier autorizado, escribe solo FullService o acceso total', async () => {
    await sembrar('proyectos/p1', { nombre: 'P1' });
    for (const clave of ['ia', 'tlSin', 'ti']) {
      await assertSucceeds(getDoc(doc(como(clave), 'proyectos', 'p1')));
      await assertFails(updateDoc(doc(como(clave), 'proyectos', 'p1'), { nombre: 'X' }));
      await assertFails(setDoc(doc(como(clave), 'facturas', `f-${clave}`), { valor: 1 }));
    }
    for (const clave of ['fs', 'ceo', 'dev', 'coord']) {
      await assertSucceeds(updateDoc(doc(como(clave), 'proyectos', 'p1'), { nombre: `por ${clave}` }));
    }
    await assertFails(getDoc(doc(forastero(), 'proyectos', 'p1')));
  });

  it('Notificaciones: cualquier usuario autorizado las escribe (marcar como leída)', async () => {
    await assertSucceeds(setDoc(doc(como('ti'), 'notificaciones', 'n1'), { leida: true }));
    await assertFails(setDoc(doc(forastero(), 'notificaciones', 'n2'), { leida: true }));
  });

  it('una colección que no está declarada queda denegada, incluso para el CEO', async () => {
    await assertFails(setDoc(doc(como('ceo'), 'coleccion_inventada', 'x'), { a: 1 }));
    await assertFails(getDoc(doc(como('ceo'), 'coleccion_inventada', 'x')));
  });
});

describe('IA Academy', () => {
  it('lee y escribe IA Academy y el acceso total; FullService y otras áreas no', async () => {
    await sembrar('ia_academy_formaciones/f1', { nombre: 'F', personasActuales: 0, personasCapacidad: 10 });
    for (const clave of ['ia', 'ceo', 'dev', 'coord']) {
      await assertSucceeds(updateDoc(doc(como(clave), 'ia_academy_formaciones', 'f1'), { nombre: `por ${clave}` }));
      await assertSucceeds(getDocs(collection(como(clave), 'ia_academy_estudiantes')));
    }
    for (const clave of ['fs', 'tlLider', 'ti', 'hubux']) {
      await assertFails(updateDoc(doc(como(clave), 'ia_academy_formaciones', 'f1'), { nombre: 'X' }));
      await assertFails(getDocs(collection(como(clave), 'ia_academy_estudiantes')));
    }
    await assertFails(getDocs(collection(anonimo(), 'ia_academy_formaciones')));
  });

  it('Usuarios de IA Academy: solo con la marca de administrador (o acceso total)', async () => {
    await sembrar('ia_academy_usuarios/u1', { nombre: 'U' });
    await assertFails(getDoc(doc(como('ia'), 'ia_academy_usuarios', 'u1')));
    await assertSucceeds(getDoc(doc(como('iaAdmin'), 'ia_academy_usuarios', 'u1')));
    await assertSucceeds(setDoc(doc(como('ceo'), 'ia_academy_usuarios', 'u2'), { nombre: 'U2' }));
    await assertFails(setDoc(doc(como('ia'), 'ia_academy_usuarios', 'u3'), { nombre: 'U3' }));
  });
});

describe('IA Academy — formularios públicos (sin sesión)', () => {
  it('formaciones y sesiones: «get» público de un documento, nunca «list» ni escritura libre', async () => {
    await sembrar('ia_academy_formaciones/f1', { nombre: 'F', personasActuales: 0, personasCapacidad: 3 });
    await sembrar('ia_academy_sesiones/s1', { nombre: 'S', formacionId: 'f1' });
    await assertSucceeds(getDoc(doc(anonimo(), 'ia_academy_formaciones', 'f1')));
    await assertSucceeds(getDoc(doc(anonimo(), 'ia_academy_sesiones', 's1')));
    await assertFails(getDocs(collection(anonimo(), 'ia_academy_formaciones')));
    await assertFails(getDocs(collection(anonimo(), 'ia_academy_sesiones')));
    await assertFails(updateDoc(doc(anonimo(), 'ia_academy_formaciones', 'f1'), { nombre: 'Hackeada' }));
    await assertFails(deleteDoc(doc(anonimo(), 'ia_academy_formaciones', 'f1')));
    await assertFails(setDoc(doc(anonimo(), 'ia_academy_sesiones', 's1'), { nombre: 'Hackeada' }));
  });

  it('ocupar cupo: solo +1 sobre personasActuales y sin pasar de la capacidad', async () => {
    await sembrar('ia_academy_formaciones/f1', { nombre: 'F', personasActuales: 1, personasCapacidad: 3 });
    const ref = () => doc(anonimo(), 'ia_academy_formaciones', 'f1');
    await assertSucceeds(updateDoc(ref(), { personasActuales: 2 }));
    await assertFails(updateDoc(ref(), { personasActuales: 4 })); // salta de a más de uno
    await assertFails(updateDoc(ref(), { personasActuales: 0 })); // resta
    await assertFails(updateDoc(ref(), { personasActuales: 3, personasCapacidad: 99 })); // toca otro campo
    await sembrar('ia_academy_formaciones/f2', { nombre: 'Llena', personasActuales: 3, personasCapacidad: 3 });
    await assertFails(updateDoc(doc(anonimo(), 'ia_academy_formaciones', 'f2'), { personasActuales: 4 })); // sobrecupo
  });

  const estudiante = (extra: Record<string, unknown> = {}) => ({
    cedula: '123456', nombre: 'Ana Pérez', telefono: '3001234567', correo: 'ana@x.com', empresa: 'Acme', subCompania: 'No aplica',
    estado: 'Inscrito', plan: 'Odyssey', formacionNombre: 'F', inscritoDesde: '6/10/2026', fechaFinalizacion: null,
    formacionesCount: 1, createdAt: Timestamp.now(), ...extra,
  });

  it('registro de estudiante: acepta el registro normal', async () => {
    await assertSucceeds(setDoc(doc(anonimo(), 'ia_academy_estudiantes', '123456'), estudiante()));
  });

  it('registro de estudiante: rechaza lo que un visitante no debe poder crear', async () => {
    const ref = (id = '123456') => doc(anonimo(), 'ia_academy_estudiantes', id);
    await assertFails(setDoc(ref(), estudiante({ estado: 'Formado' })));
    await assertFails(setDoc(ref(), estudiante({ valorPago: 1_000_000, estadoPago: 'Pagado' })));
    await assertFails(setDoc(ref(), estudiante({ rol: 'admin' })));
    await assertFails(setDoc(ref(), estudiante({ plan: 'Gratis' })));
    await assertFails(setDoc(ref(), estudiante({ formacionesCount: 50 })));
    await assertFails(setDoc(ref(), estudiante({ nombre: 'x'.repeat(201) })));
    await assertFails(setDoc(ref(), estudiante({ nombre: '' })));
    await assertFails(setDoc(ref(), estudiante({ cedula: '999' }))); // no coincide con el id del documento
    await assertFails(setDoc(ref(), estudiante({ createdAt: '2026-10-06' }))); // no es una fecha
  });

  it('registro de estudiante: una cédula ya registrada no se puede sobreescribir, y la colección no se lee', async () => {
    await sembrar('ia_academy_estudiantes/123456', estudiante());
    await assertFails(setDoc(doc(anonimo(), 'ia_academy_estudiantes', '123456'), estudiante({ nombre: 'Suplantador' })));
    await assertFails(getDoc(doc(anonimo(), 'ia_academy_estudiantes', '123456')));
    await assertFails(getDocs(collection(anonimo(), 'ia_academy_estudiantes')));
    await assertFails(deleteDoc(doc(anonimo(), 'ia_academy_estudiantes', '123456')));
  });

  const encuesta = (extra: Record<string, unknown> = {}) => ({
    formacionId: 'f1', formacionNombre: 'F', q1SatisfaccionGeneral: 5, q2RelevanciaContenido: 4, q3EnfoquePedagogico: 4,
    q4AplicabilidadPractica: 5, q5RecomendacionNps: 9, puntuacionPromedio: 4.5, fechaCreacion: new Date().toISOString(),
    createdAt: Timestamp.now(), ...extra,
  });

  it('encuesta: acepta una respuesta válida (con y sin campos opcionales)', async () => {
    await assertSucceeds(addDoc(collection(anonimo(), 'ia_academy_encuestas'), encuesta()));
    await assertSucceeds(
      addDoc(collection(anonimo(), 'ia_academy_encuestas'), encuesta({ sesionId: 's1', sesionNombre: 'S', estudianteNombre: 'Ana', estudianteDocumento: '1', estudianteCorreo: 'a@x.com', comentarios: 'Muy bien' })),
    );
  });

  it('encuesta: rechaza calificaciones fuera de rango, campos extra y textos enormes', async () => {
    const col = () => collection(anonimo(), 'ia_academy_encuestas');
    await assertFails(addDoc(col(), encuesta({ q1SatisfaccionGeneral: 6 })));
    await assertFails(addDoc(col(), encuesta({ q2RelevanciaContenido: 0 })));
    await assertFails(addDoc(col(), encuesta({ q5RecomendacionNps: 11 })));
    await assertFails(addDoc(col(), encuesta({ puntuacionPromedio: 9 })));
    await assertFails(addDoc(col(), encuesta({ q1SatisfaccionGeneral: '5' })));
    await assertFails(addDoc(col(), encuesta({ campoInventado: 'x' })));
    await assertFails(addDoc(col(), encuesta({ comentarios: 'x'.repeat(2001) })));
    await assertFails(addDoc(col(), encuesta({ formacionNombre: '' })));
  });

  it('encuesta: un visitante no puede leerlas ni editarlas; IA Academy sí las lee', async () => {
    await sembrar('ia_academy_encuestas/e1', encuesta());
    await assertFails(getDoc(doc(anonimo(), 'ia_academy_encuestas', 'e1')));
    await assertFails(getDocs(collection(anonimo(), 'ia_academy_encuestas')));
    await assertFails(updateDoc(doc(anonimo(), 'ia_academy_encuestas', 'e1'), { q1SatisfaccionGeneral: 1 }));
    await assertSucceeds(getDocs(collection(como('ia'), 'ia_academy_encuestas')));
    await assertFails(getDocs(collection(como('tlLider'), 'ia_academy_encuestas')));
  });

  describe('asistencia por QR', () => {
    beforeEach(async () => {
      await sembrar('ia_academy_formaciones/f1', { nombre: 'F' });
      await sembrar('ia_academy_formaciones/f2', { nombre: 'Otra' });
      await sembrar('ia_academy_sesiones/s1', { nombre: 'S', formacionId: 'f1' });
      await sembrar('ia_academy_estudiantes/e1', { nombre: 'Ana', formacionId: 'f1' });
      await sembrar('ia_academy_estudiantes/e2', { nombre: 'Luis', formacionId: 'f2' });
      await sembrar('ia_academy_estudiantes/e3', { nombre: 'Por nombre', formacionNombre: 'F' });
    });
    const marca = (sesionId: string, estudianteId: string, extra: Record<string, unknown> = {}) => ({ sesionId, estudianteId, presente: true, ...extra });

    it('un estudiante vinculado marca SU asistencia (por id de formación o, si es antiguo, por nombre)', async () => {
      await assertSucceeds(setDoc(doc(anonimo(), 'ia_academy_asistencia', 's1_e1'), marca('s1', 'e1')));
      await assertSucceeds(setDoc(doc(anonimo(), 'ia_academy_asistencia', 's1_e3'), marca('s1', 'e3')));
      await assertSucceeds(getDoc(doc(anonimo(), 'ia_academy_asistencia', 's1_e1')));
    });

    it('no puede marcar a alguien de otra formación, desmarcar, usar otro id ni agregar campos', async () => {
      await assertFails(setDoc(doc(anonimo(), 'ia_academy_asistencia', 's1_e2'), marca('s1', 'e2')));
      await assertFails(setDoc(doc(anonimo(), 'ia_academy_asistencia', 's1_e1'), marca('s1', 'e1', { presente: false })));
      await assertFails(setDoc(doc(anonimo(), 'ia_academy_asistencia', 'otro-id'), marca('s1', 'e1')));
      await assertFails(setDoc(doc(anonimo(), 'ia_academy_asistencia', 's1_e1'), marca('s1', 'e1', { extra: 1 })));
      await assertFails(getDocs(collection(anonimo(), 'ia_academy_asistencia')));
      await assertFails(deleteDoc(doc(anonimo(), 'ia_academy_asistencia', 's1_e1')));
    });

    it('desmarcar asistencia solo lo hace IA Academy', async () => {
      await sembrar('ia_academy_asistencia/s1_e1', marca('s1', 'e1'));
      await assertSucceeds(updateDoc(doc(como('ia'), 'ia_academy_asistencia', 's1_e1'), { presente: false }));
      await assertFails(updateDoc(doc(como('tlLider'), 'ia_academy_asistencia', 's1_e1'), { presente: false }));
    });
  });
});

describe('Tech Leap — permisos por función', () => {
  it('lee Tech Leap y el acceso total; otras áreas, un forastero y un anónimo no', async () => {
    await sembrar('tech_leap_oportunidades/o1', { etapa: 'Identificada' });
    for (const clave of ['tlSin', 'tlCom', 'tlLider', 'ceo']) {
      await assertSucceeds(getDoc(doc(como(clave), 'tech_leap_oportunidades', 'o1')));
    }
    for (const clave of ['ia', 'fs', 'ti', 'hubux']) {
      await assertFails(getDoc(doc(como(clave), 'tech_leap_oportunidades', 'o1')));
    }
    await assertFails(getDoc(doc(forastero(), 'tech_leap_oportunidades', 'o1')));
    await assertFails(getDoc(doc(anonimo(), 'tech_leap_oportunidades', 'o1')));
  });

  it('Oportunidades y Vacantes: escriben Comercial, Líderes y acceso total; no Operativo, Financiera ni quien no tiene función', async () => {
    for (const col of ['tech_leap_oportunidades', 'tech_leap_vacantes']) {
      for (const clave of ['tlCom', 'tlLider', 'ceo', 'dev']) {
        await assertSucceeds(setDoc(doc(como(clave), col, `${col}-${clave}`), { nombre: 'X' }));
      }
      for (const clave of ['tlOp', 'tlFin', 'tlJur', 'tlSin', 'ia']) {
        await assertFails(setDoc(doc(como(clave), col, `${col}-${clave}`), { nombre: 'X' }));
      }
    }
  });

  it('Candidatos y Postulaciones: escriben Operativo y Líderes, no Comercial', async () => {
    for (const col of ['tech_leap_candidatos', 'tech_leap_postulaciones']) {
      await assertSucceeds(setDoc(doc(como('tlOp'), col, 'a'), { nombre: 'X' }));
      await assertSucceeds(setDoc(doc(como('tlLider'), col, 'b'), { nombre: 'X' }));
      await assertFails(setDoc(doc(como('tlCom'), col, 'c'), { nombre: 'X' }));
      await assertFails(setDoc(doc(como('tlSin'), col, 'd'), { nombre: 'X' }));
    }
  });

  it('eliminar Oportunidad/Vacante/Candidato/Vinculación: solo Líderes y acceso total', async () => {
    for (const col of ['tech_leap_oportunidades', 'tech_leap_vacantes', 'tech_leap_candidatos', 'tech_leap_vinculaciones']) {
      await sembrar(`${col}/x`, { etapa: 'Identificada', estado: 'Abierta' });
      await assertFails(deleteDoc(doc(como('tlCom'), col, 'x')));
      await assertFails(deleteDoc(doc(como('tlOp'), col, 'x')));
      await assertFails(deleteDoc(doc(como('tlSin'), col, 'x')));
      await assertSucceeds(deleteDoc(doc(como('tlLider'), col, 'x')));
      await sembrar(`${col}/y`, { etapa: 'Identificada', estado: 'Abierta' });
      await assertSucceeds(deleteDoc(doc(como('ceo'), col, 'y')));
    }
  });

  it('una Oportunidad cerrada (Ganada/Perdida) no deja cambiar valor ni modalidad, pero sí otros campos y la etapa', async () => {
    await sembrar('tech_leap_oportunidades/g', { etapa: 'Ganada', valorEstimado: 100, modalidad: 'Staffing', nota: 'a' });
    const ref = () => doc(como('tlCom'), 'tech_leap_oportunidades', 'g');
    await assertFails(updateDoc(ref(), { valorEstimado: 999 }));
    await assertFails(updateDoc(ref(), { modalidad: 'SENA' }));
    await assertSucceeds(updateDoc(ref(), { nota: 'b' }));
    await assertSucceeds(updateDoc(ref(), { etapa: 'En negociación' }));
    await sembrar('tech_leap_oportunidades/a', { etapa: 'Identificada', valorEstimado: 100, modalidad: 'Staffing' });
    await assertSucceeds(updateDoc(doc(como('tlCom'), 'tech_leap_oportunidades', 'a'), { valorEstimado: 999 }));
  });

  it('Vinculaciones: crean/editan Comercial, Líderes y Jurídica; una cerrada no deja cambiar sus condiciones de facturación', async () => {
    for (const clave of ['tlCom', 'tlLider', 'tlJur']) {
      await assertSucceeds(setDoc(doc(como(clave), 'tech_leap_vinculaciones', `v-${clave}`), { estado: 'Pendiente de documentos' }));
    }
    await assertFails(setDoc(doc(como('tlOp'), 'tech_leap_vinculaciones', 'v-op'), { estado: 'Pendiente de documentos' }));
    await assertFails(setDoc(doc(como('tlFin'), 'tech_leap_vinculaciones', 'v-fin'), { estado: 'Pendiente de documentos' }));

    await sembrar('tech_leap_vinculaciones/cerrada', { estado: 'Vinculado', valorAcordado: 8_500_000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: '2026-10-01', notas: 'a' });
    const ref = () => doc(como('tlCom'), 'tech_leap_vinculaciones', 'cerrada');
    await assertFails(updateDoc(ref(), { valorAcordado: 1 }));
    await assertFails(updateDoc(ref(), { periodicidadFacturacion: 'Anual' }));
    await assertFails(updateDoc(ref(), { fechaInicioFacturacion: '2026-12-01' }));
    await assertSucceeds(updateDoc(ref(), { notas: 'b' }));
    await sembrar('tech_leap_vinculaciones/abierta', { estado: 'Pendiente de documentos', valorAcordado: 5 });
    await assertSucceeds(updateDoc(doc(como('tlCom'), 'tech_leap_vinculaciones', 'abierta'), { valorAcordado: 6 }));
  });

  it('Facturas: las crea quien mueve la vinculación; solo Financiera y Líderes las editan o borran', async () => {
    for (const clave of ['tlFin', 'tlCom', 'tlLider', 'tlJur']) {
      await assertSucceeds(setDoc(doc(como(clave), 'tech_leap_facturas', `f-${clave}`), { valor: 1 }));
    }
    await assertFails(setDoc(doc(como('tlOp'), 'tech_leap_facturas', 'f-op'), { valor: 1 }));
    await assertSucceeds(updateDoc(doc(como('tlFin'), 'tech_leap_facturas', 'f-tlCom'), { estado: 'Pagado' }));
    await assertSucceeds(updateDoc(doc(como('tlLider'), 'tech_leap_facturas', 'f-tlCom'), { estado: 'Facturado' }));
    await assertFails(updateDoc(doc(como('tlCom'), 'tech_leap_facturas', 'f-tlCom'), { estado: 'Pagado' }));
    await assertFails(deleteDoc(doc(como('tlCom'), 'tech_leap_facturas', 'f-tlCom')));
    await assertSucceeds(deleteDoc(doc(como('tlFin'), 'tech_leap_facturas', 'f-tlCom')));
  });

  it('Recaudos: solo Financiera y Líderes (y acceso total) escriben', async () => {
    await assertSucceeds(setDoc(doc(como('tlFin'), 'tech_leap_recaudos', 'r1'), { valor: 1 }));
    await assertSucceeds(setDoc(doc(como('tlLider'), 'tech_leap_recaudos', 'r2'), { valor: 1 }));
    await assertSucceeds(setDoc(doc(como('ceo'), 'tech_leap_recaudos', 'r3'), { valor: 1 }));
    await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_recaudos', 'r4'), { valor: 1 }));
    await assertFails(setDoc(doc(como('tlJur'), 'tech_leap_recaudos', 'r5'), { valor: 1 }));
    await assertSucceeds(getDoc(doc(como('tlCom'), 'tech_leap_recaudos', 'r1')));
  });

  it('Documentos de formalización: aprobar/rechazar exige la función del tipo de documento', async () => {
    await sembrar('tech_leap_documentos_formalizacion/cot', { tipo: 'Cotización', estado: 'En revisión' });
    await sembrar('tech_leap_documentos_formalizacion/con', { tipo: 'Contrato', estado: 'En revisión' });
    await sembrar('tech_leap_documentos_formalizacion/otro', { tipo: 'Otro', estado: 'En revisión' });
    const ref = (clave: string, id: string) => doc(como(clave), 'tech_leap_documentos_formalizacion', id);

    await assertSucceeds(updateDoc(ref('tlCom', 'cot'), { estado: 'Aprobado' })); // Comercial aprueba Cotización
    await assertFails(updateDoc(ref('tlCom', 'con'), { estado: 'Aprobado' })); // …pero no un Contrato
    await assertFails(updateDoc(ref('tlOp', 'cot'), { estado: 'Rechazado' }));
    await assertSucceeds(updateDoc(ref('tlJur', 'con'), { estado: 'Aprobado' })); // Jurídica aprueba el Contrato
    await assertSucceeds(updateDoc(ref('tlLider', 'otro'), { estado: 'Aprobado' })); // Líderes aprueba «Otro»
    await assertFails(updateDoc(ref('tlJur', 'otro'), { estado: 'Rechazado' }));
    await sembrar('tech_leap_documentos_formalizacion/cot2', { tipo: 'Cotización', estado: 'En revisión' });
    await assertSucceeds(updateDoc(ref('ceo', 'cot2'), { estado: 'Aprobado' })); // acceso total aprueba todo
    // Cambiar a un estado que NO es aprobatorio no exige función.
    await sembrar('tech_leap_documentos_formalizacion/borr', { tipo: 'Contrato', estado: 'Borrador' });
    await assertSucceeds(updateDoc(ref('tlOp', 'borr'), { estado: 'En revisión' }));
    await assertFails(getDoc(doc(como('ia'), 'tech_leap_documentos_formalizacion', 'cot')));
  });

  it('ChatBot: cada persona lee solo su conversación y nadie escribe desde el cliente', async () => {
    await sembrar('tech_leap_chatbot_mensajes/m1', { usuarioEmail: correo('tlCom'), texto: 'hola' });
    await assertSucceeds(getDoc(doc(como('tlCom'), 'tech_leap_chatbot_mensajes', 'm1')));
    await assertFails(getDoc(doc(como('tlLider'), 'tech_leap_chatbot_mensajes', 'm1')));
    await assertFails(getDoc(doc(como('ceo'), 'tech_leap_chatbot_mensajes', 'm1')));
    await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_chatbot_mensajes', 'm2'), { usuarioEmail: correo('tlCom'), texto: 'x' }));
  });

  it('Historial, Actividades y Tareas: cualquiera de Tech Leap y acceso total; no otras áreas', async () => {
    for (const col of ['tech_leap_historial', 'tech_leap_actividades', 'tech_leap_tareas']) {
      await assertSucceeds(setDoc(doc(como('tlSin'), col, 'a'), { texto: 'x' }));
      await assertSucceeds(setDoc(doc(como('ceo'), col, 'b'), { texto: 'x' }));
      await assertFails(setDoc(doc(como('ia'), col, 'c'), { texto: 'x' }));
    }
  });
});

describe('Hubux', () => {
  it('lo escribe Hubux o el acceso total; las demás áreas no', async () => {
    for (const col of ['hubux_oportunidades', 'hubux_espacios', 'hubux_agendamientos']) {
      await assertSucceeds(setDoc(doc(como('hubux'), col, 'a'), { n: 1 }));
      await assertSucceeds(setDoc(doc(como('ceo'), col, 'b'), { n: 1 }));
      await assertFails(setDoc(doc(como('ia'), col, 'c'), { n: 1 }));
      await assertFails(getDoc(doc(como('tlLider'), col, 'a')));
    }
  });

  it('el historial de agendamientos se lee y se agrega, pero un registro nunca se edita ni se borra', async () => {
    await assertSucceeds(setDoc(doc(como('hubux'), 'hubux_agendamientos_historial', 'h1'), { accion: 'creó' }));
    await assertSucceeds(getDoc(doc(como('hubux'), 'hubux_agendamientos_historial', 'h1')));
    await assertFails(updateDoc(doc(como('hubux'), 'hubux_agendamientos_historial', 'h1'), { accion: 'cambió' }));
    await assertFails(deleteDoc(doc(como('hubux'), 'hubux_agendamientos_historial', 'h1')));
    await assertFails(updateDoc(doc(como('ceo'), 'hubux_agendamientos_historial', 'h1'), { accion: 'cambió' }));
    await assertFails(setDoc(doc(como('ia'), 'hubux_agendamientos_historial', 'h2'), { accion: 'x' }));
  });
});
