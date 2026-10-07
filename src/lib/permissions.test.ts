import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES_ACCESO_TOTAL } from '@/features/tech-leap/reglas/permisos';
import {
  ALL_ROLES,
  FULL_ACCESS_ROLES,
  RESTRICTED_VIEW_ROLES,
  SIN_ADMINS_DE_AREA,
  adminsDeAreaDe,
  canAccessModule,
  canEditUser,
  canManageUsers,
  canModifyEmpresas,
  hasFullAccess,
  hasFullServiceAccess,
  hasRestrictedView,
  isCoordinadorOperacionesOnly,
  type AdminsDeArea,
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
    expect(adminsDeAreaDe({ adminUsuariosIaAcademy: true, adminUsuariosTechLeap: true })).toEqual({ iaAcademy: true, techLeap: true });
    expect(adminsDeAreaDe({ adminUsuariosIaAcademy: true })).toEqual({ iaAcademy: true, techLeap: false });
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

  const acceso = (roles: RoleSlug[], modulo: ModuleKey, admins?: AdminsDeArea) => canAccessModule(roles, modulo, admins);

  it('sin roles no se accede a nada', () => {
    for (const m of ['empresas', 'clientes', 'proyectos', 'oportunidades-tech-leap', 'config-usuarios'] as ModuleKey[]) {
      expect(acceso([], m)).toBe(false);
    }
  });

  it('acceso total (dev/ceo/coordinador): todo, incluidos «Usuarios» y las áreas', () => {
    for (const rol of FULL_ACCESS_ROLES) {
      for (const m of ['proyectos', 'facturacion', 'config-usuarios', 'dashboard-ia-academy', 'oportunidades-tech-leap', 'dashboard-hubux', 'usuarios-ia-academy', 'usuarios-tech-leap', 'empresas'] as ModuleKey[]) {
        expect(acceso([rol], m)).toBe(true);
      }
    }
  });

  it('Tech Leap: sus módulos sí; los de otras áreas, FullService y «Usuarios» general no', () => {
    const roles: RoleSlug[] = ['tech-leap'];
    expect(acceso(roles, 'oportunidades-tech-leap')).toBe(true);
    expect(acceso(roles, 'chatbot-tech-leap')).toBe(true);
    expect(acceso(roles, 'empresas')).toBe(true);
    expect(acceso(roles, 'metricas-empresas')).toBe(true);
    expect(acceso(roles, 'proyectos')).toBe(false);
    expect(acceso(roles, 'dashboard-ia-academy')).toBe(false);
    expect(acceso(roles, 'dashboard-hubux')).toBe(false);
    expect(acceso(roles, 'config-usuarios')).toBe(false);
  });

  const marcaTL: AdminsDeArea = { iaAcademy: false, techLeap: true };
  const marcaIA: AdminsDeArea = { iaAcademy: true, techLeap: false };

  it('«Usuarios» de Tech Leap exige la marca de administrador del área (no basta el rol)', () => {
    expect(acceso(['tech-leap'], 'usuarios-tech-leap')).toBe(false);
    expect(acceso(['tech-leap'], 'usuarios-tech-leap', SIN_ADMINS_DE_AREA)).toBe(false);
    expect(acceso(['tech-leap'], 'usuarios-tech-leap', marcaTL)).toBe(true);
    // La marca sin el rol del área tampoco abre el módulo.
    expect(acceso(['ia-academy'], 'usuarios-tech-leap', marcaTL)).toBe(false);
    expect(acceso(['formacion'], 'usuarios-tech-leap', marcaTL)).toBe(false);
  });

  it('«Usuarios» de IA Academy: igual, por marca', () => {
    expect(acceso(['ia-academy'], 'usuarios-ia-academy')).toBe(false);
    expect(acceso(['ia-academy'], 'usuarios-ia-academy', marcaIA)).toBe(true);
    expect(acceso(['tech-leap'], 'usuarios-ia-academy', marcaIA)).toBe(false);
  });

  it('la marca de un área no abre el «Usuarios» de la otra', () => {
    expect(acceso(['tech-leap', 'ia-academy'], 'usuarios-ia-academy', marcaTL)).toBe(false);
    expect(acceso(['tech-leap', 'ia-academy'], 'usuarios-tech-leap', marcaIA)).toBe(false);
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
