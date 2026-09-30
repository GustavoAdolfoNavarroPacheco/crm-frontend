import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import { cn } from '@/lib/utils';
import { Formacion, EstadoFormacion, ESTADO_FORMACION_COLOR, formatDinero } from '../../data/formacionesData';
import { deleteFormacion } from '../../data/formacionesStore';

/** "dd/mm/yyyy" -> Date, para poder ordenar cronológicamente (una comparación de texto plano
 * ordena "31/12/2025" después de "01/01/2026" porque el año, lo más significativo para el
 * orden, es lo último en el string). El texto mostrado en la celda sigue siendo el original. */
function parseFechaDDMMYYYY(fecha: string | null): Date | null {
  if (!fecha) return null;
  const [dia, mes, anio] = fecha.split('/').map(Number);
  if (!dia || !mes || !anio) return null;
  return new Date(anio, mes - 1, dia);
}

type FormacionRow = Formacion & { fechaInicioDate: Date | null; fechaFinDate: Date | null };

interface FormacionesTableProps {
  formaciones: Formacion[];
}

export function FormacionesTable({ formaciones }: FormacionesTableProps) {
  const navigate = useNavigate();

  const rows: FormacionRow[] = useMemo(
    () =>
      formaciones.map((f) => ({
        ...f,
        fechaInicioDate: parseFechaDDMMYYYY(f.fechaInicio),
        fechaFinDate: parseFechaDDMMYYYY(f.fechaFin),
      })),
    [formaciones],
  );

  const handleEliminar = async (formacion: Formacion) => {
    try {
      await deleteFormacion(formacion.id, {
        propuestaUrl: formacion.propuestaUrl,
        deleteAssociatedSesiones: true,
      });
      toast.success('Formación eliminada', {
        description: `"${formacion.nombre}" fue eliminada correctamente junto con sus sesiones asociadas.`,
      });
    } catch (err) {
      console.error('Error al eliminar formación:', err);
      const message = err instanceof Error ? err.message : 'No se pudo eliminar la formación.';
      toast.error('Error al eliminar', { description: message });
    }
  };

  const columns: ColumnConfig<FormacionRow>[] = [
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

  return (
    <div className="flex-1 min-h-0">
      <ExcelTable
        data={rows}
        columns={columns}
        onRowClick={(row) => navigate(`/ia-academy/formaciones/${row.id}`)}
        onEdit={(row) => navigate(`/ia-academy/formaciones/${row.id}/editar`)}
        onDelete={handleEliminar}
        deleteConfirmTitle="Eliminar formación"
        deleteConfirmDescription={(row) =>
          `¿Está seguro de eliminar la formación "${row.nombre}"? Esta acción eliminará permanentemente la formación, su propuesta comercial y sus sesiones programadas.`
        }
        headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
        headerInverted
      />
    </div>
  );
}
