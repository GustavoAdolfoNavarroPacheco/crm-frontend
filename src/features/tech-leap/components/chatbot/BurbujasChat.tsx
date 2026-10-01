import { useState } from 'react';
import { AlertTriangle, Check, Copy, User, Zap } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import type { AccionChatbotTechLeap } from '../../data/chatbotTechLeapData';
import { AuraAsistente } from './AuraAsistente';
import { BarraAccion } from './BarraAccion';
import { DURACION_SALIDA_MS } from './constantesChat';
import { ContenidoAsistente } from './ContenidoAsistente';

export function BurbujaMensaje({ rol, texto, hora, indice, pendiente = false, saliendo = false, retrasoSalida = 0, sinEntrada = false, accion, esUltimo = false, resolviendo = false, onAccion }: {
  rol: 'usuario' | 'asistente'; texto: string; hora: string; indice: number; pendiente?: boolean; saliendo?: boolean; retrasoSalida?: number; sinEntrada?: boolean;
  accion?: AccionChatbotTechLeap; esUltimo?: boolean; resolviendo?: boolean; onAccion?: (decision: 'confirmar' | 'cancelar') => void;
}) {
  const esUsuario = rol === 'usuario';
  const [copiado, setCopiado] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1600);
    } catch {
      toast.error('No se pudo copiar el texto');
    }
  };

  return (
    <div
      data-reveal
      className={cn(
        'group/msg flex items-end gap-2.5',
        // Un mensaje que releva a su versión "pendiente" ya estaba en pantalla: no se re-anima.
        !sinEntrada && 'animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards duration-300 motion-reduce:animate-none',
        'transition-[opacity,transform,filter] ease-in motion-reduce:transition-none',
        esUsuario ? 'flex-row-reverse self-end' : 'self-start',
        // Salida al vaciar el chat: se desliza hacia su propio lado, se encoge y se desenfoca.
        saliendo && (esUsuario ? 'translate-x-16' : '-translate-x-16'),
        saliendo && 'scale-90 opacity-0 blur-sm',
      )}
      style={saliendo
        ? { transitionDuration: `${DURACION_SALIDA_MS}ms`, transitionDelay: `${retrasoSalida}ms` }
        : { animationDelay: `${Math.min(indice, 6) * 30}ms` }}
    >
      {esUsuario ? (
        <span className="mb-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/5 text-primary shadow-md shadow-primary/15 ring-2 ring-card">
          <User className="h-4 w-4" />
        </span>
      ) : (
        <span className="mb-5"><AuraAsistente activa={false} tamano="sm" /></span>
      )}
      <div className={cn('flex max-w-[min(640px,84%)] flex-col gap-1.5', esUsuario ? 'items-end' : 'items-start')}>
        <div
          className={cn(
            'relative overflow-hidden break-words text-sm leading-relaxed transition-all duration-300',
            esUsuario
              // Degradado con brillo superior y borde interior claro: efecto "cristal" sobre el azul.
              ? 'whitespace-pre-wrap rounded-2xl rounded-br-md bg-gradient-to-br from-primary via-primary to-primary/75 px-4 py-2.5 text-primary-foreground shadow-[0_10px_28px_-8px_hsl(var(--primary)/0.55)] ring-1 ring-inset ring-white/25 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-1/2 before:bg-gradient-to-b before:from-white/20 before:to-transparent'
              // Tarjeta con acento lateral, tinte azul en la esquina y sombra en dos capas.
              : cn(
                'rounded-2xl rounded-bl-md border bg-gradient-to-br from-card via-card to-primary/[0.07] py-3 pl-5 pr-4 text-foreground',
                'shadow-[0_1px_2px_hsl(var(--foreground)/0.05),0_12px_28px_-12px_hsl(var(--primary)/0.30)] group-hover/msg:shadow-[0_1px_2px_hsl(var(--foreground)/0.06),0_16px_34px_-12px_hsl(var(--primary)/0.42)]',
                accion?.peligrosa && accion.estado === 'pendiente' ? 'border-destructive/40' : 'border-border/70',
              ),
          )}
        >
          {!esUsuario && (
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b',
                accion?.peligrosa && accion.estado === 'pendiente' ? 'from-destructive to-destructive/30' : 'from-primary to-primary/25',
              )}
            />
          )}
          {!esUsuario && accion && accion.estado === 'pendiente' && esUltimo && (
            <div className={cn(
              'mb-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide',
              accion.peligrosa ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
            )}>
              {accion.peligrosa ? <AlertTriangle className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
              {accion.peligrosa ? 'Acción irreversible' : 'Acción por confirmar'}
            </div>
          )}
          {esUsuario ? <span className="relative">{texto}</span> : <ContenidoAsistente texto={texto} />}
        </div>
        {accion && !esUsuario && (
          <BarraAccion accion={accion} vigente={esUltimo} resolviendo={resolviendo} onAccion={onAccion} />
        )}
        <div className={cn('flex items-center gap-2 px-1 text-xs text-muted-foreground', esUsuario && 'flex-row-reverse')}>
          <span className="tabular-nums">{pendiente ? 'Enviando…' : hora}</span>
          {!esUsuario && (
            <button
              type="button"
              onClick={copiar}
              aria-label="Copiar respuesta"
              className="flex items-center gap-1 rounded-md px-1 py-0.5 opacity-0 transition-opacity duration-150 hover:text-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 group-hover/msg:opacity-100"
            >
              {copiado ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiado ? 'Copiado' : 'Copiar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function BurbujaEscribiendo() {
  return (
    <div className="flex items-end gap-2.5 self-start animate-in fade-in-0 slide-in-from-bottom-2 duration-300 motion-reduce:animate-none" role="status" aria-label="El asistente está escribiendo">
      <AuraAsistente activa tamano="sm" />
      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-border bg-card px-4 py-3.5 shadow-md shadow-foreground/5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-2 w-2 animate-bounce rounded-full bg-gradient-to-br from-primary to-primary/50 motion-reduce:animate-none"
            style={{ animationDelay: `${i * 140}ms`, animationDuration: '1s' }}
          />
        ))}
      </div>
    </div>
  );
}
