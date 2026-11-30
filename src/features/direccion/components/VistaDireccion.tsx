import { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCheck,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  UserSearch,
  type LucideIcon,
} from 'lucide-react';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fmtCOP, fmtEntero, fmtPct, formatoCOP } from '@/components/shared/metricas/formatos';
import { useConteoAnimado } from '@/components/shared/metricas/useConteoAnimado';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { cn } from '@/lib/utils';
import { GraficaCircularDireccion, GraficaXYDireccion } from './GraficasDireccion';
import {
  ETIQUETA_TONO,
  type AreaDireccionId,
  type CifraDireccion,
  type FichaAreaDireccion,
  type FormatoCifra,
  type ModeloDireccion,
  type TonoDireccion,
} from '../data/resumenDireccion';

export type PestanaDireccion = 'resumen' | AreaDireccionId;

const TONO_TEXTO: Record<TonoDireccion, string> = {
  'al-dia': 'text-[hsl(var(--chart-bien))]',
  atencion: 'text-[hsl(var(--chart-atencion))]',
  urgente: 'text-[hsl(var(--chart-critico))]',
};

/** Avisos que muestra la ficha de un área; el resto está en su módulo. Sin scroll interno: la lista se lee entera. */
const MAX_AVISOS_AREA = 6;

const ENTRADA = 'animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards motion-reduce:animate-none';

function textoDe(valor: number, formato: FormatoCifra): string {
  if (formato === 'cop') return fmtCOP(valor);
  if (formato === 'pct') return fmtPct(valor);
  return fmtEntero(valor);
}

function tituloCompleto(valor: number, formato: FormatoCifra): string {
  if (formato === 'cop') return formatoCOP.format(Math.round(valor));
  return textoDe(valor, formato);
}

function Cifra({ valor, formato, className }: { valor: number | null; formato: FormatoCifra; className?: string }) {
  const animado = useConteoAnimado(valor ?? 0);
  if (valor === null) {
    return <span className={cn('tabular-nums text-muted-foreground', className)}>—</span>;
  }
  return (
    <span className={cn('tabular-nums', className)} title={tituloCompleto(valor, formato)}>
      {textoDe(animado, formato)}
    </span>
  );
}

function MarcaTono({ tono }: { tono: TonoDireccion }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', TONO_TEXTO[tono])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {ETIQUETA_TONO[tono]}
    </span>
  );
}

function Esqueleto({ className }: { className?: string }) {
  return <span className={cn('block rounded bg-muted animate-pulse motion-reduce:animate-none', className)} aria-hidden="true" />;
}

const TONO_PUNTO: Record<TonoDireccion, string> = {
  'al-dia': 'bg-[hsl(var(--chart-bien))]',
  atencion: 'bg-[hsl(var(--chart-atencion))]',
  urgente: 'bg-[hsl(var(--chart-critico))]',
};

const ICONO_AREA: Record<AreaDireccionId, LucideIcon> = {
  fullservice: Building2,
  'ia-academy': GraduationCap,
  'tech-leap': UserSearch,
  hubux: CalendarDays,
  'red-campus': Handshake,
};

