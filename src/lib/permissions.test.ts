import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_ACCESO_TOTAL } from '@/features/tech-leap/reglas/permisos';
import {
  ALL_ROLES,
  AREAS_USUARIOS,
  FULL_ACCESS_ROLES,
  MAX_LIDERES_POR_AREA,
  RESTRICTED_VIEW_ROLES,
  SIN_ADMINS_DE_AREA,
  USER_MANAGER_ROLES,
  adminsDeAreaDe,
  rolesDeDocumento,
  canAccessModule,
  canEditUser,
  canManageUsers,
  canModifyEmpresas,
  hasFullAccess,
  hasFullServiceAccess,
  hasRestrictedView,
  isCoordinadorOperacionesOnly,
  puedeAdministrarUsuariosDeArea,
  type AdminsDeArea,
  type AreaUsuariosId,
  type ModuleKey,
  type RoleSlug,
} from './permissions';

describe('roles', () => {
  it('solo dev, ceo y coordinador-operaciones tienen acceso total; fullservice es un área, no acceso total', () => {
    expect(FULL_ACCESS_ROLES).toEqual(['dev', 'ceo', 'coordinador-operaciones']);
    // Una sola fuente: la lista de acceso total de la web es la misma que usan las Cloud Functions.
    expect(FULL_ACCESS_ROLES).toEqual([...ROLES_ACCESO_TOTAL]);
    for (const r of ALL_ROLES) expect(hasFullAccess([r])).toBe(FULL_ACCESS_ROLES.includes(r));
    expect(hasFullAccess([])).toBe(false);
    expect(hasFullAccess(['fullservice'])).toBe(false);
  });

  it('la unión de roles nunca baja el acceso: basta un rol de acceso total', () => {
    expect(hasFullAccess(['tech-leap', 'ceo'])).toBe(true);
    expect(hasRestrictedView(['tech-leap', 'ceo'])).toBe(false);
  });

  it('hasFullServiceAccess incluye acceso total y el rol fullservice', () => {
    expect(hasFullServiceAccess(['fullservice'])).toBe(true);
    expect(hasFullServiceAccess(['dev'])).toBe(true);
    expect(hasFullServiceAccess(['tech-leap'])).toBe(false);
  });

  it('hasRestrictedView: cualquier rol departamental sin acceso total', () => {
    for (const r of RESTRICTED_VIEW_ROLES) expect(hasRestrictedView([r])).toBe(true);
    expect(hasRestrictedView([])).toBe(false);
    expect(hasRestrictedView(['fullservice'])).toBe(false);
  });

  it('canManageUsers solo para quien tiene acceso total', () => {
    expect(canManageUsers(['coordinador-operaciones'])).toBe(true);
    expect(canManageUsers(['ia-academy', 'tech-leap'])).toBe(false);
  });

  it('un Coordinador de Operaciones puro no puede editar a un CEO, pero con otro rol que lo eleve sí', () => {
    expect(isCoordinadorOperacionesOnly(['coordinador-operaciones'])).toBe(true);
    expect(canEditUser(['coordinador-operaciones'], ['ceo'])).toBe(false);
    expect(canEditUser(['coordinador-operaciones', 'dev'], ['ceo'])).toBe(true);
    expect(canEditUser(['ceo'], ['ceo'])).toBe(true);
    expect(canEditUser(['coordinador-operaciones'], ['tech-leap'])).toBe(true);
  });

  it('canModifyEmpresas: cualquier usuario con al menos un rol', () => {
    expect(canModifyEmpresas(['hubux'])).toBe(true);
    expect(canModifyEmpresas([])).toBe(false);
  });
});

