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
  | 'tech-leap'
  | 'formacion'
  | 'area-ti'
  | 'area-cartera'
  | 'area-gerencia'
  | 'hubux';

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
];

/** Roles con acceso total real: ven y gestionan TODO, incluida la supervisión de todas las
 * áreas y la gestión de usuarios. 'fullservice' NO va aquí — es un área más (como IA
 * Academy), con acceso total a SUS PROPIOS módulos pero no al resto — ver
 * hasFullServiceAccess(). */
export const FULL_ACCESS_ROLES: RoleSlug[] = ['dev', 'ceo', 'coordinador-operaciones'];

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
];

/** Roles que pueden gestionar `allowed_users` (crear/editar/revocar usuarios). */
export const USER_MANAGER_ROLES: RoleSlug[] = ['dev', 'ceo', 'coordinador-operaciones'];

/** Correos de los admins de IA Academy: además de DEV/CEO/Coordinador de Operaciones, son
 * los únicos que ven y gestionan el apartado "Usuarios" propio del área — los trainers del
 * rol ia-academy (Jorge Cristancho, Juan Florez, Santiago Laguado, Sergio Rojas) no lo ven. */
export const IA_ACADEMY_ADMIN_EMAILS = [
  'alexandra.villamizar@campuslands.com',
  'ana.castro@campuslands.com',
  'maria.gongora@campuslands.com',
  'gabriela.pedraza@campuslands.com',
];

export function isIaAcademyUsuariosAdmin(email?: string | null): boolean {
  if (!email) return false;
  return IA_ACADEMY_ADMIN_EMAILS.includes(email.toLowerCase().trim());
}

/** Correos de las personas de Tech Leap que pueden asignar la "función dentro del área" a sus
 * compañeros — mismo patrón que IA_ACADEMY_ADMIN_EMAILS. El resto de las personas con rol
 * 'tech-leap' no ven este apartado, aunque sí ven (de solo lectura) su propia función asignada. */
export const TECH_LEAP_USUARIOS_ADMIN_EMAILS = [
  'karolain.huerfano@campuslands.com',
  'sara.lozano@campuslands.com',
  'marcela.parra@campuslands.com',
  'claudia.murillo@campuslands.com',
];

export function isTechLeapUsuariosAdmin(email?: string | null): boolean {
  if (!email) return false;
  return TECH_LEAP_USUARIOS_ADMIN_EMAILS.includes(email.toLowerCase().trim());
}

/** "Función dentro del área" para quien tiene el rol 'tech-leap' — resuelve la decisión abierta
 * §13.2 de la especificación funcional del módulo: determina qué tipos de documento de
 * formalización puede aprobar cada persona (ver AREA_APROBADORA_POR_TIPO en
 * features/tech-leap/data/documentosFormalizacionData.ts). No es un rol nuevo — es un campo
 * adicional en `allowed_users` que solo aplica dentro del rol 'tech-leap', mismo tipo de "scope
 * dentro de un rol" que ya resuelve trainerScope.ts para trainers de IA Academy. */
export type FuncionTechLeap = 'Comercial' | 'Operativo' | 'Líderes' | 'Administrativa/Jurídica' | 'Financiera';

export const FUNCIONES_TECH_LEAP: FuncionTechLeap[] = ['Comercial', 'Operativo', 'Líderes', 'Administrativa/Jurídica', 'Financiera'];

export type ModuleKey =
  | 'empresas'
  | 'dashboard-fullservice'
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
  | 'guia-ia-academy'
  | 'dashboard-ia-academy'
  | 'formaciones-ia-academy'
  | 'calendario-ia-academy'
  | 'estudiantes-ia-academy'
  | 'solicitudes-ia-academy'
  | 'oportunidades-ia-academy'
  | 'herramientas-ia'
  | 'config-categorias'
  | 'config-comerciales'
  | 'config-lineas'
  | 'config-metas'
  | 'config-usuarios'
  | 'config-permisos'
  | 'usuarios-ia-academy'
  | 'config-shell'
  | 'guia-tech-leap'
  | 'dashboard-tech-leap'
  | 'oportunidades-tech-leap'
  | 'vacantes-tech-leap'
  | 'candidatos-tech-leap'
  | 'vinculaciones-tech-leap'
  | 'reportes-tech-leap'
  | 'tareas-tech-leap'
  | 'chatbot-tech-leap'
  | 'usuarios-tech-leap'
  | 'guia-hubux'
  | 'dashboard-hubux'
  | 'oportunidades-hubux'
  | 'agendamiento-hubux'
  | 'facturacion-hubux'
  | 'reportes-hubux';

