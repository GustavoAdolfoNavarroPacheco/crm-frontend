import { TipoEspacioHubux } from './oportunidadesHubuxData';

export interface EspacioHubux {
  id: string;
  nombre: string;
  tipo: TipoEspacioHubux;
  capacidad: number;
  ubicacion: string;
  observaciones?: string;
  /** Un espacio inactivo desaparece de la grilla de Agendamiento sin borrar su historial de
   * reservas — mismo criterio que Paola describió para "Mesa 15" (no disponible por ahora). */
  activo: boolean;
  createdAt: string;
}

export { TIPOS_ESPACIO_HUBUX } from './oportunidadesHubuxData';
export type { TipoEspacioHubux } from './oportunidadesHubuxData';
