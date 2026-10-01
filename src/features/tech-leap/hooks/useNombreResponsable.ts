import { useCallback, useMemo } from 'react';
import { useData } from '@/contexts/DataContext';

/** Nombre legible de un responsable a partir de su correo (si no hay nombre registrado, el correo sin dominio). */
export function useNombreResponsable(): (correo: string | undefined) => string {
  const { allowedUsers } = useData();
  const porCorreo = useMemo(() => new Map(allowedUsers.map((u) => [u.email.toLowerCase(), u.nombre])), [allowedUsers]);
  return useCallback((correo) => {
    if (!correo) return '—';
    return porCorreo.get(correo.toLowerCase()) || correo.split('@')[0];
  }, [porCorreo]);
}
