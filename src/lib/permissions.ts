// Fuente única de verdad para roles y permisos. Reemplaza los tipos `Role`/`UserRole`
// que antes estaban duplicados en AuthContext.tsx, DataContext.tsx y ConfiguracionPage.tsx.
//
// Modelo: un usuario puede tener varios roles a la vez (`roles: RoleSlug[]`). Los permisos
// son la UNIÓN de todos sus roles — si alguno de ellos da acceso total, el usuario tiene
// acceso total, aunque también tenga roles restringidos.

import * as reglasTL from '@/features/tech-leap/reglas/permisos';
import type { FuncionTechLeap, AreaEscrituraTechLeap } from '@/features/tech-leap/reglas/permisos';

export type RoleSlug =
  | 'dev'
  | 'fullservice'
  | 'ceo'
  | 'coordinador-operaciones'
  | 'fullservice-desarrollo'
  | 'ia-academy'
  | 'tech-leap'
  | 'formacion'
  | 'area-ti'
  | 'area-cartera'
  | 'area-gerencia'
  | 'hubux'
  | 'red-campus';

export const ROLE_LABELS: Record<RoleSlug, string> = {
  dev: 'DEV',
  fullservice: 'FullService',
  ceo: 'CEO',
  'coordinador-operaciones': 'Coordinador de Operaciones',
  'fullservice-desarrollo': 'FullService Desarrollo',
  'ia-academy': 'IA Academy',
  'tech-leap': 'Tech Leap',
  formacion: 'Formación',
  'area-ti': 'Área TI',
  'area-cartera': 'Área Cartera',
  'area-gerencia': 'Área Gerencia',
  hubux: 'Hubux',
  'red-campus': 'Red Campus',
};

/** Lista de todos los slugs válidos, en el orden en que se muestran en los selectores. */
export const ALL_ROLES: RoleSlug[] = [
  'dev',
  'ceo',
  'coordinador-operaciones',
  'fullservice',
  'fullservice-desarrollo',
  'ia-academy',
  'tech-leap',
  'formacion',
  'area-ti',
  'area-cartera',
  'area-gerencia',
  'hubux',
  'red-campus',
];

/** Roles con acceso total real: ven y gestionan TODO, incluida la supervisión de todas las
 * áreas y la gestión de usuarios. 'fullservice' NO va aquí — es un área más (como IA
 * Academy), con acceso total a SUS PROPIOS módulos pero no al resto — ver
 * hasFullServiceAccess(). */
// Se deriva de la lista única de `reglas/permisos.ts` (la misma que usan las Cloud Functions): no pueden divergir.
export const FULL_ACCESS_ROLES: RoleSlug[] = [...reglasTL.ROLES_ACCESO_TOTAL];

/** Roles departamentales de solo lectura: Empresas / Clientes / Métricas Empresas / Usuarios (lectura). */
export const RESTRICTED_VIEW_ROLES: RoleSlug[] = [
  'fullservice-desarrollo',
  'ia-academy',
  'tech-leap',
  'formacion',
  'area-ti',
  'area-cartera',
  'area-gerencia',
  'hubux',
  'red-campus',
];

/** Roles que pueden gestionar `allowed_users` (crear/editar/revocar usuarios). */
export const USER_MANAGER_ROLES: RoleSlug[] = ['dev', 'ceo', 'coordinador-operaciones'];

/** Las cuatro áreas con su propio apartado «Usuarios»: el rol que define quién es del área, la marca de líder
 * que se guarda en `allowed_users`, su clave en `AdminsDeArea` y el módulo de la barra lateral. */
