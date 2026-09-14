import { GraduationCap, Building2 } from 'lucide-react';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import { cn } from '@/lib/utils';
import {
  OportunidadCrm,
  EtapaOportunidad,
  ProbabilidadOportunidad,
  ETAPA_COLOR,
  ETAPA_COLOR_FALLBACK,
  PROBABILIDAD_CONFIG,
  formatMonedaCop,
} from '../../data/crmOportunidadesData';

interface CrmOportunidadesTableProps {
  oportunidades: OportunidadCrm[];
  onSelectOportunidad: (oportunidad: OportunidadCrm) => void;
  onEliminarOportunidad: (id: string, nombre: string) => void;
}

export function CrmOportunidadesTable({
  oportunidades,
  onSelectOportunidad,
  onEliminarOportunidad,
}: CrmOportunidadesTableProps) {
  const columns: ColumnConfig<OportunidadCrm>[] = [
    {
      key: 'nombre',
      header: 'Oportunidad / Programa',
      render: (_value, row) => (
        <div className="flex items-center gap-2">
          {row.convertidaAFormacion && (
            <span
              title="Convertida a formación activa"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            >
              <GraduationCap className="h-3 w-3" />
            </span>
          )}
          <div>
            <p className="font-semibold text-foreground">{row.nombre}</p>
            <p className="text-xs text-muted-foreground">{row.plan || 'Personalizado'}</p>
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
      key: 'contactoNombre',
      header: 'Contacto Principal',
      render: (_value, row) => (
        <div>
          <p className="font-medium text-foreground">{row.contactoNombre}</p>
          <p className="text-xs text-muted-foreground">{row.contactoEmail}</p>
        </div>
      ),
    },
    {
      key: 'valorEstimado',
      header: 'Valor Estimado',
      type: 'number',
      render: (value) => <span className="font-bold text-foreground">{formatMonedaCop(value)}</span>,
    },
    {
      key: 'etapa',
      header: 'Etapa',
      render: (value: EtapaOportunidad) => {
        const estilo = ETAPA_COLOR[value] ?? ETAPA_COLOR_FALLBACK;
        return (
          <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold', estilo.badge)}>
            {value}
          </span>
        );
      },
    },
    {
      key: 'probabilidad',
      header: 'Probabilidad',
      render: (value: ProbabilidadOportunidad) => {
        const config = PROBABILIDAD_CONFIG[value] || PROBABILIDAD_CONFIG.Media;
        return <span className={cn('font-semibold text-xs', config.color)}>{config.porcentaje}%</span>;
      },
    },
    {
      key: 'fechaEstimadaCierre',
      header: 'Cierre Estimado',
      render: (value) => value || '—',
    },
  ];

  return (
    <div className="flex-1 min-h-0">
      <ExcelTable
        data={oportunidades}
        columns={columns}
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
