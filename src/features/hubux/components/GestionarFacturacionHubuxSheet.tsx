import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { FileCheck2, Undo2 } from 'lucide-react';
import { OportunidadHubux, formatMonedaCop } from '../data/oportunidadesHubuxData';

interface GestionarFacturacionHubuxSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  oportunidades: OportunidadHubux[];
  cambiandoId: string | null;
  onMarcarFacturado: (oportunidad: OportunidadHubux) => void;
  onRevertirCerrado: (oportunidad: OportunidadHubux) => void;
}

/** Panel lateral (no el sidebar de navegación — un Sheet propio de esta pantalla, mismo patrón
 * que GestionarEspaciosHubuxSheet) donde se concentra la acción de una sola pieza que pidió
 * Paola: Cliente, Valor y el botón para avanzar/revertir el estado, sin tener que buscarlo en
 * la tabla. La tabla de Facturación queda solo para consulta (sin columna de acción). */
export function GestionarFacturacionHubuxSheet({
  open,
  onOpenChange,
  oportunidades,
  cambiandoId,
  onMarcarFacturado,
  onRevertirCerrado,
}: GestionarFacturacionHubuxSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-lg overflow-y-auto custom-scrollbar dark:bg-zinc-900 shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1),inset_0_6px_10px_-4px_rgba(0,0,0,0.35)]"
        style={{ top: '4rem', height: 'calc(100% - 4rem)' }}
        // left: '3.5rem' (ancho del sidebar colapsado, SIDEBAR_WIDTH_ICON en ui/sidebar.tsx) —
        // el overlay por defecto cubre toda la pantalla (fixed inset-0) y el sidebar colapsado
        // vive por debajo en z-index (z-30 < z-50 del overlay), así que sin este recorte
        // quedaba oscurecido igual que el resto del contenido mientras el Sheet está abierto.
        overlayStyle={{ top: '4rem', height: 'calc(100% - 4rem)', left: '3.5rem' }}
      >
        <SheetHeader>
          <SheetTitle>Gestionar Facturación</SheetTitle>
        </SheetHeader>

        <div className="mt-4 flex flex-col gap-2">
          {oportunidades.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              No hay oportunidades en "Cerrado" ni "Facturado" todavía.
            </p>
          ) : (
            oportunidades.map((op) => (
              <div key={op.id} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{op.cliente}</p>
                  <p className="text-xs font-bold text-foreground">{formatMonedaCop(op.valor)}</p>
                </div>
                {op.etapa === 'Cerrado' ? (
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 shrink-0 gap-1.5 text-xs"
                    disabled={cambiandoId === op.id}
                    onClick={() => onMarcarFacturado(op)}
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Marcar Facturado
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 shrink-0 gap-1.5 text-xs text-muted-foreground"
                    disabled={cambiandoId === op.id}
                    onClick={() => onRevertirCerrado(op)}
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Revertir
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