export const AREAS_USUARIOS = [
  { id: 'ia-academy', nombre: 'IA Academy', rol: 'ia-academy', marca: 'adminUsuariosIaAcademy', admin: 'iaAcademy', modulo: 'usuarios-ia-academy' },
  { id: 'tech-leap', nombre: 'Tech Leap', rol: 'tech-leap', marca: 'adminUsuariosTechLeap', admin: 'techLeap', modulo: 'usuarios-tech-leap' },
  { id: 'fullservice', nombre: 'FullService', rol: 'fullservice', marca: 'adminUsuariosFullService', admin: 'fullService', modulo: 'usuarios-fullservice' },
  { id: 'hubux', nombre: 'Hubux', rol: 'hubux', marca: 'adminUsuariosHubux', admin: 'hubux', modulo: 'usuarios-hubux' },
  { id: 'red-campus', nombre: 'Red Campus', rol: 'red-campus', marca: 'adminUsuariosRedCampus', admin: 'redCampus', modulo: 'usuarios-red-campus' },
] as const satisfies readonly {
  id: string;
  nombre: string;
  rol: RoleSlug;
  marca: keyof MarcasLiderDeArea;
  admin: keyof AdminsDeArea;
  modulo: ModuleKey;
}[];

export type AreaUsuariosId = (typeof AREAS_USUARIOS)[number]['id'];

/** Máximo de líderes que puede tener cada área. Lo hace cumplir `asignarLiderArea` (features/usuarios/data/lideresStore.ts)
 * (las reglas de Firestore no pueden contar documentos). */
export const MAX_LIDERES_POR_AREA = 3;

/** Quién lidera el apartado "Usuarios" de cada área. Es la marca guardada en el documento
 * `allowed_users/{email}` de la persona (campos `adminUsuariosIaAcademy` / `adminUsuariosTechLeap` /
 * `adminUsuariosFullService` / `adminUsuariosHubux`), que asignan DEV, CEO o Coordinador de Operaciones
 * desde Configuración › Usuarios. Es lo que las reglas de Firestore leen. */
export interface AdminsDeArea {
  iaAcademy: boolean;
  techLeap: boolean;
  fullService: boolean;
  hubux: boolean;
  redCampus: boolean;
}

export const SIN_ADMINS_DE_AREA: AdminsDeArea = { iaAcademy: false, techLeap: false, fullService: false, hubux: false, redCampus: false };

/** Las marcas tal como se guardan en `allowed_users`. */
export interface MarcasLiderDeArea {
  adminUsuariosIaAcademy?: unknown;
  adminUsuariosTechLeap?: unknown;
  adminUsuariosFullService?: unknown;
  adminUsuariosHubux?: unknown;
  adminUsuariosRedCampus?: unknown;
}

/** Lee las marcas de liderazgo de un documento de `allowed_users` (cualquier valor que no sea `true` cuenta como no). */
export function adminsDeAreaDe(data: MarcasLiderDeArea | null | undefined): AdminsDeArea {
  return {
    iaAcademy: data?.adminUsuariosIaAcademy === true,
    techLeap: data?.adminUsuariosTechLeap === true,
    fullService: data?.adminUsuariosFullService === true,
    hubux: data?.adminUsuariosHubux === true,
    redCampus: data?.adminUsuariosRedCampus === true,
  };
}

/** "Función dentro del área" para quien tiene el rol 'tech-leap' — resuelve la decisión abierta
 * §13.2 de la especificación funcional del módulo: determina qué tipos de documento de
 * formalización puede aprobar cada persona (ver AREA_APROBADORA_POR_TIPO en
 * features/tech-leap/data/documentosFormalizacionData.ts). No es un rol nuevo — es un campo
 * adicional en `allowed_users` que solo aplica dentro del rol 'tech-leap', mismo tipo de "scope
 * dentro de un rol" que ya resuelve trainerScope.ts para trainers de IA Academy. */
// Fuente única de las reglas de Tech Leap (compartida con las Cloud Functions): aquí solo se
// reexportan con la firma de roles del CRM. Ver src/features/tech-leap/reglas/permisos.ts.
export type { FuncionTechLeap, AreaEscrituraTechLeap } from '@/features/tech-leap/reglas/permisos';

// Función de Red Campus (Líder, Gestor de proyectos, Dirección Financiera, Dirección Académica, Junta Directiva): misma idea que la de Tech Leap.
export type { FuncionRedCampus, RecursoRedCampus } from '@/features/red-campus/reglas/permisos';
export { FUNCIONES_RED_CAMPUS } from '@/features/red-campus/reglas/permisos';
export { FUNCIONES_TECH_LEAP, FUNCIONES_ESCRITURA_TECH_LEAP } from '@/features/tech-leap/reglas/permisos';

