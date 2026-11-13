import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, addDoc, collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, type Firestore, type WriteBatch } from 'firebase/firestore';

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
  tlLiderAdmin: { roles: ['tech-leap'], funcionTechLeap: 'Líderes', adminUsuariosTechLeap: true },
  fsLider: { roles: ['fullservice'], adminUsuariosFullService: true },
  hubLider: { roles: ['hubux'], adminUsuariosHubux: true },
  // Red Campus: una función por persona (allowed_users_privado), como Tech Leap.
  rcLider: { roles: ['red-campus'], funcionRedCampus: 'Líder' },
  rcGestor: { roles: ['red-campus'], funcionRedCampus: 'Gestor de proyectos' },
  rcGestor2: { roles: ['red-campus'], funcionRedCampus: 'Gestor de proyectos' },
  rcFin: { roles: ['red-campus'], funcionRedCampus: 'Dirección Financiera' },
  rcAcad: { roles: ['red-campus'], funcionRedCampus: 'Dirección Académica' },
  rcJunta: { roles: ['red-campus'], funcionRedCampus: 'Junta Directiva' },
  rcSin: { roles: ['red-campus'] },
  // Administra «Usuarios» de Red Campus (marca de líder de área) pero su función es de gestor: no es Líder.
  rcAdmin: { roles: ['red-campus'], funcionRedCampus: 'Gestor de proyectos', adminUsuariosRedCampus: true },
  // Una marca de líder suelta: la persona ya no tiene el rol de esa área, así que la marca no vale.
  marcaHuerfana: { roles: ['hubux'], adminUsuariosIaAcademy: true },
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
      const { funcionTechLeap, funcionRedCampus, celular, ...cuenta } = datos;
      await setDoc(doc(db, 'allowed_users', correo(clave)), { email: correo(clave), nombre: clave, ...cuenta });
      // La función Tech Leap y el celular viven en allowed_users_privado (ver firestore.rules).
      if (funcionTechLeap !== undefined || funcionRedCampus !== undefined || celular !== undefined) {
        await setDoc(doc(db, 'allowed_users_privado', correo(clave)), { ...(funcionTechLeap !== undefined ? { funcionTechLeap } : {}), ...(funcionRedCampus !== undefined ? { funcionRedCampus } : {}), ...(celular !== undefined ? { celular } : {}) });
      }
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

/** Un lote de escrituras de una persona de prueba, como los que arma el CRM con `escribirLote`. */
const lote = (quien: string, escribir: (b: WriteBatch, db: Firestore) => void) => {
  // `como` devuelve el cliente de compatibilidad; el SDK modular (writeBatch, doc) lo acepta en ejecución, pero no en los tipos.
  const db = como(quien) as unknown as Firestore;
  const b = writeBatch(db);
  escribir(b, db);
  return b.commit();
};

/** Un evento de historial de Red Campus tal como lo escribe el CRM; `extra` lo ajusta (o lo estropea) en cada caso. */
const eventoRC = (quien: string, entidadTipo: string, entidadId: string, extra: Record<string, unknown> = {}) => ({
  entidadTipo, entidadId, aliadoId: 'a1', accion: 'Cambio de etapa', responsable: correo(quien), motivo: 'Hubo una reunión', visiblePara: [correo('rcGestor')],
  createdAt: serverTimestamp(), ...extra,
});

const MARCA_RC = '2026-11-10T10:00:00.000Z';

/** Cambia la etapa de una oportunidad con su evento en el mismo lote. `evento: null` lo omite; `idEvento` cambia el id. */
const cambioDeEtapaRC = (quien: string, o: { id?: string; etapa?: string; marca?: string; evento?: Record<string, unknown> | null; idEvento?: string } = {}) => {
  const id = o.id ?? 'o1';
  const marca = o.marca ?? MARCA_RC;
  const etapa = o.etapa ?? 'Contactado';
  return lote(quien, (b, db) => {
    b.update(doc(db, 'red_campus_oportunidades', id), { etapa, updatedAt: marca });
    if (o.evento !== null) {
      b.set(doc(db, 'red_campus_historial', o.idEvento ?? `${id}__etapa__${marca}`), eventoRC(quien, 'Oportunidad', id, { campo: 'etapa', valorAnterior: 'Identificado', valorNuevo: etapa, ...(o.evento ?? {}) }));
    }
  });
};

/** Elimina un registro de Red Campus con su evento «Eliminación» en el mismo lote. */
const eliminarRC = (quien: string, coleccion: string, id: string, tipo: string, o: { evento?: Record<string, unknown> | null; idEvento?: string } = {}) =>
  lote(quien, (b, db) => {
    b.delete(doc(db, coleccion, id));
    if (o.evento !== null) {
      b.set(doc(db, 'red_campus_historial', o.idEvento ?? `${id}__eliminacion`), eventoRC(quien, tipo, id, { accion: 'Eliminación', valorAnterior: 'Resumen del registro', motivo: 'Registro duplicado', ...(o.evento ?? {}) }));
    }
  });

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
    // FullService también lista (ve el «Usuarios» de su área, solo lectura)…
    await assertSucceeds(getDocs(collection(como('fs'), 'allowed_users')));
    await assertSucceeds(getDoc(doc(como('fs'), 'allowed_users', correo('ceo'))));
    // …pero no escribe: ver no es administrar.
    await assertFails(updateDoc(doc(como('fs'), 'allowed_users', correo('fsLider')), { nombre: 'X' }));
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

  it('administrador de Usuarios de Tech Leap: solo cambia la función de alguien que ya es de Tech Leap, en su documento privado; nunca el celular ni la cuenta', async () => {
    const db = como('tlAdmin');
    await assertSucceeds(updateDoc(doc(db, 'allowed_users_privado', correo('tlCom')), { funcionTechLeap: 'Comercial' }));
    await assertFails(updateDoc(doc(db, 'allowed_users_privado', correo('tlCom')), { celular: '3001234567' }));
    await assertFails(updateDoc(doc(db, 'allowed_users_privado', correo('tlCom')), { funcionTechLeap: 'Comercial', celular: '3001234567' }));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('tlCom')), { roles: ['ceo'] }));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('tlCom')), { funcionTechLeap: 'Líderes', isCotizador: true }));
    // La función ya no vive en la cuenta: allowed_users no la admite.
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('tlCom')), { funcionTechLeap: 'Comercial' }));
    // Una persona que no es de Tech Leap no se le cambia la función por esta vía.
    await assertFails(updateDoc(doc(db, 'allowed_users_privado', correo('ia')), { funcionTechLeap: 'Líderes' }));
    // Un compañero de Tech Leap SIN la marca de administrador no puede.
    await assertFails(updateDoc(doc(como('tlCom'), 'allowed_users_privado', correo('tlOp')), { funcionTechLeap: 'Líderes' }));
  });

  it('documento privado creado por Orbit solo con el celular (sin email): la función se asigna sin reenviar el email; reenviarlo cuenta como cambio no permitido', async () => {
    await sembrar(`allowed_users_privado/${correo('tlOp')}`, { celular: '573001110000' });
    const db = como('tlAdmin');
    const ref = doc(db, 'allowed_users_privado', correo('tlOp'));
    // Lo que hacía la pantalla antes del arreglo: añade `email` a un documento que no lo traía → rechazado.
    await assertFails(setDoc(ref, { email: correo('tlOp'), funcionTechLeap: 'Operativo' }, { merge: true }));
    // Lo que hace ahora: solo el campo de la función.
    await assertSucceeds(setDoc(ref, { funcionTechLeap: 'Operativo' }, { merge: true }));
    // Con el email ya en el documento (Orbit lo escribe ahora y los existentes se corrigieron), reenviarlo tampoco estorba.
    await sembrar(`allowed_users_privado/${correo('tlOp')}`, { email: correo('tlOp'), celular: '573001110000' });
    await assertSucceeds(setDoc(ref, { email: correo('tlOp'), funcionTechLeap: 'Comercial' }, { merge: true }));
  });

  it('el número de WhatsApp es personal: vive en allowed_users_privado y ni quien gestiona usuarios lo pone ni lo cambia desde el cliente', async () => {
    await sembrar(`allowed_users/${correo('tlOp')}`, { email: correo('tlOp'), nombre: 'tlOp', roles: ['tech-leap'] });
    await sembrar(`allowed_users_privado/${correo('tlOp')}`, { funcionTechLeap: 'Operativo', celular: '573001110000' });
    for (const clave of ['ceo', 'dev', 'coord']) {
      const db = como(clave);
      // Cambiar el celular de otra persona (o quitárselo) no.
      await assertFails(updateDoc(doc(db, 'allowed_users_privado', correo('tlOp')), { celular: '573009999999' }));
      await assertFails(updateDoc(doc(db, 'allowed_users_privado', correo('tlOp')), { celular: null }));
      // Crear el documento privado de alguien con celular tampoco.
      await assertFails(setDoc(doc(db, 'allowed_users_privado', `nuevo-${clave}@${DOMINIO}`), { email: `nuevo-${clave}@${DOMINIO}`, celular: '573001110001' }));
      // Y la cuenta ya no admite celular, ni al crear ni al editar.
      await assertFails(updateDoc(doc(db, 'allowed_users', correo('tlOp')), { celular: '573009999999' }));
      await assertFails(setDoc(doc(db, 'allowed_users', `nuevo-${clave}@${DOMINIO}`), { email: `nuevo-${clave}@${DOMINIO}`, nombre: 'Nuevo', roles: ['hubux'], celular: '573001110001' }));
      // Editar otros datos de la cuenta sí, y crear a alguien sin celular, como siempre.
      await assertSucceeds(updateDoc(doc(db, 'allowed_users', correo('tlOp')), { nombre: `Editado por ${clave}` }));
      await assertSucceeds(setDoc(doc(db, 'allowed_users', `sin-celular-${clave}@${DOMINIO}`), { email: `sin-celular-${clave}@${DOMINIO}`, nombre: 'Nuevo', roles: ['hubux'] }));
    }
    // Quien tiene el número tampoco se lo cambia a sí mismo: el autoservicio solo cubre nombre y foto.
    await assertFails(updateDoc(doc(como('tlOp'), 'allowed_users_privado', correo('tlOp')), { celular: '573000000000' }));
    await assertFails(updateDoc(doc(como('tlOp'), 'allowed_users', correo('tlOp')), { celular: '573000000000' }));
    // Cada persona lee su propio celular; quien no es de Tech Leap ni gestiona usuarios no lo lee.
    await assertSucceeds(getDoc(doc(como('tlOp'), 'allowed_users_privado', correo('tlOp'))));
    await assertFails(getDoc(doc(como('ia'), 'allowed_users_privado', correo('tlOp'))));
  });

  it('Orbit — preferencias: cada persona lee solo las suyas y nadie escribe desde el cliente', async () => {
    await sembrar('chatbot_preferencias/orbit__a', { usuarioEmail: correo('hubux'), area: 'orbit', nombreAgente: 'Nova', tono: 'directo' });
    await sembrar('chatbot_preferencias/orbit__b', { usuarioEmail: correo('tlCom'), area: 'orbit', tono: 'amigable' });
    await assertSucceeds(getDoc(doc(como('hubux'), 'chatbot_preferencias', 'orbit__a')));
    await assertSucceeds(getDoc(doc(como('tlCom'), 'chatbot_preferencias', 'orbit__b')));
    // Ni siquiera quien supervisa todas las áreas lee las de otra persona.
    await assertFails(getDoc(doc(como('ceo'), 'chatbot_preferencias', 'orbit__a')));
    await assertFails(getDoc(doc(como('tlCom'), 'chatbot_preferencias', 'orbit__a')));
    await assertFails(getDoc(doc(anonimo(), 'chatbot_preferencias', 'orbit__a')));
    // Escribir, ni las propias (las guarda la Cloud Function, que limpia el texto).
    await assertFails(setDoc(doc(como('hubux'), 'chatbot_preferencias', 'orbit__a'), { usuarioEmail: correo('hubux'), area: 'orbit', nombreAgente: 'Otro' }));
    await assertFails(setDoc(doc(como('hubux'), 'chatbot_preferencias', 'nuevo'), { usuarioEmail: correo('hubux'), area: 'orbit' }));
    await assertFails(deleteDoc(doc(como('hubux'), 'chatbot_preferencias', 'orbit__a')));
  });

  it('administrador de Tech Leap: nadie cambia su propia función, y solo asigna funciones del área (o quita la función), en el documento privado', async () => {
    const db = como('tlAdmin');
    await assertFails(updateDoc(doc(db, 'allowed_users_privado', correo('tlAdmin')), { funcionTechLeap: 'Líderes' }));
    await assertFails(updateDoc(doc(db, 'allowed_users_privado', correo('tlAdmin')), { celular: '3001234567' }));
    await assertFails(updateDoc(doc(db, 'allowed_users_privado', correo('tlCom')), { funcionTechLeap: 'Gerencia' }));
    await assertSucceeds(updateDoc(doc(db, 'allowed_users_privado', correo('tlCom')), { funcionTechLeap: null }));
    // A quien no tiene documento privado todavía, el administrador le asigna una función del área (alta con merge).
    await assertSucceeds(setDoc(doc(db, 'allowed_users_privado', correo('tlSin')), { email: correo('tlSin'), funcionTechLeap: 'Operativo' }, { merge: true }));
  });

  it('administrador de Tech Leap: no asigna la función Líderes salvo que él sea Líder o tenga acceso total', async () => {
    // Un administrador que no es Líder no puede asignarla a nadie.
    await assertFails(updateDoc(doc(como('tlAdmin'), 'allowed_users_privado', correo('tlCom')), { funcionTechLeap: 'Líderes' }));
    await assertFails(setDoc(doc(como('tlAdmin'), 'allowed_users_privado', correo('tlSin')), { email: correo('tlSin'), funcionTechLeap: 'Líderes' }, { merge: true }));
    // Quien ya es Líder y administra Tech Leap sí puede asignarla (y quitarla).
    await assertSucceeds(updateDoc(doc(como('tlLiderAdmin'), 'allowed_users_privado', correo('tlCom')), { funcionTechLeap: 'Líderes' }));
    await assertSucceeds(updateDoc(doc(como('tlLiderAdmin'), 'allowed_users_privado', correo('tlCom')), { funcionTechLeap: null }));
    // Acceso total la asigna siempre (por la rama de gestión de usuarios).
    await assertSucceeds(updateDoc(doc(como('ceo'), 'allowed_users_privado', correo('tlCom')), { funcionTechLeap: 'Líderes' }));
  });
});