describe('administradores de «Usuarios» por marca en allowed_users', () => {
  it('adminsDeAreaDe solo acepta `true` exacto; ausente, null o cualquier otro valor cuenta como no', () => {
    expect(adminsDeAreaDe({ adminUsuariosIaAcademy: true, adminUsuariosTechLeap: true })).toEqual({ ...SIN_ADMINS_DE_AREA, iaAcademy: true, techLeap: true });
    expect(adminsDeAreaDe({ adminUsuariosFullService: true, adminUsuariosHubux: true })).toEqual({ ...SIN_ADMINS_DE_AREA, fullService: true, hubux: true });
    expect(adminsDeAreaDe({ adminUsuariosIaAcademy: true })).toEqual({ ...SIN_ADMINS_DE_AREA, iaAcademy: true });
    expect(adminsDeAreaDe({ adminUsuariosIaAcademy: 'true', adminUsuariosTechLeap: 1 })).toEqual(SIN_ADMINS_DE_AREA);
    expect(adminsDeAreaDe({})).toEqual(SIN_ADMINS_DE_AREA);
    expect(adminsDeAreaDe(null)).toEqual(SIN_ADMINS_DE_AREA);
    expect(adminsDeAreaDe(undefined)).toEqual(SIN_ADMINS_DE_AREA);
  });
});

