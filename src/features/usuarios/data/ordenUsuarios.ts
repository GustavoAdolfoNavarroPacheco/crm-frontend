import type { UserPermission } from '@/contexts/DataContext';
import { nombreDeUsuario } from './formatoUsuarios';

export type OrdenUsuarios = 'asignacion-desc' | 'asignacion-asc' | 'ingreso-desc' | 'nombre-asc' | 'nombre-desc';

export const OPCIONES_ORDEN_USUARIOS: { valor: OrdenUsuarios; etiqueta: string }[] = [
  { valor: 'asignacion-desc', etiqueta: 'Más recientes primero' },
  { valor: 'asignacion-asc', etiqueta: 'Más antiguos primero' },
  { valor: 'ingreso-desc', etiqueta: 'Último ingreso (más reciente)' },
  { valor: 'nombre-asc', etiqueta: 'Nombre (A-Z)' },
  { valor: 'nombre-desc', etiqueta: 'Nombre (Z-A)' },
];

const tiempo = (fecha?: Date) => fecha?.getTime() || 0;

/** Copia ordenada. Sin fecha va al final; empata por nombre para que el orden sea estable entre recargas. */
export function ordenarUsuarios(usuarios: UserPermission[], orden: OrdenUsuarios): UserPermission[] {
  const porNombre = (a: UserPermission, b: UserPermission) => nombreDeUsuario(a).localeCompare(nombreDeUsuario(b), 'es');
  const lista = [...usuarios];
  lista.sort((a, b) => {
    switch (orden) {
      case 'nombre-asc': return porNombre(a, b);
      case 'nombre-desc': return porNombre(b, a);
      case 'asignacion-asc': return tiempo(a.createdAt) - tiempo(b.createdAt) || porNombre(a, b);
      case 'ingreso-desc': return tiempo(b.ultimoIngreso) - tiempo(a.ultimoIngreso) || porNombre(a, b);
      case 'asignacion-desc':
      default: return tiempo(b.createdAt) - tiempo(a.createdAt) || porNombre(a, b);
    }
  });
  return lista;
}