/** Todos los módulos con control de acceso (cada uno es una ruta o una sección de la barra lateral). Es la lista que
 * recorre `wiki/09-acceso-por-rol.md` (generada y comprobada por `permissions.matriz.test.ts`). */
export const MODULE_KEYS = [
  'empresas',
  'dashboard-fullservice',
  'proyectos',
  'facturacion',
  'cartera',
  'proyeccion',
  'clientes',
  'orbit',
  'chatbot',
  'metricas-proyectos',
  'metricas-empresas',
  'dashboard-direccion',
  'metricas-cartera',
  'metricas-comercial',
  'guia-ia-academy',
  'dashboard-ia-academy',
  'formaciones-ia-academy',
  'calendario-ia-academy',
  'estudiantes-ia-academy',
  'solicitudes-ia-academy',
  'oportunidades-ia-academy',
  'herramientas-ia',
  'config-categorias',
  'config-comerciales',
  'config-lineas',
  'config-metas',
  'config-catalogos',
  'config-usuarios',
  'config-permisos',
  'usuarios-ia-academy',
  'config-shell',
  'guia-tech-leap',
  'dashboard-tech-leap',
  'oportunidades-tech-leap',
  'vacantes-tech-leap',
  'candidatos-tech-leap',
  'vinculaciones-tech-leap',
  'reportes-tech-leap',
  'tareas-tech-leap',
  'usuarios-tech-leap',
  'usuarios-fullservice',
  'usuarios-hubux',
  'usuarios-red-campus',
  'guia-red-campus',
  'dashboard-red-campus',
  'aliados-red-campus',
  'oportunidades-red-campus',
  'compromisos-red-campus',
  'proyectos-red-campus',
  'documentos-red-campus',
  'finanzas-red-campus',
  'reasignacion-red-campus',
  'guia-hubux',
  'dashboard-hubux',
  'oportunidades-hubux',
  'agendamiento-hubux',
  'facturacion-hubux',
  'reportes-hubux',
] as const;

export type ModuleKey = (typeof MODULE_KEYS)[number];

/** Módulos generales, disponibles para cualquier rol válido (incluido FullService, que ya
 * no es "acceso total" pero sigue viendo Empresas/Clientes/Métricas Empresas igual que
 * cualquier otra área) — ver "Apartados Generales" / "Métricas Generales" en la barra
 * lateral. 'config-usuarios' no va aquí: es exclusivo de DEV/CEO/Coordinador de Operaciones
 * (ver canAccessModule). */
const RESTRICTED_VIEW_MODULES: ModuleKey[] = ['empresas', 'clientes', 'metricas-empresas'];

/** Roles de las cuatro áreas que tiene Orbit (FullService, IA Academy, Tech Leap y Hubux): con uno de ellos, o supervisando todas, se usa Orbit. */
const ROLES_DE_AREA_CON_ORBIT: RoleSlug[] = ['fullservice', 'ia-academy', 'tech-leap', 'hubux'];

/** Módulos propios del área FullService (no acceso total): Proyectos, Facturación, Cartera,
 * Proyección, ChatBot, sus métricas y sus catálogos de Configuración. */
const FULLSERVICE_MODULES: ModuleKey[] = [
  'dashboard-fullservice',
  'proyectos',
  'facturacion',
  'cartera',
  'proyeccion',
  'chatbot',
  'metricas-proyectos',
  'metricas-cartera',
  'metricas-comercial',
  'config-categorias',
  'config-comerciales',
  'config-lineas',
  'config-metas',
  'config-catalogos',
];

export function hasFullAccess(roles: RoleSlug[]): boolean {
  return roles.some((r) => FULL_ACCESS_ROLES.includes(r));
}

/** FullService es un área con acceso total a SUS PROPIOS módulos (Proyectos, Facturación,
 * Cartera, Proyección y sus catálogos) — igual patrón que hasIaAcademyAccess() en
 * firestore.rules, no acceso total a la app. Todo lo que hoy en el código se llama
 * "canModify" (DataContext, ProyectosPage, FacturacionPage, CarteraEmpresaDetallePage,
 * ConfiguracionPage, FaseCotizacion) en realidad siempre gateaba módulos propios de
 * FullService, así que usa esta función — no hasFullAccess. */
