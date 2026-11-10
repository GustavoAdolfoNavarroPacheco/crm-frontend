import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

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
    await assertSucceeds(deleteDoc(doc(como('rcLider'), 'red_campus_aliados', 'e1')));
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
    for (const etapa of ['Contactado', 'En negociación', 'Formalizado', 'Finalizado']) {
      await assertSucceeds(updateDoc(doc(como('rcLider'), 'red_campus_oportunidades', 'o1'), { etapa }));
    }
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
    await assertSucceeds(deleteDoc(doc(como('rcLider'), 'red_campus_interacciones', 'i1')));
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