describe('allowed_users — líderes de área, último ingreso y quién asignó', () => {
  const MARCAS = ['adminUsuariosIaAcademy', 'adminUsuariosTechLeap', 'adminUsuariosFullService', 'adminUsuariosHubux', 'adminUsuariosRedCampus'];
  /** Cada marca con una persona que SÍ tiene el rol de esa área. */
  const MARCA_Y_PERSONA: [string, string][] = [
    ['adminUsuariosIaAcademy', 'ia'], ['adminUsuariosTechLeap', 'tlCom'], ['adminUsuariosFullService', 'fs'], ['adminUsuariosHubux', 'hubux'], ['adminUsuariosRedCampus', 'rcSin'],
  ];
  /** Un alta tal como la arma el CRM para un líder: un rol, sin otros permisos, con el líder como quien la asignó. */
  const altaDe = (lider: string, nuevo: string, roles: string[], extra: Record<string, unknown> = {}) => ({
    email: correo(nuevo), nombre: 'Nueva persona', roles, isCotizador: false, createdAt: Timestamp.now(), asignadoPor: correo(lider), ...extra,
  });

  it('un líder agrega personas a SU área (y solo con el rol de su área)', async () => {
    await assertSucceeds(setDoc(doc(como('iaAdmin'), 'allowed_users', correo('n1')), altaDe('iaAdmin', 'n1', ['ia-academy'])));
    await assertSucceeds(setDoc(doc(como('tlAdmin'), 'allowed_users', correo('n2')), altaDe('tlAdmin', 'n2', ['tech-leap'])));
    await assertSucceeds(setDoc(doc(como('fsLider'), 'allowed_users', correo('n3')), altaDe('fsLider', 'n3', ['fullservice'])));
    await assertSucceeds(setDoc(doc(como('hubLider'), 'allowed_users', correo('n4')), altaDe('hubLider', 'n4', ['hubux'])));
  });

  it('un líder NO agrega a otra área, ni con varios roles, ni con un rol de gestión', async () => {
    const db = como('iaAdmin');
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n1')), altaDe('iaAdmin', 'n1', ['hubux'])));
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n2')), altaDe('iaAdmin', 'n2', ['tech-leap'])));
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n3')), altaDe('iaAdmin', 'n3', ['ia-academy', 'hubux'])));
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n4')), altaDe('iaAdmin', 'n4', ['ceo'])));
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n5')), altaDe('iaAdmin', 'n5', ['dev'])));
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n6')), altaDe('iaAdmin', 'n6', [])));
  });

  it('un líder no puede darle a la persona nada más que el rol: ni cotizador, ni marcas de líder, ni función, ni celular', async () => {
    const db = como('tlAdmin');
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n1')), altaDe('tlAdmin', 'n1', ['tech-leap'], { isCotizador: true })));
    for (const marca of MARCAS) {
      await assertFails(setDoc(doc(db, 'allowed_users', correo('n2')), altaDe('tlAdmin', 'n2', ['tech-leap'], { [marca]: true })));
    }
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n3')), altaDe('tlAdmin', 'n3', ['tech-leap'], { funcionTechLeap: 'Líderes' })));
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n4')), altaDe('tlAdmin', 'n4', ['tech-leap'], { celular: '573001234567' })));
    await assertFails(setDoc(doc(db, 'allowed_users', correo('n5')), altaDe('tlAdmin', 'n5', ['tech-leap'], { ultimoIngreso: Timestamp.now() })));
  });

  it('un líder no se hace pasar por otro: «asignadoPor» es él, y el documento lleva el correo de su id', async () => {
    await assertFails(setDoc(doc(como('iaAdmin'), 'allowed_users', correo('n1')), altaDe('iaAdmin', 'n1', ['ia-academy'], { asignadoPor: correo('ceo') })));
    await assertFails(setDoc(doc(como('iaAdmin'), 'allowed_users', correo('n2')), altaDe('iaAdmin', 'n2', ['ia-academy'], { email: correo('otro') })));
  });

  it('un líder no modifica a quien ya existe (no le cambia el rol ni le quita nada) ni borra', async () => {
    const db = como('iaAdmin');
    await assertFails(setDoc(doc(db, 'allowed_users', correo('hubux')), altaDe('iaAdmin', 'hubux', ['ia-academy'])));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('ia')), { roles: ['hubux'] }));
    await assertFails(updateDoc(doc(db, 'allowed_users', correo('ia')), { nombre: 'Otro nombre' }));
    await assertFails(deleteDoc(doc(db, 'allowed_users', correo('ia'))));
  });

  it('sin la marca, o con la marca pero sin el rol de esa área, no se agrega a nadie', async () => {
    // Persona de IA Academy sin ser líder.
    await assertFails(setDoc(doc(como('ia'), 'allowed_users', correo('n1')), altaDe('ia', 'n1', ['ia-academy'])));
    // Tiene la marca de IA Academy, pero su rol es otro.
    await assertFails(setDoc(doc(como('marcaHuerfana'), 'allowed_users', correo('n2')), altaDe('marcaHuerfana', 'n2', ['ia-academy'])));
    await assertFails(setDoc(doc(como('marcaHuerfana'), 'allowed_users', correo('n3')), altaDe('marcaHuerfana', 'n3', ['hubux'])));
    await assertFails(setDoc(doc(como('fs'), 'allowed_users', correo('n4')), altaDe('fs', 'n4', ['fullservice'])));
  });

  it('quien gestiona usuarios nombra y retira líderes de cada área cambiando solo la marca', async () => {
    for (const [marca, persona] of MARCA_Y_PERSONA) {
      await assertSucceeds(updateDoc(doc(como('ceo'), 'allowed_users', correo(persona)), { [marca]: true }));
      await assertSucceeds(updateDoc(doc(como('dev'), 'allowed_users', correo(persona)), { [marca]: false }));
      await assertSucceeds(updateDoc(doc(como('coord'), 'allowed_users', correo(persona)), { [marca]: true }));
    }
    // Retirar una marca que quedó de un rol que la persona ya no tiene (se puede y se debe limpiar).
    await assertSucceeds(updateDoc(doc(como('ceo'), 'allowed_users', correo('marcaHuerfana')), { adminUsuariosIaAcademy: false }));
  });

  it('la marca no sirve para colar otros cambios: ni el rol, ni otros datos, ni un valor que no sea verdadero/falso, ni sin el rol del área', async () => {
    const ref = (quien: string, persona = 'ia') => doc(como(quien), 'allowed_users', correo(persona));
    await assertFails(updateDoc(ref('ceo'), { adminUsuariosIaAcademy: true, roles: ['ia-academy', 'ceo'] }));
    await assertFails(updateDoc(ref('ceo'), { adminUsuariosIaAcademy: true, nombre: 'Otro' }));
    await assertFails(updateDoc(ref('ceo'), { adminUsuariosIaAcademy: true, isCotizador: true }));
    await assertFails(updateDoc(ref('ceo'), { adminUsuariosIaAcademy: 'si' }));
    await assertFails(updateDoc(ref('ceo'), { adminUsuariosIaAcademy: null }));
    // Nombrar líder de un área cuyo rol la persona no tiene.
    for (const marca of MARCAS.filter((m) => m !== 'adminUsuariosIaAcademy')) {
      await assertFails(updateDoc(ref('ceo'), { [marca]: true }));
    }
  });

  it('solo quien gestiona usuarios nombra líderes: ni un líder de área, ni la propia persona, ni otra área, ni un forastero; el coordinador «puro» no toca a un CEO', async () => {
    for (const quien of ['iaAdmin', 'tlAdmin', 'tlLiderAdmin', 'fsLider', 'hubLider', 'rcAdmin', 'fs', 'ti']) {
      await assertFails(updateDoc(doc(como(quien), 'allowed_users', correo('ia')), { adminUsuariosIaAcademy: true }));
    }
    // Un líder tampoco se quita ni se pone la marca a sí mismo.
    await assertFails(updateDoc(doc(como('iaAdmin'), 'allowed_users', correo('iaAdmin')), { adminUsuariosIaAcademy: false }));
    await assertFails(updateDoc(doc(como('ia'), 'allowed_users', correo('ia')), { adminUsuariosIaAcademy: true }));
    await assertFails(updateDoc(doc(forastero(), 'allowed_users', correo('ia')), { adminUsuariosIaAcademy: true }));
    await assertFails(updateDoc(doc(anonimo(), 'allowed_users', correo('ia')), { adminUsuariosIaAcademy: true }));
    // El coordinador «puro» no edita a un CEO, tampoco para quitarle una marca vieja; el CEO sí.
    await sembrar(`allowed_users/${correo('ceo2')}`, { email: correo('ceo2'), nombre: 'ceo2', roles: ['ceo'], adminUsuariosIaAcademy: true });
    await assertFails(updateDoc(doc(como('coord'), 'allowed_users', correo('ceo2')), { adminUsuariosIaAcademy: false }));
    await assertSucceeds(updateDoc(doc(como('ceo'), 'allowed_users', correo('ceo2')), { adminUsuariosIaAcademy: false }));
  });

  it('crear a alguien con una marca de líder sigue cerrado, incluso para quien gestiona usuarios', async () => {
    for (const quien of ['ceo', 'dev', 'coord']) {
      for (const marca of MARCAS) {
        const id = `n-${quien}-${marca}@${DOMINIO}`.toLowerCase();
        await assertFails(setDoc(doc(como(quien), 'allowed_users', id), { email: id, nombre: 'N', roles: ['ia-academy'], [marca]: true }));
      }
    }
    // Editar a un líder sin tocar su marca sigue funcionando.
    await assertSucceeds(updateDoc(doc(como('ceo'), 'allowed_users', correo('iaAdmin')), { nombre: 'Nuevo nombre' }));
  });

  it('quien gestiona usuarios agrega personas con «asignadoPor» propio, nunca el de otro, y no inventa el último ingreso', async () => {
    const nuevo = (extra: Record<string, unknown>) => ({ email: correo('n1'), nombre: 'N', roles: ['ia-academy'], isCotizador: false, ...extra });
    await assertSucceeds(setDoc(doc(como('ceo'), 'allowed_users', correo('n1')), nuevo({ asignadoPor: correo('ceo'), createdAt: Timestamp.now() })));
    await assertFails(setDoc(doc(como('ceo'), 'allowed_users', correo('n2')), { ...nuevo({ asignadoPor: correo('dev') }), email: correo('n2') }));
    await assertFails(setDoc(doc(como('ceo'), 'allowed_users', correo('n3')), { ...nuevo({ ultimoIngreso: Timestamp.now() }), email: correo('n3') }));
    await assertFails(updateDoc(doc(como('ceo'), 'allowed_users', correo('ia')), { ultimoIngreso: Timestamp.now() }));
    await assertFails(updateDoc(doc(como('ceo'), 'allowed_users', correo('ia')), { asignadoPor: correo('dev') }));
  });

  it('último ingreso: cada persona marca el suyo con la hora del servidor, y solo el suyo', async () => {
    await assertSucceeds(updateDoc(doc(como('ia'), 'allowed_users', correo('ia')), { ultimoIngreso: serverTimestamp() }));
    // Con una hora inventada (el reloj del navegador) no vale.
    await assertFails(updateDoc(doc(como('ia'), 'allowed_users', correo('ia')), { ultimoIngreso: Timestamp.fromDate(new Date('2030-01-01')) }));
    // Ni el de otra persona, ni junto con otro campo.
    await assertFails(updateDoc(doc(como('ia'), 'allowed_users', correo('ti')), { ultimoIngreso: serverTimestamp() }));
    await assertFails(updateDoc(doc(como('ia'), 'allowed_users', correo('ia')), { ultimoIngreso: serverTimestamp(), roles: ['ceo'] }));
    await assertFails(updateDoc(doc(como('ia'), 'allowed_users', correo('ia')), { ultimoIngreso: serverTimestamp(), adminUsuariosIaAcademy: true }));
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

  it('una Oportunidad cerrada (Ganada/Perdida) no deja cambiar la modalidad, pero sí otros campos y la etapa', async () => {
    await sembrar('tech_leap_oportunidades/g', { etapa: 'Ganada', modalidad: 'Staffing', nota: 'a' });
    const ref = () => doc(como('tlCom'), 'tech_leap_oportunidades', 'g');
    await assertFails(updateDoc(ref(), { modalidad: 'SENA' }));
    await assertSucceeds(updateDoc(ref(), { nota: 'b' }));
    await assertSucceeds(updateDoc(ref(), { etapa: 'En negociación' }));
    await sembrar('tech_leap_oportunidades/a', { etapa: 'Identificada', modalidad: 'Staffing' });
    await assertSucceeds(updateDoc(doc(como('tlCom'), 'tech_leap_oportunidades', 'a'), { modalidad: 'SENA' }));
  });

  it('el valor estimado vive en su documento de valores: el principal no lo lleva, y una oportunidad cerrada no deja cambiarlo', async () => {
    await sembrar('tech_leap_oportunidades/a', { etapa: 'Identificada', modalidad: 'Staffing' });
    await sembrar('tech_leap_oportunidades_valores/a', { valorEstimado: 100 });
    await assertSucceeds(updateDoc(doc(como('tlCom'), 'tech_leap_oportunidades_valores', 'a'), { valorEstimado: 999 }));
    await assertFails(updateDoc(doc(como('tlCom'), 'tech_leap_oportunidades', 'a'), { valorEstimado: 5 }));
    await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_oportunidades', 'n'), { etapa: 'Identificada', valorEstimado: 5 }));

    await sembrar('tech_leap_oportunidades/g', { etapa: 'Ganada' });
    await sembrar('tech_leap_oportunidades_valores/g', { valorEstimado: 100 });
    const ganada = () => doc(como('tlCom'), 'tech_leap_oportunidades_valores', 'g');
    await assertFails(updateDoc(ganada(), { valorEstimado: 999 }));
    await assertSucceeds(updateDoc(ganada(), { valorEstimado: 100 })); // mismo valor: no es un cambio
    await sembrar('tech_leap_oportunidades/p', { etapa: 'Perdida' });
    await sembrar('tech_leap_oportunidades_valores/p', { valorEstimado: 100 });
    await assertFails(updateDoc(doc(como('tlLider'), 'tech_leap_oportunidades_valores', 'p'), { valorEstimado: 1 }));
  });

  it('Vinculaciones: crean/editan Comercial, Líderes y Jurídica; una cerrada no deja cambiar sus condiciones de facturación', async () => {
    for (const clave of ['tlCom', 'tlLider', 'tlJur']) {
      await assertSucceeds(setDoc(doc(como(clave), 'tech_leap_vinculaciones', `v-${clave}`), { estado: 'Pendiente de documentos' }));
    }
    await assertFails(setDoc(doc(como('tlOp'), 'tech_leap_vinculaciones', 'v-op'), { estado: 'Pendiente de documentos' }));
    await assertFails(setDoc(doc(como('tlFin'), 'tech_leap_vinculaciones', 'v-fin'), { estado: 'Pendiente de documentos' }));

    await sembrar('tech_leap_vinculaciones/cerrada', { estado: 'Vinculado', notas: 'a' });
    await sembrar('tech_leap_vinculaciones_valores/cerrada', { valorAcordado: 8_500_000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: '2026-10-01' });
    const valores = () => doc(como('tlCom'), 'tech_leap_vinculaciones_valores', 'cerrada');
    await assertFails(updateDoc(valores(), { valorAcordado: 1 }));
    await assertFails(updateDoc(valores(), { periodicidadFacturacion: 'Anual' }));
    await assertFails(updateDoc(valores(), { fechaInicioFacturacion: '2026-12-01' }));
    await assertSucceeds(updateDoc(valores(), { valorAcordado: 8_500_000 })); // mismo valor: no es un cambio
    await assertSucceeds(updateDoc(doc(como('tlCom'), 'tech_leap_vinculaciones', 'cerrada'), { notas: 'b' }));
    await sembrar('tech_leap_vinculaciones/abierta', { estado: 'Pendiente de documentos' });
    await sembrar('tech_leap_vinculaciones_valores/abierta', { valorAcordado: 5 });
    await assertSucceeds(updateDoc(doc(como('tlCom'), 'tech_leap_vinculaciones_valores', 'abierta'), { valorAcordado: 6 }));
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

  it('documentos de formalización (G-03): un documento aprobado, pendiente de firma o firmado solo lo cambia quien lo puede reabrir', async () => {
    await sembrar('tech_leap_documentos_formalizacion/bloq1', { tipo: 'Contrato', estado: 'Aprobado', nombre: 'Contrato', versiones: [{ version: 1 }] });
    await sembrar('tech_leap_documentos_formalizacion/bloq2', { tipo: 'Contrato', estado: 'Aprobado', nombre: 'Contrato', versiones: [{ version: 1 }] });
    await sembrar('tech_leap_documentos_formalizacion/bloq3', { tipo: 'Contrato', estado: 'Aprobado', nombre: 'Contrato', versiones: [{ version: 1 }] });
    // bloq4 está en revisión: aprobarlo es un cambio de estado (si ya estuviera Aprobado, escribir «Aprobado» no cambiaría nada).
    await sembrar('tech_leap_documentos_formalizacion/bloq4', { tipo: 'Contrato', estado: 'En revisión', nombre: 'Contrato', versiones: [{ version: 1 }] });
    const ref = (clave: string, id: string) => doc(como(clave), 'tech_leap_documentos_formalizacion', id);
    // Quien no aprueba Contratos (Comercial, Operativo) no lo revoca, no le sube versiones y no lo borra.
    await assertFails(updateDoc(ref('tlCom', 'bloq1'), { estado: 'En revisión' }));
    await assertFails(updateDoc(ref('tlCom', 'bloq1'), { estado: 'Borrador', versiones: [{ version: 2 }] }));
    await assertFails(updateDoc(ref('tlOp', 'bloq1'), { estado: 'En revisión' }));
    await assertFails(deleteDoc(ref('tlCom', 'bloq1')));
    // Quien aprueba Contratos (Administrativa/Jurídica) sí lo revoca.
    await assertSucceeds(updateDoc(ref('tlJur', 'bloq1'), { estado: 'En revisión' }));
    // Un contenido nuevo en un documento aprobado exige reabrirlo primero: el aprobador no lo cambia sin reabrirlo.
    await assertFails(updateDoc(ref('tlJur', 'bloq2'), { versiones: [{ version: 2 }] }));
    // Reabrir y subir la versión en la misma escritura sí lo puede hacer quien lo reabre.
    await assertSucceeds(updateDoc(ref('tlJur', 'bloq2'), { estado: 'Borrador', versiones: [{ version: 2 }] }));
    // Un Líder lo reabre aunque no apruebe Contratos, pero no lo aprueba.
    await assertSucceeds(updateDoc(ref('tlLider', 'bloq3'), { estado: 'Borrador' }));
    await assertFails(updateDoc(ref('tlLider', 'bloq4'), { estado: 'Aprobado' }));
  });

  it('documentos de formalización (G-03): entrar en pendiente de firma o firmado exige aprobar el tipo; el estado tiene que ser uno de los seis', async () => {
    await sembrar('tech_leap_documentos_formalizacion/est1', { tipo: 'Contrato', estado: 'En revisión' });
    await sembrar('tech_leap_documentos_formalizacion/est2', { tipo: 'Contrato', estado: 'En revisión' });
    await sembrar('tech_leap_documentos_formalizacion/est3', { tipo: 'Contrato', estado: 'Aprobado' });
    await sembrar('tech_leap_documentos_formalizacion/est4', { tipo: 'Contrato', estado: 'Aprobado' });
    const ref = (clave: string, id: string) => doc(como(clave), 'tech_leap_documentos_formalizacion', id);
    await assertFails(updateDoc(ref('tlCom', 'est1'), { estado: 'Pendiente de firma' }));
    await assertSucceeds(updateDoc(ref('tlJur', 'est2'), { estado: 'Pendiente de firma' }));
    // Un estado con otra grafía no sale del bloqueo ni entra al bloqueo sin aprobación.
    await assertFails(updateDoc(ref('tlJur', 'est3'), { estado: 'Aprobado ' }));
    await assertFails(updateDoc(ref('tlJur', 'est3'), { estado: 'firmado' }));
    await assertFails(updateDoc(ref('tlCom', 'est4'), { estado: 'Firmado ' }));
    // Avanzar entre estados bloqueados: solo quien lo reabre, y solo cambiando el estado.
    await assertSucceeds(updateDoc(ref('tlJur', 'est4'), { estado: 'Pendiente de firma', actualizadoPor: 'x@campuslands.test' }));
    await assertFails(updateDoc(ref('tlOp', 'est4'), { estado: 'Firmado' }));
  });

  it('documentos de formalización (G-03): borrar un documento bloqueado lo puede hacer solo quien lo reabre; uno sin bloquear sigue como antes', async () => {
    await sembrar('tech_leap_documentos_formalizacion/borr1', { tipo: 'Contrato', estado: 'Firmado' });
    await sembrar('tech_leap_documentos_formalizacion/borr2', { tipo: 'Contrato', estado: 'Firmado' });
    await sembrar('tech_leap_documentos_formalizacion/borr3', { tipo: 'Contrato', estado: 'Borrador' });
    await assertFails(deleteDoc(doc(como('tlCom'), 'tech_leap_documentos_formalizacion', 'borr1')));
    await assertFails(deleteDoc(doc(como('tlOp'), 'tech_leap_documentos_formalizacion', 'borr1')));
    await assertSucceeds(deleteDoc(doc(como('tlJur'), 'tech_leap_documentos_formalizacion', 'borr2')));
    await assertSucceeds(deleteDoc(doc(como('tlCom'), 'tech_leap_documentos_formalizacion', 'borr3')));
  });

  it('documentos de formalización: un documento nuevo nace en Borrador; no se crea ya aprobado, en revisión ni sin estado', async () => {
    const nuevo = (id: string) => doc(como('tlCom'), 'tech_leap_documentos_formalizacion', id);
    await assertSucceeds(setDoc(nuevo('nace-borrador'), { tipo: 'Cotización', estado: 'Borrador' }));
    await assertFails(setDoc(nuevo('nace-aprobado'), { tipo: 'Cotización', estado: 'Aprobado' }));
    await assertFails(setDoc(nuevo('nace-en-revision'), { tipo: 'Cotización', estado: 'En revisión' }));
    await assertFails(setDoc(nuevo('nace-sin-estado'), { tipo: 'Cotización' }));
    // Quien aprueba tampoco salta la aprobación en el alta: aprueba después, con un update.
    await assertFails(setDoc(doc(como('ceo'), 'tech_leap_documentos_formalizacion', 'nace-aprobado-ceo'), { tipo: 'Cotización', estado: 'Aprobado' }));
    await assertSucceeds(updateDoc(nuevo('nace-borrador'), { estado: 'En revisión' }));
  });

  it('documentos de formalización: el tipo no cambia después del alta, ni siquiera para quien aprueba todo', async () => {
    await sembrar('tech_leap_documentos_formalizacion/tipo', { tipo: 'Contrato', estado: 'En revisión' });
    const ref = (clave: string) => doc(como(clave), 'tech_leap_documentos_formalizacion', 'tipo');
    // Eludir la aprobación cambiando el tipo a uno que quien edita sí aprueba (acceso total, aprobando en el mismo cambio).
    await assertFails(updateDoc(ref('ceo'), { tipo: 'Cotización', estado: 'Aprobado' }));
    // Cambiar solo el tipo tampoco, aunque no sea una aprobación.
    await assertFails(updateDoc(ref('tlSin'), { tipo: 'Otro' }));
    // Dejarlo igual sí es un cambio válido, y los demás campos también.
    await assertSucceeds(updateDoc(ref('tlSin'), { tipo: 'Contrato', nombre: 'Contrato renombrado' }));
  });

  it('Orbit: cada persona lee solo SU conversación, con acceso a cualquiera de las áreas, y nadie escribe desde el cliente', async () => {
    await sembrar('tech_leap_chatbot_mensajes/m1', { usuarioEmail: correo('tlCom'), texto: 'hola' });
    await sembrar('tech_leap_chatbot_mensajes/hubux1', { usuarioEmail: correo('hubux'), texto: 'hola' });
    await sembrar('tech_leap_chatbot_mensajes/fs1', { usuarioEmail: correo('fs'), texto: 'hola' });
    await sembrar('tech_leap_chatbot_mensajes/ia1', { usuarioEmail: correo('ia'), texto: 'hola' });
    await sembrar('tech_leap_chatbot_mensajes/ceo1', { usuarioEmail: correo('ceo'), texto: 'x' });
    // Cada quien lee lo suyo, sea de la área que sea (Orbit ya no es solo de Tech Leap).
    for (const [quien, id] of [['tlCom', 'm1'], ['hubux', 'hubux1'], ['fs', 'fs1'], ['ia', 'ia1'], ['ceo', 'ceo1']] as const) {
      await assertSucceeds(getDoc(doc(como(quien), 'tech_leap_chatbot_mensajes', id)));
    }
    // Nunca la de otra persona, ni siquiera quien supervisa todas las áreas.
    await assertFails(getDoc(doc(como('tlLider'), 'tech_leap_chatbot_mensajes', 'm1')));
    await assertFails(getDoc(doc(como('ceo'), 'tech_leap_chatbot_mensajes', 'm1')));
    await assertFails(getDoc(doc(como('dev'), 'tech_leap_chatbot_mensajes', 'fs1')));
    await assertFails(getDoc(doc(como('fs'), 'tech_leap_chatbot_mensajes', 'hubux1')));
    // Quien no tiene acceso a ninguna área no la lee aunque el mensaje lleve su correo (p. ej. un rol que luego perdió el acceso).
    await sembrar('tech_leap_chatbot_mensajes/ti1', { usuarioEmail: correo('ti'), texto: 'x' });
    await assertFails(getDoc(doc(como('ti'), 'tech_leap_chatbot_mensajes', 'ti1')));
    // Sin sesión o sin documento en allowed_users, nada.
    await assertFails(getDoc(doc(forastero(), 'tech_leap_chatbot_mensajes', 'm1')));
    await assertFails(getDoc(doc(anonimo(), 'tech_leap_chatbot_mensajes', 'm1')));
    // Escribir, ni lo propio.
    await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_chatbot_mensajes', 'm2'), { usuarioEmail: correo('tlCom'), texto: 'x' }));
    await assertFails(setDoc(doc(como('hubux'), 'tech_leap_chatbot_mensajes', 'nuevo'), { usuarioEmail: correo('hubux'), texto: 'x' }));
    await assertFails(deleteDoc(doc(como('hubux'), 'tech_leap_chatbot_mensajes', 'hubux1')));
  });

  it('Actividades y Tareas: cualquiera de Tech Leap y acceso total; no otras áreas', async () => {
    for (const col of ['tech_leap_actividades', 'tech_leap_tareas']) {
      await assertSucceeds(setDoc(doc(como('tlSin'), col, 'a'), { texto: 'x' }));
      await assertSucceeds(setDoc(doc(como('ceo'), col, 'b'), { texto: 'x' }));
      await assertFails(setDoc(doc(como('ia'), col, 'c'), { texto: 'x' }));
    }
  });
  it('historial de Tech Leap (G-02): cualquiera del área lo lee y agrega con su propio correo; un evento nunca se edita ni se borra', async () => {
    const evento = { entidadTipo: 'Oportunidad', entidadId: 'o1', accion: 'Creación', responsable: correo('tlSin'), createdAt: Timestamp.now() };
    await assertSucceeds(setDoc(doc(como('tlSin'), 'tech_leap_historial', 'h1'), evento));
    // El responsable se compara en minúsculas: la sesión puede traer el correo con mayúsculas.
    await assertSucceeds(setDoc(doc(como('tlCom'), 'tech_leap_historial', 'h2'), { ...evento, responsable: 'TlCom@Campuslands.test' }));
    // No puede firmar como otra persona, ni con una entidad fuera de las de Tech Leap, ni con campos que no existen.
    await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_historial', 'h3'), { ...evento, responsable: correo('tlOp') }));
    await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_historial', 'h4'), { ...evento, entidadTipo: 'Tarea' }));
    // G-05: también se registran las postulaciones, las vinculaciones y los documentos (por campo, y los borrados).
    for (const entidadTipo of ['Postulacion', 'Vinculacion', 'Documento']) {
      await assertSucceeds(setDoc(doc(como('tlCom'), 'tech_leap_historial', `n-${entidadTipo}`), { ...evento, entidadTipo, responsable: correo('tlCom'), campo: 'estado', valorAnterior: 'a', valorNuevo: 'b' }));
    }
    await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_historial', 'h5'), { ...evento, editadoPor: 'x' }));
    await assertFails(setDoc(doc(como('ia'), 'tech_leap_historial', 'h6'), evento));
    await assertSucceeds(getDoc(doc(como('tlOp'), 'tech_leap_historial', 'h1')));
    await assertFails(getDoc(doc(como('ia'), 'tech_leap_historial', 'h1')));
    // Un evento escrito no se edita ni se borra, ni siquiera por quien gestiona usuarios.
    await assertFails(updateDoc(doc(como('tlSin'), 'tech_leap_historial', 'h1'), { accion: 'x' }));
    await assertFails(updateDoc(doc(como('ceo'), 'tech_leap_historial', 'h1'), { accion: 'x' }));
    await assertFails(deleteDoc(doc(como('tlSin'), 'tech_leap_historial', 'h1')));
    await assertFails(deleteDoc(doc(como('ceo'), 'tech_leap_historial', 'h1')));
  });
});

describe('Tech Leap — datos sensibles separados (G-01)', () => {
  const ACCESO_TOTAL = ['ceo', 'dev', 'coord'];
  const TECH_LEAP = ['tlSin', 'tlCom', 'tlOp', 'tlFin', 'tlJur', 'tlLider', 'tlAdmin'];
  const OTRAS_AREAS = ['ia', 'fs', 'ti', 'hubux'];
  // Quién puede leer o escribir cada grupo, según §2 de la especificación.
  const COMERCIAL_LIDER = [...ACCESO_TOTAL, 'tlCom', 'tlLider'];
  const VINCULACION = [...ACCESO_TOTAL, 'tlCom', 'tlLider', 'tlFin', 'tlJur'];
  const OPERATIVO = [...ACCESO_TOTAL, 'tlOp', 'tlLider', 'tlAdmin'];
  const FORMALIZACION = [...ACCESO_TOTAL, 'tlCom', 'tlLider', 'tlJur'];
  const SOLO_LIDER_Y_TOTAL = [...ACCESO_TOTAL, 'tlLider'];

  /** Quien no está en `permiten`: el resto de Tech Leap y las otras áreas. */
  const sinPermiso = (permiten: string[]) => [...TECH_LEAP, ...OTRAS_AREAS].filter((clave) => !permiten.includes(clave));

  /** Lectura de un documento: leen quienes están en `permiten`; los demás (y un forastero o un anónimo), no. */
  async function verLectura(coleccion: string, id: string, permiten: string[]) {
    for (const clave of permiten) await assertSucceeds(getDoc(doc(como(clave), coleccion, id)));
    for (const clave of sinPermiso(permiten)) await assertFails(getDoc(doc(como(clave), coleccion, id)));
    await assertFails(getDoc(doc(forastero(), coleccion, id)));
    await assertFails(getDoc(doc(anonimo(), coleccion, id)));
  }

  /** Creación de documentos nuevos: solo quienes están en `permiten`. */
  async function verCreacion(coleccion: string, permiten: string[], datos: Record<string, unknown>) {
    for (const clave of permiten) await assertSucceeds(setDoc(doc(como(clave), coleccion, `nuevo-${clave}`), datos));
    for (const clave of sinPermiso(permiten)) await assertFails(setDoc(doc(como(clave), coleccion, `nuevo-${clave}`), datos));
  }

  /** Edición de un documento existente: solo quienes están en `permiten`. */
  async function verActualizacion(coleccion: string, id: string, permiten: string[], cambio: Record<string, unknown>) {
    await sembrar(`${coleccion}/${id}`, { base: true });
    for (const clave of permiten) await assertSucceeds(updateDoc(doc(como(clave), coleccion, id), cambio));
    for (const clave of sinPermiso(permiten)) await assertFails(updateDoc(doc(como(clave), coleccion, id), cambio));
  }

  /** Borrado de documentos existentes: solo quienes están en `permiten`. */
  async function verBorrado(coleccion: string, permiten: string[]) {
    for (const clave of [...permiten, ...sinPermiso(permiten)]) await sembrar(`${coleccion}/b-${clave}`, { base: true });
    for (const clave of permiten) await assertSucceeds(deleteDoc(doc(como(clave), coleccion, `b-${clave}`)));
    for (const clave of sinPermiso(permiten)) await assertFails(deleteDoc(doc(como(clave), coleccion, `b-${clave}`)));
  }

  describe('lectura', () => {
    it('valor estimado de la oportunidad: Comercial, Líderes y acceso total', async () => {
      await sembrar('tech_leap_oportunidades_valores/o1', { valorEstimado: 100 });
      await verLectura('tech_leap_oportunidades_valores', 'o1', COMERCIAL_LIDER);
    });

    it('salario de la vacante: Comercial, Líderes, Financiera, Jurídica y acceso total', async () => {
      await sembrar('tech_leap_vacantes_salario/v1', { salarioPresupuesto: 5_000_000 });
      await verLectura('tech_leap_vacantes_salario', 'v1', VINCULACION);
    });

    it('valores de la vinculación, facturas y recaudos: los mismos que el salario', async () => {
      await sembrar('tech_leap_vinculaciones_valores/v1', { valorAcordado: 1 });
      await sembrar('tech_leap_facturas/f1', { valor: 1 });
      await sembrar('tech_leap_recaudos/r1', { valor: 1 });
      await verLectura('tech_leap_vinculaciones_valores', 'v1', VINCULACION);
      await verLectura('tech_leap_facturas', 'f1', VINCULACION);
      await verLectura('tech_leap_recaudos', 'r1', VINCULACION);
    });

    it('datos personales del candidato y su índice de cédulas: Operativo, Líderes y acceso total', async () => {
      await sembrar('tech_leap_candidatos_datos/c1', { documento: '123' });
      await sembrar('tech_leap_candidatos_cedulas/123', { candidatoId: 'c1' });
      await verLectura('tech_leap_candidatos_datos', 'c1', OPERATIVO);
      await verLectura('tech_leap_candidatos_cedulas', '123', OPERATIVO);
    });

    it('documentos de formalización: Comercial, Jurídica, Líderes y acceso total', async () => {
      await sembrar('tech_leap_documentos_formalizacion/d1', { tipo: 'Contrato', estado: 'En revisión' });
      await verLectura('tech_leap_documentos_formalizacion', 'd1', FORMALIZACION);
    });

    it('el principal del candidato sigue visible a todo el área, sin datos personales', async () => {
      await sembrar('tech_leap_candidatos/c1', { nombreCompleto: 'Ana' });
      for (const clave of [...TECH_LEAP, ...ACCESO_TOTAL]) await assertSucceeds(getDoc(doc(como(clave), 'tech_leap_candidatos', 'c1')));
    });
  });

  describe('escritura', () => {
    it('valor estimado: Comercial y Líderes crean y editan; borrarlo, solo Líderes', async () => {
      await verCreacion('tech_leap_oportunidades_valores', COMERCIAL_LIDER, { valorEstimado: 1 });
      await verActualizacion('tech_leap_oportunidades_valores', 'o1', COMERCIAL_LIDER, { valorEstimado: 2 });
      await verBorrado('tech_leap_oportunidades_valores', SOLO_LIDER_Y_TOTAL);
    });

    it('salario de la vacante: Comercial y Líderes; borrarlo, solo Líderes', async () => {
      await verCreacion('tech_leap_vacantes_salario', COMERCIAL_LIDER, { salarioPresupuesto: 1 });
      await verActualizacion('tech_leap_vacantes_salario', 'v1', COMERCIAL_LIDER, { salarioPresupuesto: 2 });
      await verBorrado('tech_leap_vacantes_salario', SOLO_LIDER_Y_TOTAL);
    });

    it('valores de la vinculación: Comercial, Líderes y Jurídica; borrarlos, solo Líderes', async () => {
      await verCreacion('tech_leap_vinculaciones_valores', [...ACCESO_TOTAL, 'tlCom', 'tlLider', 'tlJur'], { valorAcordado: 1 });
      await verActualizacion('tech_leap_vinculaciones_valores', 'v1', [...ACCESO_TOTAL, 'tlCom', 'tlLider', 'tlJur'], { valorAcordado: 2 });
      await verBorrado('tech_leap_vinculaciones_valores', SOLO_LIDER_Y_TOTAL);
    });

    it('datos personales del candidato: Operativo y Líderes crean y editan; borrarlos, solo Líderes', async () => {
      await verCreacion('tech_leap_candidatos_datos', OPERATIVO, { documento: '1' });
      await verActualizacion('tech_leap_candidatos_datos', 'c1', OPERATIVO, { telefono: '3001234567' });
      await verBorrado('tech_leap_candidatos_datos', SOLO_LIDER_Y_TOTAL);
    });

    it('datos personales: el documento no cambia después del alta (el índice apunta a él)', async () => {
      await sembrar('tech_leap_candidatos_datos/c-doc', { documento: '555', telefono: '1' });
      await assertSucceeds(updateDoc(doc(como('tlOp'), 'tech_leap_candidatos_datos', 'c-doc'), { telefono: '2' }));
      await assertFails(updateDoc(doc(como('tlOp'), 'tech_leap_candidatos_datos', 'c-doc'), { documento: '999' }));
      await assertFails(updateDoc(doc(como('tlLider'), 'tech_leap_candidatos_datos', 'c-doc'), { documento: '999' }));
    });

    it('índice de cédulas: Operativo y Líderes lo crean; borrarlo, solo Líderes; nadie lo edita', async () => {
      await verCreacion('tech_leap_candidatos_cedulas', OPERATIVO, { candidatoId: 'c1' });
      await verBorrado('tech_leap_candidatos_cedulas', SOLO_LIDER_Y_TOTAL);
      await sembrar('tech_leap_candidatos_cedulas/111', { candidatoId: 'c1' });
      for (const clave of [...ACCESO_TOTAL, 'tlOp', 'tlLider']) {
        await assertFails(updateDoc(doc(como(clave), 'tech_leap_candidatos_cedulas', '111'), { candidatoId: 'c2' }));
      }
    });

    it('documentos de formalización: Comercial, Jurídica y Líderes crean; Operativo y Financiera, no', async () => {
      await verCreacion('tech_leap_documentos_formalizacion', FORMALIZACION, { tipo: 'Otro', estado: 'Borrador' });
    });
  });

  describe('lo que nunca va en el documento principal', () => {
    const DATOS_PERSONALES_CANDIDATO = ['documento', 'email', 'telefono', 'hojaVidaUrl', 'hojaVidaNombre', 'soportes', 'resultadosEvaluacion', 'observaciones'];

    it('un candidato nuevo con datos personales en el principal se rechaza; el principal sin ellos se acepta', async () => {
      await assertSucceeds(setDoc(doc(como('tlOp'), 'tech_leap_candidatos', 'c-ok'), { nombreCompleto: 'Ana', experiencia: '3 años' }));
      for (const campo of DATOS_PERSONALES_CANDIDATO) {
        await assertFails(setDoc(doc(como('tlLider'), 'tech_leap_candidatos', `c-${campo}`), { nombreCompleto: 'Ana', [campo]: 'x' }));
      }
    });

    it('editar un candidato no puede tocar ningún dato personal, pero sí su nombre', async () => {
      await sembrar('tech_leap_candidatos/c1', { nombreCompleto: 'Ana' });
      for (const campo of DATOS_PERSONALES_CANDIDATO) {
        await assertFails(updateDoc(doc(como('tlOp'), 'tech_leap_candidatos', 'c1'), { [campo]: 'x' }));
      }
      await assertSucceeds(updateDoc(doc(como('tlOp'), 'tech_leap_candidatos', 'c1'), { nombreCompleto: 'Ana B' }));
    });

    it('un candidato antiguo que aún lleva el documento se puede editar en otros campos (la migración lo limpia después)', async () => {
      await sembrar('tech_leap_candidatos/legado', { nombreCompleto: 'Luis', documento: '1' });
      await assertSucceeds(updateDoc(doc(como('tlOp'), 'tech_leap_candidatos', 'legado'), { nombreCompleto: 'Luis M' }));
    });

    it('la oportunidad y la vacante no guardan el valor ni el salario', async () => {
      await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_oportunidades', 'o-nueva'), { etapa: 'Identificada', valorEstimado: 5 }));
      await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_vacantes', 'v-nueva'), { titulo: 'X', salarioPresupuesto: 5 }));
      await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_vacantes', 'v-nula'), { titulo: 'X', salarioPresupuesto: null }));
      await sembrar('tech_leap_oportunidades/o1', { etapa: 'Identificada' });
      await sembrar('tech_leap_vacantes/v1', { titulo: 'X' });
      await assertFails(updateDoc(doc(como('ceo'), 'tech_leap_oportunidades', 'o1'), { valorEstimado: 5 }));
      await assertFails(updateDoc(doc(como('tlLider'), 'tech_leap_vacantes', 'v1'), { salarioPresupuesto: 5 }));
    });

    it('la vinculación no guarda condiciones de facturación ni el documento del candidato', async () => {
      const sensibles = ['valorAcordado', 'periodicidadFacturacion', 'fechaInicioFacturacion', 'candidatoDocumento'];
      for (const campo of sensibles) {
        await assertFails(setDoc(doc(como('tlCom'), 'tech_leap_vinculaciones', `n-${campo}`), { estado: 'Pendiente de documentos', [campo]: 'x' }));
      }
      await sembrar('tech_leap_vinculaciones/v1', { estado: 'Pendiente de documentos' });
      for (const campo of sensibles) {
        await assertFails(updateDoc(doc(como('tlLider'), 'tech_leap_vinculaciones', 'v1'), { [campo]: 'x' }));
      }
    });

    it('la postulación no guarda el documento del candidato', async () => {
      await assertSucceeds(setDoc(doc(como('tlOp'), 'tech_leap_postulaciones', 'p1'), { candidatoId: 'c1', estado: 'En entrevista' }));
      await assertFails(setDoc(doc(como('tlOp'), 'tech_leap_postulaciones', 'p2'), { candidatoId: 'c1', candidatoDocumento: '123' }));
      await sembrar('tech_leap_postulaciones/p3', { candidatoId: 'c1', estado: 'Nueva' });
      await assertFails(updateDoc(doc(como('tlLider'), 'tech_leap_postulaciones', 'p3'), { candidatoDocumento: '123' }));
      await assertSucceeds(updateDoc(doc(como('tlLider'), 'tech_leap_postulaciones', 'p3'), { estado: 'Contratada' }));
    });
  });

  describe('índice de cédulas y valores de un documento cerrado', () => {
    it('un documento repetido falla al crearse (de forma atómica) y nunca se sobreescribe', async () => {
      await assertSucceeds(setDoc(doc(como('tlOp'), 'tech_leap_candidatos_cedulas', '123456'), { candidatoId: 'c1' }));
      await assertFails(setDoc(doc(como('tlLider'), 'tech_leap_candidatos_cedulas', '123456'), { candidatoId: 'c2' }));
      await assertFails(updateDoc(doc(como('ceo'), 'tech_leap_candidatos_cedulas', '123456'), { candidatoId: 'c2' }));
      await assertFails(setDoc(doc(como('tlOp'), 'tech_leap_candidatos_cedulas', '999'), { candidatoId: 'c3', documento: '999' }));
    });

    it('el alta usa set con merge (como el lote del cliente): crea el índice nuevo y no pisa uno existente', async () => {
      await assertSucceeds(setDoc(doc(como('tlOp'), 'tech_leap_candidatos_cedulas', '777'), { candidatoId: 'c7' }, { merge: true }));
      await assertFails(setDoc(doc(como('tlLider'), 'tech_leap_candidatos_cedulas', '777'), { candidatoId: 'c8' }, { merge: true }));
    });

    it('la vinculación Vinculado o Finalizado bloquea sus condiciones de facturación en el documento de valores', async () => {
      for (const estado of ['Vinculado', 'Finalizado']) {
        await sembrar(`tech_leap_vinculaciones/${estado}`, { estado });
        await sembrar(`tech_leap_vinculaciones_valores/${estado}`, { valorAcordado: 1 });
        await assertFails(updateDoc(doc(como('tlCom'), 'tech_leap_vinculaciones_valores', estado), { valorAcordado: 2 }));
      }
    });

    it('la oportunidad Perdida también bloquea el valor de su documento de valores', async () => {
      await sembrar('tech_leap_oportunidades/p', { etapa: 'Perdida' });
      await sembrar('tech_leap_oportunidades_valores/p', { valorEstimado: 100 });
      await assertFails(updateDoc(doc(como('tlCom'), 'tech_leap_oportunidades_valores', 'p'), { valorEstimado: 1 }));
    });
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

describe('Red Campus — aliados, contactos, oportunidades, interacciones e historial (Fase 1)', () => {
  const aliado = (extra: Record<string, unknown> = {}) => ({
    nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Pública', responsable: correo('rcGestor'), equipo: [], visiblePara: [correo('rcGestor')], ...extra,
  });
  const dato = (coleccion: string, id: string, extra: Record<string, unknown> = {}) => sembrar(`${coleccion}/${id}`, extra);

  it('aliados: crean el Líder y el acceso total; el Gestor, las direcciones, la Junta, quien no tiene función y otras áreas, no', async () => {
    await assertSucceeds(setDoc(doc(como('rcLider'), 'red_campus_aliados', 'a1'), aliado()));
    await assertSucceeds(setDoc(doc(como('ceo'), 'red_campus_aliados', 'a2'), aliado()));
    for (const clave of ['rcGestor', 'rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'tlLider', 'ia', 'hubux', 'fs']) {
      await assertFails(setDoc(doc(como(clave), 'red_campus_aliados', `x-${clave}`), aliado()));
    }
    await assertFails(setDoc(doc(forastero(), 'red_campus_aliados', 'f'), aliado()));
    await assertFails(setDoc(doc(anonimo(), 'red_campus_aliados', 'g'), aliado()));
  });

  it('aliados: un nombre vacío o muy largo, o un visiblePara que no es lista, se rechazan', async () => {
    await assertFails(setDoc(doc(como('rcLider'), 'red_campus_aliados', 'v1'), aliado({ nombre: '' })));
    await assertFails(setDoc(doc(como('rcLider'), 'red_campus_aliados', 'v2'), aliado({ nombre: 'x'.repeat(201) })));
    await assertFails(setDoc(doc(como('rcLider'), 'red_campus_aliados', 'v3'), aliado({ visiblePara: 'rcgestor' })));
  });

  it('aliados: el Líder lo lee todo; el Gestor solo los suyos (y su consulta debe filtrar por visiblePara)', async () => {
    await dato('red_campus_aliados', 'suyo', aliado());
    await dato('red_campus_aliados', 'ajeno', aliado({ responsable: correo('rcGestor2'), visiblePara: [correo('rcGestor2')] }));
    await assertSucceeds(getDocs(collection(como('rcLider'), 'red_campus_aliados')));
    await assertSucceeds(getDoc(doc(como('rcGestor'), 'red_campus_aliados', 'suyo')));
    await assertFails(getDoc(doc(como('rcGestor'), 'red_campus_aliados', 'ajeno')));
    // Sin filtro, la consulta completa del Gestor se rechaza; con su filtro, solo trae lo suyo.
    await assertFails(getDocs(collection(como('rcGestor'), 'red_campus_aliados')));
    const suyos = await assertSucceeds(getDocs(query(collection(como('rcGestor'), 'red_campus_aliados'), where('visiblePara', 'array-contains', correo('rcGestor')))));
    if (suyos.size !== 1) throw new Error(`El Gestor debía ver 1 aliado y vio ${suyos.size}`);
    // Direcciones, Junta, sin función, otras áreas y forasteros no leen.
    for (const clave of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'tlLider', 'ia']) {
      await assertFails(getDoc(doc(como(clave), 'red_campus_aliados', 'suyo')));
    }
    await assertFails(getDoc(doc(forastero(), 'red_campus_aliados', 'suyo')));
    await assertFails(getDoc(doc(anonimo(), 'red_campus_aliados', 'suyo')));
    await assertSucceeds(getDocs(collection(como('ceo'), 'red_campus_aliados')));
  });

  it('aliados: editar y borrar, solo el Líder y el acceso total', async () => {
    await dato('red_campus_aliados', 'e1', aliado());
    await assertSucceeds(updateDoc(doc(como('rcLider'), 'red_campus_aliados', 'e1'), { sector: 'Educación' }));
    await assertFails(updateDoc(doc(como('rcGestor'), 'red_campus_aliados', 'e1'), { sector: 'Salud' }));
    await assertFails(deleteDoc(doc(como('rcGestor'), 'red_campus_aliados', 'e1')));
    // Borrar sin su evento con motivo en el mismo lote se rechaza (ver «motivo obligatorio»); con él, el Líder borra.
    await assertFails(deleteDoc(doc(como('rcLider'), 'red_campus_aliados', 'e1')));
    await assertSucceeds(eliminarRC('rcLider', 'red_campus_aliados', 'e1', 'Aliado'));
  });

  it('contactos (datos personales): los escribe el Líder; los lee el Líder, el acceso total y el Gestor del aliado; no las direcciones ni la Junta', async () => {
    const contacto = (extra: Record<string, unknown> = {}) => ({ aliadoId: 'a1', nombre: 'Ana Ruiz', correo: 'ana@aliado.org', visiblePara: [correo('rcGestor')], ...extra });
    await assertSucceeds(setDoc(doc(como('rcLider'), 'red_campus_contactos', 'c1'), contacto()));
    await assertFails(setDoc(doc(como('rcGestor'), 'red_campus_contactos', 'c2'), contacto()));
    await assertFails(setDoc(doc(como('rcLider'), 'red_campus_contactos', 'c3'), contacto({ aliadoId: '' })));
    await assertSucceeds(getDoc(doc(como('rcGestor'), 'red_campus_contactos', 'c1')));
    await assertFails(getDoc(doc(como('rcGestor2'), 'red_campus_contactos', 'c1')));
    for (const clave of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(getDoc(doc(como(clave), 'red_campus_contactos', 'c1')));
  });

  it('oportunidades: etapa y estado de cierre deben ser válidos; las crea el Líder y las ve el Gestor del aliado', async () => {
    const op = (extra: Record<string, unknown> = {}) => ({ aliadoId: 'a1', nombre: 'Réplica regional', etapa: 'Identificado', estadoCierre: 'Activa', equipo: [], visiblePara: [correo('rcGestor')], ...extra });
    await assertSucceeds(setDoc(doc(como('rcLider'), 'red_campus_oportunidades', 'o1'), op()));
    await assertFails(setDoc(doc(como('rcLider'), 'red_campus_oportunidades', 'o2'), op({ etapa: 'Ganada' })));
    await assertFails(setDoc(doc(como('rcLider'), 'red_campus_oportunidades', 'o3'), op({ estadoCierre: 'Perdida' })));
    await assertFails(setDoc(doc(como('rcGestor'), 'red_campus_oportunidades', 'o4'), op()));
    for (const [i, etapa] of ['Contactado', 'En negociación', 'Formalizado', 'Finalizado'].entries()) {
      await assertSucceeds(cambioDeEtapaRC('rcLider', { etapa, marca: `2026-11-10T10:00:0${i}.000Z` }));
    }
    // Una etapa que no existe se rechaza aunque traiga su evento.
    await assertFails(cambioDeEtapaRC('rcLider', { etapa: 'Ganada', marca: '2026-11-10T11:00:00.000Z' }));
    await assertFails(updateDoc(doc(como('rcGestor'), 'red_campus_oportunidades', 'o1'), { etapa: 'Contactado' }));
    await assertSucceeds(getDoc(doc(como('rcGestor'), 'red_campus_oportunidades', 'o1')));
    await assertFails(getDoc(doc(como('rcGestor2'), 'red_campus_oportunidades', 'o1')));
  });

  it('interacciones: el Gestor registra las suyas a su nombre y solo en lo que ve; el Líder, todas; borrar, solo el Líder', async () => {
    const inter = (extra: Record<string, unknown> = {}) => ({ aliadoId: 'a1', tipo: 'Reunión', autor: correo('rcGestor'), visiblePara: [correo('rcGestor')], ...extra });
    await assertSucceeds(setDoc(doc(como('rcGestor'), 'red_campus_interacciones', 'i1'), inter()));
    await assertFails(setDoc(doc(como('rcGestor'), 'red_campus_interacciones', 'i2'), inter({ autor: correo('rcLider') })));
    await assertFails(setDoc(doc(como('rcGestor'), 'red_campus_interacciones', 'i3'), inter({ visiblePara: [correo('rcGestor2')] })));
    await assertSucceeds(setDoc(doc(como('rcLider'), 'red_campus_interacciones', 'i4'), inter({ autor: correo('rcLider') })));
    await assertFails(setDoc(doc(como('rcFin'), 'red_campus_interacciones', 'i5'), inter({ autor: correo('rcFin'), visiblePara: [correo('rcFin')] })));
    await assertSucceeds(updateDoc(doc(como('rcGestor'), 'red_campus_interacciones', 'i1'), { resumen: 'Se acordó una segunda reunión' }));
    await assertFails(updateDoc(doc(como('rcGestor'), 'red_campus_interacciones', 'i4'), { resumen: 'x' }));
    await assertFails(deleteDoc(doc(como('rcGestor'), 'red_campus_interacciones', 'i1')));
    await assertSucceeds(eliminarRC('rcLider', 'red_campus_interacciones', 'i1', 'Interaccion'));
  });

  it('historial: solo se agrega; el responsable es quien escribe; ni el acceso total edita ni borra un evento', async () => {
    const evento = (extra: Record<string, unknown> = {}) => ({
      entidadTipo: 'Oportunidad', entidadId: 'o1', aliadoId: 'a1', accion: 'Cambio de etapa', campo: 'etapa', valorAnterior: 'Identificado',
      valorNuevo: 'Contactado', responsable: correo('rcLider'), motivo: 'Primera reunión', visiblePara: [correo('rcGestor')], createdAt: serverTimestamp(), ...extra,
    });
    await assertSucceeds(setDoc(doc(como('rcLider'), 'red_campus_historial', 'h1'), evento()));
    await assertSucceeds(setDoc(doc(como('ceo'), 'red_campus_historial', 'h2'), evento({ responsable: correo('ceo') })));
    await assertFails(setDoc(doc(como('rcLider'), 'red_campus_historial', 'h3'), evento({ responsable: correo('ceo') }))); // a nombre de otro
    await assertFails(setDoc(doc(como('rcLider'), 'red_campus_historial', 'h4'), evento({ inventado: 'x' }))); // campo no previsto
    await assertFails(setDoc(doc(como('rcLider'), 'red_campus_historial', 'h5'), evento({ entidadTipo: 'Otra' })));
    await assertFails(setDoc(doc(como('rcFin'), 'red_campus_historial', 'h6'), evento({ responsable: correo('rcFin') })));
    for (const clave of ['rcLider', 'ceo', 'dev']) {
      await assertFails(updateDoc(doc(como(clave), 'red_campus_historial', 'h1'), { valorNuevo: 'Otro' }));
      await assertFails(deleteDoc(doc(como(clave), 'red_campus_historial', 'h1')));
    }
    await assertSucceeds(getDoc(doc(como('rcGestor'), 'red_campus_historial', 'h1')));
    await assertFails(getDoc(doc(como('rcGestor2'), 'red_campus_historial', 'h1')));
    await assertFails(getDoc(doc(como('rcJunta'), 'red_campus_historial', 'h1')));
  });

  it('función de Red Campus: la asigna el líder del área o quien gestiona usuarios, y «Líder» solo un Líder o el acceso total', async () => {
    const privado = (clave: string) => doc(como(clave), 'allowed_users_privado', correo('rcSin'));
    // La marca de líder de área (rcAdmin) cambia la función de otra persona del área…
    await assertSucceeds(setDoc(privado('rcAdmin'), { email: correo('rcSin'), funcionRedCampus: 'Gestor de proyectos' }, { merge: true }));
    await assertSucceeds(setDoc(privado('rcAdmin'), { email: correo('rcSin'), funcionRedCampus: 'Dirección Financiera' }, { merge: true }));
    // …pero no puede nombrar a nadie Líder (no lo es), ni inventar una función, ni tocar la de otra área.
    await assertFails(setDoc(privado('rcAdmin'), { email: correo('rcSin'), funcionRedCampus: 'Líder' }, { merge: true }));
    await assertFails(setDoc(privado('rcAdmin'), { email: correo('rcSin'), funcionRedCampus: 'Presidente' }, { merge: true }));
    await assertFails(setDoc(privado('rcAdmin'), { email: correo('rcSin'), funcionTechLeap: 'Líderes' }, { merge: true }));
    // El Líder (sin marca de área) y el Gestor corriente no asignan funciones.
    await assertFails(setDoc(privado('rcLider'), { email: correo('rcSin'), funcionRedCampus: 'Junta Directiva' }, { merge: true }));
    await assertFails(setDoc(privado('rcGestor'), { email: correo('rcSin'), funcionRedCampus: 'Junta Directiva' }, { merge: true }));
    // El acceso total sí, incluida la de Líder.
    await assertSucceeds(setDoc(privado('ceo'), { email: correo('rcSin'), funcionRedCampus: 'Líder' }, { merge: true }));
  });

  it('función de Red Campus: nadie se la cambia a sí mismo, el líder de Tech Leap no la toca y no se asigna a quien no es del área', async () => {
    await assertFails(setDoc(doc(como('rcAdmin'), 'allowed_users_privado', correo('rcAdmin')), { email: correo('rcAdmin'), funcionRedCampus: 'Junta Directiva' }, { merge: true }));
    await assertFails(setDoc(doc(como('tlLiderAdmin'), 'allowed_users_privado', correo('rcSin')), { email: correo('rcSin'), funcionRedCampus: 'Gestor de proyectos' }, { merge: true }));
    await assertFails(setDoc(doc(como('rcAdmin'), 'allowed_users_privado', correo('ia')), { email: correo('ia'), funcionRedCampus: 'Gestor de proyectos' }, { merge: true }));
  });

  it('marca de líder de Red Campus: la pone quien gestiona usuarios (a quien tiene el rol), no se crea con ella ni la pone el líder del área', async () => {
    await assertSucceeds(updateDoc(doc(como('ceo'), 'allowed_users', correo('rcSin')), { adminUsuariosRedCampus: true }));
    await assertFails(updateDoc(doc(como('ceo'), 'allowed_users', correo('ia')), { adminUsuariosRedCampus: true }));
    await assertFails(updateDoc(doc(como('rcAdmin'), 'allowed_users', correo('rcGestor')), { adminUsuariosRedCampus: true }));
    await assertFails(setDoc(doc(como('ceo'), 'allowed_users', 'nuevo@campuslands.test'), { email: 'nuevo@campuslands.test', nombre: 'N', roles: ['red-campus'], isCotizador: false, adminUsuariosRedCampus: true }));
  });

  it('funciones privadas: las leen quienes tienen el rol red-campus o gestionan usuarios; otras áreas no', async () => {
    await assertSucceeds(getDoc(doc(como('rcGestor'), 'allowed_users_privado', correo('rcLider'))));
    await assertSucceeds(getDoc(doc(como('ceo'), 'allowed_users_privado', correo('rcLider'))));
    await assertFails(getDoc(doc(como('ia'), 'allowed_users_privado', correo('rcLider'))));
  });
});

describe('Red Campus — motivo obligatorio comprobado por las reglas', () => {
  const op = (extra: Record<string, unknown> = {}) => ({
    aliadoId: 'a1', nombre: 'Réplica regional', etapa: 'Identificado', estadoCierre: 'Activa', responsable: correo('rcLider'), equipo: [],
    visiblePara: [correo('rcLider')], updatedAt: '2026-11-01T00:00:00.000Z', ...extra,
  });
  const al = (extra: Record<string, unknown> = {}) => ({
    nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Pública', responsable: correo('rcLider'), equipo: [], visiblePara: [correo('rcLider')], updatedAt: '2026-11-01T00:00:00.000Z', ...extra,
  });
  const ref = (db: Firestore, coleccion: string, id: string) => doc(db, coleccion, id);

  beforeEach(async () => {
    await sembrar('red_campus_oportunidades/o1', op());
    await sembrar('red_campus_aliados/a1', al());
  });

  describe('cambiar la etapa', () => {
    it('solo se acepta con su evento de historial en el mismo lote', async () => {
      await assertSucceeds(cambioDeEtapaRC('rcLider'));
      // El evento quedó escrito con el id que calculan el CRM y las reglas.
      await assertSucceeds(getDoc(doc(como('rcLider'), 'red_campus_historial', `o1__etapa__${MARCA_RC}`)));
    });

    it('sin evento se rechaza, también sin la marca updatedAt', async () => {
      await assertFails(cambioDeEtapaRC('rcLider', { evento: null }));
      await assertFails(updateDoc(doc(como('rcLider'), 'red_campus_oportunidades', 'o1'), { etapa: 'Contactado' }));
      await assertFails(updateDoc(doc(como('rcLider'), 'red_campus_oportunidades', 'o1'), { etapa: 'Contactado', updatedAt: '2026-11-10T09:00:00.000Z' }));
    });

    it('con un motivo vacío, de solo espacios o de menos de 3 caracteres se rechaza; con 3 se acepta', async () => {
      for (const motivo of ['', '   ', 'ok']) await assertFails(cambioDeEtapaRC('rcLider', { evento: { motivo } }));
      await assertSucceeds(cambioDeEtapaRC('rcLider', { evento: { motivo: 'Sí.' } }));
    });

    it('un evento que no corresponde (otro campo, otra entidad, otro tipo, otra etapa, otro id) no sirve', async () => {
      await assertFails(cambioDeEtapaRC('rcLider', { evento: { campo: 'estadoCierre' } }));
      await assertFails(cambioDeEtapaRC('rcLider', { evento: { entidadId: 'o2' } }));
      await assertFails(cambioDeEtapaRC('rcLider', { evento: { entidadTipo: 'Aliado' } }));
      await assertFails(cambioDeEtapaRC('rcLider', { evento: { valorNuevo: 'Finalizado' } }));
      await assertFails(cambioDeEtapaRC('rcLider', { idEvento: 'un-id-cualquiera' }));
      await assertFails(cambioDeEtapaRC('rcLider', { idEvento: `o1__etapa__${MARCA_RC}x` }));
    });

    it('un evento que ya existía no se puede reutilizar: debe nacer en este lote', async () => {
      await sembrar(`red_campus_historial/o1__etapa__${MARCA_RC}`, {
        entidadTipo: 'Oportunidad', entidadId: 'o1', aliadoId: 'a1', accion: 'Cambio de etapa', campo: 'etapa', valorNuevo: 'Contactado', responsable: correo('rcLider'),
        motivo: 'Motivo viejo', visiblePara: [], createdAt: Timestamp.now(),
      });
      await assertFails(cambioDeEtapaRC('rcLider', { evento: null }));
      await assertFails(cambioDeEtapaRC('rcLider'));
    });

    it('el acceso total también lo cumple; el Gestor y los demás no cambian la etapa ni con su evento', async () => {
      await assertFails(cambioDeEtapaRC('ceo', { evento: null }));
      await assertSucceeds(cambioDeEtapaRC('ceo'));
      await assertSucceeds(cambioDeEtapaRC('dev', { etapa: 'En negociación', marca: '2026-11-10T12:00:00.000Z' }));
      for (const quien of ['rcGestor', 'rcFin', 'rcSin', 'ia']) {
        await assertFails(cambioDeEtapaRC(quien, { etapa: 'Finalizado', marca: '2026-11-10T13:00:00.000Z' }));
      }
    });
  });

  describe('pausar, rechazar, cancelar o reabrir', () => {
    const cierre = (quien: string, estadoCierre: string, o: { evento?: Record<string, unknown> | null; marca?: string } = {}) => {
      const marca = o.marca ?? MARCA_RC;
      return lote(quien, (b, db) => {
        b.update(ref(db, 'red_campus_oportunidades', 'o1'), { estadoCierre, motivoCierre: 'Sin presupuesto', updatedAt: marca });
        if (o.evento !== null) {
          b.set(ref(db, 'red_campus_historial', `o1__estadoCierre__${marca}`), eventoRC(quien, 'Oportunidad', 'o1', { accion: 'Pausa', campo: 'estadoCierre', valorAnterior: 'Activa', valorNuevo: estadoCierre, ...(o.evento ?? {}) }));
        }
      });
    };

    it('exigen su evento con motivo', async () => {
      await assertFails(cierre('rcLider', 'Pausada', { evento: null }));
      await assertFails(cierre('rcLider', 'Pausada', { evento: { motivo: 'no' } }));
      await assertFails(cierre('rcLider', 'Pausada', { evento: { campo: 'etapa' } }));
      await assertFails(cierre('rcLider', 'Pausada', { evento: { valorNuevo: 'Cancelada' } }));
      await assertFails(updateDoc(doc(como('rcLider'), 'red_campus_oportunidades', 'o1'), { estadoCierre: 'Pausada', motivoCierre: 'x' }));
      await assertSucceeds(cierre('rcLider', 'Pausada'));
      await assertSucceeds(cierre('rcLider', 'Activa', { marca: '2026-11-10T11:00:00.000Z' }));
    });
  });

  describe('reasignar (responsable o equipo)', () => {
    const reasignarOp = (quien: string, cambios: Record<string, unknown>, eventos: string[], o: { motivo?: string } = {}) =>
      lote(quien, (b, db) => {
        b.update(ref(db, 'red_campus_oportunidades', 'o1'), { ...cambios, updatedAt: MARCA_RC });
        for (const campo of eventos) {
          b.set(ref(db, 'red_campus_historial', `o1__${campo}__${MARCA_RC}`), eventoRC(quien, 'Oportunidad', 'o1', {
            accion: 'Edición de datos', campo, valorAnterior: 'antes', valorNuevo: campo === 'responsable' ? String(cambios.responsable) : 'después', motivo: o.motivo ?? 'Cambio de cargo',
          }));
        }
      });

    it('cada campo que cambia lleva su evento con motivo', async () => {
      const dosCambios = { responsable: correo('rcGestor'), equipo: [correo('rcGestor2')], visiblePara: [correo('rcGestor'), correo('rcGestor2')] };
      await assertFails(reasignarOp('rcLider', dosCambios, []));
      await assertFails(reasignarOp('rcLider', dosCambios, ['responsable']));
      await assertFails(reasignarOp('rcLider', dosCambios, ['equipo']));
      await assertFails(reasignarOp('rcLider', dosCambios, ['responsable', 'equipo'], { motivo: 'a' }));
      await assertSucceeds(reasignarOp('rcLider', dosCambios, ['responsable', 'equipo']));
    });

    it('cambiar solo el equipo pide solo el evento del equipo', async () => {
      await assertSucceeds(reasignarOp('rcLider', { equipo: [correo('rcGestor')], visiblePara: [correo('rcLider'), correo('rcGestor')] }, ['equipo']));
    });

    it('el valor del responsable en el evento debe ser el nuevo', async () => {
      await assertFails(lote('rcLider', (b, db) => {
        b.update(ref(db, 'red_campus_oportunidades', 'o1'), { responsable: correo('rcGestor'), updatedAt: MARCA_RC });
        b.set(ref(db, 'red_campus_historial', `o1__responsable__${MARCA_RC}`), eventoRC('rcLider', 'Oportunidad', 'o1', { accion: 'Edición de datos', campo: 'responsable', valorNuevo: correo('rcGestor2') }));
      }));
    });
  });

  describe('editar sin reasignar ni cambiar de etapa', () => {
    it('no pide motivo: nombre, descripción o fechas se guardan como siempre', async () => {
      await assertSucceeds(updateDoc(doc(como('rcLider'), 'red_campus_oportunidades', 'o1'), { nombre: 'Otro nombre', descripcion: 'Nueva', updatedAt: MARCA_RC }));
      await assertSucceeds(updateDoc(doc(como('ceo'), 'red_campus_oportunidades', 'o1'), { fechaEnvioPropuesta: '2026-11-12', aprobacionesVerificadas: true }));
      await assertSucceeds(updateDoc(doc(como('rcLider'), 'red_campus_aliados', 'a1'), { sector: 'Educación', updatedAt: MARCA_RC }));
    });
  });

  describe('aliados: reasignar', () => {
    const reasignarAliado = (cambios: Record<string, unknown>, eventos: string[], motivo = 'Cambio de cargo') =>
      lote('rcLider', (b, db) => {
        b.update(ref(db, 'red_campus_aliados', 'a1'), { ...cambios, updatedAt: MARCA_RC });
        for (const campo of eventos) {
          b.set(ref(db, 'red_campus_historial', `a1__${campo}__${MARCA_RC}`), eventoRC('rcLider', 'Aliado', 'a1', {
            accion: 'Edición de datos', campo, valorAnterior: 'antes', valorNuevo: campo === 'responsable' ? String(cambios.responsable) : 'después', motivo,
          }));
        }
      });

    it('responsable y equipo exigen su evento con motivo', async () => {
      const cambios = { responsable: correo('rcGestor'), equipo: [correo('rcGestor2')], visiblePara: [correo('rcGestor'), correo('rcGestor2')] };
      await assertFails(reasignarAliado(cambios, []));
      await assertFails(reasignarAliado(cambios, ['responsable']));
      await assertFails(reasignarAliado(cambios, ['responsable', 'equipo'], 'no'));
      await assertSucceeds(reasignarAliado(cambios, ['responsable', 'equipo']));
    });

    it('la propagación de visibilidad a contactos e interacciones del mismo lote no pide más', async () => {
      await sembrar('red_campus_contactos/c1', { aliadoId: 'a1', nombre: 'Ana', visiblePara: [correo('rcLider')] });
      await sembrar('red_campus_interacciones/i1', { aliadoId: 'a1', tipo: 'Reunión', autor: correo('rcLider'), visiblePara: [correo('rcLider')] });
      const nueva = [correo('rcLider'), correo('rcGestor')];
      await assertSucceeds(lote('rcLider', (b, db) => {
        b.update(ref(db, 'red_campus_aliados', 'a1'), { equipo: [correo('rcGestor')], visiblePara: nueva, updatedAt: MARCA_RC });
        b.set(ref(db, 'red_campus_historial', `a1__equipo__${MARCA_RC}`), eventoRC('rcLider', 'Aliado', 'a1', { accion: 'Edición de datos', campo: 'equipo', valorNuevo: correo('rcGestor') }));
        b.update(ref(db, 'red_campus_contactos', 'c1'), { visiblePara: nueva });
        b.update(ref(db, 'red_campus_interacciones', 'i1'), { visiblePara: nueva });
      }));
    });
  });

  describe('eliminar', () => {
    const casos: [string, string, string][] = [
      ['red_campus_aliados', 'a9', 'Aliado'],
      ['red_campus_contactos', 'c9', 'Contacto'],
      ['red_campus_oportunidades', 'o9', 'Oportunidad'],
      ['red_campus_interacciones', 'i9', 'Interaccion'],
    ];

    beforeEach(async () => {
      await sembrar('red_campus_aliados/a9', al());
      await sembrar('red_campus_contactos/c9', { aliadoId: 'a1', nombre: 'Ana', visiblePara: [correo('rcLider')] });
      await sembrar('red_campus_oportunidades/o9', op());
      await sembrar('red_campus_interacciones/i9', { aliadoId: 'a1', tipo: 'Reunión', autor: correo('rcLider'), visiblePara: [correo('rcLider')] });
    });

    it('sin su evento «Eliminación» con motivo en el mismo lote no se borra nada', async () => {
      for (const [coleccion, id, tipo] of casos) {
        await assertFails(deleteDoc(doc(como('rcLider'), coleccion, id)));
        await assertFails(eliminarRC('rcLider', coleccion, id, tipo, { evento: null }));
        await assertFails(eliminarRC('ceo', coleccion, id, tipo, { evento: null }));
      }
    });

    it('un motivo corto, otra acción, otro tipo, otra entidad o un id distinto no sirven', async () => {
      for (const [coleccion, id, tipo] of casos) {
        await assertFails(eliminarRC('rcLider', coleccion, id, tipo, { evento: { motivo: 'no' } }));
        await assertFails(eliminarRC('rcLider', coleccion, id, tipo, { evento: { accion: 'Edición de datos' } }));
        await assertFails(eliminarRC('rcLider', coleccion, id, tipo, { evento: { entidadTipo: tipo === 'Aliado' ? 'Contacto' : 'Aliado' } }));
        await assertFails(eliminarRC('rcLider', coleccion, id, tipo, { evento: { entidadId: 'otro' } }));
        await assertFails(eliminarRC('rcLider', coleccion, id, tipo, { idEvento: `${id}__eliminar` }));
      }
    });

    it('con su evento, el Líder y el acceso total borran; el Gestor y los demás no, ni con evento', async () => {
      for (const [coleccion, id, tipo] of casos) {
        for (const quien of ['rcGestor', 'rcFin', 'rcSin', 'ia']) await assertFails(eliminarRC(quien, coleccion, id, tipo));
      }
      await assertSucceeds(eliminarRC('rcLider', 'red_campus_aliados', 'a9', 'Aliado'));
      await assertSucceeds(eliminarRC('ceo', 'red_campus_contactos', 'c9', 'Contacto'));
      await assertSucceeds(eliminarRC('dev', 'red_campus_oportunidades', 'o9', 'Oportunidad'));
      await assertSucceeds(eliminarRC('rcLider', 'red_campus_interacciones', 'i9', 'Interaccion'));
      for (const [, id] of casos) await assertSucceeds(getDoc(doc(como('rcLider'), 'red_campus_historial', `${id}__eliminacion`)));
    });
  });
});

describe('Red Campus — compromisos (Fase 2)', () => {
  const compromiso = (extra: Record<string, unknown> = {}) => ({
    aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', descripcion: 'Enviar la propuesta ajustada', origen: 'Reunión', responsable: correo('rcGestor'),
    fechaLimite: '2026-12-01', estado: 'Pendiente', visiblePara: [correo('rcGestor'), correo('rcLider')], creadoPor: correo('rcLider'), updatedAt: '2026-11-01T00:00:00.000Z', ...extra,
  });
  // `como` devuelve el cliente de compatibilidad: el SDK modular lo acepta en ejecución, pero no en los tipos.
  const ref = (db: unknown, id: string) => doc(db as Firestore, 'red_campus_compromisos', id);

  beforeEach(async () => {
    await sembrar('red_campus_aliados/a1', { nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Pública', responsable: correo('rcLider'), equipo: [correo('rcGestor')], visiblePara: [correo('rcLider'), correo('rcGestor')] });
    await sembrar('red_campus_compromisos/k1', compromiso());
    await sembrar('red_campus_compromisos/k2', compromiso({ responsable: correo('rcGestor2'), visiblePara: [correo('rcGestor2'), correo('rcLider')] }));
  });

  /** Un cambio de estado como el del CRM: el compromiso y su evento con el id que esperan las reglas. */
  const cambioDeEstado = (quien: string, id: string, estado: string, o: { evento?: Record<string, unknown> | null; marca?: string } = {}) => {
    const marca = o.marca ?? MARCA_RC;
    return lote(quien, (b, db) => {
      b.update(ref(db, id), { estado, motivoCierre: 'Se cumplió', fechaCumplimiento: estado === 'Cumplido' ? '2026-11-10' : '', updatedAt: marca });
      if (o.evento !== null) {
        b.set(doc(db, 'red_campus_historial', `${id}__estado__${marca}`), eventoRC(quien, 'Compromiso', id, { accion: 'Cumplimiento', campo: 'estado', valorAnterior: 'Pendiente', valorNuevo: estado, ...(o.evento ?? {}) }));
      }
    });
  };

  describe('crear', () => {
    it('el Líder y el acceso total crean; el Gestor, solo de lo que ve y a su nombre', async () => {
      await assertSucceeds(setDoc(ref(como('rcLider'), 'n1'), compromiso()));
      await assertSucceeds(setDoc(ref(como('ceo'), 'n2'), compromiso()));
      await assertSucceeds(setDoc(ref(como('rcGestor'), 'n3'), compromiso({ creadoPor: correo('rcGestor') })));
      // De lo que no ve, o a nombre de otro, no.
      await assertFails(setDoc(ref(como('rcGestor'), 'n4'), compromiso({ creadoPor: correo('rcGestor'), visiblePara: [correo('rcGestor2')] })));
      await assertFails(setDoc(ref(como('rcGestor'), 'n5'), compromiso({ creadoPor: correo('rcLider') })));
    });

    it('las direcciones, la Junta, quien no tiene función y otras áreas no crean', async () => {
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia', 'tlLider']) {
        await assertFails(setDoc(ref(como(quien), `x-${quien}`), compromiso({ creadoPor: correo(quien), visiblePara: [correo(quien)] })));
      }
      await assertFails(setDoc(ref(forastero(), 'f'), compromiso()));
      await assertFails(setDoc(ref(anonimo(), 'g'), compromiso()));
    });

    it('nace Pendiente y con datos válidos: estado, origen, fecha, descripción, responsable y aliado', async () => {
      const lider = como('rcLider');
      await assertFails(setDoc(ref(lider, 'v1'), compromiso({ estado: 'Cumplido' })));
      await assertFails(setDoc(ref(lider, 'v2'), compromiso({ estado: 'Inventado' })));
      await assertFails(setDoc(ref(lider, 'v3'), compromiso({ origen: 'Rumor' })));
      for (const fechaLimite of ['2026-1-1', '01/12/2026', '', 20261201]) await assertFails(setDoc(ref(lider, 'v4'), compromiso({ fechaLimite })));
      await assertFails(setDoc(ref(lider, 'v5'), compromiso({ descripcion: '' })));
      await assertFails(setDoc(ref(lider, 'v6'), compromiso({ descripcion: 'x'.repeat(501) })));
      await assertFails(setDoc(ref(lider, 'v7'), compromiso({ responsable: '' })));
      await assertFails(setDoc(ref(lider, 'v8'), compromiso({ aliadoId: '' })));
      await assertFails(setDoc(ref(lider, 'v9'), compromiso({ visiblePara: 'rcgestor' })));
      for (const origen of ['Reunión', 'Convenio', 'Otro']) await assertSucceeds(setDoc(ref(lider, `o-${origen}`), compromiso({ origen })));
    });
  });

  describe('leer', () => {
    it('el Líder y el acceso total leen todo; el Gestor solo lo suyo (y su consulta debe filtrar); las demás funciones no', async () => {
      await assertSucceeds(getDocs(collection(como('rcLider'), 'red_campus_compromisos')));
      await assertSucceeds(getDocs(collection(como('ceo'), 'red_campus_compromisos')));
      await assertSucceeds(getDoc(ref(como('rcGestor'), 'k1')));
      await assertFails(getDoc(ref(como('rcGestor'), 'k2')));
      await assertFails(getDocs(collection(como('rcGestor'), 'red_campus_compromisos')));
      const suyos = await assertSucceeds(getDocs(query(collection(como('rcGestor'), 'red_campus_compromisos'), where('visiblePara', 'array-contains', correo('rcGestor')))));
      if (suyos.size !== 1) throw new Error(`El Gestor debía ver 1 compromiso y vio ${suyos.size}`);
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(getDoc(ref(como(quien), 'k1')));
    });
  });

  describe('cumplir, cancelar y reabrir', () => {
    it('solo se acepta con su evento de historial con motivo en el mismo lote (Líder, Gestor de lo suyo y acceso total)', async () => {
      await assertSucceeds(cambioDeEstado('rcLider', 'k1', 'Cumplido'));
      await assertSucceeds(getDoc(doc(como('rcLider'), 'red_campus_historial', `k1__estado__${MARCA_RC}`)));
      await assertSucceeds(cambioDeEstado('rcGestor', 'k1', 'Cancelado', { marca: '2026-11-11T10:00:00.000Z' }));
      await assertSucceeds(cambioDeEstado('ceo', 'k1', 'Pendiente', { marca: '2026-11-12T10:00:00.000Z' }));
    });

    it('sin evento, con motivo corto, con otro campo, otro valor, otro tipo u otro id se rechaza', async () => {
      await assertFails(cambioDeEstado('rcLider', 'k1', 'Cumplido', { evento: null }));
      await assertFails(updateDoc(ref(como('rcLider'), 'k1'), { estado: 'Cumplido' }));
      await assertFails(updateDoc(ref(como('rcGestor'), 'k1'), { estado: 'Cumplido', updatedAt: MARCA_RC }));
      for (const motivo of ['', '  ', 'no']) await assertFails(cambioDeEstado('rcLider', 'k1', 'Cumplido', { evento: { motivo } }));
      await assertFails(cambioDeEstado('rcLider', 'k1', 'Cumplido', { evento: { campo: 'fechaLimite' } }));
      await assertFails(cambioDeEstado('rcLider', 'k1', 'Cumplido', { evento: { valorNuevo: 'Cancelado' } }));
      await assertFails(cambioDeEstado('rcLider', 'k1', 'Cumplido', { evento: { entidadTipo: 'Oportunidad' } }));
      await assertFails(cambioDeEstado('rcLider', 'k1', 'Cumplido', { evento: { entidadId: 'k2' } }));
      await assertFails(cambioDeEstado('rcLider', 'k1', 'Inventado'));
    });

    it('el Gestor no cambia el estado de lo que no ve; las demás funciones, de nada', async () => {
      await assertFails(cambioDeEstado('rcGestor', 'k2', 'Cumplido'));
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(cambioDeEstado(quien, 'k1', 'Cumplido'));
    });
  });

  describe('posponer la fecha límite', () => {
    const posponer = (quien: string, o: { evento?: Record<string, unknown> | null } = {}) =>
      lote(quien, (b, db) => {
        b.update(ref(db, 'k1'), { fechaLimite: '2026-12-15', updatedAt: MARCA_RC });
        if (o.evento !== null) {
          b.set(doc(db, 'red_campus_historial', `k1__fechaLimite__${MARCA_RC}`), eventoRC(quien, 'Compromiso', 'k1', { accion: 'Edición de datos', campo: 'fechaLimite', valorAnterior: '2026-12-01', valorNuevo: '2026-12-15', ...(o.evento ?? {}) }));
        }
      });

    it('exige su evento con motivo: sin él una fecha no se corre en silencio, ni por el Líder ni por el Gestor', async () => {
      await assertFails(posponer('rcLider', { evento: null }));
      await assertFails(posponer('rcGestor', { evento: null }));
      await assertFails(posponer('rcLider', { evento: { motivo: 'ya' } }));
      await assertFails(posponer('rcLider', { evento: { valorNuevo: '2026-12-30' } }));
      await assertSucceeds(posponer('rcGestor'));
    });
  });

  describe('reasignar', () => {
    const reasignar = (quien: string, o: { evento?: Record<string, unknown> | null; extra?: Record<string, unknown> } = {}) =>
      lote(quien, (b, db) => {
        b.update(ref(db, 'k1'), { responsable: correo('rcGestor2'), visiblePara: [correo('rcGestor2'), correo('rcLider'), correo('rcGestor')], updatedAt: MARCA_RC, ...(o.extra ?? {}) });
        if (o.evento !== null) {
          b.set(doc(db, 'red_campus_historial', `k1__responsable__${MARCA_RC}`), eventoRC(quien, 'Compromiso', 'k1', { accion: 'Edición de datos', campo: 'responsable', valorAnterior: correo('rcGestor'), valorNuevo: correo('rcGestor2'), ...(o.evento ?? {}) }));
        }
      });

    it('lo hace el Líder o el acceso total con su evento y motivo; sin evento no', async () => {
      await assertFails(reasignar('rcLider', { evento: null }));
      await assertFails(reasignar('rcLider', { evento: { motivo: 'x' } }));
      await assertFails(reasignar('rcLider', { evento: { valorNuevo: correo('rcLider') } }));
      await assertSucceeds(reasignar('rcLider'));
    });

    it('el Gestor no reasigna aunque traiga su evento, ni cambia a quién lo ve ni el aliado', async () => {
      await assertFails(reasignar('rcGestor'));
      await assertFails(updateDoc(ref(como('rcGestor'), 'k1'), { visiblePara: [correo('rcGestor')], updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 'k1'), { aliadoId: 'otro', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 'k1'), { creadoPor: correo('rcGestor'), updatedAt: MARCA_RC }));
    });

    it('la propagación desde el aliado (solo cambia a quién lo ve) no pide motivo', async () => {
      await assertSucceeds(updateDoc(ref(como('rcLider'), 'k1'), { visiblePara: [correo('rcGestor'), correo('rcLider'), correo('rcGestor2')] }));
    });
  });

  describe('editar sin cambiar estado, fecha ni responsable', () => {
    it('la descripción, el origen y la oportunidad se editan sin motivo: el Líder en todo, el Gestor en lo suyo', async () => {
      await assertSucceeds(updateDoc(ref(como('rcLider'), 'k1'), { descripcion: 'Enviar la propuesta final', updatedAt: MARCA_RC }));
      await assertSucceeds(updateDoc(ref(como('rcGestor'), 'k1'), { origen: 'Convenio', oportunidadId: 'o1', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 'k2'), { descripcion: 'No es mío', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 'k1'), { descripcion: '', updatedAt: MARCA_RC }));
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(updateDoc(ref(como(quien), 'k1'), { descripcion: 'No debería', updatedAt: MARCA_RC }));
    });
  });

  describe('eliminar', () => {
    it('solo el Líder y el acceso total, con su evento «Eliminación» y motivo en el mismo lote', async () => {
      await assertFails(deleteDoc(ref(como('rcLider'), 'k1')));
      await assertFails(eliminarRC('rcLider', 'red_campus_compromisos', 'k1', 'Compromiso', { evento: null }));
      await assertFails(eliminarRC('rcLider', 'red_campus_compromisos', 'k1', 'Compromiso', { evento: { motivo: 'no' } }));
      await assertFails(eliminarRC('rcLider', 'red_campus_compromisos', 'k1', 'Compromiso', { evento: { entidadTipo: 'Aliado' } }));
      for (const quien of ['rcGestor', 'rcFin', 'rcSin', 'ia']) await assertFails(eliminarRC(quien, 'red_campus_compromisos', 'k1', 'Compromiso'));
      await assertSucceeds(eliminarRC('rcLider', 'red_campus_compromisos', 'k1', 'Compromiso'));
      await assertSucceeds(eliminarRC('ceo', 'red_campus_compromisos', 'k2', 'Compromiso'));
    });
  });
});

describe('Red Campus — proyectos y convenios (Fase 2)', () => {
  const proyecto = (extra: Record<string, unknown> = {}) => ({
    aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', tipo: 'Convenio', estado: 'En ejecución', avance: 20,
    vigenciaInicio: '2026-01-01', vigenciaFin: '2026-12-31', pais: 'Colombia', responsable: correo('rcGestor'), equipo: [correo('rcGestor2')],
    visiblePara: [correo('rcGestor'), correo('rcGestor2')], creadoPor: correo('rcLider'), updatedAt: '2026-11-01T00:00:00.000Z', ...extra,
  });
  // `como` devuelve el cliente de compatibilidad: el SDK modular lo acepta en ejecución, pero no en los tipos.
  const ref = (db: unknown, id: string) => doc(db as Firestore, 'red_campus_proyectos', id);

  beforeEach(async () => {
    await sembrar('red_campus_proyectos/p1', proyecto());
    await sembrar('red_campus_proyectos/p2', proyecto({ responsable: correo('rcGestor2'), equipo: [], visiblePara: [correo('rcGestor2')] }));
  });

  /** Un cambio con su evento (o sin él) en el mismo lote: `campos` son los campos del proyecto que cambian y que exigen motivo. */
  const cambio = (quien: string, id: string, campos: Record<string, unknown>, o: { eventos?: string[]; motivo?: string; marca?: string } = {}) => {
    const marca = o.marca ?? MARCA_RC;
    const eventos = o.eventos ?? Object.keys(campos).filter((c) => ['estado', 'responsable', 'equipo', 'vigenciaInicio', 'vigenciaFin'].includes(c));
    return lote(quien, (b, db) => {
      b.update(ref(db, id), { ...campos, updatedAt: marca });
      for (const campo of eventos) {
        const nuevo = campos[campo];
        b.set(doc(db, 'red_campus_historial', `${id}__${campo}__${marca}`), eventoRC(quien, 'Proyecto', id, {
          accion: 'Edición de datos', campo, valorAnterior: 'antes', valorNuevo: Array.isArray(nuevo) ? 'después' : String(nuevo), motivo: o.motivo ?? 'Acordado con el aliado',
        }));
      }
    });
  };

  describe('crear', () => {
    it('el Líder y el acceso total crean; el Gestor, solo de lo que ve y a su nombre', async () => {
      await assertSucceeds(setDoc(ref(como('rcLider'), 'n1'), proyecto({ estado: 'En revisión' })));
      await assertSucceeds(setDoc(ref(como('ceo'), 'n2'), proyecto()));
      await assertSucceeds(setDoc(ref(como('rcGestor'), 'n3'), proyecto({ creadoPor: correo('rcGestor') })));
      await assertFails(setDoc(ref(como('rcGestor'), 'n4'), proyecto({ creadoPor: correo('rcGestor'), visiblePara: [correo('rcGestor2')] })));
      await assertFails(setDoc(ref(como('rcGestor'), 'n5'), proyecto({ creadoPor: correo('rcLider') })));
    });

    it('las direcciones, la Junta, quien no tiene función y otras áreas no crean', async () => {
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia', 'tlLider']) {
        await assertFails(setDoc(ref(como(quien), `x-${quien}`), proyecto({ creadoPor: correo(quien), visiblePara: [correo(quien)] })));
      }
      await assertFails(setDoc(ref(forastero(), 'f'), proyecto()));
      await assertFails(setDoc(ref(anonimo(), 'g'), proyecto()));
    });

    it('nace en revisión o en ejecución y con datos válidos: tipo, avance, vigencia, nombre y responsable', async () => {
      const lider = como('rcLider');
      for (const estado of ['Suspendido', 'Finalizado', 'Cancelado', 'Inventado']) await assertFails(setDoc(ref(lider, `e-${estado}`), proyecto({ estado })));
      await assertFails(setDoc(ref(lider, 'v1'), proyecto({ tipo: 'Otro' })));
      for (const avance of [-1, 101, 50.5, '50', null]) await assertFails(setDoc(ref(lider, 'v2'), proyecto({ avance })));
      for (const vigenciaFin of ['2026-1-1', '31/12/2026', '', 20261231]) await assertFails(setDoc(ref(lider, 'v3'), proyecto({ vigenciaFin })));
      await assertFails(setDoc(ref(lider, 'v4'), proyecto({ vigenciaInicio: '2026-06-01', vigenciaFin: '2026-05-31' })));
      await assertFails(setDoc(ref(lider, 'v5'), proyecto({ nombre: '' })));
      await assertFails(setDoc(ref(lider, 'v6'), proyecto({ nombre: 'x'.repeat(201) })));
      await assertFails(setDoc(ref(lider, 'v7'), proyecto({ responsable: '' })));
      await assertFails(setDoc(ref(lider, 'v8'), proyecto({ aliadoId: '' })));
      await assertFails(setDoc(ref(lider, 'v9'), proyecto({ visiblePara: 'rcgestor' })));
      // La vigencia es opcional; el avance 0 y 100 son válidos.
      const sinVigencia = Object.fromEntries(Object.entries(proyecto({ avance: 0 })).filter(([campo]) => !campo.startsWith('vigencia')));
      await assertSucceeds(setDoc(ref(lider, 'ok1'), sinVigencia));
      await assertSucceeds(setDoc(ref(lider, 'ok2'), proyecto({ avance: 100 })));
      await assertSucceeds(setDoc(ref(lider, 'ok3'), proyecto({ vigenciaInicio: '2026-06-01', vigenciaFin: '2026-06-01', tipo: 'Proyecto' })));
    });
  });

  describe('leer', () => {
    it('el Líder y el acceso total leen todo; el Gestor solo lo suyo (y su consulta debe filtrar); las demás funciones no', async () => {
      await assertSucceeds(getDocs(collection(como('rcLider'), 'red_campus_proyectos')));
      await assertSucceeds(getDocs(collection(como('ceo'), 'red_campus_proyectos')));
      await assertSucceeds(getDoc(ref(como('rcGestor'), 'p1')));
      await assertFails(getDoc(ref(como('rcGestor'), 'p2')));
      await assertFails(getDocs(collection(como('rcGestor'), 'red_campus_proyectos')));
      const suyos = await assertSucceeds(getDocs(query(collection(como('rcGestor'), 'red_campus_proyectos'), where('visiblePara', 'array-contains', correo('rcGestor')))));
      if (suyos.size !== 1) throw new Error(`El Gestor debía ver 1 proyecto y vio ${suyos.size}`);
      // Dirección Financiera ve todos los proyectos (matriz: «V»); las cifras no están en el proyecto.
      await assertSucceeds(getDoc(ref(como('rcFin'), 'p1')));
      await assertSucceeds(getDoc(ref(como('rcFin'), 'p2')));
      await assertSucceeds(getDocs(collection(como('rcFin'), 'red_campus_proyectos')));
      for (const quien of ['rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(getDoc(ref(como(quien), 'p1')));
    });
  });

  describe('cambiar el estado', () => {
    it('solo el Líder y el acceso total, con su evento y motivo en el mismo lote', async () => {
      await assertFails(cambio('rcLider', 'p1', { estado: 'Suspendido' }, { eventos: [] }));
      await assertFails(updateDoc(ref(como('rcLider'), 'p1'), { estado: 'Suspendido' }));
      for (const motivo of ['', '  ', 'no']) await assertFails(cambio('rcLider', 'p1', { estado: 'Suspendido' }, { motivo }));
      await assertFails(cambio('rcLider', 'p1', { estado: 'Inventado' }));
      await assertSucceeds(cambio('rcLider', 'p1', { estado: 'Suspendido' }));
      await assertSucceeds(cambio('ceo', 'p1', { estado: 'En ejecución' }, { marca: '2026-11-11T10:00:00.000Z' }));
      // Finalizar lo deja al 100 %: el avance cambia en el mismo lote, sin motivo propio.
      await assertSucceeds(cambio('rcLider', 'p1', { estado: 'Finalizado', avance: 100 }, { marca: '2026-11-12T10:00:00.000Z' }));
    });

    it('el Gestor no cambia el estado, ni de lo suyo, aunque traiga su evento', async () => {
      await assertFails(cambio('rcGestor', 'p1', { estado: 'Suspendido' }));
      await assertFails(cambio('rcFin', 'p1', { estado: 'Suspendido' }));
    });
  });

  describe('reasignar', () => {
    const nuevos = { responsable: correo('rcLider'), equipo: [correo('rcGestor')], visiblePara: [correo('rcLider'), correo('rcGestor')] };

    it('lo hace el Líder con un evento con motivo por cada campo que cambia; el Gestor no', async () => {
      await assertFails(cambio('rcLider', 'p1', nuevos, { eventos: ['responsable'] }));
      await assertFails(cambio('rcLider', 'p1', nuevos, { eventos: [] }));
      await assertFails(cambio('rcGestor', 'p1', nuevos));
      await assertSucceeds(cambio('rcLider', 'p1', nuevos));
    });

    it('el Gestor no cambia a quién lo ve ni el aliado', async () => {
      await assertFails(updateDoc(ref(como('rcGestor'), 'p1'), { visiblePara: [correo('rcGestor')], updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 'p1'), { aliadoId: 'otro', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 'p1'), { tipo: 'Proyecto', updatedAt: MARCA_RC }));
    });

    it('el caso más cargado —reasignar, cambiar el equipo y las dos fechas de la vigencia a la vez— no excede el límite de lecturas de las reglas', async () => {
      await assertSucceeds(cambio('rcLider', 'p1', { ...nuevos, vigenciaInicio: '2026-02-01', vigenciaFin: '2027-06-30' }));
    });
  });

  describe('la vigencia', () => {
    it('cambiarla exige su evento con motivo, para el Líder y también para el Gestor', async () => {
      await assertFails(cambio('rcLider', 'p1', { vigenciaFin: '2027-12-31' }, { eventos: [] }));
      await assertFails(cambio('rcGestor', 'p1', { vigenciaFin: '2027-12-31' }, { eventos: [] }));
      await assertFails(updateDoc(ref(como('rcGestor'), 'p1'), { vigenciaFin: '2027-12-31', updatedAt: MARCA_RC }));
      await assertFails(cambio('rcLider', 'p1', { vigenciaFin: '2027-12-31' }, { motivo: 'ok' }));
      await assertSucceeds(cambio('rcGestor', 'p1', { vigenciaFin: '2027-12-31' }));
    });

    it('un fin anterior al inicio, una fecha que no es de calendario o quitar el fin sin motivo se rechazan', async () => {
      await assertFails(cambio('rcLider', 'p1', { vigenciaFin: '2025-12-31' }));
      await assertFails(cambio('rcLider', 'p1', { vigenciaFin: '2027-1-1' }));
      await assertFails(updateDoc(ref(como('rcLider'), 'p1'), { vigenciaFin: deleteField(), updatedAt: MARCA_RC }));
    });
  });

  describe('avance y datos del proyecto', () => {
    it('el avance, el nombre, el territorio y la financiación se actualizan sin motivo: el Líder en todo, el Gestor en lo suyo', async () => {
      await assertSucceeds(updateDoc(ref(como('rcLider'), 'p1'), { avance: 40, updatedAt: MARCA_RC }));
      await assertSucceeds(updateDoc(ref(como('rcGestor'), 'p1'), { avance: 60, region: 'Santander', fuenteFinanciacion: 'Mixta', nombre: 'Réplica regional II', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 'p2'), { avance: 60, updatedAt: MARCA_RC }));
      for (const avance of [-5, 101, 33.3, '70']) await assertFails(updateDoc(ref(como('rcGestor'), 'p1'), { avance, updatedAt: MARCA_RC }));
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(updateDoc(ref(como(quien), 'p1'), { avance: 70, updatedAt: MARCA_RC }));
    });
  });

  describe('eliminar', () => {
    it('solo el Líder y el acceso total, con su evento «Eliminación» y motivo en el mismo lote', async () => {
      await assertFails(deleteDoc(ref(como('rcLider'), 'p1')));
      await assertFails(eliminarRC('rcLider', 'red_campus_proyectos', 'p1', 'Proyecto', { evento: null }));
      await assertFails(eliminarRC('rcLider', 'red_campus_proyectos', 'p1', 'Proyecto', { evento: { motivo: 'no' } }));
      await assertFails(eliminarRC('rcLider', 'red_campus_proyectos', 'p1', 'Proyecto', { evento: { entidadTipo: 'Compromiso' } }));
      for (const quien of ['rcGestor', 'rcFin', 'rcSin', 'ia']) await assertFails(eliminarRC(quien, 'red_campus_proyectos', 'p1', 'Proyecto'));
      await assertSucceeds(eliminarRC('rcLider', 'red_campus_proyectos', 'p1', 'Proyecto'));
      await assertSucceeds(eliminarRC('ceo', 'red_campus_proyectos', 'p2', 'Proyecto'));
    });
  });
});

describe('Red Campus — actividades del cronograma (Fase 2)', () => {
  const actividad = (extra: Record<string, unknown> = {}) => ({
    proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', nombre: 'Taller de arranque', responsable: correo('rcGestor'),
    fechaInicio: '2026-11-01', fechaFin: '2026-12-01', estado: 'Pendiente', visiblePara: [correo('rcGestor'), correo('rcLider')], creadoPor: correo('rcLider'),
    updatedAt: '2026-11-01T00:00:00.000Z', ...extra,
  });
  // `como` devuelve el cliente de compatibilidad: el SDK modular lo acepta en ejecución, pero no en los tipos.
  const ref = (db: unknown, id: string) => doc(db as Firestore, 'red_campus_actividades', id);

  beforeEach(async () => {
    await sembrar('red_campus_actividades/t1', actividad());
    await sembrar('red_campus_actividades/t2', actividad({ responsable: correo('rcGestor2'), visiblePara: [correo('rcGestor2'), correo('rcLider')] }));
  });

  /** Un cambio con su evento (o sin él) en el mismo lote. `eventos` son los campos con evento; por defecto, los que exigen motivo. */
  const cambio = (quien: string, id: string, campos: Record<string, unknown>, o: { eventos?: string[]; motivo?: string; marca?: string } = {}) => {
    const marca = o.marca ?? MARCA_RC;
    const eventos = o.eventos ?? Object.keys(campos).filter((c) => ['estado', 'fechaFin', 'responsable'].includes(c));
    return lote(quien, (b, db) => {
      b.update(ref(db, id), { ...campos, updatedAt: marca });
      for (const campo of eventos) {
        b.set(doc(db, 'red_campus_historial', `${id}__${campo}__${marca}`), eventoRC(quien, 'Actividad', id, {
          accion: 'Edición de datos', campo, valorAnterior: 'antes', valorNuevo: String(campos[campo]), motivo: o.motivo ?? 'Acordado con el equipo',
        }));
      }
    });
  };

  describe('crear', () => {
    it('el Líder y el acceso total crean; el Gestor, solo de lo que ve y a su nombre', async () => {
      await assertSucceeds(setDoc(ref(como('rcLider'), 'n1'), actividad()));
      await assertSucceeds(setDoc(ref(como('ceo'), 'n2'), actividad()));
      await assertSucceeds(setDoc(ref(como('rcGestor'), 'n3'), actividad({ creadoPor: correo('rcGestor') })));
      await assertFails(setDoc(ref(como('rcGestor'), 'n4'), actividad({ creadoPor: correo('rcGestor'), visiblePara: [correo('rcGestor2')] })));
      await assertFails(setDoc(ref(como('rcGestor'), 'n5'), actividad({ creadoPor: correo('rcLider') })));
    });

    it('las direcciones, la Junta, quien no tiene función y otras áreas no crean', async () => {
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia', 'tlLider']) {
        await assertFails(setDoc(ref(como(quien), `x-${quien}`), actividad({ creadoPor: correo(quien), visiblePara: [correo(quien)] })));
      }
      await assertFails(setDoc(ref(forastero(), 'f'), actividad()));
      await assertFails(setDoc(ref(anonimo(), 'g'), actividad()));
    });

    it('nace Pendiente y con datos válidos: estado, fechas, nombre, responsable y proyecto', async () => {
      const lider = como('rcLider');
      for (const estado of ['En curso', 'Completada', 'Cancelada', 'Inventado']) await assertFails(setDoc(ref(lider, `e-${estado}`), actividad({ estado })));
      for (const fechaFin of ['2026-1-1', '01/12/2026', '', 20261201]) await assertFails(setDoc(ref(lider, 'v1'), actividad({ fechaFin })));
      await assertFails(setDoc(ref(lider, 'v2'), actividad({ fechaInicio: '2026-12-02', fechaFin: '2026-12-01' })));
      await assertFails(setDoc(ref(lider, 'v3'), actividad({ fechaInicio: 'ayer' })));
      await assertFails(setDoc(ref(lider, 'v4'), actividad({ nombre: '' })));
      await assertFails(setDoc(ref(lider, 'v5'), actividad({ nombre: 'x'.repeat(201) })));
      await assertFails(setDoc(ref(lider, 'v6'), actividad({ responsable: '' })));
      await assertFails(setDoc(ref(lider, 'v7'), actividad({ proyectoId: '' })));
      await assertFails(setDoc(ref(lider, 'v8'), actividad({ aliadoId: '' })));
      await assertFails(setDoc(ref(lider, 'v9'), actividad({ visiblePara: 'rcgestor' })));
      // El inicio es opcional, y puede ser el mismo día del fin.
      const sinInicio = Object.fromEntries(Object.entries(actividad()).filter(([campo]) => campo !== 'fechaInicio'));
      await assertSucceeds(setDoc(ref(lider, 'ok1'), sinInicio));
      await assertSucceeds(setDoc(ref(lider, 'ok2'), actividad({ fechaInicio: '2026-12-01', fechaFin: '2026-12-01' })));
    });
  });

  describe('leer', () => {
    it('el Líder y el acceso total leen todo; el Gestor solo lo suyo (y su consulta debe filtrar); las demás funciones no', async () => {
      await assertSucceeds(getDocs(collection(como('rcLider'), 'red_campus_actividades')));
      await assertSucceeds(getDocs(collection(como('ceo'), 'red_campus_actividades')));
      await assertSucceeds(getDoc(ref(como('rcGestor'), 't1')));
      await assertFails(getDoc(ref(como('rcGestor'), 't2')));
      await assertFails(getDocs(collection(como('rcGestor'), 'red_campus_actividades')));
      const suyas = await assertSucceeds(getDocs(query(collection(como('rcGestor'), 'red_campus_actividades'), where('visiblePara', 'array-contains', correo('rcGestor')))));
      if (suyas.size !== 1) throw new Error(`El Gestor debía ver 1 actividad y vio ${suyas.size}`);
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(getDoc(ref(como(quien), 't1')));
    });
  });

  describe('cambiar el estado', () => {
    it('solo se acepta con su evento con motivo en el mismo lote: el Líder, el Gestor de lo suyo y el acceso total', async () => {
      await assertFails(cambio('rcLider', 't1', { estado: 'En curso' }, { eventos: [] }));
      await assertFails(updateDoc(ref(como('rcLider'), 't1'), { estado: 'En curso' }));
      await assertFails(updateDoc(ref(como('rcGestor'), 't1'), { estado: 'En curso', updatedAt: MARCA_RC }));
      for (const motivo of ['', '  ', 'no']) await assertFails(cambio('rcLider', 't1', { estado: 'En curso' }, { motivo }));
      await assertFails(cambio('rcLider', 't1', { estado: 'Inventado' }));
      await assertSucceeds(cambio('rcLider', 't1', { estado: 'En curso' }));
      await assertSucceeds(cambio('rcGestor', 't1', { estado: 'Completada', fechaCompletada: '2026-11-10', motivoCierre: 'Se hizo' }, { marca: '2026-11-11T10:00:00.000Z' }));
      await assertSucceeds(cambio('ceo', 't1', { estado: 'Pendiente', fechaCompletada: '' }, { marca: '2026-11-12T10:00:00.000Z' }));
    });

    it('el Gestor no cambia el estado de lo que no ve; las demás funciones, de nada', async () => {
      await assertFails(cambio('rcGestor', 't2', { estado: 'En curso' }));
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(cambio(quien, 't1', { estado: 'En curso' }));
    });
  });

  describe('reprogramar la fecha de fin', () => {
    it('exige su evento con motivo, para el Líder y también para el Gestor', async () => {
      await assertFails(cambio('rcLider', 't1', { fechaFin: '2026-12-15' }, { eventos: [] }));
      await assertFails(cambio('rcGestor', 't1', { fechaFin: '2026-12-15' }, { eventos: [] }));
      await assertFails(updateDoc(ref(como('rcGestor'), 't1'), { fechaFin: '2026-12-15', updatedAt: MARCA_RC }));
      await assertFails(cambio('rcLider', 't1', { fechaFin: '2026-12-15' }, { motivo: 'ya' }));
      await assertFails(cambio('rcLider', 't1', { fechaFin: '2026-10-15' }));
      await assertSucceeds(cambio('rcGestor', 't1', { fechaFin: '2026-12-15' }));
    });
  });

  describe('reasignar', () => {
    const nuevos = { responsable: correo('rcGestor2'), visiblePara: [correo('rcGestor2'), correo('rcLider'), correo('rcGestor')] };

    it('lo hace el Líder con su evento y motivo; el Gestor no, aunque lo traiga', async () => {
      await assertFails(cambio('rcLider', 't1', nuevos, { eventos: [] }));
      await assertFails(cambio('rcLider', 't1', nuevos, { motivo: 'x' }));
      await assertFails(cambio('rcGestor', 't1', nuevos));
      await assertSucceeds(cambio('rcLider', 't1', nuevos));
    });

    it('el Gestor no cambia a quién la ve, el proyecto ni el aliado; la propagación desde el proyecto no pide motivo', async () => {
      await assertFails(updateDoc(ref(como('rcGestor'), 't1'), { visiblePara: [correo('rcGestor')], updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 't1'), { proyectoId: 'otro', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 't1'), { aliadoId: 'otro', updatedAt: MARCA_RC }));
      await assertSucceeds(updateDoc(ref(como('rcLider'), 't1'), { visiblePara: [correo('rcGestor'), correo('rcLider'), correo('rcGestor2')] }));
    });
  });

  describe('editar sin cambiar estado, fecha de fin ni responsable', () => {
    it('el nombre, la descripción y el inicio se editan sin motivo: el Líder en todo, el Gestor en lo suyo', async () => {
      await assertSucceeds(updateDoc(ref(como('rcLider'), 't1'), { nombre: 'Taller de arranque I', updatedAt: MARCA_RC }));
      await assertSucceeds(updateDoc(ref(como('rcGestor'), 't1'), { descripcion: 'Con el equipo técnico', fechaInicio: '2026-11-05', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 't2'), { nombre: 'No es mía', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 't1'), { nombre: '', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(ref(como('rcGestor'), 't1'), { fechaInicio: '2026-12-31', updatedAt: MARCA_RC }));
      for (const quien of ['rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(updateDoc(ref(como(quien), 't1'), { nombre: 'No debería', updatedAt: MARCA_RC }));
    });
  });

  describe('eliminar', () => {
    it('solo el Líder y el acceso total, con su evento «Eliminación» y motivo en el mismo lote', async () => {
      await assertFails(deleteDoc(ref(como('rcLider'), 't1')));
      await assertFails(eliminarRC('rcLider', 'red_campus_actividades', 't1', 'Actividad', { evento: null }));
      await assertFails(eliminarRC('rcLider', 'red_campus_actividades', 't1', 'Actividad', { evento: { motivo: 'no' } }));
      await assertFails(eliminarRC('rcLider', 'red_campus_actividades', 't1', 'Actividad', { evento: { entidadTipo: 'Proyecto' } }));
      for (const quien of ['rcGestor', 'rcFin', 'rcSin', 'ia']) await assertFails(eliminarRC(quien, 'red_campus_actividades', 't1', 'Actividad'));
      await assertSucceeds(eliminarRC('rcLider', 'red_campus_actividades', 't1', 'Actividad'));
      await assertSucceeds(eliminarRC('ceo', 'red_campus_actividades', 't2', 'Actividad'));
    });
  });
});

describe('Red Campus — datos financieros (Fase 2)', () => {
  const presupuesto = (extra: Record<string, unknown> = {}) => ({
    proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', presupuestoTotal: 100_000_000,
    aporteCampuslands: 40_000_000, aporteAliado: 30_000_000, aporteTerceros: 10_000_000, estadoValidacion: 'En elaboración', creadoPor: correo('rcFin'),
    updatedAt: '2026-11-01T00:00:00.000Z', ...extra,
  });
  const movimiento = (extra: Record<string, unknown> = {}) => ({
    proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', tipo: 'Desembolso', monto: 5_000_000, fecha: '2026-11-05', concepto: 'Primer desembolso',
    registradoPor: correo('rcFin'), updatedAt: '2026-11-01T00:00:00.000Z', ...extra,
  });
  // `como` devuelve el cliente de compatibilidad: el SDK modular lo acepta en ejecución, pero no en los tipos.
  const fin = (db: unknown, id: string) => doc(db as Firestore, 'red_campus_proyectos_financiero', id);
  const mov = (db: unknown, id: string) => doc(db as Firestore, 'red_campus_movimientos_financieros', id);

  beforeEach(async () => {
    await sembrar('red_campus_proyectos_financiero/p1', presupuesto());
    await sembrar('red_campus_proyectos_financiero/p2', presupuesto({ proyectoId: 'p2', estadoValidacion: 'Validado' }));
    await sembrar('red_campus_movimientos_financieros/m1', movimiento());
  });

  /** Un cambio del presupuesto (o del movimiento) con sus eventos en el mismo lote; los eventos llevan visiblePara vacío, como los del CRM. */
  const cambio = (quien: string, coleccion: 'financiero' | 'movimiento', id: string, campos: Record<string, unknown>, o: { eventos?: string[]; motivo?: string; marca?: string } = {}) => {
    const marca = o.marca ?? MARCA_RC;
    const guardados = coleccion === 'financiero' ? ['estadoValidacion', 'presupuestoTotal', 'aporteCampuslands', 'aporteAliado', 'aporteTerceros'] : ['monto'];
    const eventos = o.eventos ?? Object.keys(campos).filter((c) => guardados.includes(c));
    const ruta = coleccion === 'financiero' ? 'red_campus_proyectos_financiero' : 'red_campus_movimientos_financieros';
    return lote(quien, (b, db) => {
      b.update(doc(db, ruta, id), { ...campos, updatedAt: marca });
      for (const campo of eventos) {
        b.set(doc(db, 'red_campus_historial', `${id}__${campo}__${marca}`), eventoRC(quien, coleccion === 'financiero' ? 'Financiero' : 'Movimiento', id, {
          accion: 'Edición de datos', campo, valorAnterior: 'antes', valorNuevo: String(campos[campo]), motivo: o.motivo ?? 'Autorizado por la dirección', visiblePara: [],
        }));
      }
    });
  };

  describe('leer', () => {
    it('el Líder, Dirección Financiera y el acceso total leen presupuestos y movimientos; el Gestor y las demás funciones, no', async () => {
      for (const quien of ['rcLider', 'rcFin', 'ceo', 'dev']) {
        await assertSucceeds(getDoc(fin(como(quien), 'p1')));
        await assertSucceeds(getDocs(collection(como(quien), 'red_campus_proyectos_financiero')));
        await assertSucceeds(getDoc(mov(como(quien), 'm1')));
        await assertSucceeds(getDocs(collection(como(quien), 'red_campus_movimientos_financieros')));
      }
      // El Gestor ve el proyecto, pero no la plata: ni la del suyo, ni con filtro.
      for (const quien of ['rcGestor', 'rcGestor2', 'rcAcad', 'rcJunta', 'rcSin', 'ia', 'tlLider', 'fs']) {
        await assertFails(getDoc(fin(como(quien), 'p1')));
        await assertFails(getDoc(mov(como(quien), 'm1')));
        await assertFails(getDocs(collection(como(quien), 'red_campus_proyectos_financiero')));
        await assertFails(getDocs(query(collection(como(quien), 'red_campus_movimientos_financieros'), where('visiblePara', 'array-contains', correo(quien)))));
      }
      await assertFails(getDoc(fin(forastero(), 'p1')));
      await assertFails(getDoc(fin(anonimo(), 'p1')));
    });
  });

  describe('presupuesto: crear', () => {
    it('lo crean Dirección Financiera y el acceso total, con el id del proyecto; el Líder, el Gestor y los demás no', async () => {
      await assertSucceeds(setDoc(fin(como('rcFin'), 'n1'), presupuesto({ proyectoId: 'n1' })));
      await assertSucceeds(setDoc(fin(como('ceo'), 'n2'), presupuesto({ proyectoId: 'n2' })));
      for (const quien of ['rcLider', 'rcGestor', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(setDoc(fin(como(quien), `x-${quien}`), presupuesto({ proyectoId: `x-${quien}` })));
      await assertFails(setDoc(fin(forastero(), 'f'), presupuesto({ proyectoId: 'f' })));
      await assertFails(setDoc(fin(anonimo(), 'g'), presupuesto({ proyectoId: 'g' })));
    });

    it('nace en elaboración, con el id del proyecto y montos enteros de 0 al tope', async () => {
      const f = como('rcFin');
      await assertFails(setDoc(fin(f, 'v1'), presupuesto({ proyectoId: 'v1', estadoValidacion: 'Validado' })));
      await assertFails(setDoc(fin(f, 'v2'), presupuesto({ proyectoId: 'otro' })));
      await assertFails(setDoc(fin(f, 'v3'), presupuesto({ proyectoId: 'v3', estadoValidacion: 'Inventado' })));
      for (const campo of ['presupuestoTotal', 'aporteCampuslands', 'aporteAliado', 'aporteTerceros']) {
        for (const valor of [-1, 1.5, '100', null, 10_000_000_000_001]) await assertFails(setDoc(fin(f, 'v4'), presupuesto({ proyectoId: 'v4', [campo]: valor })));
      }
      await assertFails(setDoc(fin(f, 'v5'), presupuesto({ proyectoId: 'v5', aliadoId: '' })));
      await assertSucceeds(setDoc(fin(f, 'ok1'), presupuesto({ proyectoId: 'ok1', presupuestoTotal: 0, aporteCampuslands: 0, aporteAliado: 0, aporteTerceros: 0 })));
      await assertSucceeds(setDoc(fin(f, 'ok2'), presupuesto({ proyectoId: 'ok2', presupuestoTotal: 10_000_000_000_000 })));
    });
  });

  describe('presupuesto: en elaboración', () => {
    it('Dirección Financiera cambia las cifras sin motivo; el Líder no escribe', async () => {
      await assertSucceeds(updateDoc(fin(como('rcFin'), 'p1'), { presupuestoTotal: 120_000_000, aporteAliado: 50_000_000, notas: 'Ajuste', updatedAt: MARCA_RC }));
      await assertSucceeds(updateDoc(fin(como('ceo'), 'p1'), { aporteTerceros: 0, updatedAt: MARCA_RC }));
      for (const quien of ['rcLider', 'rcGestor', 'rcAcad', 'rcJunta', 'rcSin']) await assertFails(updateDoc(fin(como(quien), 'p1'), { presupuestoTotal: 1, updatedAt: MARCA_RC }));
      await assertFails(updateDoc(fin(como('rcFin'), 'p1'), { presupuestoTotal: -5, updatedAt: MARCA_RC }));
      await assertFails(updateDoc(fin(como('rcFin'), 'p1'), { aporteAliado: 1.5, updatedAt: MARCA_RC }));
      await assertFails(updateDoc(fin(como('rcFin'), 'p1'), { proyectoId: 'otro', updatedAt: MARCA_RC }));
    });
  });

  describe('validar y devolver a elaboración', () => {
    it('exige su evento con motivo en el mismo lote; solo Dirección Financiera y el acceso total', async () => {
      await assertFails(cambio('rcFin', 'financiero', 'p1', { estadoValidacion: 'Validado' }, { eventos: [] }));
      await assertFails(updateDoc(fin(como('rcFin'), 'p1'), { estadoValidacion: 'Validado', updatedAt: MARCA_RC }));
      for (const motivo of ['', '  ', 'ok']) await assertFails(cambio('rcFin', 'financiero', 'p1', { estadoValidacion: 'Validado' }, { motivo }));
      await assertFails(cambio('rcFin', 'financiero', 'p1', { estadoValidacion: 'Inventado' }));
      for (const quien of ['rcLider', 'rcGestor', 'rcJunta']) await assertFails(cambio(quien, 'financiero', 'p1', { estadoValidacion: 'Validado' }));
      await assertSucceeds(cambio('rcFin', 'financiero', 'p1', { estadoValidacion: 'Validado' }));
      await assertSucceeds(cambio('ceo', 'financiero', 'p1', { estadoValidacion: 'En elaboración' }, { marca: '2026-11-11T10:00:00.000Z' }));
    });
  });

  describe('presupuesto validado', () => {
    it('cambiar una cifra exige su evento con motivo: sin él se rechaza; con él se acepta', async () => {
      await assertFails(updateDoc(fin(como('rcFin'), 'p2'), { presupuestoTotal: 150_000_000, updatedAt: MARCA_RC }));
      await assertFails(cambio('rcFin', 'financiero', 'p2', { presupuestoTotal: 150_000_000 }, { eventos: [] }));
      await assertFails(cambio('rcFin', 'financiero', 'p2', { presupuestoTotal: 150_000_000 }, { motivo: 'no' }));
      await assertFails(cambio('rcFin', 'financiero', 'p2', { presupuestoTotal: 150_000_000 }, { eventos: ['aporteAliado'] }));
      await assertSucceeds(cambio('rcFin', 'financiero', 'p2', { presupuestoTotal: 150_000_000 }));
    });

    it('cada cifra que cambia lleva su evento; cambiar las cuatro a la vez no excede el límite de lecturas de las reglas', async () => {
      const cuatro = { presupuestoTotal: 150_000_000, aporteCampuslands: 60_000_000, aporteAliado: 50_000_000, aporteTerceros: 20_000_000 };
      await assertFails(cambio('rcFin', 'financiero', 'p2', cuatro, { eventos: ['presupuestoTotal', 'aporteCampuslands'] }));
      await assertSucceeds(cambio('rcFin', 'financiero', 'p2', cuatro));
    });

    it('las notas y los datos que no son cifras se editan sin motivo', async () => {
      await assertSucceeds(updateDoc(fin(como('rcFin'), 'p2'), { notas: 'Revisado con el aliado', updatedAt: MARCA_RC }));
    });

    it('devolverlo a elaboración y cambiar una cifra en el mismo lote exige el evento de cada cosa', async () => {
      await assertFails(cambio('rcFin', 'financiero', 'p2', { estadoValidacion: 'En elaboración', presupuestoTotal: 1 }, { eventos: ['estadoValidacion'] }));
      await assertSucceeds(cambio('rcFin', 'financiero', 'p2', { estadoValidacion: 'En elaboración', presupuestoTotal: 1 }));
    });
  });

  describe('presupuesto: eliminar', () => {
    it('solo Dirección Financiera y el acceso total, con su evento «Eliminación» y motivo en el mismo lote', async () => {
      await assertFails(deleteDoc(fin(como('rcFin'), 'p1')));
      await assertFails(eliminarRC('rcFin', 'red_campus_proyectos_financiero', 'p1', 'Financiero', { evento: null }));
      await assertFails(eliminarRC('rcFin', 'red_campus_proyectos_financiero', 'p1', 'Financiero', { evento: { motivo: 'no' } }));
      for (const quien of ['rcLider', 'rcGestor', 'rcJunta']) await assertFails(eliminarRC(quien, 'red_campus_proyectos_financiero', 'p1', 'Financiero'));
      await assertSucceeds(eliminarRC('rcFin', 'red_campus_proyectos_financiero', 'p1', 'Financiero', { evento: { visiblePara: [] } }));
      await assertSucceeds(eliminarRC('ceo', 'red_campus_proyectos_financiero', 'p2', 'Financiero', { evento: { visiblePara: [] } }));
    });
  });

  describe('movimientos', () => {
    it('los registra Dirección Financiera o el acceso total; el Líder, el Gestor y los demás no', async () => {
      await assertSucceeds(setDoc(mov(como('rcFin'), 'n1'), movimiento()));
      await assertSucceeds(setDoc(mov(como('ceo'), 'n2'), movimiento({ tipo: 'Aporte recibido' })));
      for (const quien of ['rcLider', 'rcGestor', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(setDoc(mov(como(quien), `x-${quien}`), movimiento()));
    });

    it('con tipo, monto entero mayor que 0, fecha de calendario y concepto válidos', async () => {
      const f = como('rcFin');
      await assertFails(setDoc(mov(f, 'v1'), movimiento({ tipo: 'Regalo' })));
      for (const monto of [0, -1, 1.5, '100', null, 10_000_000_000_001]) await assertFails(setDoc(mov(f, 'v2'), movimiento({ monto })));
      for (const fecha of ['2026-1-1', '05/11/2026', '', 20261105]) await assertFails(setDoc(mov(f, 'v3'), movimiento({ fecha })));
      await assertFails(setDoc(mov(f, 'v4'), movimiento({ concepto: '' })));
      await assertFails(setDoc(mov(f, 'v5'), movimiento({ concepto: 'x'.repeat(301) })));
      await assertFails(setDoc(mov(f, 'v6'), movimiento({ proyectoId: '' })));
      for (const tipo of ['Aporte recibido', 'Inversión', 'Desembolso']) await assertSucceeds(setDoc(mov(f, `ok-${tipo}`), movimiento({ tipo })));
    });

    it('cambiar el monto exige su evento con motivo; la fecha y el concepto no; el tipo y el proyecto no cambian', async () => {
      await assertFails(updateDoc(mov(como('rcFin'), 'm1'), { monto: 6_000_000, updatedAt: MARCA_RC }));
      await assertFails(cambio('rcFin', 'movimiento', 'm1', { monto: 6_000_000 }, { eventos: [] }));
      await assertFails(cambio('rcFin', 'movimiento', 'm1', { monto: 6_000_000 }, { motivo: 'no' }));
      await assertFails(cambio('rcLider', 'movimiento', 'm1', { monto: 6_000_000 }));
      await assertSucceeds(cambio('rcFin', 'movimiento', 'm1', { monto: 6_000_000 }));
      await assertSucceeds(updateDoc(mov(como('rcFin'), 'm1'), { concepto: 'Primer desembolso (ajustado)', fecha: '2026-11-06', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(mov(como('rcFin'), 'm1'), { tipo: 'Inversión', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(mov(como('rcFin'), 'm1'), { proyectoId: 'p2', updatedAt: MARCA_RC }));
      await assertFails(updateDoc(mov(como('rcFin'), 'm1'), { monto: 0, updatedAt: MARCA_RC }));
    });

    it('eliminar: solo Dirección Financiera y el acceso total, con su evento «Eliminación» y motivo', async () => {
      await assertFails(deleteDoc(mov(como('rcFin'), 'm1')));
      await assertFails(eliminarRC('rcFin', 'red_campus_movimientos_financieros', 'm1', 'Movimiento', { evento: null }));
      await assertFails(eliminarRC('rcFin', 'red_campus_movimientos_financieros', 'm1', 'Movimiento', { evento: { entidadTipo: 'Financiero' } }));
      for (const quien of ['rcLider', 'rcGestor', 'rcJunta']) await assertFails(eliminarRC(quien, 'red_campus_movimientos_financieros', 'm1', 'Movimiento'));
      await assertSucceeds(eliminarRC('rcFin', 'red_campus_movimientos_financieros', 'm1', 'Movimiento', { evento: { visiblePara: [] } }));
    });
  });

  describe('historial de lo financiero', () => {
    it('Dirección Financiera deja constancia de lo financiero, pero no escribe eventos de otras áreas del módulo', async () => {
      await assertSucceeds(setDoc(doc(como('rcFin'), 'red_campus_historial', 'h1'), eventoRC('rcFin', 'Financiero', 'p1', { accion: 'Creación del presupuesto', visiblePara: [] })));
      await assertSucceeds(setDoc(doc(como('rcFin'), 'red_campus_historial', 'h2'), eventoRC('rcFin', 'Movimiento', 'm1', { accion: 'Registro de movimiento', visiblePara: [] })));
      for (const entidadTipo of ['Aliado', 'Oportunidad', 'Proyecto', 'Compromiso', 'Actividad']) {
        await assertFails(setDoc(doc(como('rcFin'), 'red_campus_historial', `x-${entidadTipo}`), eventoRC('rcFin', entidadTipo, 'z', { visiblePara: [] })));
      }
      // Ni a nombre de otro.
      await assertFails(setDoc(doc(como('rcFin'), 'red_campus_historial', 'h3'), eventoRC('rcFin', 'Financiero', 'p1', { responsable: correo('rcLider'), visiblePara: [] })));
    });

    it('el Gestor, que lee el historial de lo suyo, nunca ve una cifra: los eventos financieros no lo nombran; el Líder y el acceso total sí los leen', async () => {
      await sembrar('red_campus_historial/f1', {
        entidadTipo: 'Financiero', entidadId: 'p1', aliadoId: 'a1', accion: 'Edición de datos', campo: 'presupuestoTotal', valorAnterior: '1', valorNuevo: '2',
        responsable: correo('rcFin'), motivo: 'Ajuste', visiblePara: [], createdAt: Timestamp.now(),
      });
      await assertFails(getDoc(doc(como('rcGestor'), 'red_campus_historial', 'f1')));
      const suyos = await assertSucceeds(getDocs(query(collection(como('rcGestor'), 'red_campus_historial'), where('visiblePara', 'array-contains', correo('rcGestor')))));
      if (suyos.docs.some((d) => d.id === 'f1')) throw new Error('El Gestor vio un evento financiero.');
      await assertSucceeds(getDoc(doc(como('rcLider'), 'red_campus_historial', 'f1')));
      await assertSucceeds(getDoc(doc(como('ceo'), 'red_campus_historial', 'f1')));
    });
  });
});

describe('Red Campus — reasignación general (Fase 2)', () => {
  type Tipo = 'Aliado' | 'Oportunidad' | 'Compromiso' | 'Proyecto' | 'Actividad';
  const TIPOS: Tipo[] = ['Actividad', 'Proyecto', 'Compromiso', 'Oportunidad', 'Aliado'];
  const COLECCION: Record<Tipo, string> = {
    Aliado: 'red_campus_aliados', Oportunidad: 'red_campus_oportunidades', Compromiso: 'red_campus_compromisos', Proyecto: 'red_campus_proyectos', Actividad: 'red_campus_actividades',
  };
  const A_CARGO = [correo('rcGestor')];
  /** Un elemento de cada tipo a cargo de rcGestor, tal como lo dejan los almacenes. */
  const elemento = (tipo: Tipo): Record<string, unknown> => {
    const base = { responsable: correo('rcGestor'), visiblePara: A_CARGO, updatedAt: '2026-11-01T00:00:00.000Z' };
    switch (tipo) {
      case 'Aliado': return { ...base, nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Pública', equipo: [] };
      case 'Oportunidad': return { ...base, aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', etapa: 'Contactado', estadoCierre: 'Activa', equipo: [] };
      case 'Compromiso': return { ...base, aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', descripcion: 'Enviar la propuesta', origen: 'Reunión', fechaLimite: '2026-12-01', estado: 'Pendiente', creadoPor: correo('rcLider') };
      case 'Proyecto': return { ...base, aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Convenio marco', tipo: 'Convenio', estado: 'En ejecución', avance: 0, equipo: [] };
      case 'Actividad': return { ...base, proyectoId: 'p1', proyectoNombre: 'Convenio marco', aliadoId: 'a1', nombre: 'Taller de arranque', fechaFin: '2026-12-01', estado: 'Pendiente', creadoPor: correo('rcLider') };
    }
  };
  const id = (tipo: Tipo, quien: string) => `${tipo.toLowerCase()}-${quien}`;

  beforeEach(async () => {
    for (const quien of ['rcLider', 'ceo', 'dev', 'rcGestor', 'rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) {
      for (const tipo of TIPOS) await sembrar(`${COLECCION[tipo]}/${id(tipo, quien)}`, elemento(tipo));
    }
  });

  /** La reasignación de UN elemento, como la arma el almacén de su tipo: el cambio de responsable y de quién lo ve, y su evento con motivo. */
  const reasignar = (quien: string, tipo: Tipo, motivo = 'Salió del área') => {
    const ident = id(tipo, quien);
    return lote(quien, (b, db) => {
      b.update(doc(db, COLECCION[tipo], ident), { responsable: correo('rcGestor2'), visiblePara: [correo('rcGestor2')], updatedAt: MARCA_RC });
      b.set(doc(db, 'red_campus_historial', `${ident}__responsable__${MARCA_RC}`), eventoRC(quien, tipo, ident, {
        accion: 'Edición de datos', campo: 'responsable', valorAnterior: correo('rcGestor'), valorNuevo: correo('rcGestor2'), motivo,
      }));
    });
  };

  it('el Líder y el acceso total reasignan elementos de los cinco tipos, uno por uno, con su evento y motivo', async () => {
    for (const quien of ['rcLider', 'ceo', 'dev']) {
      for (const tipo of TIPOS) await assertSucceeds(reasignar(quien, tipo));
    }
  });

  it('nadie más puede reasignar, en ningún tipo: ni el Gestor, ni las direcciones, ni la Junta, ni quien no tiene función, ni otra área', async () => {
    for (const quien of ['rcGestor', 'rcFin', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) {
      for (const tipo of TIPOS) await assertFails(reasignar(quien, tipo));
    }
  });

  it('sin su evento con motivo no se reasigna ningún tipo, ni el Líder', async () => {
    for (const tipo of TIPOS) {
      const ident = id(tipo, 'rcLider');
      await assertFails(updateDoc(doc(como('rcLider'), COLECCION[tipo], ident), { responsable: correo('rcGestor2'), visiblePara: [correo('rcGestor2')], updatedAt: MARCA_RC }));
      await assertFails(reasignar('rcLider', tipo, 'ok'));
      await assertFails(reasignar('rcLider', tipo, '  '));
    }
  });
});

describe('Red Campus — documentos con versiones y aprobación (Fase 2)', () => {
  const COL = 'red_campus_documentos';
  const TIPOS_SIN_PRESUPUESTO = ['Propuesta', 'Convenio', 'Contrato', 'Informe', 'Acta', 'Carta de intención', 'Acuerdo de confidencialidad', 'Otro'];
  const version = (n: number) => ({ version: n, ruta: `red-campus/documentos/d1/${n}_x.pdf`, nombreArchivo: `x${n}.pdf`, tamano: 10, subidoPor: correo('rcLider'), fecha: '2026-11-01T00:00:00.000Z' });
  const documento = (extra: Record<string, unknown> = {}) => ({
    aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', tipo: 'Convenio', nombre: 'Convenio marco', estado: 'Borrador', versiones: [],
    visiblePara: [correo('rcGestor')], creadoPor: correo('rcLider'), updatedAt: '2026-11-01T00:00:00.000Z', ...extra,
  });
  // `como` devuelve el cliente de compatibilidad: el SDK modular lo acepta en ejecución, pero no en los tipos.
  const ref = (db: unknown, id: string) => doc(db as Firestore, COL, id);
  const coleccion = (quien: string) => collection(como(quien) as unknown as Firestore, COL);

  beforeEach(async () => {
    await sembrar(`${COL}/c1`, documento());
    await sembrar(`${COL}/c2`, documento({ visiblePara: [correo('rcGestor2')] }));
    await sembrar(`${COL}/p1`, documento({ tipo: 'Presupuesto', nombre: 'Presupuesto 2026', creadoPor: correo('rcFin'), visiblePara: [] }));
    await sembrar(`${COL}/i1`, documento({ tipo: 'Informe', nombre: 'Informe trimestral' }));
    await sembrar(`${COL}/r1`, documento({ estado: 'En revisión' }));
    await sembrar(`${COL}/ir1`, documento({ tipo: 'Informe', estado: 'En revisión' }));
    await sembrar(`${COL}/pr1`, documento({ tipo: 'Presupuesto', estado: 'En revisión', visiblePara: [] }));
    await sembrar(`${COL}/ap1`, documento({ estado: 'Aprobado', versiones: [version(1)] }));
    await sembrar(`${COL}/iap1`, documento({ tipo: 'Informe', estado: 'Aprobado', versiones: [version(1)] }));
    await sembrar(`${COL}/pap1`, documento({ tipo: 'Presupuesto', estado: 'Aprobado', versiones: [version(1)], visiblePara: [] }));
    await sembrar(`${COL}/v1`, documento({ versiones: [version(2), version(1)] }));
  });

  /** Un cambio de estado con su evento en el mismo lote. `evento: null` lo omite; `extra` suma campos al documento (para estropear el caso). */
  const estado = (quien: string, id: string, nuevo: string, o: { evento?: Record<string, unknown> | null; motivo?: string; extra?: Record<string, unknown>; marca?: string } = {}) => {
    const marca = o.marca ?? MARCA_RC;
    return lote(quien, (b, db) => {
      b.update(ref(db, id), { estado: nuevo, actualizadoPor: correo(quien), updatedAt: marca, ...(o.extra ?? {}) });
      if (o.evento !== null) {
        b.set(doc(db, 'red_campus_historial', `${id}__estado__${marca}`), eventoRC(quien, 'Documento', id, {
          accion: 'Cambio de estado', campo: 'estado', valorAnterior: 'antes', valorNuevo: nuevo, motivo: o.motivo ?? 'Se revisó con el aliado', ...(o.evento ?? {}),
        }));
      }
    });
  };

  describe('crear', () => {
    it('el Líder crea en borrador y sin versiones; el Gestor, solo de lo que ve y a su nombre; el acceso total, cualquiera', async () => {
      await assertSucceeds(setDoc(ref(como('rcLider'), 'n1'), documento()));
      await assertSucceeds(setDoc(ref(como('rcGestor'), 'n2'), documento({ creadoPor: correo('rcGestor') })));
      await assertSucceeds(setDoc(ref(como('ceo'), 'n3'), documento({ tipo: 'Presupuesto', visiblePara: [] })));
      await assertFails(setDoc(ref(como('rcGestor'), 'n4'), documento({ creadoPor: correo('rcGestor'), visiblePara: [correo('rcGestor2')] })));
      await assertFails(setDoc(ref(como('rcGestor'), 'n5'), documento({ creadoPor: correo('rcLider') })));
    });

    it('un presupuesto lo crea Dirección Financiera; el Líder y el Gestor no, y Dirección Financiera no crea otros tipos', async () => {
      await assertSucceeds(setDoc(ref(como('rcFin'), 'n1'), documento({ tipo: 'Presupuesto', creadoPor: correo('rcFin'), visiblePara: [] })));
      await assertFails(setDoc(ref(como('rcLider'), 'n2'), documento({ tipo: 'Presupuesto' })));
      await assertFails(setDoc(ref(como('rcGestor'), 'n3'), documento({ tipo: 'Presupuesto', creadoPor: correo('rcGestor') })));
      for (const tipo of TIPOS_SIN_PRESUPUESTO) await assertFails(setDoc(ref(como('rcFin'), `x-${tipo}`), documento({ tipo, creadoPor: correo('rcFin') })));
    });

    it('un presupuesto nace con `visiblePara` vacío: nunca lo ve el Gestor, ni siquiera si quien lo crea se lo pone', async () => {
      await assertFails(setDoc(ref(como('rcFin'), 'x1'), documento({ tipo: 'Presupuesto', creadoPor: correo('rcFin'), visiblePara: [correo('rcGestor')] })));
      await assertFails(setDoc(ref(como('ceo'), 'x2'), documento({ tipo: 'Presupuesto', visiblePara: [correo('rcGestor')] })));
      await assertSucceeds(setDoc(ref(como('rcFin'), 'x3'), documento({ tipo: 'Presupuesto', creadoPor: correo('rcFin'), visiblePara: [] })));
    });

    it('Dirección Académica, la Junta, quien no tiene función, otras áreas, forasteros y anónimos no crean', async () => {
      for (const quien of ['rcAcad', 'rcJunta', 'rcSin', 'ia', 'tlLider']) await assertFails(setDoc(ref(como(quien), `x-${quien}`), documento({ creadoPor: correo(quien), visiblePara: [correo(quien)] })));
      await assertFails(setDoc(ref(forastero(), 'f'), documento()));
      await assertFails(setDoc(ref(anonimo(), 'g'), documento()));
    });

    it('nace en borrador, sin versiones y con datos válidos: tipo, estado, nombre, aliado y quién lo ve', async () => {
      const lider = como('rcLider');
      for (const e of ['En revisión', 'Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado', 'Inventado']) await assertFails(setDoc(ref(lider, `e-${e}`), documento({ estado: e })));
      await assertFails(setDoc(ref(lider, 'v1'), documento({ versiones: [version(1)] })));
      await assertFails(setDoc(ref(lider, 'v2'), documento({ versiones: 'ninguna' })));
      await assertFails(setDoc(ref(lider, 'v3'), documento({ tipo: 'Cuento' })));
      await assertFails(setDoc(ref(lider, 'v4'), documento({ nombre: '' })));
      await assertFails(setDoc(ref(lider, 'v5'), documento({ nombre: 'x'.repeat(201) })));
      await assertFails(setDoc(ref(lider, 'v6'), documento({ aliadoId: '' })));
      await assertFails(setDoc(ref(lider, 'v7'), documento({ visiblePara: 'rcgestor' })));
      for (const tipo of TIPOS_SIN_PRESUPUESTO) await assertSucceeds(setDoc(ref(lider, `ok-${tipo}`), documento({ tipo })));
    });
  });

  describe('leer', () => {
    it('el Líder y el acceso total leen todos; los demás roles y funciones sin acceso, ninguno', async () => {
      for (const quien of ['rcLider', 'ceo', 'dev', 'coord']) await assertSucceeds(getDocs(coleccion(quien)));
      for (const quien of ['rcJunta', 'rcSin', 'ia', 'tlLider', 'fs']) await assertFails(getDocs(coleccion(quien)));
      for (const quien of ['rcJunta', 'rcSin']) await assertFails(getDoc(ref(como(quien), 'c1')));
      await assertFails(getDoc(ref(forastero(), 'c1')));
      await assertFails(getDoc(ref(anonimo(), 'c1')));
    });

    it('el Gestor lee lo que ve y nunca un presupuesto; su consulta lleva solo el filtro de lo suyo (sin índice compuesto)', async () => {
      const gestor = como('rcGestor');
      await assertSucceeds(getDoc(ref(gestor, 'c1')));
      await assertFails(getDoc(ref(gestor, 'c2')));
      await assertFails(getDoc(ref(gestor, 'p1')));
      await assertFails(getDoc(ref(gestor, 'pr1')));
      const suyos = await assertSucceeds(getDocs(query(collection(gestor as unknown as Firestore, COL), where('visiblePara', 'array-contains', correo('rcGestor')))));
      expect(suyos.size).toBeGreaterThan(0);
      for (const d of suyos.docs) expect(d.data().tipo, `el Gestor recibió ${d.id}`).not.toBe('Presupuesto');
      await assertFails(getDocs(collection(gestor as unknown as Firestore, COL)));
    });

    it('Dirección Financiera lee los presupuestos; Dirección Académica, las propuestas y los informes; ninguna lee lo demás', async () => {
      await assertSucceeds(getDoc(ref(como('rcFin'), 'p1')));
      await assertFails(getDoc(ref(como('rcFin'), 'c1')));
      await assertFails(getDoc(ref(como('rcFin'), 'i1')));
      await assertSucceeds(getDocs(query(collection(como('rcFin') as unknown as Firestore, COL), where('tipo', 'in', ['Presupuesto']))));
      await assertFails(getDocs(coleccion('rcFin')));
      await assertSucceeds(getDoc(ref(como('rcAcad'), 'i1')));
      await assertFails(getDoc(ref(como('rcAcad'), 'p1')));
      await assertFails(getDoc(ref(como('rcAcad'), 'c1')));
      await assertSucceeds(getDocs(query(collection(como('rcAcad') as unknown as Firestore, COL), where('tipo', 'in', ['Propuesta', 'Informe']))));
      await assertFails(getDocs(coleccion('rcAcad')));
    });
  });

  describe('editar el contenido', () => {
    const edita = (quien: string, id: string, campos: Record<string, unknown>) => updateDoc(ref(como(quien), id), { ...campos, updatedAt: MARCA_RC });

    it('el Líder y el Gestor (de lo que ve) cambian el nombre y la descripción; el Gestor no el de otro equipo', async () => {
      await assertSucceeds(edita('rcLider', 'c1', { nombre: 'Convenio marco v2', descripcion: 'Texto' }));
      await assertSucceeds(edita('rcGestor', 'c1', { nombre: 'Convenio marco v3' }));
      await assertFails(edita('rcGestor', 'c2', { nombre: 'No es mío' }));
      for (const quien of ['rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(edita(quien, 'c1', { nombre: 'x' }));
      await assertFails(edita('rcLider', 'c1', { nombre: '' }));
      await assertFails(edita('rcLider', 'c1', { nombre: 'x'.repeat(201) }));
    });

    it('el presupuesto lo edita Dirección Financiera, no el Líder ni el Gestor', async () => {
      await assertSucceeds(edita('rcFin', 'p1', { nombre: 'Presupuesto 2026 v2' }));
      await assertFails(edita('rcLider', 'p1', { nombre: 'x' }));
      await assertFails(edita('rcGestor', 'p1', { nombre: 'x' }));
      await assertSucceeds(edita('ceo', 'p1', { nombre: 'Por el CEO' }));
    });

    it('el tipo, el aliado y los campos de control no cambian por esta vía', async () => {
      await assertFails(edita('rcLider', 'c1', { tipo: 'Contrato' }));
      await assertFails(edita('rcLider', 'c1', { tipo: 'Presupuesto' }));
      await assertFails(edita('rcLider', 'c1', { aliadoId: 'a2' }));
      await assertFails(edita('rcLider', 'c1', { creadoPor: correo('rcGestor') }));
      await assertFails(edita('rcLider', 'c1', { motivoEstado: 'colado' }));
      await assertFails(edita('rcLider', 'c1', { estado: 'Borrador', otro: 1 }));
    });

    it('mover el documento de proyecto o de equipo (quién lo ve) es del Líder, no del Gestor', async () => {
      await assertSucceeds(edita('rcLider', 'c1', { proyectoId: 'p9', proyectoNombre: 'Proyecto', visiblePara: [correo('rcGestor2')] }));
      await assertFails(edita('rcGestor', 'c1', { visiblePara: [correo('rcGestor'), correo('rcGestor2')] }));
      await assertFails(edita('rcGestor', 'c1', { proyectoId: 'p9', proyectoNombre: 'Proyecto' }));
    });

    it('un documento bloqueado no se edita, ni su texto ni su proyecto', async () => {
      for (const id of ['ap1', 'iap1']) {
        await assertFails(edita('rcLider', id, { nombre: 'Cambio' }));
        await assertFails(edita('ceo', id, { nombre: 'Cambio' }));
      }
      await assertFails(edita('rcFin', 'pap1', { nombre: 'Cambio' }));
      for (const e of ['Pendiente de firma', 'Firmado']) {
        await sembrar(`${COL}/b-${e}`, documento({ estado: e }));
        await assertFails(edita('rcLider', `b-${e}`, { nombre: 'Cambio' }));
      }
    });
  });

  describe('versiones', () => {
    const sube = (quien: string, id: string, versiones: unknown[], extra: Record<string, unknown> = {}) =>
      updateDoc(ref(como(quien), id), { versiones, actualizadoPor: correo(quien), updatedAt: MARCA_RC, ...extra });

    it('el Líder y el Gestor (de lo que ve) agregan una versión al principio, con las anteriores intactas', async () => {
      const en = (id: string, n: number) => ({ ...version(n), ruta: `red-campus/documentos/${id}/${n}_x.pdf` });
      await assertSucceeds(sube('rcLider', 'c1', [en('c1', 1)]));
      await assertSucceeds(sube('rcLider', 'v1', [en('v1', 3), version(2), version(1)]));
      await assertSucceeds(sube('rcGestor', 'r1', [en('r1', 1)]));
      await assertFails(sube('rcGestor', 'c2', [en('c2', 1)]));
    });

    it('no se pueden agregar dos de golpe, ni quitar, ni reemplazar una anterior, ni saltarse el número, ni apuntar a la carpeta de otro documento', async () => {
      await assertFails(sube('rcLider', 'v1', [version(4), version(3), version(2), version(1)]));
      await assertFails(sube('rcLider', 'v1', [version(2)]));
      await assertFails(sube('rcLider', 'v1', []));
      // La nueva es válida (número 3, carpeta de este documento): lo que falla es tocar o quitar una anterior.
      const nueva = { ...version(3), ruta: 'red-campus/documentos/v1/3_x.pdf' };
      await assertFails(sube('rcLider', 'v1', [nueva, { ...version(2), nombreArchivo: 'cambiado.pdf' }, version(1)]));
      await assertFails(sube('rcLider', 'v1', [nueva, version(2), { ...version(1), tamano: 999 }]));
      await assertFails(sube('rcLider', 'v1', [nueva, { ...version(2), ruta: 'red-campus/documentos/otro/2_x.pdf' }, version(1)]));
      await assertFails(sube('rcLider', 'v1', [nueva, version(1)]));
      await assertFails(sube('rcLider', 'v1', [version(3), version(1)]));
      // La nueva va primero y con el número siguiente (3): una al final, o con otro número, no.
      await assertFails(sube('rcLider', 'v1', [version(2), version(1), version(3)]));
      await assertFails(sube('rcLider', 'v1', [version(7), version(2), version(1)]));
      await assertFails(sube('rcLider', 'v1', [version(2), version(2), version(1)]));
      // El archivo debe estar en la carpeta de este documento (v1), no en la de otro.
      await assertFails(sube('rcLider', 'v1', [{ ...version(3), ruta: 'red-campus/documentos/otro/3_x.pdf' }, version(2), version(1)]));
      await assertFails(sube('rcLider', 'v1', [{ ...version(3), ruta: 'perfil/alguien/3_x.pdf' }, version(2), version(1)]));
      await assertSucceeds(sube('rcLider', 'v1', [{ ...version(3), ruta: 'red-campus/documentos/v1/3_x.pdf' }, version(2), version(1)]));
    });

    it('una segunda subida con la lista que ya estaba desactualizada se rechaza (la lista debe crecer exactamente en uno)', async () => {
      const en = (n: number, nombre: string) => ({ ...version(n), nombreArchivo: nombre, ruta: `red-campus/documentos/c1/${n}_${nombre}` });
      await assertSucceeds(sube('rcLider', 'c1', [en(1, 'a.pdf')]));
      await assertFails(sube('rcLider', 'c1', [en(1, 'otra.pdf')]));
    });

    it('no se suben versiones a un documento bloqueado; el presupuesto lo sube Dirección Financiera', async () => {
      const en = (id: string, n: number) => ({ ...version(n), ruta: `red-campus/documentos/${id}/${n}_x.pdf` });
      await assertFails(sube('rcLider', 'ap1', [en('ap1', 2), version(1)]));
      await assertSucceeds(sube('rcFin', 'p1', [en('p1', 1)]));
      await assertFails(sube('rcLider', 'pr1', [en('pr1', 1)]));
      await assertFails(sube('rcGestor', 'pr1', [en('pr1', 1)]));
      for (const quien of ['rcAcad', 'rcJunta', 'rcSin']) await assertFails(sube(quien, 'c1', [en('c1', 1)]));
    });

    it('las versiones no se tocan al cambiar el estado', async () => {
      await assertFails(estado('rcLider', 'ap1', 'Firmado', { extra: { versiones: [] } }));
      await assertSucceeds(estado('rcLider', 'ap1', 'Firmado'));
    });
  });

  describe('cambiar el estado', () => {
    it('quien redacta manda a revisión, pero no aprueba, rechaza ni firma', async () => {
      await assertSucceeds(estado('rcGestor', 'c1', 'En revisión'));
      await assertSucceeds(estado('rcLider', 'v1', 'En revisión', { marca: '2026-11-10T11:00:00.000Z' }));
      for (const e of ['Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado']) await assertFails(estado('rcGestor', 'r1', e, { marca: `2026-11-10T12:00:0${e.length % 10}.000Z` }));
      await assertFails(estado('rcGestor', 'c2', 'En revisión'));
    });

    it('cada tipo lo aprueba su función: el Líder (convenio), Dirección Académica (informe), Dirección Financiera (presupuesto), y el acceso total', async () => {
      await assertSucceeds(estado('rcLider', 'r1', 'Aprobado'));
      await assertSucceeds(estado('rcAcad', 'ir1', 'Aprobado'));
      await assertSucceeds(estado('rcFin', 'pr1', 'Aprobado'));
      await sembrar(`${COL}/r2`, documento({ estado: 'En revisión' }));
      await assertSucceeds(estado('ceo', 'r2', 'Pendiente de firma'));
    });

    it('otra función no aprueba lo que no es suyo', async () => {
      await assertFails(estado('rcLider', 'ir1', 'Aprobado'));
      await assertFails(estado('rcLider', 'pr1', 'Aprobado'));
      await assertFails(estado('rcAcad', 'r1', 'Aprobado'));
      await assertFails(estado('rcAcad', 'pr1', 'Aprobado'));
      await assertFails(estado('rcFin', 'r1', 'Aprobado'));
      await assertFails(estado('rcFin', 'ir1', 'Aprobado'));
      for (const quien of ['rcJunta', 'rcSin', 'ia', 'tlLider']) await assertFails(estado(quien, 'r1', 'Aprobado'));
    });

    it('rechazar exige su evento con un motivo de al menos 3 caracteres, escrito por quien lo rechaza', async () => {
      await assertFails(estado('rcAcad', 'ir1', 'Rechazado', { evento: null }));
      await assertFails(estado('rcAcad', 'ir1', 'Rechazado', { motivo: 'no' }));
      await assertFails(estado('rcAcad', 'ir1', 'Rechazado', { motivo: '   ' }));
      await assertFails(estado('rcAcad', 'ir1', 'Rechazado', { evento: { entidadTipo: 'Proyecto' } }));
      await assertFails(estado('rcAcad', 'ir1', 'Rechazado', { evento: { valorNuevo: 'Aprobado' } }));
      await assertFails(estado('rcAcad', 'ir1', 'Rechazado', { evento: { responsable: correo('rcLider') } }));
      await assertSucceeds(estado('rcAcad', 'ir1', 'Rechazado', { motivo: 'Falta el anexo técnico' }));
      await assertSucceeds(estado('rcFin', 'pr1', 'Rechazado', { motivo: 'El monto no cuadra' }));
      await assertSucceeds(estado('rcLider', 'r1', 'Rechazado', { motivo: 'Se necesita otra cláusula' }));
    });

    it('un evento viejo no sirve para otro cambio: «no existía antes y existe después»', async () => {
      await sembrar('red_campus_historial/ir1__estado__' + MARCA_RC, eventoRC('rcAcad', 'Documento', 'ir1', { campo: 'estado', valorNuevo: 'Rechazado' }));
      await assertFails(estado('rcAcad', 'ir1', 'Rechazado', { motivo: 'Otra vez el mismo' }));
    });

    it('un documento bloqueado solo lo reabre quien lo aprueba o el Líder, con motivo; el Gestor y las demás funciones no', async () => {
      // Cada intento sobre su propio documento bloqueado: un cambio que sale bien lo desbloquea.
      const bloqueados = ['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8'];
      for (const id of bloqueados) await sembrar(`${COL}/${id}`, documento({ estado: 'Aprobado' }));
      await sembrar(`${COL}/xi`, documento({ tipo: 'Informe', estado: 'Aprobado' }));
      await sembrar(`${COL}/xp1`, documento({ tipo: 'Presupuesto', estado: 'Aprobado', visiblePara: [] }));
      await sembrar(`${COL}/xp2`, documento({ tipo: 'Presupuesto', estado: 'Firmado', visiblePara: [] }));
      await assertFails(estado('rcLider', 'x1', 'Borrador', { evento: null }));
      await assertFails(estado('rcLider', 'x1', 'Borrador', { motivo: 'no' }));
      await assertSucceeds(estado('rcLider', 'x1', 'Borrador', { motivo: 'Cambia la cláusula quinta' }));
      await assertFails(estado('rcGestor', 'x2', 'Borrador', { motivo: 'Quiero editarlo' }));
      await assertFails(estado('rcAcad', 'x3', 'Borrador', { motivo: 'No es mi tipo' }));
      await assertFails(estado('rcFin', 'xi', 'Borrador', { motivo: 'No es mi tipo' }));
      await assertSucceeds(estado('rcAcad', 'xi', 'En revisión', { motivo: 'Faltan cifras del último mes' }));
      await assertSucceeds(estado('rcLider', 'xp1', 'Borrador', { motivo: 'El Líder reabre lo financiero' }));
      await assertSucceeds(estado('rcFin', 'xp2', 'En revisión', { motivo: 'Cambió el aporte del aliado' }));
      await assertSucceeds(estado('ceo', 'x4', 'Borrador', { motivo: 'Lo pide la dirección' }));
    });

    it('el Líder reabre lo de una dirección pero no vuelve a aprobarlo: entrar a un estado aprobatorio es de quien aprueba el tipo', async () => {
      await assertFails(estado('rcLider', 'iap1', 'Firmado'));
      await assertSucceeds(estado('rcAcad', 'iap1', 'Firmado'));
    });

    it('de aprobado a firmado o a pendiente de firma no pide motivo, pero sí quien aprueba', async () => {
      await assertFails(estado('rcGestor', 'ap1', 'Firmado'));
      await assertSucceeds(estado('rcLider', 'ap1', 'Pendiente de firma'));
      await assertSucceeds(estado('rcAcad', 'iap1', 'Firmado'));
    });

    it('el cambio de estado solo cambia el estado: nada más viaja en el mismo documento', async () => {
      for (const extra of [{ nombre: 'Colado' }, { tipo: 'Contrato' }, { visiblePara: [] }, { aliadoId: 'a2' }]) {
        await assertFails(estado('rcLider', 'r1', 'Aprobado', { extra }));
      }
      await assertSucceeds(estado('rcLider', 'r1', 'Aprobado', { extra: { motivoEstado: 'Todo en orden' } }));
    });

    it('un estado que no existe se rechaza', async () => {
      await assertFails(estado('ceo', 'r1', 'Inventado'));
      await assertFails(estado('ceo', 'r1', 'aprobado'));
    });
  });

  describe('eliminar', () => {
    it('el Líder elimina un documento sin bloquear con su evento y motivo; sin evento, con motivo corto o con el evento de otra cosa, no', async () => {
      await assertFails(eliminarRC('rcLider', COL, 'c1', 'Documento', { evento: null }));
      await assertFails(eliminarRC('rcLider', COL, 'c1', 'Documento', { evento: { motivo: 'no' } }));
      await assertFails(eliminarRC('rcLider', COL, 'c1', 'Documento', { evento: { entidadTipo: 'Proyecto' } }));
      await assertFails(eliminarRC('rcLider', COL, 'c1', 'Documento', { idEvento: 'otro__eliminacion' }));
      await assertSucceeds(eliminarRC('rcLider', COL, 'c1', 'Documento'));
    });

    it('el Gestor, las direcciones (salvo con su presupuesto), la Junta y los demás no eliminan', async () => {
      for (const quien of ['rcGestor', 'rcAcad', 'rcJunta', 'rcSin', 'ia']) await assertFails(eliminarRC(quien, COL, 'i1', 'Documento'));
      await assertFails(eliminarRC('rcFin', COL, 'i1', 'Documento'));
    });

    it('un presupuesto lo elimina Dirección Financiera, no el Líder', async () => {
      await assertFails(eliminarRC('rcLider', COL, 'p1', 'Documento'));
      await assertSucceeds(eliminarRC('rcFin', COL, 'p1', 'Documento'));
    });

    it('uno bloqueado lo elimina solo quien lo puede reabrir', async () => {
      await assertSucceeds(eliminarRC('rcLider', COL, 'ap1', 'Documento'));
      await assertFails(eliminarRC('rcLider', COL, 'pap1', 'Documento'));
      await assertSucceeds(eliminarRC('rcFin', COL, 'pap1', 'Documento'));
      await assertSucceeds(eliminarRC('ceo', COL, 'iap1', 'Documento'));
    });
  });

  describe('historial de los documentos', () => {
    it('las direcciones dejan constancia de lo que hacen con documentos, y solo de eso', async () => {
      await assertSucceeds(setDoc(doc(como('rcAcad') as unknown as Firestore, 'red_campus_historial', 'h1'), eventoRC('rcAcad', 'Documento', 'ir1')));
      await assertSucceeds(setDoc(doc(como('rcFin') as unknown as Firestore, 'red_campus_historial', 'h2'), eventoRC('rcFin', 'Documento', 'pr1')));
      await assertFails(setDoc(doc(como('rcAcad') as unknown as Firestore, 'red_campus_historial', 'h3'), eventoRC('rcAcad', 'Aliado', 'a1')));
      await assertFails(setDoc(doc(como('rcFin') as unknown as Firestore, 'red_campus_historial', 'h4'), eventoRC('rcFin', 'Proyecto', 'p1')));
      await assertFails(setDoc(doc(como('rcJunta') as unknown as Firestore, 'red_campus_historial', 'h5'), eventoRC('rcJunta', 'Documento', 'ir1')));
    });
  });
});