export function hasFullServiceAccess(roles: RoleSlug[]): boolean {
  return hasFullAccess(roles) || roles.includes('fullservice');
}

/** Tiene algún rol restringido y ninguno de acceso total (la unión de roles no lo eleva). */
export function hasRestrictedView(roles: RoleSlug[]): boolean {
  return !hasFullAccess(roles) && roles.some((r) => RESTRICTED_VIEW_ROLES.includes(r));
}

export function canManageUsers(roles: RoleSlug[]): boolean {
  return roles.some((r) => USER_MANAGER_ROLES.includes(r));
}

/** Quien puede agregar personas a «Usuarios» de un área: DEV/CEO/Coordinador de Operaciones en cualquiera, y un líder
 * (con la marca del área Y el rol del área) solo en la suya. El resto únicamente ve. La barrera real son las reglas de Firestore. */
export function puedeAdministrarUsuariosDeArea(roles: RoleSlug[], admins: AdminsDeArea, area: AreaUsuariosId): boolean {
  if (canManageUsers(roles)) return true;
  const def = AREAS_USUARIOS.find((a) => a.id === area);
  return !!def && roles.includes(def.rol) && admins[def.admin];
}

export function canAccessModule(roles: RoleSlug[], module: ModuleKey): boolean {
  // "Cascarón" de /configuracion/:tab: la ruta es una sola para sus pestañas (sectores,
  // ciudades, estados, usuarios — categorías, comerciales, líneas y metas se trasladaron a
  // /fullservice/..., con su propio módulo config-*), y ConfiguracionPage ya
  // hace su propio control fino por pestaña (canAccessTab) y redirige si la pestaña puntual no
  // corresponde. Esta regla solo decide si puede entrar al cascarón: cualquiera que vaya a ver
  // AL MENOS una pestaña (sus propios catálogos vía hasFullServiceAccess, o "Usuarios" en modo
  // lectura vía hasRestrictedView) — antes exigía por error 'config-usuarios' para las 8, lo
  // que bloqueaba a FullService de sus propios catálogos (Categorías, Comerciales, Líneas,
  // Metas), aunque la barra lateral sí se los mostrara.
  if (module === 'config-shell') {
    return hasFullServiceAccess(roles) || hasRestrictedView(roles);
  }
  // «Usuarios» de cada área (IA Academy, Tech Leap, FullService, Hubux): lo VE cualquier persona
  // del área, y también quien supervisa todas (DEV/CEO/Coordinador de Operaciones). Ver no es
  // administrar: agregar personas solo lo hace quien lidera el área (ver `puedeAdministrarUsuariosDeArea`).
  // Se revisa antes que hasFullAccess para que otras áreas con acceso total no lo vean.
  const areaDeUsuarios = AREAS_USUARIOS.find((a) => a.modulo === module);
  if (areaDeUsuarios) {
    return roles.some((r) => USER_MANAGER_ROLES.includes(r)) || roles.includes(areaDeUsuarios.rol);
  }

  // En desarrollo local (QA), permitir inspección visual de las 3 páginas Guía
  if (import.meta.env.DEV && (module === 'guia-ia-academy' || module === 'guia-tech-leap' || module === 'guia-hubux' || module === 'guia-red-campus')) {
    return true;
  }

  // Usuarios "clásico" (Configuración > Usuarios): exclusivo de quien gestiona allowed_users
  // (DEV/CEO/Coordinador de Operaciones) — ni FullService ni los roles de solo-vista (incluido
  // ia-academy, que ahora tiene el suyo propio arriba) lo ven.
  if (module === 'config-usuarios') {
    return roles.some((r) => USER_MANAGER_ROLES.includes(r));
  }
  // Panel de las cinco áreas. Solo quien supervisa todas (DEV, CEO, Coordinador de Operaciones).
  // Se revisa antes de hasFullAccess para que el criterio quede explícito y no dependa del
  // catch-all: FullService y el resto de áreas no lo ven.
  if (module === 'dashboard-direccion') {
    return roles.some((r) => USER_MANAGER_ROLES.includes(r));
  }
  // Herramientas de IA Academy (Dashboard, Formaciones, Calendario, Estudiantes, Solicitudes,
  // Permisos) son exclusivas de ese rol: se abren a él y a quienes supervisan el área (DEV,
  // CEO, Coordinador de Operaciones), pero NO al resto de acceso total (p. ej. FullService) ni
  // a otros roles de solo-vista — por eso se revisan TODAS antes que hasFullAccess: FullService
  // también tiene acceso total y si se revisara después, colaría por esa vía (bug real: así
  // aparecían y eran accesibles para FullService, no solo un problema de la barra lateral).
  if (
    module === 'config-permisos' ||
    module === 'guia-ia-academy' ||
    module === 'calendario-ia-academy' ||
    module === 'dashboard-ia-academy' ||
    module === 'formaciones-ia-academy' ||
    module === 'estudiantes-ia-academy' ||
    module === 'solicitudes-ia-academy' ||
    module === 'oportunidades-ia-academy' ||
    module === 'herramientas-ia'
  ) {
    return roles.includes('ia-academy') || roles.some((r) => USER_MANAGER_ROLES.includes(r));
  }
  // Herramientas de Tech Leap (Empleabilidad): mismo criterio que el bloque de IA Academy justo
  // arriba — exclusivas del rol 'tech-leap' o de quien supervisa todas las áreas, revisado antes
  // de FULLSERVICE_MODULES/hasFullAccess para que ningún otro rol de "acceso a sus propios
  // módulos" (p. ej. FullService) cuele por esa vía.
  if (
    module === 'guia-tech-leap' ||
    module === 'dashboard-tech-leap' ||
    module === 'oportunidades-tech-leap' ||
    module === 'vacantes-tech-leap' ||
    module === 'candidatos-tech-leap' ||
    module === 'vinculaciones-tech-leap' ||
    module === 'reportes-tech-leap' ||
    module === 'tareas-tech-leap'
  ) {
    return roles.includes('tech-leap') || roles.some((r) => USER_MANAGER_ROLES.includes(r));
  }
  // Módulos propios de Hubux (Comercial · espacios del ecosistema): mismo criterio que el bloque
  // de Tech Leap justo arriba — exclusivos del rol 'hubux' o de quien supervisa todas las áreas.
  if (module === 'guia-hubux' || module === 'dashboard-hubux' || module === 'oportunidades-hubux' || module === 'agendamiento-hubux' || module === 'facturacion-hubux' || module === 'reportes-hubux') {
    return roles.includes('hubux') || roles.some((r) => USER_MANAGER_ROLES.includes(r));
  }
  // Módulos propios de Red Campus (alianzas estratégicas): mismo criterio que Hubux — exclusivos del rol 'red-campus' o de quien supervisa todas las áreas.
  if (module === 'guia-red-campus' || module === 'dashboard-red-campus' || module === 'aliados-red-campus' || module === 'oportunidades-red-campus' || module === 'compromisos-red-campus' || module === 'proyectos-red-campus' || module === 'documentos-red-campus' || module === 'finanzas-red-campus' || module === 'reasignacion-red-campus') {
    return roles.includes('red-campus') || roles.some((r) => USER_MANAGER_ROLES.includes(r));
  }
  // Orbit, el asistente general: lo usa cualquiera que tenga acceso a alguna de las cuatro áreas (el rol propio de la área, o supervisarla).
  // Mismo criterio que el servidor: functions/asistenteAreas/registro.js (tieneAcceso) y hasOrbitAccess() en firestore.rules.
  if (module === 'orbit') {
    return roles.some((r) => ROLES_DE_AREA_CON_ORBIT.includes(r)) || roles.some((r) => USER_MANAGER_ROLES.includes(r));
  }
  // Módulos propios de FullService: para el rol fullservice o para quien supervisa todas las
  // áreas (DEV/CEO/Coordinador de Operaciones) — mismo criterio que hasFullServiceAccess().
  if (FULLSERVICE_MODULES.includes(module)) return hasFullServiceAccess(roles);
  if (hasFullAccess(roles)) return true;
  // Empresas/Clientes/Métricas Empresas: cualquier rol válido, sea de acceso total, de área
  // (incluido FullService) o de solo-vista — es el apartado común a todos.
  if (RESTRICTED_VIEW_MODULES.includes(module)) return roles.length > 0;
  return false;
}