export function BarraPestanasDireccion({
  pestanaActiva,
  fichas,
}: {
  pestanaActiva: PestanaDireccion;
  fichas: FichaAreaDireccion[];
}) {
  const tabsListRef = useRef<HTMLDivElement>(null);
  const indicador = useHorizontalSlidingIndicator(tabsListRef, pestanaActiva);
  const acentoActivo = pestanaActiva === 'resumen'
    ? 'hsl(var(--primary))'
    : (fichas.find((f) => f.id === pestanaActiva)?.acento ?? 'hsl(var(--primary))');

  return (
    <div className="overflow-x-auto">
      <TabsList
        ref={tabsListRef}
        className="relative flex h-auto w-full min-w-max gap-1 rounded-xl border border-border bg-card p-1.5 shadow-xs"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 bottom-1.5 overflow-hidden rounded-lg border border-border bg-muted/85 shadow-xs transition-[left,width] duration-300 ease-out motion-reduce:transition-none dark:bg-secondary/90"
          style={{ left: indicador.style.left, width: indicador.style.width, opacity: indicador.style.opacity }}
        >
          <span
            className="absolute inset-x-3 bottom-0 h-0.5 rounded-full transition-colors duration-300"
            style={{ background: acentoActivo }}
          />
        </span>
        <TabsTrigger
          ref={(el) => indicador.registerItem('resumen', el)}
          value="resumen"
          className="group relative z-10 h-10 flex-1 gap-2 rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-foreground"
        >
          <LayoutDashboard className="h-3.5 w-3.5 shrink-0 opacity-70 transition-opacity group-data-[state=active]:opacity-100" aria-hidden="true" />
          <span className="truncate">Resumen</span>
        </TabsTrigger>
        {fichas.map((ficha) => {
          const Icono = ICONO_AREA[ficha.id];
          return (
            <TabsTrigger
              key={ficha.id}
              ref={(el) => indicador.registerItem(ficha.id, el)}
              value={ficha.id}
              className="group relative z-10 h-10 flex-1 gap-2 rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-foreground"
            >
              <Icono className="h-3.5 w-3.5 shrink-0 opacity-70 transition-opacity group-data-[state=active]:opacity-100" aria-hidden="true" />
              <span className="truncate">{ficha.nombre}</span>
              {ficha.listo && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', TONO_PUNTO[ficha.tono])} role="img" aria-label={ETIQUETA_TONO[ficha.tono]} />}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </div>
  );
}

export function PulsoAreas({
  pulso,
  onSeleccionarArea,
}: {
  pulso: ModeloDireccion['pulso'];
  onSeleccionarArea?: (id: AreaDireccionId) => void;
}) {
  return (
    <section aria-label="Pulso de las cinco áreas">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border xl:grid-cols-5">
        {pulso.map((area, indice) => {
          const retraso = { animationDelay: `${indice * 50}ms`, animationDuration: '420ms' };
          if (!area.listo) {
            return (
              <div key={area.id} className={cn('relative min-h-[116px] bg-card px-4 py-4 sm:px-5', indice === pulso.length - 1 && 'col-span-2 xl:col-span-1', ENTRADA)} style={retraso} aria-busy="true" aria-label={`Cargando ${area.nombre}`}>
                <span className="absolute inset-x-0 top-0 h-0.5" style={{ background: area.acento }} aria-hidden="true" />
                <Esqueleto className="h-3 w-24" />
                <Esqueleto className="mt-3 h-6 w-28" />
                <Esqueleto className="mt-4 h-3 w-full" />
              </div>
            );
          }

          const clasesTarjeta = cn(
            'group relative flex min-h-[116px] w-full flex-col bg-card px-4 py-4 sm:px-5 text-left',
            indice === pulso.length - 1 && 'col-span-2 xl:col-span-1',
            'transition-colors duration-200 ease-out hover:bg-muted/25',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            ENTRADA,
          );

          const contenido = (
            <>
              <span className="absolute inset-x-0 top-0 h-0.5" style={{ background: area.acento }} aria-hidden="true" />
              <span className="flex w-full items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-muted-foreground">{area.nombre}</span>
                <MarcaTono tono={area.tono} />
              </span>
              <Cifra
                valor={area.valor}
                formato={area.formato}
                className="mt-2 block truncate text-[26px] font-semibold leading-none tracking-tight text-foreground"
              />
              <span className="mt-1.5 line-clamp-2 text-xs text-muted-foreground" title={area.etiqueta}>{area.etiqueta}</span>
              <span className="mt-auto line-clamp-2 pt-3 text-xs text-muted-foreground" title={area.tono === 'al-dia' ? area.contexto : area.motivo}>
                {area.tono === 'al-dia' ? area.contexto : area.motivo}
              </span>
            </>
          );

          if (onSeleccionarArea) {
            return (
              <button
                key={area.id}
                type="button"
                onClick={() => onSeleccionarArea(area.id)}
                style={retraso}
                className={clasesTarjeta}
                aria-label={`Ver detalle de ${area.nombre}`}
              >
                {contenido}
              </button>
            );
          }

          return (
            <Link key={area.id} to={area.href} style={retraso} className={clasesTarjeta}>
              {contenido}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function PanelAtencion({
  avisos,
  esperando,
  titulo = 'Requiere atención',
  vacio = 'Las cinco áreas están dentro de sus ventanas de alerta.',
  mostrarArea = true,
  maximo,
  verTodo,
  className,
  idTitulo = 'direccion-atencion',
}: {
  avisos: ModeloDireccion['avisos'];
  esperando: boolean;
  titulo?: string;
  vacio?: string;
  mostrarArea?: boolean;
  /** Cuántos avisos se muestran; el resto está en el módulo (`verTodo`). Sin tope, se muestran todos. */
  maximo?: number;
  verTodo?: { href: string; etiqueta: string };
  className?: string;
  idTitulo?: string;
}) {
  const visibles = maximo ? avisos.slice(0, maximo) : avisos;
  return (
    <section
      className={cn('flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs', className)}
      aria-labelledby={idTitulo}
    >
      <header className="flex min-h-14 shrink-0 items-center border-b border-border px-5 py-3">
        <h2 id={idTitulo} className="truncate text-base font-semibold text-foreground">{titulo}</h2>
      </header>
      {esperando && avisos.length === 0 ? (
        <div className="flex flex-col gap-3 px-5 py-4" aria-busy="true">
          <Esqueleto className="h-10" />
          <Esqueleto className="h-10" />
          <Esqueleto className="h-10" />
        </div>
      ) : avisos.length === 0 ? (
        <p className="flex flex-1 items-center justify-center gap-2 px-5 py-10 text-center text-sm text-muted-foreground">
          <CheckCheck className="h-4 w-4 shrink-0 text-[hsl(var(--chart-bien))]" aria-hidden="true" />
          {vacio}
        </p>
      ) : (
        <>
          <ul className="flex-1 divide-y divide-border">
            {visibles.map((aviso, indice) => (
              <li key={aviso.id} className="min-w-0">
                <Link
                  to={aviso.href}
                  style={{ animationDelay: `${indice * 35}ms`, animationDuration: '320ms' }}
                  className={cn(
                    'group flex min-h-14 items-center gap-3 px-5 py-3',
                    'transition-colors duration-200 ease-out hover:bg-muted/40',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                    ENTRADA,
                  )}
                >
                  <span
                    className={cn('h-2 w-2 shrink-0 rounded-full', aviso.urgente ? 'bg-[hsl(var(--chart-critico))]' : 'bg-[hsl(var(--chart-atencion))]')}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{aviso.titulo}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {[mostrarArea ? aviso.area : null, aviso.detalle].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 rounded-md px-2 py-0.5 text-xs tabular-nums',
                      aviso.urgente ? 'bg-[hsl(var(--chart-critico))]/12 font-medium text-[hsl(var(--chart-critico))]' : 'bg-muted/60 text-muted-foreground',
                    )}
                  >
                    {aviso.meta}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {verTodo && avisos.length > visibles.length && (
            <Link to={verTodo.href} className="border-t border-border px-5 py-3 text-xs font-medium text-primary transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
              {verTodo.etiqueta}
            </Link>
          )}
        </>
      )}
    </section>
  );
}

function colorBarraPorcentaje(porcentaje: number | null | undefined, excesoEsBueno = true): string {
  if (porcentaje === null || porcentaje === undefined) return 'hsl(var(--chart-1))';
  if (porcentaje > 100 && !excesoEsBueno) return 'hsl(var(--chart-critico))';
  if (porcentaje >= 100 && excesoEsBueno) return 'hsl(var(--chart-bien))';
  return 'hsl(var(--chart-1))';
}

function colorBarra(cifra: CifraDireccion): string {
  return colorBarraPorcentaje(cifra.porcentaje, cifra.excesoEsBueno);
}

/** Cifras que no son el titular de ninguna tarjeta del pulso, en una lista: nombre y área a la izquierda, valor a la derecha, su base en una barra y qué es en una línea. */
export function PanelCifras({ cifras, esperando = false, className }: { cifras: ModeloDireccion['cifras']; esperando?: boolean; className?: string }) {
  return (
    <section className={cn('flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs', className)} aria-labelledby="direccion-cifras">
      <header className="flex min-h-14 shrink-0 flex-col justify-center border-b border-border px-5 py-2.5">
        <h2 id="direccion-cifras" className="text-base font-semibold text-foreground">Cifras, sin sumar</h2>
        <p className="text-xs text-muted-foreground">Cada una mide algo distinto: no forman un total de la compañía.</p>
      </header>
      {esperando && cifras.length === 0 ? (
        <div className="flex flex-col gap-3 px-5 py-4" aria-busy="true">
          <Esqueleto className="h-12" />
          <Esqueleto className="h-12" />
          <Esqueleto className="h-12" />
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-border">
          {cifras.map((cifra) => {
            const ancho = cifra.porcentaje === null ? 0 : Math.max(0, Math.min(100, cifra.porcentaje));
            return (
              <li key={cifra.id} className="min-w-0">
                <Link
                  to={cifra.href}
                  className="group flex h-full flex-col gap-1.5 px-5 py-3 transition-colors duration-200 ease-out hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">{cifra.etiqueta}</span>
                      <span className="block truncate text-xs text-muted-foreground">{cifra.area}</span>
                    </span>
                    <Cifra valor={cifra.valor} formato={cifra.formato} className="shrink-0 text-base font-semibold leading-none text-foreground" />
                  </span>
                  {cifra.porcentaje !== null && (
                    <span className="flex items-center gap-2">
                      <span
                        className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/15"
                        role="progressbar"
                        aria-valuenow={Math.round(cifra.porcentaje)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={cifra.etiqueta}
                      >
                        <span
                          className="block h-full origin-left rounded-full animate-[metrica-crecer-x_900ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
                          style={{ width: `${ancho}%`, background: colorBarra(cifra) }}
                        />
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{cifra.porcentaje} %</span>
                    </span>
                  )}
                  <span className="line-clamp-2 text-xs text-pretty text-muted-foreground">{cifra.nota}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function VistaAreaDireccion({ ficha }: { ficha: FichaAreaDireccion }) {
  return (
    <div className={cn('flex flex-col gap-4', ENTRADA)}>
      {/* Quién es, cómo está y a dónde ir. Lo que está pasando (el motivo del estado) lo dicen los indicadores y la lista de abajo: no se repite aquí. */}
      <section className="relative overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <span className="absolute inset-x-0 top-0 h-0.5" style={{ background: ficha.acento }} aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <h2 className="text-lg font-bold tracking-tight text-foreground">{ficha.nombre}</h2>
            {ficha.listo && <MarcaTono tono={ficha.tono} />}
          </div>
          <nav aria-label={`Accesos directos de ${ficha.nombre}`} className="flex flex-wrap items-center gap-2">
            {ficha.enlaces.map((enlace) => (
              <Link
                key={enlace.href}
                to={enlace.href}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {enlace.etiqueta}
              </Link>
            ))}
            <Link
              to={ficha.href}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Abrir {ficha.nombre}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </section>

      <section aria-label={`Indicadores de ${ficha.nombre}`}>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border min-[420px]:grid-cols-2 xl:grid-cols-4">
          {!ficha.listo
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="min-h-[116px] bg-card px-4 py-4 sm:px-5" aria-busy="true">
                  <Esqueleto className="h-3 w-28" />
                  <Esqueleto className="mt-3 h-6 w-24" />
                  <Esqueleto className="mt-4 h-3 w-full" />
                </div>
              ))
            : ficha.indicadores.map((ind, indice) => {
                const tieneBarra = ind.porcentaje !== null && ind.porcentaje !== undefined;
                const ancho = tieneBarra ? Math.max(0, Math.min(100, ind.porcentaje!)) : 0;
                return (
                  <Link
                    key={ind.id}
                    to={ind.href}
                    style={{ animationDelay: `${indice * 40}ms`, animationDuration: '340ms' }}
                    className={cn(
                      'group flex min-h-[116px] min-w-0 flex-col bg-card px-4 py-4 sm:px-5',
                      'transition-colors duration-200 ease-out hover:bg-muted/25',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                      ENTRADA,
                    )}
                  >
                    <span className="truncate text-xs text-muted-foreground">{ind.etiqueta}</span>
                    <Cifra
                      valor={ind.valor}
                      formato={ind.formato}
                      className="mt-2 block truncate text-[26px] font-semibold leading-none tracking-tight text-foreground"
                    />
                    <span className="mt-auto flex flex-col gap-1.5 pt-3">
                      {tieneBarra && (
                        <span className="flex items-center gap-2">
                          <span
                            className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/15"
                            role="progressbar"
                            aria-valuenow={Math.round(ind.porcentaje!)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={ind.etiqueta}
                          >
                            <span
                              className="block h-full origin-left rounded-full animate-[metrica-crecer-x_900ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
                              style={{ width: `${ancho}%`, background: colorBarraPorcentaje(ind.porcentaje, ind.excesoEsBueno) }}
                            />
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{ind.porcentaje} %</span>
                        </span>
                      )}
                      {ind.contexto && <span className="truncate text-xs text-muted-foreground" title={ind.contexto}>{ind.contexto}</span>}
                    </span>
                  </Link>
                );
              })}
        </div>
      </section>

      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col lg:col-span-2 xl:col-span-5">
          <GraficaXYDireccion grafica={ficha.graficaXY} esperando={!ficha.listo} className="h-full" />
        </div>
        <div className="flex min-w-0 flex-col xl:col-span-3">
          <GraficaCircularDireccion grafica={ficha.graficaCircular} esperando={!ficha.listo} className="h-full" />
        </div>
        <div className="flex min-w-0 flex-col xl:col-span-4">
          <PanelAtencion
            avisos={ficha.avisos}
            esperando={!ficha.listo}
            titulo="Requiere atención"
            vacio={`Sin pendientes en ${ficha.nombre} dentro de la ventana de alerta.`}
            mostrarArea={false}
            maximo={MAX_AVISOS_AREA}
            verTodo={{ href: ficha.href, etiqueta: `Ver todo en ${ficha.nombre}` }}
            className="h-full"
            idTitulo={`direccion-atencion-${ficha.id}`}
          />
        </div>
      </div>
    </div>
  );
}
