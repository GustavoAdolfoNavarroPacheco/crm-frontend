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
  type ColorSegmento,
  type FichaAreaDireccion,
  type FormatoCifra,
  type ModeloDireccion,
  type SegmentoDireccion,
  type TonoDireccion,
} from '../data/resumenDireccion';

export type PestanaDireccion = 'resumen' | AreaDireccionId;

const TONO_TEXTO: Record<TonoDireccion, string> = {
  'al-dia': 'text-[hsl(var(--chart-bien))]',
  atencion: 'text-[hsl(var(--chart-atencion))]',
  urgente: 'text-[hsl(var(--chart-critico))]',
};

const COLOR_SEGMENTO: Record<ColorSegmento, string> = {
  abierto: 'hsl(var(--chart-1))',
  bien: 'hsl(var(--chart-bien))',
  atencion: 'hsl(var(--chart-atencion))',
  otros: 'hsl(var(--chart-otros))',
  critico: 'hsl(var(--chart-critico))',
};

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
        className="relative grid h-auto min-w-[660px] w-full grid-cols-6 gap-1 rounded-xl border border-border bg-card p-1.5 shadow-xs"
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
          className="group relative z-10 h-9 gap-2 rounded-lg px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-foreground"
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
              className="group relative z-10 h-9 gap-2 rounded-lg px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-foreground"
            >
              <Icono className="h-3.5 w-3.5 shrink-0 opacity-70 transition-opacity group-data-[state=active]:opacity-100" aria-hidden="true" />
              <span className="truncate">{ficha.nombre}</span>
              {ficha.listo && (
                ficha.avisos.length > 0 ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border/70 bg-background/80 px-1.5 py-0.5 text-[11px] font-medium leading-none tabular-nums text-foreground">
                    <span className={cn('h-1.5 w-1.5 rounded-full', TONO_PUNTO[ficha.tono])} aria-hidden="true" />
                    {ficha.avisos.length}
                  </span>
                ) : (
                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', TONO_PUNTO[ficha.tono])} aria-hidden="true" />
                )
              )}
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
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 xl:grid-cols-5">
        {pulso.map((area, indice) => {
          const retraso = { animationDelay: `${indice * 50}ms`, animationDuration: '420ms' };
          if (!area.listo) {
            return (
              <div key={area.id} className={cn('relative min-h-[108px] bg-card px-4 py-3', indice === pulso.length - 1 && 'sm:col-span-2 xl:col-span-1', ENTRADA)} style={retraso} aria-busy="true" aria-label={`Cargando ${area.nombre}`}>
                <span className="absolute inset-x-0 top-0 h-0.5" style={{ background: area.acento }} aria-hidden="true" />
                <Esqueleto className="h-3 w-24" />
                <Esqueleto className="mt-3 h-6 w-28" />
                <Esqueleto className="mt-4 h-3 w-full" />
              </div>
            );
          }

          const clasesTarjeta = cn(
            'group relative flex min-h-[108px] w-full flex-col bg-card px-4 py-3 text-left',
            indice === pulso.length - 1 && 'sm:col-span-2 xl:col-span-1',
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
                className="mt-2 block truncate text-2xl font-semibold leading-none tracking-tight text-foreground"
              />
              <span className="mt-1.5 truncate text-xs text-muted-foreground" title={area.etiqueta}>{area.etiqueta}</span>
              <span className="mt-auto truncate pt-2 text-[11px] text-pretty text-muted-foreground" title={area.tono === 'al-dia' ? area.contexto : area.motivo}>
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
  unaColumna = false,
  compactoScroll = false,
  className,
  idTitulo = 'direccion-atencion',
}: {
  avisos: ModeloDireccion['avisos'];
  esperando: boolean;
  titulo?: string;
  vacio?: string;
  mostrarArea?: boolean;
  unaColumna?: boolean;
  compactoScroll?: boolean;
  className?: string;
  idTitulo?: string;
}) {
  return (
    <section
      className={cn('flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs', className)}
      aria-labelledby={idTitulo}
    >
      <header className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <h2 id={idTitulo} className="truncate text-sm font-semibold text-foreground">{titulo}</h2>
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{avisos.length === 0 ? 'Nada pendiente' : `${avisos.length} en la ventana`}</span>
      </header>
      {esperando && avisos.length === 0 ? (
        <div className={cn('grid grid-cols-1 gap-2.5 px-4 py-3', !unaColumna && 'lg:grid-cols-2')} aria-busy="true">
          <Esqueleto className="h-11" />
          <Esqueleto className="h-11" />
          <Esqueleto className="h-11" />
          {!unaColumna && <Esqueleto className="h-11" />}
        </div>
      ) : avisos.length === 0 ? (
        <p className="flex flex-1 items-center justify-center gap-2 px-4 py-8 text-xs text-muted-foreground">
          <CheckCheck className="h-4 w-4 text-[hsl(var(--chart-bien))]" aria-hidden="true" />
          {vacio}
        </p>
      ) : (
        <ul
          className={cn(
            unaColumna ? 'divide-y divide-border' : 'grid grid-cols-1 gap-px bg-border lg:grid-cols-2',
            compactoScroll && 'max-h-[236px] flex-1 overflow-y-auto',
          )}
        >
          {avisos.map((aviso, indice) => {
            const esUltimoImpar = !unaColumna && avisos.length % 2 === 1 && indice === avisos.length - 1;
            return (
              <li key={aviso.id} className={cn('min-w-0 bg-card', esUltimoImpar && 'lg:col-span-2')}>
                <Link
                  to={aviso.href}
                  style={{ animationDelay: `${indice * 35}ms`, animationDuration: '320ms' }}
                  className={cn(
                    'group flex h-full min-h-11 items-center gap-2.5 px-4 py-2.5',
                    'transition-colors duration-200 ease-out hover:bg-muted/40',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                    ENTRADA,
                  )}
                >
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      aviso.urgente ? 'bg-[hsl(var(--chart-critico))]' : 'bg-[hsl(var(--chart-atencion))]',
                    )}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      {mostrarArea && <span className="w-18 shrink-0 truncate text-[11px] font-medium text-muted-foreground">{aviso.area}</span>}
                      <span className="min-w-0 truncate text-xs font-medium text-foreground">{aviso.titulo}</span>
                    </span>
                    {aviso.detalle && <span className="mt-0.5 block truncate text-[11px] text-pretty text-muted-foreground">{aviso.detalle}</span>}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums',
                      aviso.urgente
                        ? 'bg-[hsl(var(--chart-critico))]/12 font-medium text-[hsl(var(--chart-critico))]'
                        : 'bg-muted/60 text-muted-foreground',
                    )}
                  >
                    {aviso.meta}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-transparent transition-colors duration-200 group-hover:text-muted-foreground group-focus-visible:text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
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

/** Columnas en escritorio para que todas las cifras vivan en una sola franja compacta sin huecos. */
function columnasCifrasXl(total: number): string {
  if (total === 7) return 'xl:grid-cols-7';
  if (total === 6) return 'xl:grid-cols-6';
  if (total === 5) return 'xl:grid-cols-5';
  return 'xl:grid-cols-4';
}

export function PanelCifras({ cifras, esperando = false }: { cifras: ModeloDireccion['cifras']; esperando?: boolean }) {
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs" aria-labelledby="direccion-cifras">
      <header className="flex min-h-10 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2">
        <h2 id="direccion-cifras" className="text-sm font-semibold text-foreground">Cifras, sin sumar</h2>
        <p className="text-[11px] text-pretty text-muted-foreground">Cada indicador mide algo distinto. No forman un total de la compañía.</p>
      </header>
      {esperando && cifras.length === 0 ? (
        <div className="grid grid-cols-2 gap-2.5 px-4 py-3 xl:grid-cols-7" aria-busy="true">
          <Esqueleto className="h-14" />
          <Esqueleto className="h-14" />
          <Esqueleto className="h-14" />
          <Esqueleto className="h-14" />
        </div>
      ) : (
        <ul className={cn('grid grid-cols-2 gap-px bg-border sm:grid-cols-3 lg:grid-cols-4', columnasCifrasXl(cifras.length))}>
          {cifras.map((cifra) => {
            const ancho = cifra.porcentaje === null ? 0 : Math.max(0, Math.min(100, cifra.porcentaje));
            return (
              <li key={cifra.id} className="min-w-0 bg-card">
                <Link
                  to={cifra.href}
                  title={cifra.nota}
                  className="group flex h-full flex-col px-3.5 py-2.5 transition-colors duration-200 ease-out hover:bg-muted/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="truncate text-[11px] text-muted-foreground">{cifra.area}</span>
                  <span className="mt-0.5 truncate text-xs font-medium text-foreground">{cifra.etiqueta}</span>
                  <Cifra valor={cifra.valor} formato={cifra.formato} className="mt-1.5 block truncate text-base font-semibold leading-none text-foreground" />
                  {cifra.porcentaje !== null ? (
                    <span className="mt-2 flex items-center gap-1.5">
                      <span
                        className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/15"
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
                      <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">{cifra.porcentaje} %</span>
                    </span>
                  ) : (
                    <span className="mt-auto pt-1.5 truncate text-[10px] text-muted-foreground">{cifra.nota}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Reparto({ segmentos }: { segmentos: SegmentoDireccion[] }) {
  const visibles = segmentos.filter((s) => s.cantidad > 0);
  const total = visibles.reduce((s, x) => s + x.cantidad, 0);
  if (total === 0) return null;
  const mismoColor = visibles.every((s) => s.color === visibles[0].color);

  return (
    <div className="mt-4">
      {!mismoColor && (
        <div className="flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="flex h-full w-full origin-left animate-[metrica-crecer-x_900ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none">
            {visibles.map((s) => (
              <div key={s.etiqueta} style={{ width: `${(s.cantidad / total) * 100}%`, background: COLOR_SEGMENTO[s.color] }} />
            ))}
          </div>
        </div>
      )}
      <ul className={cn('flex flex-wrap gap-x-3 gap-y-1', !mismoColor && 'mt-2')}>
        {visibles.map((s) => (
          <li key={s.etiqueta} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: COLOR_SEGMENTO[s.color] }} aria-hidden="true" />
            <span>{s.etiqueta}</span>
            <span className="tabular-nums">{fmtEntero(s.cantidad)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DetalleAreas({ detalles }: { detalles: ModeloDireccion['detalles'] }) {
  return (
    <section aria-label="Detalle por área" className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {detalles.map((area, indice) => (
        <article
          key={area.id}
          style={{ animationDelay: `${indice * 45}ms`, animationDuration: '420ms' }}
          className={cn(
            'flex min-w-0 flex-col rounded-xl border border-border bg-card px-5 py-4 shadow-xs',
            indice === detalles.length - 1 && 'xl:col-span-2',
            ENTRADA,
          )}
        >
          <header className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-balance text-foreground">{area.nombre}</h2>
            <span className="flex items-center gap-3">
              {area.listo && <MarcaTono tono={area.tono} />}
              <Link
                to={area.href}
                aria-label={`Abrir ${area.nombre}`}
                className="inline-flex min-h-10 items-center px-1 text-xs font-medium text-primary hover:underline focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Abrir
              </Link>
            </span>
          </header>
          {!area.listo ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3" aria-busy="true">
              <Esqueleto className="h-12" />
              <Esqueleto className="h-12" />
              <Esqueleto className="h-12" />
            </div>
          ) : (
            <>
              <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-3">
                {area.metricas.map((m) => (
                  <div key={m.etiqueta} className="min-w-0">
                    <dt className="truncate text-xs text-muted-foreground">{m.etiqueta}</dt>
                    <dd className="mt-1">
                      <Cifra valor={m.valor} formato={m.formato} className="block truncate text-xl font-semibold leading-none tracking-tight text-foreground" />
                      {m.contexto && <span className="mt-1.5 block truncate text-xs text-pretty text-muted-foreground" title={m.contexto}>{m.contexto}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
              <Reparto segmentos={area.segmentos} />
            </>
          )}
        </article>
      ))}
    </section>
  );
}

export function VistaAreaDireccion({ ficha }: { ficha: FichaAreaDireccion }) {
  return (
    <div className={cn('flex flex-col gap-3', ENTRADA)}>
      <section className="relative overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <span className="absolute inset-x-0 top-0 h-0.5" style={{ background: ficha.acento }} aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold tracking-tight text-foreground">{ficha.nombre}</h2>
              {ficha.listo && (
                <span className="inline-flex items-center rounded-full border border-border/70 bg-muted/40 px-2.5 py-0.5">
                  <MarcaTono tono={ficha.tono} />
                </span>
              )}
              {ficha.listo && (
                <span className="text-xs text-muted-foreground">
                  {ficha.motivo}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{ficha.resumen}</p>
          </div>
          <nav aria-label={`Accesos directos de ${ficha.nombre}`} className="flex flex-wrap items-center gap-1.5">
            {ficha.enlaces.map((enlace) => (
              <Link
                key={enlace.href}
                to={enlace.href}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-muted/30 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {enlace.etiqueta}
                <ArrowUpRight className="h-3 w-3 opacity-70" aria-hidden="true" />
              </Link>
            ))}
            <Link
              to={ficha.href}
              className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Abrir {ficha.nombre}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </section>

      <section aria-label={`Indicadores de ${ficha.nombre}`}>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
          {!ficha.listo
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="min-h-[100px] bg-card px-4 py-3" aria-busy="true">
                  <Esqueleto className="h-3 w-28" />
                  <Esqueleto className="mt-3 h-6 w-24" />
                  <Esqueleto className="mt-3.5 h-3 w-full" />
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
                      'group flex min-h-[100px] flex-col bg-card px-4 py-3',
                      'transition-colors duration-200 ease-out hover:bg-muted/25',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                      ENTRADA,
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-muted-foreground">{ind.etiqueta}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-transparent transition-colors duration-200 group-hover:text-muted-foreground group-focus-visible:text-muted-foreground" aria-hidden="true" />
                    </span>
                    <Cifra
                      valor={ind.valor}
                      formato={ind.formato}
                      className="mt-2 block truncate text-2xl font-semibold leading-none tracking-tight text-foreground"
                    />
                    {tieneBarra && (
                      <span className="mt-2 flex items-center gap-2">
                        <span
                          className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/15"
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
                        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{ind.porcentaje} %</span>
                      </span>
                    )}
                    {ind.contexto && (
                      <span className="mt-auto pt-2 block truncate text-[11px] text-muted-foreground" title={ind.contexto}>
                        {ind.contexto}
                      </span>
                    )}
                  </Link>
                );
              })}
        </div>
      </section>

      <div className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col lg:col-span-5">
          <GraficaXYDireccion grafica={ficha.graficaXY} esperando={!ficha.listo} className="h-full" />
        </div>
        <div className="flex min-w-0 flex-col lg:col-span-3">
          <GraficaCircularDireccion grafica={ficha.graficaCircular} esperando={!ficha.listo} className="h-full" />
        </div>
        <div className="flex min-w-0 flex-col lg:col-span-4">
          <PanelAtencion
            avisos={ficha.avisos}
            esperando={!ficha.listo}
            titulo={`Requiere atención · ${ficha.nombre}`}
            vacio={`Sin pendientes en ${ficha.nombre} dentro de la ventana de alerta.`}
            mostrarArea={false}
            unaColumna
            compactoScroll
            className="h-full"
            idTitulo={`direccion-atencion-${ficha.id}`}
          />
        </div>
      </div>
    </div>
  );
}
