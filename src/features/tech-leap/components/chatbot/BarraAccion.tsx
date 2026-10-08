import type { ReactNode } from 'react';
import { Ban, Check, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AccionChatbotTechLeap } from '../../data/chatbotTechLeapData';

/** Botones Confirmar / Cancelar bajo una propuesta del asistente. Solo la propuesta más reciente
 * está viva: si la conversación siguió, la anterior pasa a "Expirada" para no ejecutar por error
 * un cambio pedido hace rato. Ya resuelta, muestra cómo terminó. */
export function BarraAccion({ accion, vigente, resolviendo, onAccion }: {
  accion: AccionChatbotTechLeap; vigente: boolean; resolviendo: boolean; onAccion?: (decision: 'confirmar' | 'cancelar') => void;
}) {
  const insignia = (icono: ReactNode, texto: string, clases: string) => (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium animate-in fade-in-0 zoom-in-95 duration-300 motion-reduce:animate-none', clases)}>
      {icono}{texto}
    </span>
  );

  if (accion.estado === 'confirmada') return insignia(<CheckCircle2 className="h-3.5 w-3.5" />, 'Confirmada', 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400');
  if (accion.estado === 'cancelada') return insignia(<Ban className="h-3.5 w-3.5" />, 'Cancelada', 'border-border bg-muted text-muted-foreground');
  if (accion.estado === 'ejecutando') return insignia(<Loader2 className="h-3.5 w-3.5 animate-spin" />, 'Ejecutando…', 'border-primary/30 bg-primary/10 text-primary');
  if (accion.estado === 'expirada') return insignia(<Clock className="h-3.5 w-3.5" />, 'Expirada', 'border-border bg-muted text-muted-foreground');
  if (accion.estado === 'error') return insignia(<Ban className="h-3.5 w-3.5" />, 'No se pudo completar', 'border-destructive/30 bg-destructive/10 text-destructive');
  if (!vigente) return insignia(<Clock className="h-3.5 w-3.5" />, 'Expirada', 'border-border bg-muted text-muted-foreground');

  return (
    <div className="flex flex-wrap items-center gap-2 animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards duration-300 motion-reduce:animate-none" style={{ animationDelay: '120ms' }}>
      <button
        type="button"
        onClick={() => onAccion?.('confirmar')}
        disabled={resolviendo}
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-xl bg-linear-to-br px-4 text-sm font-medium text-primary-foreground shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 active:scale-95 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none',
          accion.peligrosa
            ? 'from-destructive to-destructive/80 text-destructive-foreground shadow-destructive/30 hover:shadow-destructive/40'
            : 'from-primary to-primary/80 shadow-primary/30 hover:shadow-primary/40',
        )}
      >
        {resolviendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={2.5} />}
        {accion.botonOk ?? 'Confirmar'}
      </button>
      <button
        type="button"
        onClick={() => onAccion?.('cancelar')}
        disabled={resolviendo}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-medium text-muted-foreground shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/30 hover:text-foreground hover:shadow-md active:translate-y-0 active:scale-95 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none"
      >
        Cancelar
      </button>
    </div>
  );
}
