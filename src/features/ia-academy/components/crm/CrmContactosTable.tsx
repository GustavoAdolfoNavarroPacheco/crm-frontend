import { ExcelTable } from '@/components/shared/ExcelTable';
import type { PreferenciasTablaControl } from '@/hooks/usePreferenciasTabla';
import { ContactoCrm } from '../../data/crmOportunidadesData';
import { columnasCrmContactos } from './columnasCrm';

interface CrmContactosTableProps {
  contactos: ContactoCrm[];
  onEditarContacto: (contacto: ContactoCrm) => void;
  onEliminarContacto: (id: string, nombre: string) => void;
  /** Columnas visibles y densidad que eligió la persona con el botón «Vista» de la página. */
  vista: PreferenciasTablaControl;
}

export function CrmContactosTable({
  contactos,
  onEditarContacto,
  onEliminarContacto,
  vista,
}: CrmContactosTableProps) {
  return (
    <div className="flex-1 min-h-0">
      <ExcelTable
        data={contactos}
        columns={columnasCrmContactos}
        vista={vista}
        onEdit={onEditarContacto}
        onDelete={(row) => onEliminarContacto(row.id, row.nombre)}
        deleteConfirmTitle="Eliminar contacto"
        deleteConfirmDescription={(row) => `¿Está seguro de eliminar al contacto "${row.nombre}"? Esta acción no se puede deshacer.`}
        headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
        headerInverted
      />
    </div>
  );
}
