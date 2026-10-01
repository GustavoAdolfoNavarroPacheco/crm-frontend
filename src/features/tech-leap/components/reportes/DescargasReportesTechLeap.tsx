import { ChevronDown, Download, FileDown, FileSpreadsheet } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { descargarTabla, type FormatoExportacion } from '../../data/exportacionesTechLeap';
import type { ConjuntoExportable } from './conjuntosExportablesReportes';

interface DescargasReportesTechLeapProps {
  conjuntos: ConjuntoExportable[];
  onExportarPDF: () => void;
}

/** Botón «Descargas» de Reportes: cada conjunto en Excel o CSV (respetando los filtros) y el PDF ejecutivo. */
export function DescargasReportesTechLeap({ conjuntos, onExportarPDF }: DescargasReportesTechLeapProps) {
  const exportar = async (conjunto: ConjuntoExportable, formato: FormatoExportacion) => {
    try {
      const tabla = await conjunto.armar();
      if (tabla.filas.length === 0) {
        toast.info(`No hay ${conjunto.nombre.toLowerCase()} para exportar con los filtros actuales.`);
        return;
      }
      await descargarTabla(tabla, formato);
      toast.success(`${conjunto.nombre}: ${tabla.filas.length} ${tabla.filas.length === 1 ? 'registro exportado' : 'registros exportados'}`);
    } catch (err) {
      toast.error('No se pudo exportar', { description: err instanceof Error ? err.message : 'Error desconocido' });
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-9 gap-1.5 bg-card px-3 text-xs">
          <Download className="!size-3.5" />
          Descargas
          <ChevronDown className="!size-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Exportar datos · respetan los filtros</DropdownMenuLabel>
        {conjuntos.map((c) => (
          <DropdownMenuSub key={c.clave}>
            <DropdownMenuSubTrigger disabled={c.cantidad === 0} className="gap-2 text-xs">
              <c.icono className="h-4 w-4" />
              <span className="flex-1">{c.nombre}</span>
              {c.cantidad >= 0 && <span className="text-xs tabular-nums text-muted-foreground">{c.cantidad}</span>}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem className="text-xs" onSelect={() => void exportar(c, 'xlsx')}>
                <FileSpreadsheet className="mr-2 h-4 w-4" /> Excel (.xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem className="text-xs" onSelect={() => void exportar(c, 'csv')}>
                <Download className="mr-2 h-4 w-4" /> CSV
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onExportarPDF}>
          <FileDown className="mr-2 h-4 w-4" /> PDF ejecutivo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
