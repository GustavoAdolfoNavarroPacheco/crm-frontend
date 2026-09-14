import { Mail, Phone, Building2, UserCheck } from 'lucide-react';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import { ContactoCrm } from '../../data/crmOportunidadesData';
import { cn } from '@/lib/utils';

interface CrmContactosTableProps {
  contactos: ContactoCrm[];
  onEditarContacto: (contacto: ContactoCrm) => void;
  onEliminarContacto: (id: string, nombre: string) => void;
}

export function CrmContactosTable({
  contactos,
  onEditarContacto,
  onEliminarContacto,
}: CrmContactosTableProps) {
  const columns: ColumnConfig<ContactoCrm>[] = [
    {
      key: 'nombre',
      header: 'Nombre & Cargo',
      render: (_value, row) => (
        <div className="flex items-center gap-2">
          {row.esTomadorDecision && (
            <span
              title="Tomador de Decisión Clave"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400"
            >
              <UserCheck className="h-3 w-3" />
            </span>
          )}
          <div>
            <p className="font-semibold text-foreground">{row.nombre}</p>
            <p className="text-xs text-muted-foreground">{row.cargo || 'Cargo no especificado'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'empresa',
      header: 'Empresa',
      render: (value) => (
        <div className="flex items-center gap-1.5 font-medium text-foreground">
          <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span>{value}</span>
        </div>
      ),
    },
    {
      key: 'correo',
      header: 'Contacto',
      render: (_value, row) => (
        <div className="flex flex-col gap-0.5 text-xs">
          <div className="flex items-center gap-1 text-foreground">
            <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
            <span>{row.correo}</span>
          </div>
          {row.telefono && (
            <div className="flex items-center gap-1 text-muted-foreground">
              <Phone className="h-3 w-3 shrink-0" />
              <span>{row.telefono}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'rolDecision',
      header: 'Rol de Decisión',
      render: (value, row) => (
        <span
          className={cn(
            'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
            row.esTomadorDecision
              ? 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              : 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
          )}
        >
          {value || 'General'}
        </span>
      ),
    },
    {
      key: 'activo',
      header: 'Estado',
      render: (value: boolean) => (
        <span
          className={cn(
            'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
            value
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-slate-400/40 bg-slate-500/10 text-slate-600 dark:text-slate-400',
          )}
        >
          {value ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
  ];

  return (
    <div className="flex-1 min-h-0">
      <ExcelTable
        data={contactos}
        columns={columns}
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
