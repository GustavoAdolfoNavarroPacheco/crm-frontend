import { Building2 } from 'lucide-react';
import { TablaTechLeap } from './pagina/TablaTechLeap';
import { columnasOportunidadesTechLeap } from './columnasOportunidadesTechLeap';
import { useNombreResponsable } from '../hooks/useNombreResponsable';
import type { PreferenciasTablaControl } from '../hooks/usePreferenciasTabla';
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
  preferencias: PreferenciasTablaControl;
}

export function TechLeapOportunidadesTable({ oportunidades, onSelectOportunidad, onEliminarOportunidad, puedeEliminar, puedeVerValores, preferencias }: TechLeapOportunidadesTableProps) {
  const nombreResponsable = useNombreResponsable();
  const columnas = columnasOportunidadesTechLeap(puedeVerValores, nombreResponsable);

  return (
    <TablaTechLeap
      data={oportunidades}
      columnas={columnas}
      preferencias={preferencias}
      onRowClick={onSelectOportunidad}
      onDelete={puedeEliminar ? (row) => onEliminarOportunidad(row.id, row.nombre) : undefined}
      deleteConfirmTitle="Eliminar oportunidad"
      deleteConfirmDescription={(row) => `¿Estás seguro de eliminar la oportunidad "${row.nombre}"? Esta acción no se puede deshacer.`}
    />
  );
}