/** Empresas (y sus catálogos: clientes/contactos, sectores, ciudades) son editables por cualquier rol válido. */
export function canModifyEmpresas(roles: RoleSlug[]): boolean {
  return roles.length > 0;
}

/** Tiene 'coordinador-operaciones' y ningún rol que lo eleve por encima de esa restricción. */
export function isCoordinadorOperacionesOnly(roles: RoleSlug[]): boolean {
  return roles.includes('coordinador-operaciones') && !roles.includes('ceo') && !roles.includes('dev');
}

/** Un Coordinador de Operaciones "puro" no puede editar/revocar a ningún usuario con rol CEO. */
export function canEditUser(actorRoles: RoleSlug[], targetRoles: RoleSlug[]): boolean {
  if (isCoordinadorOperacionesOnly(actorRoles) && targetRoles.includes('ceo')) return false;
  return true;
}

/** Permisos por función de Tech Leap — la UI los usa para ocultar o deshabilitar; la barrera real
 * son firestore.rules (web) y las mismas reglas en las Cloud Functions (asistente). La lógica vive
 * en una sola parte: src/features/tech-leap/reglas/permisos.ts. */
export function puedeAprobarDocumentoTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined, funcionRequerida: FuncionTechLeap): boolean {
  return reglasTL.puedeAprobarDocumentoTechLeap(roles, funcion, funcionRequerida);
}

