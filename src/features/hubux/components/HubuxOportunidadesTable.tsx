import { DoorOpen } from 'lucide-react';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import {
  OportunidadHubux,
  ETAPA_HUBUX_COLOR,
  ETAPA_HUBUX_COLOR_FALLBACK,
  formatMonedaCop,
} from '../data/oportunidadesHubuxData';
import { cn } from '@/lib/utils';

interface HubuxOportunidadesTableProps {
  oportunidades: OportunidadHubux[];
  onSelectOportunidad: (oportunidad: OportunidadHubux) => void;
  onEliminarOportunidad: (id: string, cliente: string) => void;
}

export function HubuxOportunidadesTable({ oportunidades, onSelectOportunidad, onEliminarOportunidad }: HubuxOportunidadesTableProps) {
  const columns: ColumnConfig<OportunidadHubux>[] = [
    {
      key: 'cliente',
      header: 'Cliente',
      render: (value, row) => (
        <div>
          <p className="font-semibold text-foreground">{value}</p>
          {!!row.contacto && <p className="text-[11px] text-muted-foreground">{row.contacto}</p>}
        </div>
      ),
    },
    {
      key: 'tipoEspacio',
      header: (
        <span className="flex items-center gap-2">
          <DoorOpen className="h-3.5 w-3.5 opacity-70" />
          Espacio
        </span>
      ),
      headerLabel: 'Espacio',
    },
    {
      key: 'valor',
      header: 'Valor',
      type: 'number',
      render: (value) => formatMonedaCop(value),
    },
    {
      key: 'etapa',
      header: 'Etapa',
      render: (value: OportunidadHubux['etapa']) => {
        const estilo = ETAPA_HUBUX_COLOR[value] ?? ETAPA_HUBUX_COLOR_FALLBACK;
        return (
          <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estilo.badge)}>
            {value}
          </span>
        );
      },
    },
    {
      key: 'fechaEvento',
      header: 'Fecha Evento',
      render: (value) => value || '—',
    },
  ];

  return (
    <ExcelTable
      data={oportunidades}
      columns={columns}
      onRowClick={onSelectOportunidad}
      onDelete={(row) => onEliminarOportunidad(row.id, row.cliente)}
      deleteConfirmTitle="Eliminar oportunidad"
      deleteConfirmDescription={(row) => `¿Estás segura de eliminar la oportunidad "${row.cliente}"? Esta acción no se puede deshacer.`}
      headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
      headerInverted
    />
  );
}
