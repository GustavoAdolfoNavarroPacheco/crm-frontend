import { ExcelTable } from '@/components/shared/ExcelTable';
import type { PreferenciasTablaControl } from '@/hooks/usePreferenciasTabla';
import { OportunidadHubux } from '../data/oportunidadesHubuxData';
import { columnasHubuxOportunidades } from './columnasHubuxOportunidades';

interface HubuxOportunidadesTableProps {
  oportunidades: OportunidadHubux[];
  onSelectOportunidad: (oportunidad: OportunidadHubux) => void;
  onEliminarOportunidad: (id: string, cliente: string) => void;
  /** Columnas visibles y densidad que eligió la persona con el botón «Vista» de la página. */
  vista: PreferenciasTablaControl;
}

export function HubuxOportunidadesTable({ oportunidades, onSelectOportunidad, onEliminarOportunidad, vista }: HubuxOportunidadesTableProps) {
  return (
    <ExcelTable
      data={oportunidades}
      columns={columnasHubuxOportunidades}
      vista={vista}
      onRowClick={onSelectOportunidad}
      onDelete={(row) => onEliminarOportunidad(row.id, row.cliente)}
      deleteConfirmTitle="Eliminar oportunidad"
      deleteConfirmDescription={(row) => `¿Estás segura de eliminar la oportunidad "${row.cliente}"? Esta acción no se puede deshacer.`}
      headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
      headerInverted
    />
  );
}
