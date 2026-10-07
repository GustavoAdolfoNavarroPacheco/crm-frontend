import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ArrowRight, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { GUIA_ACENTO, type GuiaApartado } from './guiaTypes';

interface GuiaDirectorioProps {
  apartados: GuiaApartado[];
  activo: number;
  onSeleccionar: (indice: number) => void;
  onAbrir: (url: string) => void;
}

/**
 * Directorio de apartados. Desktop: lista + visor (patrón de pestañas verticales con
 * indicador deslizante). Móvil/tablet: acordeón con altura animada vía `grid-template-rows`.
 */
export function GuiaDirectorio(props: GuiaDirectorioProps) {
  return (
    <>
      <DirectorioEscritorio {...props} />
      <DirectorioMovil {...props} />
    </>
  );
}

function DirectorioEscritorio({ apartados, activo, onSeleccionar, onAbrir }: GuiaDirectorioProps) {
  const a = GUIA_ACENTO;
  const listaRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicador, setIndicador] = useState<{ top: number; height: number } | null>(null);
  const [animarIndicador, setAnimarIndicador] = useState(false);

  const medir = useCallback(() => {
    const item = itemRefs.current[activo];
    if (!item) return;
    setIndicador({ top: item.offsetTop, height: item.offsetHeight });
  }, [activo]);

  useLayoutEffect(() => {
    medir();
  }, [medir]);

  useLayoutEffect(() => {
    // Habilita la transición solo después de la primera medición: así el indicador no
    // "vuela" desde arriba al cargar la página.
    if (indicador && !animarIndicador) {
      const frame = requestAnimationFrame(() => setAnimarIndicador(true));
      return () => cancelAnimationFrame(frame);
    }
  }, [indicador, animarIndicador]);

  useLayoutEffect(() => {
    const lista = listaRef.current;
    if (!lista || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => medir());
    observer.observe(lista);
    return () => observer.disconnect();
  }, [medir]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const destino =
      e.key === 'ArrowDown' ? (activo + 1) % apartados.length
      : e.key === 'ArrowUp' ? (activo - 1 + apartados.length) % apartados.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? apartados.length - 1
      : null;
    if (destino === null) return;
    e.preventDefault();
    onSeleccionar(destino);
    itemRefs.current[destino]?.focus();
  };

  const apartado = apartados[activo];
  const Icono = apartado.icon;

  return (
    <div className="hidden gap-4 lg:grid lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <div
        ref={listaRef}
        role="tablist"
        aria-orientation="vertical"
        aria-label="Apartados del área"
        onKeyDown={onKeyDown}
        className="relative flex flex-col gap-1 rounded-2xl border border-border/70 bg-card/60 p-2 backdrop-blur-sm"
      >
        {indicador && (
          <span
            aria-hidden="true"
            className={cn(
              'absolute inset-x-2 top-0 rounded-xl border border-primary/25 bg-primary/[0.07] shadow-xs',
              animarIndicador && 'transition-[transform,height] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
            )}
            style={{ transform: `translateY(${indicador.top}px)`, height: indicador.height }}
          >
            <span className={cn('absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full', a.solido)} />
          </span>
        )}

        {apartados.map((item, i) => {
          const Icon = item.icon;
          const esActivo = i === activo;
          return (
            <button
              key={item.codigo}
              ref={(el) => { itemRefs.current[i] = el; }}
              type="button"
              role="tab"
              id={`guia-tab-${item.codigo}`}
              aria-selected={esActivo}
              aria-controls="guia-visor-apartado"
              tabIndex={esActivo ? 0 : -1}
              onClick={() => onSeleccionar(i)}
              className={cn(
                'group relative z-10 flex items-center gap-3 rounded-xl px-3 py-2.5 text-left',
                'transition-colors duration-300 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                !esActivo && 'hover:bg-muted/50',
              )}
            >
              <span
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-[transform,background-color,border-color,color] duration-300 ease-out',
                  esActivo
                    ? cn(a.suave, a.borde, a.texto, 'scale-105')
                    : 'border-border/70 bg-muted/40 text-muted-foreground group-hover:scale-105 group-hover:text-foreground',
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    'block truncate text-sm font-semibold transition-colors duration-300',
                    esActivo ? 'text-foreground' : 'text-foreground/80 group-hover:text-foreground',
                  )}
                >
                  {item.titulo}
                </span>
                {item.etiqueta && (
                  <span className="block truncate text-xs text-muted-foreground">{item.etiqueta}</span>
                )}
              </span>
              <ChevronRight
                className={cn(
                  'h-4 w-4 shrink-0 transition-[transform,opacity,color] duration-300 ease-out',
                  esActivo ? cn('translate-x-0 opacity-100', a.texto) : '-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-60',
                )}
              />
            </button>
          );
        })}

        <p className="mt-auto flex items-center gap-1.5 px-3 pb-1.5 pt-4 text-xs text-muted-foreground">
          <kbd className="rounded border border-border bg-muted px-1 font-sans">↑</kbd>
          <kbd className="rounded border border-border bg-muted px-1 font-sans">↓</kbd>
          para recorrer los apartados
        </p>
      </div>

      <div
        id="guia-visor-apartado"
        role="tabpanel"
        aria-labelledby={`guia-tab-${apartado.codigo}`}
        className="relative isolate flex min-h-[500px] flex-col overflow-hidden rounded-2xl border border-border/70 bg-card p-8 shadow-xs xl:p-10"
      >
        {/* Ícono gigante de fondo que flota, y halo del acento. */}
        <div aria-hidden="true" className="pointer-events-none absolute -z-10 -bottom-12 -right-10">
          <div key={apartado.codigo} className="guia-zoom">
            <Icono className={cn('guia-flotar h-72 w-72 opacity-[0.06]', a.texto)} strokeWidth={1.1} />
          </div>
        </div>
        <div aria-hidden="true" className={cn('pointer-events-none absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full blur-3xl', a.halo)} />

        <div key={apartado.codigo} className="flex flex-1 flex-col">
          <div className="guia-entrada flex items-center gap-4">
            <span className={cn('flex h-14 w-14 items-center justify-center rounded-2xl border shadow-xs', a.suave, a.borde, a.texto)}>
              <Icono className="h-6 w-6" />
            </span>
            {apartado.etiqueta && (
              <span className={cn('text-xs font-semibold uppercase tracking-[0.18em]', a.texto)}>
                {apartado.etiqueta}
              </span>
            )}
          </div>

          <h3
            className="guia-entrada mt-6 text-3xl font-bold tracking-tight text-foreground"
            style={{ '--guia-d': '60ms' } as CSSProperties}
          >
            {apartado.titulo}
          </h3>
          <p
            className="guia-entrada mt-2 max-w-xl text-base leading-relaxed text-muted-foreground"
            style={{ '--guia-d': '110ms' } as CSSProperties}
          >
            {apartado.resumen}
          </p>

          <ul className="mt-7 flex max-w-xl flex-col gap-3">
            {apartado.puntos.map((punto, j) => {
              const PuntoIcon = punto.icon;
              return (
                <li
                  key={j}
                  className="guia-entrada flex items-start gap-3 text-sm leading-relaxed text-foreground/85"
                  style={{ '--guia-d': `${170 + j * 70}ms` } as CSSProperties}
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <PuntoIcon className="h-3.5 w-3.5" />
                  </span>
                  {punto.texto}
                </li>
              );
            })}
          </ul>

          <div
            className="guia-entrada mt-auto pt-8"
            style={{ '--guia-d': `${220 + apartado.puntos.length * 70}ms` } as CSSProperties}
          >
            <Button
              className="group h-10 rounded-xl px-5 font-semibold transition-[transform,box-shadow,background-color] duration-300 hover:-translate-y-0.5 hover:shadow-md hover:shadow-primary/20"
              onClick={() => onAbrir(apartado.url)}
            >
              Abrir {apartado.titulo}
              <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DirectorioMovil({ apartados, activo, onSeleccionar, onAbrir }: GuiaDirectorioProps) {
  const a = GUIA_ACENTO;
  // En móvil se permite cerrar el acordeón por completo tocando el apartado abierto.
  const [cerrado, setCerrado] = useState(false);

  return (
    <div className="flex flex-col gap-2 lg:hidden">
      {apartados.map((item, i) => {
        const Icon = item.icon;
        const abierto = i === activo && !cerrado;
        return (
          <div
            key={item.codigo}
            className={cn(
              'overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] duration-300',
              abierto ? cn(a.borde, 'shadow-md') : 'border-border/70 shadow-2xs',
            )}
          >
            <button
              type="button"
              aria-expanded={abierto}
              aria-controls={`guia-acordeon-${item.codigo}`}
              onClick={() => {
                if (i === activo) setCerrado((c) => !c);
                else {
                  setCerrado(false);
                  onSeleccionar(i);
                }
              }}
              className="flex w-full items-center gap-3 p-3.5 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors duration-300',
                  abierto ? cn(a.suave, a.borde, a.texto) : 'border-border/70 bg-muted/40 text-muted-foreground',
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{item.titulo}</span>
                {item.etiqueta && <span className="block truncate text-xs text-muted-foreground">{item.etiqueta}</span>}
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
                  abierto && 'rotate-180',
                )}
              />
            </button>

            <div
              id={`guia-acordeon-${item.codigo}`}
              className={cn(
                'grid transition-[grid-template-rows] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
                abierto ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
              )}
            >
              <div className="min-h-0 overflow-hidden" aria-hidden={!abierto}>
                <div
                  className={cn(
                    'flex flex-col gap-4 border-t border-border/60 px-4 pb-4 pt-4 transition-opacity duration-500',
                    abierto ? 'opacity-100' : 'opacity-0',
                  )}
                >
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.resumen}</p>
                  <ul className="flex flex-col gap-2.5">
                    {item.puntos.map((punto, j) => {
                      const PuntoIcon = punto.icon;
                      return (
                        <li key={j} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/85">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                            <PuntoIcon className="h-3 w-3" />
                          </span>
                          {punto.texto}
                        </li>
                      );
                    })}
                  </ul>
                  <Button
                    tabIndex={abierto ? 0 : -1}
                    className="group w-full rounded-xl font-semibold sm:w-auto sm:self-start"
                    onClick={() => onAbrir(item.url)}
                  >
                    Abrir {item.titulo}
                    <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
