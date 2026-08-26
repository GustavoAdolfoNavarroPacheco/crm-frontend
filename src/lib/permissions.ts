// Fuente única de verdad para roles y permisos. Reemplaza los tipos `Role`/`UserRole`
// que antes estaban duplicados en AuthContext.tsx, DataContext.tsx y ConfiguracionPage.tsx.
//
// Modelo: un usuario puede tener varios roles a la vez (`roles: RoleSlug[]`). Los permisos
// son la UNIÓN de todos sus roles — si alguno de ellos da acceso total, el usuario tiene
// acceso total, aunque también tenga roles restringidos.

export type RoleSlug =
  | 'dev'
  | 'fullservice'
  | 'ceo'
  | 'coordinador-operaciones'
  | 'fullservice-desarrollo'
  | 'ia-academy'
  | 'teach-leap'
  | 'formacion'
  | 'area-ti'
  | 'area-cartera'
  | 'area-gerencia';

export const ROLE_LABELS: Record<RoleSlug, string> = {
  dev: 'DEV',
  fullservice: 'FullService',
  ceo: 'CEO',
  'coordinador-operaciones': 'Coordinador de Operaciones',
  'fullservice-desarrollo': 'FullService Desarrollo',
  'ia-academy': 'IA Academy',
  'teach-leap': 'Teach Leap',
  formacion: 'Formación',
  'area-ti': 'Área TI',
  'area-cartera': 'Área Cartera',
  'area-gerencia': 'Área Gerencia',
};

/** Lista de todos los slugs válidos, en el orden en que se muestran en los selectores. */
export const ALL_ROLES: RoleSlug[] = [
  'dev',
  'ceo',
  'coordinador-operaciones',
  'fullservice',
  'fullservice-desarrollo',
  'ia-academy',
  'teach-leap',
  'formacion',
  'area-ti',
  'area-cartera',
  'area-gerencia',
];

/** Roles con acceso total a todas las secciones de negocio (equivalente al `dev` original). */
export const FULL_ACCESS_ROLES: RoleSlug[] = ['dev', 'fullservice', 'ceo', 'coordinador-operaciones'];

/** Roles departamentales de solo lectura: Empresas / Clientes / Métricas Empresas / Usuarios (lectura). */
export const RESTRICTED_VIEW_ROLES: RoleSlug[] = [
  'fullservice-desarrollo',
  'ia-academy',
  'teach-leap',
  'formacion',
  'area-ti',
  'area-cartera',
  'area-gerencia',
];

/** Roles que pueden gestionar `allowed_users` (crear/editar/revocar usuarios). */
export const USER_MANAGER_ROLES: RoleSlug[] = ['dev', 'ceo', 'coordinador-operaciones'];

export type ModuleKey =
  | 'empresas'
  | 'proyectos'
  | 'facturacion'
  | 'cartera'
  | 'proyeccion'
  | 'clientes'
  | 'chatbot'
  | 'metricas-proyectos'
  | 'metricas-empresas'
  | 'metricas-cartera'
  | 'metricas-comercial'
  | 'dashboard-ia-academy'
  | 'formaciones-ia-academy'
  | 'config-categorias'
  | 'config-comerciales'
  | 'config-lineas'
  | 'config-metas'
  | 'config-usuarios';

/** Módulos visibles para un usuario cuyo único acceso viene de roles restringidos. */
const RESTRICTED_VIEW_MODULES: ModuleKey[] = ['empresas', 'clientes', 'metricas-empresas', 'config-usuarios'];

export function hasFullAccess(roles: RoleSlug[]): boolean {
  return roles.some((r) => FULL_ACCESS_ROLES.includes(r));
}

/** Tiene algún rol restringido y ninguno de acceso total (la unión de roles no lo eleva). */
export function hasRestrictedView(roles: RoleSlug[]): boolean {
  return !hasFullAccess(roles) && roles.some((r) => RESTRICTED_VIEW_ROLES.includes(r));
}

export function canManageUsers(roles: RoleSlug[]): boolean {
  return roles.some((r) => USER_MANAGER_ROLES.includes(r));
}

export function canAccessModule(roles: RoleSlug[], module: ModuleKey): boolean {
  if (hasFullAccess(roles)) return true;
  // El Dashboard y Formaciones de IA Academy son exclusivos de ese rol: no se
  // abren a los demás roles de solo-vista (teach-leap, formación, área-ti, ...)
  // vía RESTRICTED_VIEW_MODULES.
  if (module === 'dashboard-ia-academy' || module === 'formaciones-ia-academy') return roles.includes('ia-academy');
  if (hasRestrictedView(roles)) return RESTRICTED_VIEW_MODULES.includes(module);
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

/** Normaliza cualquier valor leído de Firestore a un array de slugs válidos conocidos. */
export function normalizeRoles(value: unknown): RoleSlug[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is RoleSlug => ALL_ROLES.includes(v as RoleSlug));
}
