import { Link2, AlertTriangle } from 'lucide-react';
import { ColumnConfig } from '@/types';
import {
  TareaTechLeap,
  PRIORIDAD_TAREA_TECH_LEAP_STYLES,
  ESTADO_TAREA_TECH_LEAP_STYLES,
  esTareaTechLeapVencida,
  formatVencimientoRelativo,
} from '../data/tareasTechLeapData';
import { cn } from '@/lib/utils';

function iniciales(email: string): string {
  const local = email.split('@')[0] || email;
  return local.slice(0, 2).toUpperCase();
}

/** Columnas de la lista de Tareas (exportadas para el menú «Vista» de la página). */
export function columnasTareasTechLeap(): ColumnConfig<TareaTechLeap>[] {
  return [
    {
      key: 'titulo',
      header: 'Tarea',
      render: (value, row) => (
        <div>
          <p className="font-semibold text-foreground">{value}</p>
          {row.descripcion && <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{row.descripcion}</p>}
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
        <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold', PRIORIDAD_TAREA_TECH_LEAP_STYLES[value].badge)}>
          {value}
        </span>
      ),
    },
    {
      key: 'responsable',
      header: 'Responsable',
      render: (value: string) => (
        <div className="flex items-center gap-1.5 font-medium text-foreground">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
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
        <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold', ESTADO_TAREA_TECH_LEAP_STYLES[value].badge)}>
          <span className={cn('h-1.5 w-1.5 rounded-full', ESTADO_TAREA_TECH_LEAP_STYLES[value].dot)} />
          {value}
        </span>
      ),
    },
  ];
}
