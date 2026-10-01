import { Building2 } from 'lucide-react';
import { ColumnConfig } from '@/types';
import {
  OportunidadTechLeap,
  ETAPA_TECH_LEAP_COLOR,
  ETAPA_TECH_LEAP_COLOR_FALLBACK,
  formatMonedaCop,
} from '../data/oportunidadesData';
import { cn } from '@/lib/utils';

/** Columnas de la lista de Oportunidades. Se exportan para que la barra de la página arme el menú
 * «Vista» (columnas visibles) con la misma lista que pinta la tabla. */
export function columnasOportunidadesTechLeap(
  puedeVerValores: boolean,
  nombreResponsable: (correo: string | undefined) => string,
): ColumnConfig<OportunidadTechLeap>[] {
  return [
    {
      key: 'nombre',
      header: 'Oportunidad',
      render: (value, row) => (
        <div>
          <p className="font-semibold text-foreground">{value}</p>
          {!!row.cantidadPerfilesEstimada && (
            <p className="text-xs text-muted-foreground">{row.cantidadPerfilesEstimada} perfil(es) estimados</p>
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
          <p className="text-xs text-muted-foreground">{row.contactoEmail}</p>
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
          <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold', estilo.badge)}>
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
    {
      key: 'responsable',
      header: 'Responsable',
      headerLabel: 'Responsable',
      className: 'whitespace-nowrap',
      render: (value: string) => nombreResponsable(value),
    },
    {
      key: 'canalProspeccion',
      header: 'Canal',
      headerLabel: 'Canal',
      className: 'whitespace-nowrap',
      render: (value: string | undefined) => value || '—',
    },
  ];
}
