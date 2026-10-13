import { cn } from '@/lib/utils';
import type { ColumnConfig } from '@/types';
import { Formacion, EstadoFormacion, ESTADO_FORMACION_COLOR, formatDinero } from '../../data/formacionesData';

/** "dd/mm/yyyy" -> Date, para poder ordenar cronológicamente (una comparación de texto plano
 * ordena "31/12/2025" después de "01/01/2026" porque el año, lo más significativo para el
 * orden, es lo último en el string). El texto mostrado en la celda sigue siendo el original. */
function parseFechaDDMMYYYY(fecha: string | null): Date | null {
  if (!fecha) return null;
  const [dia, mes, anio] = fecha.split('/').map(Number);
  if (!dia || !mes || !anio) return null;
  return new Date(anio, mes - 1, dia);
}

export type FormacionRow = Formacion & { fechaInicioDate: Date | null; fechaFinDate: Date | null };

/** Las formaciones con sus fechas como `Date` para que la tabla las ordene cronológicamente. */
export function aFilasFormacion(formaciones: Formacion[]): FormacionRow[] {
  return formaciones.map((f) => ({
    ...f,
    fechaInicioDate: parseFechaDDMMYYYY(f.fechaInicio),
    fechaFinDate: parseFechaDDMMYYYY(f.fechaFin),
  }));
}

/** Columnas de la lista de Formaciones (exportadas para el botón «Vista» de la página, que lista las mismas que pinta la tabla). */
export const columnasFormaciones: ColumnConfig<FormacionRow>[] = [
  {
    key: 'nombre',
    header: 'Formación',
    render: (_value, row) => (
      <div className="min-w-[180px]">
        <p className="font-semibold text-foreground truncate">{row.nombre}</p>
        <p className="text-xs text-muted-foreground truncate">{row.descripcion}</p>
      </div>
    ),
  },
  {
    key: 'estado',
    header: 'Estado',
    render: (value: EstadoFormacion) => (
      <span
        className={cn(
          'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold',
          ESTADO_FORMACION_COLOR[value],
        )}
      >
        {value}
      </span>
    ),
  },
  { key: 'empresa', header: 'Empresa', render: (value) => value ?? '-' },
  { key: 'plan', header: 'Plan' },
  { key: 'dinero', header: 'Dinero', render: (value) => formatDinero(value), type: 'number' },
  { key: 'trainer', header: 'Trainer', render: (value) => value ?? 'Sin trainer' },
  {
    key: 'fechaInicioDate',
    header: 'Inicio',
    render: (_value, row) => row.fechaInicio ?? '-',
  },
  {
    key: 'fechaFinDate',
    header: 'Fin',
    render: (_value, row) => row.fechaFin ?? '-',
  },
  {
    key: 'horasRealizadas',
    header: 'Horas',
    className: 'text-center',
    render: (_value, row) => `${row.horasRealizadas}/${row.horasTotales}`,
  },
  {
    key: 'sesionesRealizadas',
    header: 'Sesiones',
    className: 'text-center',
    render: (_value, row) => `${row.sesionesRealizadas}/${row.sesionesTotales}`,
  },
  {
    key: 'personasActuales',
    header: 'Personas',
    className: 'text-center',
    render: (_value, row) => `${row.personasActuales}/${row.personasCapacidad}`,
  },
];
