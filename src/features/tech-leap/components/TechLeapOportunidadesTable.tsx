import { Building2 } from 'lucide-react';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import {
  OportunidadTechLeap,
  ETAPA_TECH_LEAP_COLOR,
  ETAPA_TECH_LEAP_COLOR_FALLBACK,
  formatMonedaCop,
} from '../data/oportunidadesData';
import { cn } from '@/lib/utils';

interface TechLeapOportunidadesTableProps {
  oportunidades: OportunidadTechLeap[];
  onSelectOportunidad: (oportunidad: OportunidadTechLeap) => void;
  onEliminarOportunidad: (id: string, nombre: string) => void;
  /** Restringido a Líderes/acceso total (§4.4) — si es false, la columna de acción de borrar
   * ni siquiera se renderiza (ExcelTable la oculta por completo cuando `onDelete` es undefined). */
  puedeEliminar: boolean;
  /** Restringido a Comercial/Líderes/acceso total (§4.3: "información comercial sensible") —
   * si es false, el valor estimado se muestra oculto en vez del monto real. */
  puedeVerValores: boolean;
}

export function TechLeapOportunidadesTable({ oportunidades, onSelectOportunidad, onEliminarOportunidad, puedeEliminar, puedeVerValores }: TechLeapOportunidadesTableProps) {
  const columns: ColumnConfig<OportunidadTechLeap>[] = [
    {
      key: 'nombre',
      header: 'Oportunidad',
      render: (value, row) => (
        <div>
          <p className="font-semibold text-foreground">{value}</p>
          {!!row.cantidadPerfilesEstimada && (
            <p className="text-[11px] text-muted-foreground">{row.cantidadPerfilesEstimada} perfil(es) estimados</p>
          )}
        </div>
      ),
    },
    {
      key: 'empresaNombre',
      header: (
        <span className="flex items-center gap-2">
          <Building2 className="h-3.5 w-3.5 opacity-70" />
          Empresa
        </span>
      ),
      headerLabel: 'Empresa',
    },
    {
      key: 'contactoNombre',
      header: 'Contacto',
      render: (value, row) => (
        <div>
          <p className="font-medium text-foreground">{value}</p>
          <p className="text-[10px] text-muted-foreground">{row.contactoEmail}</p>
        </div>
      ),
    },
    {
      key: 'modalidad',
      header: 'Modalidad',
    },
    {
      key: 'valorEstimado',
      header: 'Valor Estimado',
      type: 'number',
      render: (value) => (puedeVerValores ? formatMonedaCop(value) : '•••••'),
    },
    {
      key: 'etapa',
      header: 'Etapa',
      render: (value: OportunidadTechLeap['etapa']) => {
        const estilo = ETAPA_TECH_LEAP_COLOR[value] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK;
        return (
          <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estilo.badge)}>
            {value}
          </span>
        );
      },
    },
    {
      key: 'fechaEstimadaCierre',
      header: 'Cierre Estimado',
      render: (value) => value || '—',
    },
  ];

  return (
    <ExcelTable
      data={oportunidades}
      columns={columns}
      onRowClick={onSelectOportunidad}
      onDelete={puedeEliminar ? (row) => onEliminarOportunidad(row.id, row.nombre) : undefined}
      deleteConfirmTitle="Eliminar oportunidad"
      deleteConfirmDescription={(row) => `¿Estás seguro de eliminar la oportunidad "${row.nombre}"? Esta acción no se puede deshacer.`}
      headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
      headerInverted
    />
  );
}
