import { Eye, Trash2, Building2 } from 'lucide-react';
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
}

export function TechLeapOportunidadesTable({ oportunidades, onSelectOportunidad, onEliminarOportunidad }: TechLeapOportunidadesTableProps) {
  if (oportunidades.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
        No se encontraron oportunidades con los filtros seleccionados.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Oportunidad</th>
              <th className="px-4 py-3">Empresa</th>
              <th className="px-4 py-3">Contacto</th>
              <th className="px-4 py-3">Modalidad</th>
              <th className="px-4 py-3">Valor Estimado</th>
              <th className="px-4 py-3">Etapa</th>
              <th className="px-4 py-3">Cierre Estimado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {oportunidades.map((op) => {
              const estiloEtapa = ETAPA_TECH_LEAP_COLOR[op.etapa] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK;

              return (
                <tr key={op.id} onClick={() => onSelectOportunidad(op)} className="cursor-pointer hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-foreground">{op.nombre}</p>
                    {!!op.cantidadPerfilesEstimada && (
                      <p className="text-[11px] text-muted-foreground">{op.cantidadPerfilesEstimada} perfil(es) estimados</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                      <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span>{op.empresaNombre}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{op.contactoNombre}</p>
                    <p className="text-[10px] text-muted-foreground">{op.contactoEmail}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{op.modalidad}</td>
                  <td className="px-4 py-3 font-bold text-foreground">{formatMonedaCop(op.valorEstimado)}</td>
                  <td className="px-4 py-3">
                    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estiloEtapa.badge)}>
                      {op.etapa}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{op.fechaEstimadaCierre || '—'}</td>
                  <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" onClick={() => onSelectOportunidad(op)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors" title="Ver detalle">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => onEliminarOportunidad(op.id, op.nombre)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors" title="Eliminar oportunidad">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
