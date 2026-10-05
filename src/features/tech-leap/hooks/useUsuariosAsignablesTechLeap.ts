import { useMemo } from 'react';
import { useData } from '@/contexts/DataContext';
import { hasFullAccess } from '@/lib/permissions';

/**
 * Personas a quienes se puede asignar algo en Tech Leap (oportunidades, vacantes, tareas): quien realmente puede
 * ver y trabajar el módulo — el rol `tech-leap` o un acceso total (dev, CEO, coordinación de operaciones). Mismo
 * criterio que `canAccessModule()` en `lib/permissions.ts` para los módulos propios de Tech Leap.
 */
export function useUsuariosAsignablesTechLeap() {
  const { allowedUsers } = useData();
  return useMemo(
    () => allowedUsers.filter((u) => u.roles.includes('tech-leap') || hasFullAccess(u.roles)),
    [allowedUsers],
  );
}
