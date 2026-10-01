import { Link2, AlertTriangle } from 'lucide-react';
import { TablaTechLeap } from './pagina/TablaTechLeap';
import { columnasTareasTechLeap } from './columnasTareasTechLeap';
import type { PreferenciasTablaControl } from '../hooks/usePreferenciasTabla';
import { ColumnConfig } from '@/types';
import {
  TareaTechLeap,
  PRIORIDAD_TAREA_TECH_LEAP_STYLES,
  ESTADO_TAREA_TECH_LEAP_STYLES,
  esTareaTechLeapVencida,
  formatVencimientoRelativo,
} from '../data/tareasTechLeapData';
import { cn } from '@/lib/utils';

interface TareasTechLeapTableProps {
  tareas: TareaTechLeap[];
  onSelectTarea: (tarea: TareaTechLeap) => void;
  onEliminarTarea: (id: string, titulo: string) => void;
  preferencias: PreferenciasTablaControl;
}

function iniciales(email: string): string {
  const local = email.split('@')[0] || email;
  return local.slice(0, 2).toUpperCase();
}

/** Vista de tabla para Tareas — mismo patrón que `TechLeapOportunidadesTable` (Oportunidades):
 * usa el `ExcelTable` compartido (orden/filtro por columna, paginación, encabezado de marca),
 * pensada para cuando hay muchas tareas y el tablero se vuelve denso: permite ver todo el
 * listado de un vistazo, ordenado por urgencia. */
export function TareasTechLeapTable({ tareas, onSelectTarea, onEliminarTarea, preferencias }: TareasTechLeapTableProps) {
  return (
    <TablaTechLeap
      data={tareas}
      columnas={columnasTareasTechLeap()}
      preferencias={preferencias}
      onRowClick={onSelectTarea}
      onDelete={(row) => onEliminarTarea(row.id, row.titulo)}
      deleteConfirmTitle="Eliminar tarea"
      deleteConfirmDescription={(row) => `¿Estás seguro de eliminar la tarea "${row.titulo}"? Esta acción no se puede deshacer.`}
    />
  );
}