/** Eliminar Oportunidad/Vacante/Candidato/Vinculación: solo Líderes o acceso total (§4.4). */
export function puedeEliminarTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  return reglasTL.puedeEliminarTechLeap(roles, funcion);
}

/** Valores comerciales (Comercial y Líderes, §4.3). Restricción de PRESENTACIÓN: el dato sigue
 * llegando al navegador, así que no reemplaza una barrera real. */
export function puedeVerValoresComercialesTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  return reglasTL.puedeVerValoresComercialesTechLeap(roles, funcion);
}

/** Valores de vinculación y facturación (además Financiera y Administrativa/Jurídica). */
export function puedeVerValoresVinculacionTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  return reglasTL.puedeVerValoresVinculacionTechLeap(roles, funcion);
}

/** Salario o presupuesto de una vacante (ver reglas/permisos.ts). */
export function puedeVerSalarioVacanteTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  return reglasTL.puedeVerSalarioVacanteTechLeap(roles, funcion);
}

/** Datos personales de un candidato: documento, correo, teléfono, hoja de vida, soportes… (ver reglas/permisos.ts). */
export function puedeVerDatosPersonalesCandidatoTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  return reglasTL.puedeVerDatosPersonalesCandidatoTechLeap(roles, funcion);
}

/** Documentos de formalización y sus archivos (ver reglas/permisos.ts). */
export function puedeVerDocumentosFormalizacionTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  return reglasTL.puedeVerDocumentosFormalizacionTechLeap(roles, funcion);
}

export function puedeEscribirTechLeap(area: AreaEscrituraTechLeap, roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  return reglasTL.puedeEscribirTechLeap(area, roles, funcion);
}

/** Saltarse los requisitos de una etapa: solo Líderes o acceso total. */
export function puedeOmitirRequisitosTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  return reglasTL.puedeOmitirRequisitosTechLeap(roles, funcion);
}

/** Normaliza cualquier valor leído de Firestore a un array de slugs válidos conocidos. */
export function normalizeRoles(value: unknown): RoleSlug[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is RoleSlug => ALL_ROLES.includes(v as RoleSlug));
}

/**
 * Roles de un documento de `allowed_users`. Un documento creado a mano (por ejemplo desde la consola de Firebase) puede no tener `roles`:
 * entonces se deriva del campo `role` (string) legado, y si tampoco existe, la persona queda sin roles. Nunca devuelve `undefined`: el resto
 * de la app lee `roles.includes(...)` sin comprobarlo.
 */
export function rolesDeDocumento(data: { roles?: unknown; role?: unknown }): RoleSlug[] {
  return Array.isArray(data.roles) ? normalizeRoles(data.roles) : normalizeRoles(data.role ? [data.role] : []);
}
