import { Fragment, useState, type ReactNode } from 'react';
import {
  ArrowRight, ShieldAlert, Compass, ChevronRight,
  ExternalLink, Info, CheckCircle2, Lock, type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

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
  etiqueta?: string;
  destacado?: boolean;
}

export interface GuiaEtapaRuta {
  nombre: string;
  colorClase: string;
  descripcion?: string;
}

/**
 * Contenedor maestro con textura de micro-puntos de fondo y keyframes fluidos
 * acelerados por GPU (usados por la ruta del pipeline y su arco de excepción).
 */
export function GuiaFondoYAnimaciones({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex flex-col gap-8 pb-12 overflow-hidden">
      {/* Textura sutil de micro-puntos de fondo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.035] dark:opacity-[0.06]"
        style={{
          backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      <style>{`
        @keyframes guia-beam {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(250%); }
        }
        @keyframes guia-traza-arco {
          to { stroke-dashoffset: 0; }
        }
        @media (prefers-reduced-motion: no-preference) {
          .guia-beam-line { animation: guia-beam 3.5s cubic-bezier(0.4, 0, 0.2, 1) infinite; will-change: transform; }
          .guia-arco-path {
            stroke-dasharray: 140;
            stroke-dashoffset: 140;
            animation: guia-traza-arco 700ms 900ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
          }
        }
      `}</style>
      {children}
    </div>
  );
}

interface GuiaMastheadProps {
  tituloPrefijo: string;
  tituloResaltado: string;
  descripcion: ReactNode;
}

export function GuiaMasthead({ tituloPrefijo, tituloResaltado, descripcion }: GuiaMastheadProps) {
  return (
    <header className="relative z-10 flex flex-col gap-5 pt-1">
      {/* Título de alto impacto y descripción */}
      <div className="max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl leading-tight">
          {tituloPrefijo}
          <span className="text-primary">{tituloResaltado}</span>
        </h1>
        <p className="mt-3 text-sm sm:text-base leading-relaxed text-muted-foreground/90">
          {descripcion}
        </p>
      </div>

      {/* Línea divisoria moderna */}
      <div className="relative mt-2 h-px w-full bg-gradient-to-r from-border via-border/50 to-transparent" />
    </header>
  );
}

interface GuiaRutaSectionProps {
  label: string;
  etapas: GuiaEtapaRuta[];
  indiceExcepcion?: number;
  labelExcepcion?: string;
  notaFinal: ReactNode;
  onEtapaClick: () => void;
  areaNombre?: string;
}

/**
 * Pipeline de Oportunidades Interactivo 2.0:
 * Permite explorar paso a paso el viaje comercial, seleccionar etapas para ver su objetivo y saltar directo.
 */