describe('canAccessModule', () => {
  // En desarrollo las páginas Guía se abren a todos (para QA); aquí se prueba el comportamiento de producción.
  beforeEach(() => { vi.stubEnv('DEV', false); });
  afterEach(() => { vi.unstubAllEnvs(); });

  const acceso = (roles: RoleSlug[], modulo: ModuleKey) => canAccessModule(roles, modulo);

  it('sin roles no se accede a nada', () => {
    for (const m of ['empresas', 'clientes', 'proyectos', 'oportunidades-tech-leap', 'config-usuarios'] as ModuleKey[]) {
      expect(acceso([], m)).toBe(false);
    }
  });

  it('acceso total (dev/ceo/coordinador): todo, incluidos «Usuarios» y las áreas', () => {
    for (const rol of FULL_ACCESS_ROLES) {
      for (const m of ['proyectos', 'facturacion', 'config-usuarios', 'dashboard-ia-academy', 'oportunidades-tech-leap', 'dashboard-hubux', 'usuarios-ia-academy', 'usuarios-tech-leap', 'usuarios-fullservice', 'usuarios-hubux', 'empresas'] as ModuleKey[]) {
        expect(acceso([rol], m)).toBe(true);
      }
    }
  });

  it('Orbit: lo usa quien tiene el rol de alguna de las cuatro áreas o las supervisa; los demás roles, no', () => {
    for (const rol of ['fullservice', 'ia-academy', 'tech-leap', 'hubux', ...FULL_ACCESS_ROLES] as RoleSlug[]) expect(acceso([rol], 'orbit')).toBe(true);
    for (const rol of ['formacion', 'area-ti', 'area-cartera', 'area-gerencia', 'fullservice-desarrollo'] as RoleSlug[]) expect(acceso([rol], 'orbit')).toBe(false);
    // Con varios roles basta uno de área; sin roles, nada.
    expect(acceso(['area-ti', 'hubux'], 'orbit')).toBe(true);
    expect(acceso([], 'orbit')).toBe(false);
  });

  it('Tech Leap: sus módulos sí; los de otras áreas, FullService y «Usuarios» general no', () => {
    const roles: RoleSlug[] = ['tech-leap'];
    expect(acceso(roles, 'oportunidades-tech-leap')).toBe(true);
    expect(acceso(roles, 'orbit')).toBe(true);
    expect(acceso(roles, 'empresas')).toBe(true);
    expect(acceso(roles, 'metricas-empresas')).toBe(true);
    expect(acceso(roles, 'proyectos')).toBe(false);
    expect(acceso(roles, 'dashboard-ia-academy')).toBe(false);
    expect(acceso(roles, 'dashboard-hubux')).toBe(false);
    expect(acceso(roles, 'config-usuarios')).toBe(false);
  });

  it('«Usuarios» de cada área lo ve toda persona del área, y solo la suya', () => {
    for (const area of AREAS_USUARIOS) {
      expect(acceso([area.rol], area.modulo)).toBe(true);
      for (const otra of AREAS_USUARIOS.filter((o) => o.id !== area.id)) expect(acceso([otra.rol], area.modulo)).toBe(false);
      expect(acceso(['formacion'], area.modulo)).toBe(false);
      expect(acceso([], area.modulo)).toBe(false);
    }
  });

  const marca = (area: AreaUsuariosId): AdminsDeArea => ({ ...SIN_ADMINS_DE_AREA, [AREAS_USUARIOS.find((a) => a.id === area)!.admin]: true });

  it('agregar gente a «Usuarios»: solo el líder del área (marca + rol del área) y solo en su área', () => {
    for (const area of AREAS_USUARIOS) {
      expect(puedeAdministrarUsuariosDeArea([area.rol], marca(area.id), area.id)).toBe(true);
      // Sin la marca, solo mira.
      expect(puedeAdministrarUsuariosDeArea([area.rol], SIN_ADMINS_DE_AREA, area.id)).toBe(false);
      // La marca sin el rol del área no sirve.
      expect(puedeAdministrarUsuariosDeArea(['formacion'], marca(area.id), area.id)).toBe(false);
      for (const otra of AREAS_USUARIOS.filter((o) => o.id !== area.id)) {
        // El líder de un área no administra otra, aunque pertenezca a las dos.
        expect(puedeAdministrarUsuariosDeArea([area.rol, otra.rol], marca(area.id), otra.id)).toBe(false);
      }
    }
  });

  it('DEV, CEO y Coordinador de Operaciones administran «Usuarios» de cualquier área, sin marca', () => {
    for (const rol of USER_MANAGER_ROLES) {
      for (const area of AREAS_USUARIOS) expect(puedeAdministrarUsuariosDeArea([rol], SIN_ADMINS_DE_AREA, area.id)).toBe(true);
    }
  });

  it('cada área apunta a un rol, una marca y un módulo propios (sin repetirse)', () => {
    for (const campo of ['id', 'rol', 'marca', 'admin', 'modulo'] as const) {
      expect(new Set(AREAS_USUARIOS.map((a) => a[campo])).size).toBe(AREAS_USUARIOS.length);
    }
    expect(Object.keys(SIN_ADMINS_DE_AREA).sort()).toEqual(AREAS_USUARIOS.map((a) => a.admin).sort());
    expect(MAX_LIDERES_POR_AREA).toBe(3);
  });

  it('FullService accede a sus módulos pero no a IA Academy ni Tech Leap, aunque sea un área "con acceso total a lo propio"', () => {
    const roles: RoleSlug[] = ['fullservice'];
    expect(acceso(roles, 'proyectos')).toBe(true);
    expect(acceso(roles, 'config-metas')).toBe(true);
    expect(acceso(roles, 'dashboard-ia-academy')).toBe(false);
    expect(acceso(roles, 'oportunidades-tech-leap')).toBe(false);
    expect(acceso(roles, 'config-usuarios')).toBe(false);
  });

  it('IA Academy y Hubux: solo su propio rol (o acceso total)', () => {
    expect(acceso(['ia-academy'], 'formaciones-ia-academy')).toBe(true);
    expect(acceso(['tech-leap'], 'formaciones-ia-academy')).toBe(false);
    expect(acceso(['hubux'], 'agendamiento-hubux')).toBe(true);
    expect(acceso(['ia-academy'], 'agendamiento-hubux')).toBe(false);
  });

  it('config-shell: lo ve quien tenga al menos una pestaña de Configuración (acceso a lo propio o solo-vista)', () => {
    expect(acceso(['fullservice'], 'config-shell')).toBe(true);
    expect(acceso(['tech-leap'], 'config-shell')).toBe(true);
    expect(acceso([], 'config-shell')).toBe(false);
  });

  it('las Guías de cada área en producción siguen la regla de su área', () => {
    expect(acceso(['tech-leap'], 'guia-tech-leap')).toBe(true);
    expect(acceso(['ia-academy'], 'guia-tech-leap')).toBe(false);
    expect(acceso(['fullservice'], 'guia-ia-academy')).toBe(false);
  });
});

describe('rolesDeDocumento: cuentas creadas a mano en Firebase', () => {
  it('un documento sin `roles` ni `role` queda sin roles (nunca undefined: el resto de la web hace roles.includes)', () => {
    expect(rolesDeDocumento({})).toEqual([]);
    expect(rolesDeDocumento({ roles: 'dev' })).toEqual([]);
  });

  it('con `roles` válido los conserva y descarta los desconocidos; con solo `role` legado lo deriva', () => {
    expect(rolesDeDocumento({ roles: ['tech-leap', 'inventado'] })).toEqual(['tech-leap']);
    expect(rolesDeDocumento({ role: 'ia-academy' })).toEqual(['ia-academy']);
  });
});
