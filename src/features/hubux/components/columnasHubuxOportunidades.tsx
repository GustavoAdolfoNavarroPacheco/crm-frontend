import { DoorOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ColumnConfig } from '@/types';
import {
  OportunidadHubux,
  ETAPA_HUBUX_COLOR,
  ETAPA_HUBUX_COLOR_FALLBACK,
  formatMonedaCop,
} from '../data/oportunidadesHubuxData';

/** Columnas de la lista de Oportunidades de Hubux (exportadas para el botón «Vista» de la página, que lista las mismas que pinta la tabla). */
export const columnasHubuxOportunidades: ColumnConfig<OportunidadHubux>[] = [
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
