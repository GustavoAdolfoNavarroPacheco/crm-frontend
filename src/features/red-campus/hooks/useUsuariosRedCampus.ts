import { useMemo } from 'react';
import { useData } from '@/contexts/DataContext';

export interface PersonaRedCampus {
  email: string;
  nombre: string;
}

/** Las personas con el rol red-campus: de ellas salen el responsable y el equipo de cada aliado y oportunidad. */
export function useUsuariosRedCampus(): PersonaRedCampus[] {
  const { allowedUsers } = useData();
  return useMemo(
    () => allowedUsers
      .filter((u) => u.roles.includes('red-campus'))
      .map((u) => ({ email: u.email.toLowerCase(), nombre: u.nombre || u.email }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [allowedUsers],
  );
}

/** Nombre a mostrar de un correo: el de la persona del área si se conoce, o el propio correo. */
export function nombrePersona(personas: readonly PersonaRedCampus[], correo: string | undefined): string {
  if (!correo) return 'Sin asignar';
  return personas.find((p) => p.email === correo.toLowerCase())?.nombre ?? correo;
}
