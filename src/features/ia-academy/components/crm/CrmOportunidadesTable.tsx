import { ExcelTable } from '@/components/shared/ExcelTable';
import type { PreferenciasTablaControl } from '@/hooks/usePreferenciasTabla';
import { OportunidadCrm } from '../../data/crmOportunidadesData';
import { columnasCrmOportunidades } from './columnasCrm';

interface CrmOportunidadesTableProps {
  oportunidades: OportunidadCrm[];
  onSelectOportunidad: (oportunidad: OportunidadCrm) => void;
  onEliminarOportunidad: (id: string, nombre: string) => void;
  /** Columnas visibles y densidad que eligió la persona con el botón «Vista» de la página. */
  vista: PreferenciasTablaControl;
}

export function CrmOportunidadesTable({
  oportunidades,
  onSelectOportunidad,
  onEliminarOportunidad,
  vista,
}: CrmOportunidadesTableProps) {
  return (
    <div className="flex-1 min-h-0">
      <ExcelTable
        data={oportunidades}
        columns={columnasCrmOportunidades}
        vista={vista}
        onRowClick={onSelectOportunidad}
        onDelete={(row) => onEliminarOportunidad(row.id, row.nombre)}
        deleteConfirmTitle="Eliminar oportunidad"
        deleteConfirmDescription={(row) => `¿Está seguro de eliminar la oportunidad "${row.nombre}"? Esta acción no se puede deshacer.`}
        headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
        headerInverted
      />
    </div>
  );
}