export function GuiaRutaSection({
  label,
  etapas,
  indiceExcepcion,
  labelExcepcion,
  notaFinal,
  onEtapaClick,
  areaNombre,
}: GuiaRutaSectionProps) {
  const [etapaActivaIndex, setEtapaActivaIndex] = useState<number>(0);
  const etapaSeleccionada = etapas[etapaActivaIndex] || etapas[0];

  return (
    <section
      aria-label="Ruta del pipeline de Oportunidades"
      className="relative z-10 overflow-hidden rounded-2xl border border-border/80 bg-card/60 p-5 sm:p-6 shadow-sm backdrop-blur-md transition-all duration-300 hover:border-primary/30 hover:shadow-md"
    >
      {/* Cabecera del stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Compass className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-foreground">
              {label}
            </h2>
            <p className="text-[11px] text-muted-foreground hidden sm:block">
              Haz clic en cualquier parada para inspeccionar qué ocurre en esa fase
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onEtapaClick}
          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-all duration-200 hover:bg-primary hover:text-primary-foreground hover:scale-105 active:scale-95"
        >
          <span>Abrir tablero completo</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Carril de etapas interactivo con scroll horizontal suave */}
      <div className="overflow-x-auto pb-4 pt-2 custom-scrollbar">
        <div className="flex min-w-[720px] items-center justify-between relative px-2">
          {/* Línea base conectora */}
          <div className="absolute left-8 right-8 top-5 h-[2px] bg-border/80 -z-0 overflow-hidden">
            {/* Haz de luz animado continuo sobre la línea */}
            <div className="guia-beam-line h-full w-48 bg-gradient-to-r from-transparent via-primary to-transparent opacity-80" />
          </div>

          {etapas.map((etapa, i) => {
            const esActiva = i === etapaActivaIndex;
            const esExcepcion = i === indiceExcepcion;

            return (
              <Fragment key={etapa.nombre}>
                <button
                  type="button"
                  onClick={() => setEtapaActivaIndex(i)}
                  className={cn(
                    'group/etapa relative z-10 flex flex-col items-center gap-2.5 transition-all duration-300 focus-visible:outline-hidden',
                    'hover:-translate-y-1'
                  )}
                  style={{ width: `${100 / etapas.length}%`, minWidth: '95px' }}
                >
                  {/* Nodo circular con halo de brillo */}
                  <div className="relative flex items-center justify-center">
                    {esActiva && (
                      <span className="absolute -inset-1.5 rounded-full bg-primary/25 animate-pulse" />
                    )}
                    <div
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-300 shadow-sm',
                        esActiva
                          ? 'border-primary bg-card scale-110 shadow-primary/30 shadow-md ring-4 ring-primary/15'
                          : 'border-border bg-card group-hover/etapa:border-primary/60 group-hover/etapa:scale-105'
                      )}
                    >
                      <span
                        className={cn(
                          'h-3.5 w-3.5 rounded-full transition-transform duration-300',
                          etapa.colorClase,
                          esActiva ? 'scale-125' : 'group-hover/etapa:scale-110'
                        )}
                      />
                    </div>
                    {/* Número de paso discreto */}
                    <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-muted text-[9px] font-mono font-bold text-muted-foreground border border-border">
                      {i + 1}
                    </span>
                  </div>

                  {/* Nombre de la etapa */}
                  <span
                    className={cn(
                      'text-center text-xs font-semibold leading-snug px-1 transition-colors duration-200 line-clamp-2',
                      esActiva
                        ? 'text-primary font-bold'
                        : 'text-foreground/80 group-hover/etapa:text-foreground'
                    )}
                  >
                    {etapa.nombre}
                  </span>
                </button>

                {/* Arco de excepción si aplica */}
                {esExcepcion && (
                  <div className="relative -mx-2 h-10 w-24 shrink-0 flex items-center justify-center">
                    <svg
                      viewBox="0 0 100 36"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-x-0 top-1 h-9 w-full overflow-visible"
                    >
                      <path
                        d="M8,4 C8,28 92,28 92,4"
                        fill="none"
                        className="guia-arco-path stroke-amber-500/90 dark:stroke-amber-400/90"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                    </svg>
                    <span className="relative top-4 whitespace-nowrap rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-mono font-bold text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      {labelExcepcion || 'Reversión'}
                    </span>
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Visor contextual de la etapa seleccionada */}
      {etapaSeleccionada && (
        <div className="mt-4 rounded-xl border border-border/70 bg-muted/40 p-4 transition-all duration-300 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  'mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-card',
                  etapaSeleccionada.colorClase
                )}
              />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-foreground">
                    Etapa {etapaActivaIndex + 1}: {etapaSeleccionada.nombre}
                  </h3>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                    Paso activo
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  {etapaSeleccionada.descripcion ||
                    `Fase clave del flujo comercial en ${areaNombre || 'el área'}. Define los acuerdos y condiciones requeridas para progresar la oportunidad.`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onEtapaClick}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-card border border-border px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs hover:border-primary/50 hover:text-primary transition-all duration-200"
            >
              <span>Ver en tablero</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Nota al pie del pipeline */}
      <div className="mt-4 flex items-center gap-2 text-[11px] leading-relaxed text-muted-foreground/90 pt-2 border-t border-border/50">
        <Info className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span>{notaFinal}</span>
      </div>
    </section>
  );
}

interface PlacaApartadoProps {
  apartado: GuiaApartado;
  delay: string;
  onClick: () => void;
  accentClass?: string;
}

/**
 * Tarjeta Bento Glass interactiva de cada módulo con elevación, micro-animaciones
 * al hover, resumen estructurado y botón CTA directo.
 */
export function PlacaApartado({
  apartado,
  delay,
  onClick,
  accentClass = 'group-hover:border-primary/50 group-hover:shadow-primary/10',
}: PlacaApartadoProps) {
  const Icon = apartado.icon;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        'group relative flex cursor-pointer flex-col justify-between rounded-2xl border border-border/80 bg-card/85 p-5 sm:p-6 shadow-xs backdrop-blur-md',
        'transition-all duration-300 cubic-bezier(0.16, 1, 0.3, 1)',
        'hover:-translate-y-1.5 hover:shadow-xl hover:bg-card',
        'focus-visible:outline-hidden focus-visible:-translate-y-1.5 focus-visible:ring-2 focus-visible:ring-primary/50',
        'animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both motion-reduce:animate-none',
        accentClass,
        apartado.destacado && 'ring-1 ring-primary/30 bg-card/95',
        delay
      )}
    >
      {/* Resplandor superior sutil en hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      <div className="flex flex-col gap-4">
        {/* Cabecera de la tarjeta: Código, Etiqueta y Flecha */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-border bg-muted/60 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-muted-foreground group-hover:border-primary/40 group-hover:text-primary transition-colors">
              {apartado.codigo}
            </span>
            {apartado.etiqueta && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {apartado.etiqueta}
              </span>
            )}
          </div>

          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted/50 text-muted-foreground transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground group-hover:translate-x-0.5 group-hover:scale-105">
            <ArrowRight className="h-4 w-4" />
          </div>
        </div>

        {/* Ícono y Título principal */}
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-2 group-hover:bg-primary/15 shadow-xs">
            <Icon className="h-5.5 w-5.5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground tracking-tight group-hover:text-primary transition-colors duration-200">
              {apartado.titulo}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground leading-relaxed line-clamp-2">
              {apartado.resumen}
            </p>
          </div>
        </div>

        {/* Puntos destacados estructurados */}
        <div className="flex flex-col gap-2 pt-2 border-t border-border/60">
          {apartado.puntos.map((punto, j) => {
            const PuntoIcon = punto.icon;
            return (
              <div key={j} className="flex items-start gap-2.5 text-xs text-muted-foreground/90">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <PuntoIcon className="h-2.5 w-2.5" />
                </span>
                <span className="leading-snug">{punto.texto}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pie de la tarjeta: botón de acción */}
      <div className="mt-4 pt-3 border-t border-border/50 flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs font-semibold text-primary pt-1">
          <span>Explorar módulo</span>
          <span className="text-[11px] font-mono text-muted-foreground/60 transition-transform duration-200 group-hover:translate-x-1">
            Ir ahora →
          </span>
        </div>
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

/**
 * Tarjeta premium de gobernanza y seguridad corporativa (Empresas y Clientes).
 * Explica con elegancia ejecutiva la delimitación del alcance durante demos.
 */
export function PlacaRestringida({
  titulo,
  areaNombre,
  puntos,
  ctaLabel,
  onClick,
}: PlacaRestringidaProps) {
  return (
    <div
      className={cn(
        'relative flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/[0.06] via-card/90 to-card p-5 sm:p-6 shadow-xs backdrop-blur-md',
        'transition-all duration-300 hover:border-amber-500/60 hover:shadow-lg',
        'animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both delay-300 motion-reduce:animate-none'
      )}
    >
      {/* Sello de seguridad superior */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
          <Lock className="h-3 w-3" />
          <span>Gobernanza Corporativa</span>
        </div>
        <span className="font-mono text-[10px] text-amber-600/70 dark:text-amber-400/70">
          Alcance central
        </span>
      </div>

      <div className="my-4 flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shadow-xs">
            <ShieldAlert className="h-5.5 w-5.5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground tracking-tight">
              {titulo}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
              Módulos protegidos que consolidan información confidencial del ecosistema multi-área fuera de {areaNombre}.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl bg-amber-500/[0.04] p-3 border border-amber-500/20">
          {puntos.map((texto, i) => (
            <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="leading-snug">{texto}</span>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onClick}
        className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 transition-all duration-200 hover:bg-amber-500 hover:text-white dark:hover:bg-amber-500/90 active:scale-98"
      >
        <span>{ctaLabel}</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function GuiaFooter({ texto }: { texto: string }) {
  return (
    <footer className="pt-4 text-center">
      <p className="font-mono text-[11px] tracking-wider text-muted-foreground/60 uppercase">
        {texto}
      </p>
    </footer>
  );
}
