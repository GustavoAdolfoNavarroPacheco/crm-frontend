import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ArrowDown, ChevronLeft, ChevronRight, Info, Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { GUIA_ACENTO, type GuiaRuta } from './guiaTypes';

/** Tiempo que cada etapa permanece en pantalla durante la reproducción automática. */
const DURACION_ETAPA_MS = 4200;

interface GuiaRecorridoProps {
  ruta: GuiaRuta;
  onAbrirTablero: () => void;
}

const dosDigitos = (n: number) => String(n).padStart(2, '0');

/**
 * El ciclo comercial como una línea de metro: cada parada es una etapa del pipeline, la línea
 * se "llena" hasta la etapa seleccionada y un visor explica qué ocurre en ella. Se puede
 * recorrer con clic, flechas del teclado o en reproducción automática.
 */
export function GuiaRecorrido({ ruta, onAbrirTablero }: GuiaRecorridoProps) {
  const a = GUIA_ACENTO;
  const total = ruta.etapas.length;
  const [activo, setActivo] = useState(0);
  const [direccion, setDireccion] = useState<1 | -1>(1);
  const [reproduciendo, setReproduciendo] = useState(false);
  const paradasRef = useRef<(HTMLButtonElement | null)[]>([]);

  const ir = (indice: number) => {
    setDireccion(indice >= activo ? 1 : -1);
    setActivo(indice);
    setReproduciendo(false);
  };

  useEffect(() => {
    if (!reproduciendo) return;
    const t = window.setTimeout(() => {
      setDireccion(1);
      setActivo((i) => (i + 1) % total);
    }, DURACION_ETAPA_MS);
    return () => window.clearTimeout(t);
  }, [reproduciendo, activo, total]);

  const alternarReproduccion = () => {
    if (!reproduciendo && activo === total - 1) {
      setDireccion(1);
      setActivo(0);
    }
    setReproduciendo((r) => !r);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const destino =
      e.key === 'ArrowRight' ? Math.min(activo + 1, total - 1)
      : e.key === 'ArrowLeft' ? Math.max(activo - 1, 0)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? total - 1
      : null;
    if (destino === null) return;
    e.preventDefault();
    ir(destino);
    paradasRef.current[destino]?.focus();
  };

  const etapa = ruta.etapas[activo];
  const progreso = total > 1 ? activo / (total - 1) : 0;
  const reversion = ruta.reversion;

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-card/60 shadow-sm backdrop-blur">
      {/* ── Desktop / tablet: línea horizontal ─────────────────────────────── */}
      <div className="hidden p-6 md:block lg:p-8">
        <div className="mb-8 flex items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            Selecciona una parada o usa <kbd className="rounded border border-border bg-muted px-1 font-sans">←</kbd>{' '}
            <kbd className="rounded border border-border bg-muted px-1 font-sans">→</kbd>
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={alternarReproduccion}
            aria-pressed={reproduciendo}
            className="h-8 gap-1.5 rounded-full px-3 text-xs font-medium"
          >
            {reproduciendo ? <Pause className="!size-3.5" /> : <Play className="!size-3.5" />}
            {reproduciendo ? 'Pausar recorrido' : 'Reproducir recorrido'}
          </Button>
        </div>

        <div className={cn('relative', reversion && 'pt-14')}>
          <div
            role="tablist"
            aria-label={ruta.titulo}
            onKeyDown={onKeyDown}
            className="relative grid"
            style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
          >
            {/* Vía: base gris + tramo recorrido con el acento y un destello que la atraviesa. */}
            <div
              aria-hidden="true"
              className="absolute top-[21px] h-[3px] rounded-full bg-border"
              style={{ left: `calc(100% / ${total * 2})`, right: `calc(100% / ${total * 2})` }}
            >
              <div
                className="relative h-full overflow-hidden rounded-full transition-[width] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${progreso * 100}%` }}
              >
                <div className={cn('absolute inset-0 bg-gradient-to-r', a.degradado)} />
                <div className="guia-barrido absolute inset-0 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
              </div>
            </div>

            {reversion && <ArcoReversion reversion={reversion} total={total} />}

            {ruta.etapas.map((e, i) => {
              const esActiva = i === activo;
              const recorrida = i < activo;
              return (
                <button
                  key={e.nombre}
                  ref={(el) => { paradasRef.current[i] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={esActiva}
                  aria-controls="guia-visor-etapa"
                  tabIndex={esActiva ? 0 : -1}
                  onClick={() => ir(i)}
                  className="group relative z-10 flex flex-col items-center gap-3 px-1 focus-visible:outline-none"
                >
                  <span className="relative flex h-11 w-11 items-center justify-center">
                    {esActiva && (
                      <span aria-hidden="true" className={cn('guia-ping absolute inset-0 rounded-full', a.halo)} />
                    )}
                    <span
                      className={cn(
                        'relative flex h-11 w-11 items-center justify-center rounded-full border-2 bg-card',
                        'transition-[transform,border-color,box-shadow] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
                        'group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-card',
                        esActiva
                          ? cn(a.bordeFuerte, 'scale-110 shadow-lg')
                          : recorrida
                            ? cn(a.bordeFuerte, 'group-hover:-translate-y-0.5')
                            : 'border-border group-hover:-translate-y-0.5 group-hover:border-muted-foreground/50',
                      )}
                    >
                      <span
                        className={cn(
                          'h-3 w-3 rounded-full transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
                          esActiva || recorrida ? 'bg-primary' : 'bg-muted-foreground/40',
                          esActiva ? 'scale-[1.35]' : 'group-hover:scale-110',
                        )}
                      />
                    </span>
                  </span>
                  <span className="flex flex-col items-center gap-0.5 text-center">
                    <span className="text-[10px] font-medium tabular-nums tracking-wider text-muted-foreground">
                      {dosDigitos(i + 1)}
                    </span>
                    <span
                      className={cn(
                        'text-xs font-semibold leading-snug transition-colors duration-300 lg:text-[13px]',
                        esActiva ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground',
                      )}
                    >
                      {e.nombre}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Visor de la etapa */}
        <div
          id="guia-visor-etapa"
          role="tabpanel"
          aria-live="polite"
          className="relative mt-8 overflow-hidden rounded-xl border border-border/70 bg-background/60 dark:bg-muted/30"
        >
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-6 p-5 lg:p-6">
            <div key={`n-${activo}`} className="guia-zoom flex items-baseline gap-1 tabular-nums">
              <span className={cn('text-5xl font-bold leading-none tracking-tight', a.texto)}>{dosDigitos(activo + 1)}</span>
              <span className="text-sm font-medium text-muted-foreground">/{dosDigitos(total)}</span>
            </div>

            <div
              key={`t-${activo}`}
              className={cn('min-w-0', direccion === 1 ? 'guia-entrada-derecha' : 'guia-entrada-izquierda')}
            >
              <div className="flex items-center gap-2">
                <span className={'h-2.5 w-2.5 shrink-0 rounded-full bg-primary'} />
                <h3 className="text-lg font-bold tracking-tight text-foreground">{etapa.nombre}</h3>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{etapa.descripcion}</p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 rounded-full transition-transform duration-200 active:scale-90"
                onClick={() => ir(activo - 1)}
                disabled={activo === 0}
                aria-label="Etapa anterior"
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 rounded-full transition-transform duration-200 active:scale-90"
                onClick={() => ir(activo + 1)}
                disabled={activo === total - 1}
                aria-label="Etapa siguiente"
              >
                <ChevronRight />
              </Button>
            </div>
          </div>

          {reproduciendo && (
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-border/50">
              <div
                key={`p-${activo}`}
                className={cn('guia-progreso h-full', a.solido)}
                style={{ '--guia-duracion': `${DURACION_ETAPA_MS}ms` } as CSSProperties}
              />
            </div>
          )}
        </div>

        <PieRecorrido ruta={ruta} onAbrirTablero={onAbrirTablero} />
      </div>

      {/* ── Móvil: línea vertical con acordeón ─────────────────────────────── */}
      <div className="p-4 md:hidden">
        <ol className="flex flex-col">
          {ruta.etapas.map((e, i) => {
            const esActiva = i === activo;
            const recorrida = i < activo;
            const ultima = i === total - 1;
            return (
              <li key={e.nombre} className="grid grid-cols-[36px_minmax(0,1fr)] gap-x-3">
                <div className="flex flex-col items-center">
                  <span
                    className={cn(
                      'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 bg-card transition-[border-color,transform] duration-500',
                      esActiva || recorrida ? a.bordeFuerte : 'border-border',
                      esActiva && 'scale-110',
                    )}
                  >
                    {esActiva && <span aria-hidden="true" className={cn('guia-ping absolute inset-0 rounded-full', a.halo)} />}
                    <span
                      className={cn(
                        'h-2.5 w-2.5 rounded-full transition-colors duration-500',
                        esActiva || recorrida ? 'bg-primary' : 'bg-muted-foreground/40',
                      )}
                    />
                  </span>
                  {!ultima && (
                    <span className="relative my-1 w-[3px] flex-1 overflow-hidden rounded-full bg-border">
                      <span
                        className={cn(
                          'absolute inset-0 origin-top transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
                          a.solido,
                          recorrida ? 'scale-y-100' : 'scale-y-0',
                        )}
                      />
                    </span>
                  )}
                </div>
                <div className={cn(!ultima && 'pb-6')}>
                  <button
                    type="button"
                    aria-expanded={esActiva}
                    onClick={() => ir(i)}
                    className="flex min-h-9 w-full items-center gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="text-[10px] font-medium tabular-nums text-muted-foreground">{dosDigitos(i + 1)}</span>
                    <span className={cn('text-sm font-semibold transition-colors duration-300', esActiva ? 'text-foreground' : 'text-muted-foreground')}>
                      {e.nombre}
                    </span>
                  </button>
                  <div
                    className={cn(
                      'grid transition-[grid-template-rows] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
                      esActiva ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                    )}
                  >
                    <p
                      aria-hidden={!esActiva}
                      className={cn(
                        'min-h-0 overflow-hidden text-sm leading-relaxed text-muted-foreground transition-opacity duration-500',
                        esActiva ? 'opacity-100' : 'opacity-0',
                      )}
                    >
                      <span className="block pb-1 pt-0.5">{e.descripcion}</span>
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <PieRecorrido ruta={ruta} onAbrirTablero={onAbrirTablero} />
      </div>
    </div>
  );
}

function ArcoReversion({ reversion, total }: { reversion: NonNullable<GuiaRuta['reversion']>; total: number }) {
  const izquierda = Math.min(reversion.desde, reversion.hasta);
  const tramo = Math.abs(reversion.desde - reversion.hasta);
  const destinoALaIzquierda = reversion.hasta < reversion.desde;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-12 h-[69px]"
      style={{ left: `${((izquierda + 0.5) / total) * 100}%`, width: `${(tramo / total) * 100}%` }}
    >
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <path
          d="M0,60 C0,4 100,4 100,60"
          fill="none"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          className="guia-flujo stroke-primary/80"
          style={destinoALaIzquierda ? { animationDirection: 'reverse' } : undefined}
        />
      </svg>
      <ArrowDown
        className={cn(
          'absolute top-[26px] h-3.5 w-3.5 -translate-x-1/2 text-primary',
          destinoALaIzquierda ? 'left-0' : 'left-full',
        )}
        strokeWidth={2.5}
      />
      <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-primary/40 bg-card px-2.5 py-0.5 text-[10px] font-semibold text-primary">
        {reversion.etiqueta}
      </span>
    </div>
  );
}

function PieRecorrido({ ruta, onAbrirTablero }: { ruta: GuiaRuta; onAbrirTablero: () => void }) {
  return (
    <div className="mt-6 flex flex-col gap-4 border-t border-border/60 pt-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-col gap-3">
        {ruta.salidas && ruta.salidas.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{ruta.salidasLabel ?? 'Salidas posibles'}</span>
            {ruta.salidas.map((s) => (
              <span
                key={s.nombre}
                className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-2.5 py-0.5 text-xs font-medium text-foreground/80"
              >
                <span className="h-2 w-2 rounded-full bg-muted-foreground/50" />
                {s.nombre}
              </span>
            ))}
          </div>
        )}
        <p className="flex max-w-3xl items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{ruta.nota}</span>
        </p>
      </div>
      <Button
        variant="outline"
        className="group shrink-0 rounded-xl font-medium"
        onClick={onAbrirTablero}
      >
        Ver en el tablero
        <ChevronRight className="transition-transform duration-300 group-hover:translate-x-0.5" />
      </Button>
    </div>
  );
}
