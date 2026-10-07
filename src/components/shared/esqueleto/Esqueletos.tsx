import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/*
  Esqueletos de carga: muestran la forma de lo que va a llegar (franja de KPIs, tabla, lista, tarjetas) mientras
  Firestore responde. Cada bloque tiene brillo (clase `.esqueleto` en index.css), y al llegar los datos el contenido
  real aparece con `Aparecer` en vez de cambiar de golpe. Son decorativos: el contenedor anuncia "Cargando".
*/

/** Bloque base con brillo. */
export function Bloque({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" className={cn('esqueleto rounded-md', className)} style={style} />;
}

/** Envuelve el contenido real cuando llega: aparece con fundido y un leve desplazamiento. */
export function Aparecer({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('animate-in fade-in-0 slide-in-from-bottom-1 duration-500 fill-mode-backwards motion-reduce:animate-none', className)}>
      {children}
    </div>
  );
}

function Contenedor({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando" className={className}>
      {children}
    </div>
  );
}

/** Franja de KPIs con la misma forma que `KpiGrid`/`KpiCard` (etiqueta, valor y una línea de apoyo). */
export function EsqueletoKpis({ cantidad = 4 }: { cantidad?: number }) {
  return (
    <Contenedor
      className={cn(
        'grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border',
        cantidad >= 2 && 'min-[420px]:grid-cols-2',
        cantidad === 3 && 'min-[420px]:grid-cols-3',
        cantidad >= 4 && 'xl:grid-cols-4',
      )}
    >
      {Array.from({ length: cantidad }, (_, i) => (
        <div
          key={i}
          className="flex min-h-[116px] min-w-0 flex-col gap-3 bg-card px-5 py-4 animate-in fade-in-0 duration-500 fill-mode-backwards"
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <Bloque className="h-3 w-24" />
          <Bloque className="h-7 w-36" />
          <Bloque className="mt-auto h-3 w-40" />
        </div>
      ))}
    </Contenedor>
  );
}

/** Tabla con encabezado y filas, como las de ExcelTable. */
export function EsqueletoTabla({ filas = 8, columnas = 5 }: { filas?: number; columnas?: number }) {
  return (
    <Contenedor className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="flex items-center gap-6 border-b border-border bg-muted/50 px-4 py-3">
        {Array.from({ length: columnas }, (_, c) => (
          <Bloque key={c} className={cn('h-3 flex-1', ANCHOS[c % ANCHOS.length])} />
        ))}
      </div>
      <ul className="divide-y divide-border/70">
        {Array.from({ length: filas }, (_, f) => (
          <li
            key={f}
            className="flex items-center gap-6 px-4 py-3.5 animate-in fade-in-0 duration-500 fill-mode-backwards"
            style={{ animationDelay: `${f * 45}ms` }}
          >
            {Array.from({ length: columnas }, (_, c) => (
              <Bloque key={c} className={cn('h-3.5 flex-1', ANCHOS[(c + f) % ANCHOS.length])} />
            ))}
          </li>
        ))}
      </ul>
    </Contenedor>
  );
}

/** Lista de filas con dos líneas y una barra a la derecha (catálogos y métricas por elemento). */
export function EsqueletoLista({ filas = 6 }: { filas?: number }) {
  return (
    <Contenedor className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <ul className="divide-y divide-border/70">
        {Array.from({ length: filas }, (_, i) => (
          <li
            key={i}
            className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 animate-in fade-in-0 duration-500 fill-mode-backwards"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Bloque className={cn('h-3.5', ANCHOS_LINEA[i % ANCHOS_LINEA.length])} />
              <Bloque className="h-2.5 max-w-36" />
            </div>
            <div className="flex items-center gap-3 sm:w-56">
              <Bloque className="h-1.5 flex-1" />
              <Bloque className="h-3 w-6" />
            </div>
          </li>
        ))}
      </ul>
    </Contenedor>
  );
}

