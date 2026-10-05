import { TablaTechLeap } from './pagina/TablaTechLeap';
import { columnasTareasTechLeap } from './columnasTareasTechLeap';
import type { PreferenciasTablaControl } from '../hooks/usePreferenciasTabla';
import {
  TareaTechLeap,
} from '../data/tareasTechLeapData';

interface TareasTechLeapTableProps {
  tareas: TareaTechLeap[];
  onSelectTarea: (tarea: TareaTechLeap) => void;
  onEliminarTarea: (id: string, titulo: string) => void;
  preferencias: PreferenciasTablaControl;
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
