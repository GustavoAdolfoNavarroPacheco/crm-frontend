import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { ExcelTable } from '@/components/shared/ExcelTable';
import type { PreferenciasTablaControl } from '@/hooks/usePreferenciasTabla';
import type { Formacion } from '../../data/formacionesData';
import { deleteFormacion } from '../../data/formacionesStore';
import { aFilasFormacion, columnasFormaciones } from './columnasFormaciones';

interface FormacionesTableProps {
  formaciones: Formacion[];
  /** Columnas visibles y densidad que eligió la persona con el botón «Vista» de la página. */
  vista: PreferenciasTablaControl;
}

export function FormacionesTable({ formaciones, vista }: FormacionesTableProps) {
  const navigate = useNavigate();

  const rows = useMemo(() => aFilasFormacion(formaciones), [formaciones]);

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

  return (
    <div className="flex-1 min-h-0">
      <ExcelTable
        data={rows}
        columns={columnasFormaciones}
        vista={vista}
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
