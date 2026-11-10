import { useCallback, useState } from 'react';
import { toast } from '@/lib/toast';
import type { AreaUsuariosId } from '@/lib/permissions';
import { useData, type UserPermission } from '@/contexts/DataContext';
import { definicionDeArea } from './lideres';
import { asignarLiderArea } from './lideresStore';
import { nombreDeUsuario } from './formatoUsuarios';

/**
 * Nombrar o quitar a un líder de área, con aviso de lo que pasó. El tope de líderes por área se comprueba al escribir (ver lideresStore.ts): si
 * el área ya está llena, ese mensaje es el que ve la persona.
 */
export function useAsignarLider() {
  const { allowedUsers } = useData();
  const [ocupado, setOcupado] = useState<string | null>(null);

  const asignar = useCallback(async (usuario: UserPermission, area: AreaUsuariosId, esLider: boolean): Promise<boolean> => {
    setOcupado(usuario.id);
    try {
      await asignarLiderArea(allowedUsers, usuario.id, area, esLider);
      const nombre = nombreDeUsuario(usuario);
      const areaNombre = definicionDeArea(area).nombre;
      toast.success(esLider ? 'Líder nombrado' : 'Liderazgo retirado', {
        description: esLider ? `${nombre} ahora lidera ${areaNombre} y puede agregar personas a esa área.` : `${nombre} ya no puede agregar personas a ${areaNombre}.`,
      });
      return true;
    } catch (error) {
      console.error(error);
      toast.error('No se pudo cambiar el liderazgo', { description: error instanceof Error && error.message ? error.message : 'Inténtalo de nuevo.' });
      return false;
    } finally {
      setOcupado(null);
    }
  }, [allowedUsers]);

  return { asignar, ocupado };
}
