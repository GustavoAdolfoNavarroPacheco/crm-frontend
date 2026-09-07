import { Link2, AlertTriangle } from 'lucide-react';
import { ExcelTable } from '@/components/shared/ExcelTable';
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
}

function iniciales(email: string): string {
  const local = email.split('@')[0] || email;
  return local.slice(0, 2).toUpperCase();
}

/** Vista de tabla para Tareas — mismo patrón que `TechLeapOportunidadesTable` (Oportunidades):
 * usa el `ExcelTable` compartido (orden/filtro por columna, paginación, encabezado de marca),
 * pensada para cuando hay muchas tareas y el tablero se vuelve denso: permite ver todo el
 * listado de un vistazo, ordenado por urgencia. */
export function TareasTechLeapTable({ tareas, onSelectTarea, onEliminarTarea }: TareasTechLeapTableProps) {
  const columns: ColumnConfig<TareaTechLeap>[] = [
    {
      key: 'titulo',
      header: 'Tarea',
      render: (value, row) => (
        <div>
          <p className="font-semibold text-foreground">{value}</p>
          {row.descripcion && <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{row.descripcion}</p>}
        </div>
      ),
    },
    {
      key: 'entidadNombre',
      header: 'Relacionada con',
      render: (value, row) =>
        value ? (
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Link2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{row.entidadTipo} · {value}</span>
          </div>
        ) : (
          <span className="text-muted-foreground">General</span>
        ),
    },
    {
      key: 'prioridad',
      header: 'Prioridad',
      render: (value: TareaTechLeap['prioridad']) => (
        <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', PRIORIDAD_TAREA_TECH_LEAP_STYLES[value].badge)}>
          {value}
        </span>
      ),
    },
    {
      key: 'responsable',
      header: 'Responsable',
      render: (value: string) => (
        <div className="flex items-center gap-1.5 font-medium text-foreground">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-bold text-primary">
            {iniciales(value)}
          </span>
          <span className="truncate">{value}</span>
        </div>
      ),
    },
    {
      key: 'fechaVencimiento',
      header: 'Vencimiento',
      render: (_value, row) => {
        const vencida = esTareaTechLeapVencida(row);
        return (
          <div className={cn('flex items-center gap-1', vencida && 'font-bold text-destructive')}>
            {vencida && <AlertTriangle className="h-3 w-3 shrink-0" />}
            <span>{formatVencimientoRelativo(row)}</span>
          </div>
        );
      },
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (value: TareaTechLeap['estado']) => (
        <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold', ESTADO_TAREA_TECH_LEAP_STYLES[value].badge)}>
          <span className={cn('h-1.5 w-1.5 rounded-full', ESTADO_TAREA_TECH_LEAP_STYLES[value].dot)} />
          {value}
        </span>
      ),
    },
  ];

  return (
    <ExcelTable
      data={tareas}
      columns={columns}
      onRowClick={onSelectTarea}
      onDelete={(row) => onEliminarTarea(row.id, row.titulo)}
      deleteConfirmTitle="Eliminar tarea"
      deleteConfirmDescription={(row) => `¿Estás seguro de eliminar la tarea "${row.titulo}"? Esta acción no se puede deshacer.`}
      headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
      headerInverted
    />
  );
}
