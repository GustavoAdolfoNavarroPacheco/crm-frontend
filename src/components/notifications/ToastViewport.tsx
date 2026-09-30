import { useCallback, useEffect, useRef, useState, type ComponentType, type PointerEvent as ReactPointerEvent } from 'react';
import { AlertTriangle, Bell, CheckCircle2, Info, Loader2, OctagonAlert, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCentroNotificaciones } from '@/lib/centroNotificacionesStore';
import { ICONO_POR_TIPO, colorPorTipo } from '@/lib/notificacionEstilos';
import { MAX_TOASTS_VISIBLES, retirarToast, toast, useToasts, type NivelToast, type ToastData } from '@/lib/toast';

interface EstiloNivel {
  icono: LucideIcon;
  chip: string;
  barra: string;
  /** Rol ARIA: los errores interrumpen al lector de pantalla, el resto es cortés. */
  rol: 'alert' | 'status';
}

const ESTILO_POR_NIVEL: Record<NivelToast, EstiloNivel> = {
  exito: { icono: CheckCircle2, chip: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', barra: 'bg-emerald-500', rol: 'status' },
  error: { icono: OctagonAlert, chip: 'bg-rose-500/10 text-rose-600 dark:text-rose-400', barra: 'bg-rose-500', rol: 'alert' },
  advertencia: { icono: AlertTriangle, chip: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', barra: 'bg-amber-500', rol: 'status' },
  info: { icono: Info, chip: 'bg-sky-500/10 text-sky-600 dark:text-sky-400', barra: 'bg-sky-500', rol: 'status' },
  cargando: { icono: Loader2, chip: 'bg-primary/10 text-primary', barra: 'bg-primary', rol: 'status' },
  notificacion: { icono: Bell, chip: 'bg-primary/10 text-primary', barra: 'bg-primary', rol: 'status' },
};

const UMBRAL_DESLIZAR_PX = 90;
const RESPALDO_SALIDA_MS = 700;

/**
 * Único lugar donde se pintan los avisos de la app (arriba a la derecha, bajo la barra superior).
 * Reemplaza a los tres sistemas anteriores. Detalles de comportamiento:
 *  - entra con un resorte corto y sale deslizándose; al salir, el hueco se cierra suavemente
 *    para que los demás avisos no «salten»;
 *  - la barra inferior es la cuenta regresiva y se pausa al pasar el cursor o enfocar el aviso;
 *  - se descarta arrastrando hacia la derecha o con la X; «Descartar todo» aparece con 2+;
 *  - cuando el centro de notificaciones está abierto el visor se corre a la izquierda para no
 *    quedar tapado por él.
 */
export function ToastViewport() {
  const toasts = useToasts();
  const { abierto } = useCentroNotificaciones();
  const visibles = toasts.slice(0, MAX_TOASTS_VISIBLES);
  const activos = visibles.filter((t) => t.estado === 'visible').length;

  return (
    <div
      data-notif-viewport
      role="region"
      aria-label="Avisos"
      className={cn(
        'pointer-events-none fixed right-4 top-20 z-[100] flex w-[min(380px,calc(100vw-2rem))] flex-col items-end',
        'transition-[right] duration-300 ease-out',
        abierto && 'sm:right-[428px]',
      )}
    >
      {activos >= 2 && (
        <button
          type="button"
          onClick={() => toast.dismiss()}
          className="pointer-events-auto mb-2 animate-in fade-in-0 slide-in-from-top-1 rounded-full border border-border bg-popover px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground motion-reduce:animate-none"
        >
          Descartar todo
        </button>
      )}
      {visibles.map((t) => (
        <ToastItem key={t.id} data={t} />
      ))}
    </div>
  );
}

function ToastItem({ data }: { data: ToastData }) {
  const { id, nivel, titulo, descripcion, duracion, acciones, repeticiones, version, estado, tipoNotificacion, icono } = data;
  const saliendo = estado === 'saliendo';
  const estilo = ESTILO_POR_NIVEL[nivel];
  const Icono: ComponentType<{ className?: string }> = icono ?? (tipoNotificacion ? ICONO_POR_TIPO[tipoNotificacion] : undefined) ?? estilo.icono;
  const colorChip = tipoNotificacion ? colorPorTipo(tipoNotificacion) : estilo.chip;

  // El hueco nace cerrado y se abre al primer pintado (el aviso empuja a los demás en vez de tapar).
  const [montado, setMontado] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setMontado(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Salida: la transición del hueco avisa que terminó; el temporizador cubre `prefers-reduced-motion`.
  useEffect(() => {
    if (!saliendo) return;
    const t = setTimeout(() => retirarToast(id), RESPALDO_SALIDA_MS);
    return () => clearTimeout(t);
  }, [saliendo, id]);

  // Arrastre horizontal para descartar.
  const [dx, setDx] = useState(0);
  const arrastre = useRef<{ x: number; activo: boolean } | null>(null);
  const alPresionar = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    arrastre.current = { x: e.clientX, activo: true };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const alMover = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!arrastre.current?.activo) return;
    setDx(Math.max(0, e.clientX - arrastre.current.x));
  };
  const alSoltar = () => {
    if (!arrastre.current?.activo) return;
    arrastre.current = null;
    if (dx > UMBRAL_DESLIZAR_PX) toast.dismiss(id);
    setDx(0);
  };

  const finDeCuenta = useCallback(() => toast.dismiss(id), [id]);

  return (
    <div
      className="grid w-full transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
      style={{ gridTemplateRows: montado && !saliendo ? '1fr' : '0fr', transitionDelay: saliendo ? '120ms' : '0ms' }}
      onTransitionEnd={(e) => {
        if (saliendo && e.target === e.currentTarget && e.propertyName === 'grid-template-rows') retirarToast(id);
      }}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="pb-2 pl-1 pt-0.5">
          <div
            role={estilo.rol}
            onPointerDown={alPresionar}
            onPointerMove={alMover}
            onPointerUp={alSoltar}
            onPointerCancel={alSoltar}
            style={dx > 0 ? { transform: `translateX(${dx}px)`, opacity: Math.max(0.3, 1 - dx / 220), transition: 'none' } : undefined}
            className={cn(
              'group/toast pointer-events-auto relative touch-pan-y overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg',
              'transition-[transform,opacity] duration-200',
              saliendo ? 'animate-toast-out motion-reduce:animate-none' : 'animate-toast-in motion-reduce:animate-none',
              nivel === 'error' && 'border-rose-500/30',
            )}
          >
            <div className="flex items-start gap-3 p-3 pr-2">
              <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full', colorChip)}>
                <Icono className={cn('h-4 w-4', nivel === 'cargando' && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="flex items-start gap-1.5 text-[13px] font-semibold leading-snug text-foreground">
                  <span className="min-w-0 break-words">{titulo}</span>
                  {repeticiones > 1 && (
                    <span key={version} className="mt-px shrink-0 animate-badge-pop rounded-full bg-muted px-1.5 text-[10px] font-medium leading-4 tabular-nums text-muted-foreground">
                      ×{repeticiones}
                    </span>
                  )}
                </p>
                {descripcion && <div className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">{descripcion}</div>}
                {acciones.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {acciones.map((accion, i) => (
                      <button
                        key={accion.label}
                        type="button"
                        onClick={() => {
                          accion.onClick();
                          if (accion.cierra !== false) toast.dismiss(id);
                        }}
                        className={cn(
                          'rounded-md px-2.5 py-1 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                          i === 0 ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-muted text-foreground hover:bg-muted/70',
                        )}
                      >
                        {accion.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => toast.dismiss(id)}
                aria-label="Cerrar aviso"
                className="shrink-0 rounded-md p-1 text-muted-foreground/70 outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {Number.isFinite(duracion) && !saliendo && (
              <span
                key={version}
                aria-hidden="true"
                onAnimationEnd={finDeCuenta}
                className={cn(
                  'absolute inset-x-0 bottom-0 h-0.5 origin-left animate-toast-progress opacity-70 group-focus-within/toast:[animation-play-state:paused] group-hover/toast:[animation-play-state:paused]',
                  tipoNotificacion ? 'bg-primary' : estilo.barra,
                )}
                style={{ animationDuration: `${duracion}ms` }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
