import { useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { hasFullAccess } from '@/lib/permissions';

export interface ComercialEmpresas {
  /** ¿Esta persona ve la visual de comercial responsable en /empresas? Solo el área Tech Leap (rol `tech-leap`) y el acceso total; el resto ve Empresas como siempre. */
  habilitado: boolean;
  /** Correo de quien mira, en minúsculas (vacío si no hay sesión). */
  miCorreo: string;
  /** Personas a quienes se puede asignar una empresa: las del área Tech Leap y el acceso total (mismo criterio que las oportunidades y tareas). */
  comerciales: { email: string; nombre: string }[];
  /** Nombre a mostrar de un correo: el de la persona si se conoce, o el propio correo; vacío si no hay correo. */
  nombreDe: (correo?: string) => string;
}

/** La visual de «comercial responsable» de Empresas: quién la ve, a quién se puede asignar y cómo se muestra su nombre. */
export function useComercialEmpresas(): ComercialEmpresas {
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const habilitado = roles.includes('tech-leap') || hasFullAccess(roles);

  const comerciales = useMemo(
    () => (allowedUsers ?? [])
      .filter((u) => u.roles.includes('tech-leap') || hasFullAccess(u.roles))
      .map((u) => ({ email: u.email.toLowerCase(), nombre: u.nombre || u.email }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [allowedUsers],
  );

  const nombreDe = useCallback(
    (correo?: string) => (correo ? comerciales.find((c) => c.email === correo.trim().toLowerCase())?.nombre ?? correo : ''),
    [comerciales],
  );

  return { habilitado, miCorreo: (currentUser?.email || '').toLowerCase(), comerciales, nombreDe };
}