/** Módulos generales, disponibles para cualquier rol válido (incluido FullService, que ya
 * no es "acceso total" pero sigue viendo Empresas/Clientes/Métricas Empresas igual que
 * cualquier otra área) — ver "Apartados Generales" / "Métricas Generales" en la barra
 * lateral. 'config-usuarios' no va aquí: es exclusivo de DEV/CEO/Coordinador de Operaciones
 * (ver canAccessModule). */
const RESTRICTED_VIEW_MODULES: ModuleKey[] = ['empresas', 'clientes', 'metricas-empresas'];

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

export function canAccessModule(roles: RoleSlug[], module: ModuleKey, email?: string | null): boolean {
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
  // Usuarios de IA Academy: exclusivo de los admins del área (por correo, no por rol — los
  // trainers también tienen el rol ia-academy) más DEV/CEO/Coordinador de Operaciones. Se
  // revisa antes que hasFullAccess porque FullService (también acceso total) NO debe verlo.
  if (module === 'usuarios-ia-academy') {
    return roles.some((r) => USER_MANAGER_ROLES.includes(r)) || (roles.includes('ia-academy') && isIaAcademyUsuariosAdmin(email));
  }
  // Usuarios de Tech Leap: mismo patrón que Usuarios de IA Academy justo arriba — exclusivo de
  // los admins del área (por correo, no por rol) más DEV/CEO/Coordinador de Operaciones. Aquí es
  // donde se asigna la "función dentro del área" (Comercial/Operativo/Líderes/Administrativa-
  // Jurídica/Financiera) a cada persona con rol 'tech-leap' — ya no se hace desde el Usuarios
  // general de Configuración.
  if (module === 'usuarios-tech-leap') {
    return roles.some((r) => USER_MANAGER_ROLES.includes(r)) || (roles.includes('tech-leap') && isTechLeapUsuariosAdmin(email));
  }

  // En desarrollo local (QA), permitir inspección visual de las 3 páginas Guía
  if (import.meta.env.DEV && (module === 'guia-ia-academy' || module === 'guia-tech-leap' || module === 'guia-hubux')) {
    return true;
  }

  // Usuarios "clásico" (Configuración > Usuarios): exclusivo de quien gestiona allowed_users
  // (DEV/CEO/Coordinador de Operaciones) — ni FullService ni los roles de solo-vista (incluido
  // ia-academy, que ahora tiene el suyo propio arriba) lo ven.
  if (module === 'config-usuarios') {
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
    module === 'tareas-tech-leap' ||
    module === 'chatbot-tech-leap'
  ) {
    return roles.includes('tech-leap') || roles.some((r) => USER_MANAGER_ROLES.includes(r));
  }
  // Módulos propios de Hubux (Comercial · espacios del ecosistema): mismo criterio que el bloque
  // de Tech Leap justo arriba — exclusivos del rol 'hubux' o de quien supervisa todas las áreas.
  if (module === 'guia-hubux' || module === 'dashboard-hubux' || module === 'oportunidades-hubux' || module === 'agendamiento-hubux' || module === 'facturacion-hubux' || module === 'reportes-hubux') {
    return roles.includes('hubux') || roles.some((r) => USER_MANAGER_ROLES.includes(r));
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

/** Puede aprobar/rechazar un documento de formalización de Tech Leap cuyo tipo requiere la
 * función `funcionRequerida` — acceso total (DEV/CEO/Coordinador) siempre puede, igual que el
 * resto de acciones sensibles del módulo (§9.2); cualquier otro usuario con rol 'tech-leap'
 * necesita tener esa función asignada en `allowed_users`. Misma regla espejada en
 * firestore.rules (puedeAprobarDocumentoTechLeap) — esto es solo la UI, no la barrera real. */
export function puedeAprobarDocumentoTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined, funcionRequerida: FuncionTechLeap): boolean {
  if (hasFullAccess(roles)) return true;
  return funcion === funcionRequerida;
}

/** Puede eliminar una Oportunidad/Vacante/Candidato/Vinculación de Tech Leap — restringido a
 * Líderes (decisión confirmada con el área, verificación de requerimientos §4.4) además de
 * acceso total. Misma regla espejada en firestore.rules (puedeEliminarTechLeap) — esto es solo
 * la UI (ocultar/deshabilitar el botón), no la barrera real. */
export function puedeEliminarTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  if (hasFullAccess(roles)) return true;
  return funcion === 'Líderes';
}

