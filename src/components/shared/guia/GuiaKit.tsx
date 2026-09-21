import { Fragment, type ReactNode } from 'react';
import { ArrowRight, ShieldAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

// Piezas compartidas de la Guía interna de cada área (Hubux, Tech Leap, IA Academy): la misma
// cartelera de directorio (código de módulo por apartado, esquinas de plano, ruta de estaciones
// para el pipeline de Oportunidades) con el contenido propio de cada área. Se extrajo aquí al
// llegar a la 3ª área — antes vivía duplicado en GuiaHubuxPage.tsx (ver su historial); repetirlo
// una tercera vez hubiera triplicado cualquier ajuste futuro (como los 4 fixes visuales ya
// aplicados: recorte de hover, esquina rota, cinta cortada) en vez de arreglarlo una sola vez.

export interface GuiaPunto {
  icon: LucideIcon;
  texto: string;
}

export interface GuiaApartado {
  codigo: string;
  titulo: string;
  url: string;
  icon: LucideIcon;
  resumen: string;
  puntos: GuiaPunto[];
}

export interface GuiaEtapaRuta {
  nombre: string;
  /** Clase Tailwind sólida para el punto (p. ej. 'bg-emerald-400') — reutiliza el mismo mapeo de
   * color por etapa que ya existe en cada área (ETAPA_HUBUX_COLOR, ETAPA_TECH_LEAP_COLOR, ...). */
  colorClase: string;
}

// 9 paradas cubren el pipeline más largo de las 3 áreas (Tech Leap, 7) con margen — se recicla el
// último valor si algún día hay más.
const GUIA_DELAYS = ['delay-0', 'delay-75', 'delay-100', 'delay-150', 'delay-200', 'delay-300', 'delay-500', 'delay-700', 'delay-1000'];

export function guiaDelay(i: number): string {
  return GUIA_DELAYS[Math.min(i, GUIA_DELAYS.length - 1)];
}

/** Textura de fondo (papel cuadriculado) + los keyframes a medida (trazo del arco de excepción)
 * que antes vivían en un <style> inline por página — un solo lugar para las 3 áreas. Respeta
 * prefers-reduced-motion: el trazo del arco solo corre dentro de la media query. */
export function GuiaFondoYAnimaciones({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative flex flex-col gap-7 pb-2"
      style={{
        backgroundImage:
          'repeating-linear-gradient(0deg, hsl(var(--foreground) / 0.035) 0 1px, transparent 1px 32px), ' +
          'repeating-linear-gradient(90deg, hsl(var(--foreground) / 0.035) 0 1px, transparent 1px 32px)',
        backgroundPosition: '-1px -1px',
      }}
    >
      <style>{`
        @keyframes guia-traza-arco { to { stroke-dashoffset: 0; } }
        @media (prefers-reduced-motion: no-preference) {
          .guia-arco-path {
            stroke-dasharray: 130;
            stroke-dashoffset: 130;
            animation: guia-traza-arco 700ms 900ms cubic-bezier(0.22,1,0.36,1) forwards;
          }
        }
      `}</style>
      {children}
    </div>
  );
}

interface GuiaMastheadProps {
  eyebrow: string;
  tituloPrefijo: string;
  tituloResaltado: string;
  descripcion: ReactNode;
}

export function GuiaMasthead({ eyebrow, tituloPrefijo, tituloResaltado, descripcion }: GuiaMastheadProps) {
  return (
    <header className="animate-in fade-in slide-in-from-top-2 duration-500 motion-reduce:animate-none">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
        {eyebrow}
      </p>
      {/* El nombre del área en el azul de marca (--primary) en vez del blanco por defecto —
          resalta el nombre dentro del saludo, sin hardcodear el hex (usa el token). */}
      <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
        {tituloPrefijo}
        <span className="text-primary">{tituloResaltado}</span>
      </h1>
      <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{descripcion}</p>
      <div
        className="mt-5 h-px w-full"
        style={{ backgroundImage: 'repeating-linear-gradient(90deg, hsl(var(--border)) 0 6px, transparent 6px 12px)' }}
      />
    </header>
  );
}

interface GuiaRutaSectionProps {
  label: string;
  etapas: GuiaEtapaRuta[];
  /** Índice (dentro de `etapas`) donde va la excepción de reversión — el arco se dibuja ENTRE ese
   * índice y el siguiente. Si se omite, todas las paradas se conectan con una línea recta simple. */
  indiceExcepcion?: number;
  labelExcepcion?: string;
  notaFinal: ReactNode;
  onEtapaClick: () => void;
}

/** El pipeline de Oportunidades como ruta de estaciones, en vez de una fila de badges — con la
 * única reversión real del área (si la tiene) señalizada como un arco que "vuelve" por debajo de
 * la línea principal. Es el único elemento con animación a medida (el trazo del arco). */
export function GuiaRutaSection({ label, etapas, indiceExcepcion, labelExcepcion, notaFinal, onEtapaClick }: GuiaRutaSectionProps) {
  return (
    <section
      aria-label="Ruta del pipeline de Oportunidades"
      className="animate-in fade-in slide-in-from-top-1 duration-700 delay-150 fill-mode-both motion-reduce:animate-none rounded-2xl border border-dashed border-border bg-card/50 p-4 sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{label}</h2>
        <span className="font-mono text-[10px] text-muted-foreground/60">toca una parada</span>
      </div>

      {/* pt-2: overflow-x-auto fuerza overflow-y a auto (aunque nunca desborde verticalmente) —
          sin este colchón, el punto de una parada que crece al hacer hover (scale-125) se
          recortaba contra el borde superior de este mismo contenedor. */}
      <div className="overflow-x-auto pt-2 pb-1">
        <div className="flex min-w-[700px] items-start pb-8">
          {etapas.map((etapa, i) => {
            const esExcepcion = i === indiceExcepcion;
            if (i === etapas.length - 1) return <NodoRuta key={etapa.nombre} etapa={etapa} delay={guiaDelay(i)} onClick={onEtapaClick} />;
            return (
              <Fragment key={etapa.nombre}>
                <NodoRuta etapa={etapa} delay={guiaDelay(i)} onClick={onEtapaClick} />
                {esExcepcion ? (
                  <ArcoExcepcion label={labelExcepcion ?? ''} onClick={onEtapaClick} />
                ) : (
                  <LineaRuta delay={guiaDelay(i)} />
                )}
              </Fragment>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">{notaFinal}</p>
    </section>
  );
}

function NodoRuta({ etapa, delay, onClick }: { etapa: GuiaEtapaRuta; delay: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group/nodo relative flex w-[92px] shrink-0 flex-col items-center gap-2 focus-visible:outline-none',
        'animate-in zoom-in-50 fill-mode-both duration-400 motion-reduce:animate-none',
        delay,
      )}
    >
      <span
        className={cn(
          'h-3.5 w-3.5 shrink-0 rounded-full ring-[3px] ring-card transition-transform duration-200 group-hover/nodo:scale-125 group-focus-visible/nodo:scale-125',
          etapa.colorClase,
        )}
      />
      <span className="text-center text-[11px] font-semibold leading-tight text-foreground transition-colors group-hover/nodo:text-primary">
        {etapa.nombre}
      </span>
    </button>
  );
}

function LineaRuta({ delay }: { delay: string }) {
  return (
    <div
      className={cn(
        'mt-[6px] h-px min-w-[16px] flex-1 shrink bg-border',
        'animate-in fade-in duration-500 fill-mode-both motion-reduce:animate-none',
        delay,
      )}
    />
  );
}

/** La única reversión permitida del pipeline (cuando el área tiene una) — la señaliza con un
 * arco que "vuelve" por debajo de la línea principal, en vez de una nota aparte. */
function ArcoExcepcion({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div className="relative mt-[6px] h-px min-w-[64px] flex-1 shrink bg-border">
      <svg
        viewBox="0 0 100 34"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-0 h-9 w-full overflow-visible"
      >
        <defs>
          <marker id="guia-flecha-vuelta" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="fill-amber-500" />
          </marker>
        </defs>
        <path
          d="M6,0 C6,26 94,26 94,0"
          fill="none"
          className="guia-arco-path stroke-amber-500/80"
          strokeWidth="1.75"
          markerStart="url(#guia-flecha-vuelta)"
          markerEnd="url(#guia-flecha-vuelta)"
        />
      </svg>
      <button
        type="button"
        onClick={onClick}
        className="absolute left-1/2 top-6 -translate-x-1/2 whitespace-nowrap font-mono text-[9px] font-semibold text-amber-600 transition-colors hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300"
      >
        {label}
      </button>
    </div>
  );
}

function EsquinasPlaca() {
  const base = 'pointer-events-none absolute h-2.5 w-2.5 border-border/70 transition-all duration-300 group-hover:h-3.5 group-hover:w-3.5 group-hover:border-primary/70 group-focus-visible:h-3.5 group-focus-visible:w-3.5 group-focus-visible:border-primary/70';
  return (
    <>
      <span className={cn(base, 'left-2.5 top-2.5 border-l-2 border-t-2')} />
      <span className={cn(base, 'right-2.5 top-2.5 border-r-2 border-t-2')} />
      <span className={cn(base, 'bottom-2.5 left-2.5 border-b-2 border-l-2')} />
      <span className={cn(base, 'bottom-2.5 right-2.5 border-b-2 border-r-2')} />
    </>
  );
}

export function PlacaApartado({ apartado, delay, onClick }: { apartado: GuiaApartado; delay: string; onClick: () => void }) {
  const Icon = apartado.icon;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}
      className={cn(
        'group relative flex cursor-pointer flex-col gap-3 rounded-xl border border-t-0 border-dashed border-border bg-card p-4 pt-5',
        'transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg',
        'focus-visible:outline-none focus-visible:-translate-y-1 focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring',
        'animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both motion-reduce:animate-none',
        delay,
      )}
    >
      {/* Barra "techo": inset-x-4 (más que el radio de 0.75rem del rounded-xl) para que nunca
          llegue a la zona curva de la esquina — de borde a borde se veía una línea recta
          atravesando el borde redondeado. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0 h-[3px] -translate-y-1/2 rounded-full bg-border/70 transition-colors duration-200 group-hover:bg-primary/50"
      />
      <EsquinasPlaca />

      <div className="flex items-center justify-between gap-2">
        <span className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-muted-foreground">
          {apartado.codigo}
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 -translate-x-1 text-primary opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
      </div>

      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 transition-transform duration-200 group-hover:scale-110">
          <Icon className="h-4.5 w-4.5 text-primary" />
        </span>
        <h3 className="text-sm font-bold text-foreground">{apartado.titulo}</h3>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">{apartado.resumen}</p>

      <div className="flex flex-col gap-1.5 border-t border-border/60 pt-2.5">
        {apartado.puntos.map((punto, j) => {
          const PuntoIcon = punto.icon;
          return (
            <div key={j} className="flex items-start gap-2 text-xs text-muted-foreground">
              <PuntoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/60" />
              <span className="leading-relaxed">{punto.texto}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface PlacaRestringidaProps {
  titulo: string;
  areaNombre: string;
  puntos: string[];
  ctaLabel: string;
  onClick: () => void;
}

/** Explica el candado de Empresas/Clientes — sin esto, un equipo externo en la demo se queda con
 * la duda de si es un error. Se marca visualmente distinta (ámbar, borde punteado, sello rotado)
 * porque NO es un apartado del área — es una nota sobre el resto del directorio. */
export function PlacaRestringida({ titulo, areaNombre, puntos, ctaLabel, onClick }: PlacaRestringidaProps) {
  return (
    <div
      className={cn(
        'relative flex flex-col gap-3 overflow-hidden rounded-xl border border-dashed border-amber-400/50 bg-amber-500/[0.05] p-4 dark:border-amber-500/40',
        'animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both delay-500 motion-reduce:animate-none',
      )}
    >
      {/* Cinta de esquina: ancho fijo + texto centrado en vez de padding simétrico sobre un punto
          de anclaje — así el recorte de overflow-hidden de la tarjeta (necesario para que la
          cinta rotada respete el borde redondeado) siempre cae en las PUNTAS de la cinta, nunca
          sobre el texto centrado. */}
      <span className="pointer-events-none absolute right-[-2.75rem] top-4 w-40 rotate-45 select-none border border-amber-500/40 bg-amber-500/10 py-0.5 text-center font-mono text-[9px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
        restringido
      </span>

      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15">
          <ShieldAlert className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
        </span>
        <h3 className="pr-16 text-sm font-bold text-foreground">{titulo}</h3>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        No es un error — esos dos apartados no pertenecen a {areaNombre}, y quedan fuera de esta guía.
      </p>

      <div className="flex flex-col gap-1.5 border-t border-amber-500/20 pt-2.5">
        {puntos.map((texto, i) => (
          <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600/80 dark:text-amber-400/80" />
            <span className="leading-relaxed">{texto}</span>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onClick}
        className="mt-1 flex items-center gap-1.5 self-start text-xs font-semibold text-amber-700 transition-colors hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
      >
        {ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function GuiaFooter({ texto }: { texto: string }) {
  return (
    <p className="pt-1 text-center font-mono text-[10px] tracking-wide text-muted-foreground/50">
      {texto}
    </p>
  );
}
