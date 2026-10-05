import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALL_ROLES,
  FULL_ACCESS_ROLES,
  IA_ACADEMY_ADMIN_EMAILS,
  RESTRICTED_VIEW_ROLES,
  TECH_LEAP_USUARIOS_ADMIN_EMAILS,
  canAccessModule,
  canEditUser,
  canManageUsers,
  canModifyEmpresas,
  hasFullAccess,
  hasFullServiceAccess,
  hasRestrictedView,
  isCoordinadorOperacionesOnly,
  isIaAcademyUsuariosAdmin,
  isTechLeapUsuariosAdmin,
  type ModuleKey,
  type RoleSlug,
} from './permissions';

describe('roles', () => {
  it('solo dev, ceo y coordinador-operaciones tienen acceso total; fullservice es un área, no acceso total', () => {
    expect(FULL_ACCESS_ROLES).toEqual(['dev', 'ceo', 'coordinador-operaciones']);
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

describe('administradores de «Usuarios» por correo', () => {
  it('compara sin importar mayúsculas ni espacios, y rechaza vacíos', () => {
    expect(isIaAcademyUsuariosAdmin(`  ${IA_ACADEMY_ADMIN_EMAILS[0].toUpperCase()} `)).toBe(true);
    expect(isTechLeapUsuariosAdmin(TECH_LEAP_USUARIOS_ADMIN_EMAILS[0])).toBe(true);
    expect(isIaAcademyUsuariosAdmin('otra@campuslands.com')).toBe(false);
    expect(isTechLeapUsuariosAdmin(null)).toBe(false);
    expect(isTechLeapUsuariosAdmin('')).toBe(false);
  });

  it('ser admin de un área no lo es de la otra', () => {
    expect(isTechLeapUsuariosAdmin(IA_ACADEMY_ADMIN_EMAILS[0])).toBe(false);
    expect(isIaAcademyUsuariosAdmin(TECH_LEAP_USUARIOS_ADMIN_EMAILS[0])).toBe(false);
  });
});

describe('canAccessModule', () => {
  // En desarrollo las páginas Guía se abren a todos (para QA); aquí se prueba el comportamiento de producción.
  beforeEach(() => { vi.stubEnv('DEV', false); });
  afterEach(() => { vi.unstubAllEnvs(); });

  const acceso = (roles: RoleSlug[], modulo: ModuleKey, email?: string) => canAccessModule(roles, modulo, email);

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

  it('«Usuarios» de Tech Leap exige ser admin del área por correo (no basta el rol)', () => {
    expect(acceso(['tech-leap'], 'usuarios-tech-leap', 'cualquiera@campuslands.com')).toBe(false);
    expect(acceso(['tech-leap'], 'usuarios-tech-leap', TECH_LEAP_USUARIOS_ADMIN_EMAILS[0])).toBe(true);
    // El correo de admin sin el rol del área tampoco abre el módulo.
    expect(acceso(['ia-academy'], 'usuarios-tech-leap', TECH_LEAP_USUARIOS_ADMIN_EMAILS[0])).toBe(false);
  });

  it('«Usuarios» de IA Academy: igual, por correo', () => {
    expect(acceso(['ia-academy'], 'usuarios-ia-academy', 'trainer@campuslands.com')).toBe(false);
    expect(acceso(['ia-academy'], 'usuarios-ia-academy', IA_ACADEMY_ADMIN_EMAILS[0])).toBe(true);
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