/** Ver los valores comerciales (valor estimado de una Oportunidad, valor acordado de una
 * Vinculación) — restringido a Comercial y Líderes además de acceso total (decisión confirmada
 * con el área, verificación de requerimientos §4.3: "información comercial sensible"). Para
 * cualquier otra función, la UI debe mostrar el valor oculto (p. ej. "•••••") en vez del
 * monto real — es una restricción solo de PRESENTACIÓN: Firestore sigue entregando el
 * documento completo (no hay forma práctica de ocultar un campo puntual sin separar el dato en
 * otra colección), así que no reemplaza una barrera real para quien inspeccione la red. */
export function puedeVerValoresComercialesTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  if (hasFullAccess(roles)) return true;
  return funcion === 'Comercial' || funcion === 'Líderes';
}

/** Valores de una Vinculación y su facturación (valor acordado, facturas, pagos): además de
 * Comercial y Líderes, los necesitan Financiera (registra facturas y pagos) y Administrativa/
 * Jurídica (formaliza las condiciones) — levantamiento del área, §4.2/§4.3. Queda fuera solo
 * Operativo, que trabaja candidatos y procesos de selección. Igual que los valores comerciales,
 * es una restricción de pantalla y exportación: el dato sigue llegando al navegador. */
export function puedeVerValoresVinculacionTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  if (hasFullAccess(roles)) return true;
  return funcion === 'Comercial' || funcion === 'Líderes' || funcion === 'Financiera' || funcion === 'Administrativa/Jurídica';
}

/** Áreas de datos de Tech Leap sobre las que se controla quién puede ESCRIBIR (crear/editar/mover). */
export type AreaEscrituraTechLeap = 'oportunidades' | 'vacantes' | 'candidatos' | 'postulaciones' | 'vinculaciones' | 'facturacion';

/** Matriz de escritura por función (levantamiento §4.2, confirmada con el área): Comercial lleva
 * oportunidades y vacantes; Operativo, candidatos y sus postulaciones; Administrativa/Jurídica
 * participa en vinculaciones (estado y documentos); Financiera, facturas y pagos; Líderes y acceso
 * total, todo. Leer siempre está permitido a todo el área; tareas, actividades y documentos de
 * formalización quedan abiertos (los documentos ya tienen su propia regla de aprobación).
 * Espejo de las reglas de firestore.rules (tech_leap_*) y de techLeapAcciones.js — si cambia la
 * matriz, cambia en los tres. Quien no tiene función asignada solo puede leer. */
export const FUNCIONES_ESCRITURA_TECH_LEAP: Record<AreaEscrituraTechLeap, FuncionTechLeap[]> = {
  oportunidades: ['Comercial', 'Líderes'],
  vacantes: ['Comercial', 'Líderes'],
  candidatos: ['Operativo', 'Líderes'],
  postulaciones: ['Operativo', 'Líderes'],
  vinculaciones: ['Comercial', 'Líderes', 'Administrativa/Jurídica'],
  facturacion: ['Financiera', 'Líderes'],
};

export function puedeEscribirTechLeap(area: AreaEscrituraTechLeap, roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  if (hasFullAccess(roles)) return true;
  return !!funcion && FUNCIONES_ESCRITURA_TECH_LEAP[area].includes(funcion);
}

/** Saltarse los requisitos de una etapa (ver requisitosEtapaTechLeap.ts): solo Líderes o acceso
 * total, y el cambio queda en el historial como excepción. */
export function puedeOmitirRequisitosTechLeap(roles: RoleSlug[], funcion: FuncionTechLeap | undefined): boolean {
  return hasFullAccess(roles) || funcion === 'Líderes';
}

/** Normaliza cualquier valor leído de Firestore a un array de slugs válidos conocidos. */
export function normalizeRoles(value: unknown): RoleSlug[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is RoleSlug => ALL_ROLES.includes(v as RoleSlug));
}