/** Tarjetas en cuadrícula (permisos, formaciones): encabezado, bloque de datos y pie de acciones. */
export function EsqueletoTarjetas({ cantidad = 6 }: { cantidad?: number }) {
  return (
    <Contenedor className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: cantidad }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-xs animate-in fade-in-0 duration-500 fill-mode-backwards"
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-2">
              <Bloque className="h-4 w-40" />
              <Bloque className="h-2.5 w-24" />
            </div>
            <Bloque className="h-6 w-20 rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3">
            <Bloque className="h-3 w-16" />
            <Bloque className="h-3 w-20" />
            <Bloque className="h-3 w-24" />
            <Bloque className="h-3 w-28" />
          </div>
          <div className="mt-auto flex gap-2 border-t border-border pt-3">
            <Bloque className="h-9 flex-1" />
            <Bloque className="h-9 flex-1" />
          </div>
        </div>
      ))}
    </Contenedor>
  );
}

/** Tablero kanban: columnas con encabezado y tarjetas, como el pipeline de oportunidades. */
export function EsqueletoKanban({ columnas = 5 }: { columnas?: number }) {
  return (
    <Contenedor className="flex gap-3 overflow-hidden">
      {Array.from({ length: columnas }, (_, c) => (
        <div
          key={c}
          className="flex w-64 shrink-0 flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-xs animate-in fade-in-0 duration-500 fill-mode-backwards"
          style={{ animationDelay: `${c * 70}ms` }}
        >
          <div className="flex items-center justify-between">
            <Bloque className="h-3.5 w-24" />
            <Bloque className="h-3.5 w-6" />
          </div>
          {Array.from({ length: 2 + (c % 2) }, (_, t) => (
            <div key={t} className="flex flex-col gap-2 rounded-lg border border-border/70 bg-background p-3">
              <Bloque className="h-3 w-full" />
              <Bloque className="h-2.5 w-2/3" />
              <Bloque className="mt-1 h-2.5 w-1/2" />
            </div>
          ))}
        </div>
      ))}
    </Contenedor>
  );
}

/** Gráfica de barras: el área de métricas mientras llegan las cifras. */
export function EsqueletoGrafica({ className }: { className?: string }) {
  return (
    <Contenedor className={cn('flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-xs', className)}>
      <Bloque className="h-4 w-40" />
      <div className="flex h-56 items-end gap-3">
        {ALTURAS_BARRAS.map((altura, i) => (
          <Bloque key={i} className="flex-1" style={{ height: `${altura}%` }} />
        ))}
      </div>
    </Contenedor>
  );
}

/** Página completa: barra de herramientas, franja de KPIs opcional y tabla. Sirve de `fallback` de las rutas y de
 * sustituto mientras una página entera espera sus datos. */
export function EsqueletoPagina({ conKpis = true, filas = 8, columnas = 5 }: { conKpis?: boolean; filas?: number; columnas?: number }) {
  return (
    <div className="flex w-full flex-col gap-4">
      <Contenedor className="flex flex-wrap items-center justify-between gap-2">
        <Bloque className="h-10 w-72 max-w-full" />
        <div className="flex flex-wrap items-center gap-2">
          <Bloque className="h-10 w-28" />
          <Bloque className="h-10 w-36" />
        </div>
      </Contenedor>
      {conKpis && <EsqueletoKpis />}
      <EsqueletoTabla filas={filas} columnas={columnas} />
    </div>
  );
}

// Anchos variados para que las filas no sean idénticas (si no, el esqueleto se ve plano y repetido).
const ANCHOS = ['max-w-[55%]', 'max-w-[35%]', 'max-w-[70%]', 'max-w-[45%]', 'max-w-[60%]', 'max-w-[25%]'];
const ANCHOS_LINEA = ['max-w-72', 'max-w-56', 'max-w-80', 'max-w-64'];
const ALTURAS_BARRAS = [45, 70, 55, 85, 60, 75, 50, 92];
