import { hasFullAccess, type RoleSlug } from '@/lib/permissions';

// A dónde aterriza cada rol de área — su propia Guía en vez del apartado general (§ ronda de
// demos: es lo primero que debe ver quien entra al área, antes que cualquier otra pantalla).
const GUIA_POR_ROL: Partial<Record<RoleSlug, string>> = {
  hubux: '/hubux/guia',
  'red-campus': '/red-campus/guia',
  'tech-leap': '/tech-leap/guia',
  'ia-academy': '/ia-academy/guia',
};

/**
 * Guía del área del usuario, o `undefined` si no le corresponde ninguna. Una cuenta con acceso
 * total (DEV/CEO/Coordinador de Operaciones) nunca aterriza en una Guía aunque también tenga un
 * rol de área asignado: necesita ver el apartado general por defecto.
 */
export function guiaInicial(roles: RoleSlug[]): string | undefined {
  if (hasFullAccess(roles)) return undefined;
  return roles.map((r) => GUIA_POR_ROL[r]).find((url) => !!url);
}
