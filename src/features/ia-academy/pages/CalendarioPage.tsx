import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, ChevronLeft, ChevronRight, Plug, UserCheck } from 'lucide-react';
import { CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TRAINERS_FORMACION } from '../data/formacionesData';
import {
  BloqueCalendario,
  LEYENDA_CALENDARIO,
  getTrainerColor,
  layoutBloquesDelDia,
  toMinutes,
  addDays,
  toISO,
  formatHora,
  parseFechaCortaToISO,
  DIA_NOMBRES,
  MES_ABREV,
  START_HOUR,
  HOURS,
  getMondayOfWeek,
} from '../data/calendarioData';
import { useBloquesCalendario } from '../data/calendarioStore';
import { useSolicitudesPermiso } from '@/features/configuracion/data/permisosStore';
import { CrearSesionDialog, RangoSeleccionado } from '../components/calendario/CrearSesionDialog';
import { useTrainerScope } from '../data/trainerScope';

interface PermisoBlock {
  id: string;
  trainer: string;
  horaInicio: string;
  horaFin: string;
  motivo: string;
}

function mergeHours(hours: number[]): { horaInicio: string; horaFin: string }[] {
  const sorted = [...hours].sort((a, b) => a - b);
  const groups: { start: number; end: number }[] = [];
  sorted.forEach((h) => {
    const last = groups[groups.length - 1];
    if (last && last.end === h) last.end = h + 1;
    else groups.push({ start: h, end: h + 1 });
  });
  return groups.map((g) => ({
    horaInicio: `${String(g.start).padStart(2, '0')}:00`,
    horaFin: `${String(g.end).padStart(2, '0')}:00`,
  }));
}

/** Alto de fila calculado para que las HOURS.length filas quepan exactas en el alto
 * disponible del contenedor (contenedor menos la fila de encabezado sticky) — así la semana
 * completa (6am-9pm) siempre se ve sin scroll vertical, sin importar el alto de la ventana.
 * Un mínimo de 28px evita filas ilegibles si la ventana es muy baja (ahí sí puede tocar
 * scrollear, pero es el único caso). Se recalcula con ResizeObserver porque el alto disponible
 * cambia con el tamaño de ventana y con que la fila de filtros de arriba envuelva o no. */
function useRowHeight(containerRef: RefObject<HTMLDivElement>, headerRef: RefObject<HTMLDivElement>, rowCount: number) {
  const [rowHeight, setRowHeight] = useState(48);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const recompute = () => {
      const headerHeight = headerRef.current?.offsetHeight ?? 0;
      const available = container.clientHeight - headerHeight;
      setRowHeight(Math.max(28, Math.floor(available / rowCount)));
    };

    recompute();
    const observer = new ResizeObserver(recompute);
    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef, headerRef, rowCount]);

  return rowHeight;
}

/** Minutos desde medianoche de "ahora", actualizado cada 30s — mueve la línea de hora
 * actual sin recargar la página ni esperar a una interacción del usuario. */
function useNowMinutes(): number {
  const [minutes, setMinutes] = useState(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });

  useEffect(() => {
    const id = setInterval(() => {
      const now = new Date();
      setMinutes(now.getHours() * 60 + now.getMinutes());
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  return minutes;
}

const HORA_COL_WIDTH = 64;

export default function CalendarioPage() {
  const navigate = useNavigate();
  const scope = useTrainerScope();
  const [weekStart, setWeekStart] = useState(() => getMondayOfWeek());
  const [trainerFilter, setTrainerFilter] = useState('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const solicitudes = useSolicitudesPermiso();
  const todosBloques = useBloquesCalendario();

  const effectiveTrainerFilter = scope.isRestrictedTrainer && scope.trainerName ? scope.trainerName : trainerFilter;

  const dias = useMemo(() => Array.from({ length: 6 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const diasISO = useMemo(() => dias.map(toISO), [dias]);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const headerRowRef = useRef<HTMLDivElement>(null);
  const rowHeight = useRowHeight(scrollContainerRef, headerRowRef, HOURS.length);
  const gridHeight = HOURS.length * rowHeight;

  // Línea de "ahora": solo tiene sentido si la semana visible incluye el día de hoy (si es
  // domingo, o si se navegó a otra semana, simplemente no se muestra).
  const nowMinutes = useNowMinutes();
  const todayISO = toISO(new Date());
  const showNowLine = diasISO.includes(todayISO);
  const nowTop = ((nowMinutes - START_HOUR * 60) / 60) * rowHeight;

  const rangeLabel = useMemo(() => {
    const start = dias[0];
    const end = dias[5];
    return `${start.getDate()} ${MES_ABREV[start.getMonth()]} - ${end.getDate()} ${MES_ABREV[end.getMonth()]} ${end.getFullYear()}`;
  }, [dias]);

  // Auto-scroll (solo relevante si la ventana es tan baja que rowHeight tocó su mínimo y la
  // semana no cupo entera): centra la hora actual al entrar o cambiar de semana, o arranca en
  // horario laboral (8:00) si hoy no está en la semana visible.
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const targetMinutes = showNowLine ? nowMinutes : 8 * 60;
    const targetTop = ((targetMinutes - START_HOUR * 60) / 60) * rowHeight;
    container.scrollTop = Math.max(0, targetTop - container.clientHeight / 2);
    // Solo al entrar o cambiar de semana: `nowMinutes` (avanza cada minuto) y `rowHeight` (cambia al redimensionar)
    // no deben volver a mover el scroll que la persona ya ajustó.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart, showNowLine]);

  // Sin filtrar por trainer: se usa para saber qué horas ya están ocupadas (no se puede
  // seleccionar una hora ocupada por OTRO trainer solo porque el filtro esté puesto en uno).
  const allBloquesByDia = useMemo(() => {
    const map = new Map<string, BloqueCalendario[]>();
    todosBloques.forEach((b) => {
      if (!diasISO.includes(b.dia)) return;
      const list = map.get(b.dia) ?? [];
      list.push(b);
      map.set(b.dia, list);
    });
    return map;
  }, [todosBloques, diasISO]);

  const allPermisosByDia = useMemo(() => {
    const map = new Map<string, PermisoBlock[]>();
    solicitudes
      .filter((s) => s.estado === 'Aprobado')
      .forEach((s) => {
        const iso = parseFechaCortaToISO(s.fecha);
        if (!diasISO.includes(iso)) return;
        const list = map.get(iso) ?? [];
        list.push({ id: `permiso-${s.id}`, trainer: s.trainer, horaInicio: s.horaInicio, horaFin: s.horaFin, motivo: s.motivo });
        map.set(iso, list);
      });
    return map;
  }, [solicitudes, diasISO]);

  // Filtradas por trainer: lo que realmente se pinta en la grilla.
  const bloquesByDia = useMemo(() => {
    if (effectiveTrainerFilter === 'all') return allBloquesByDia;
    const map = new Map<string, BloqueCalendario[]>();
    allBloquesByDia.forEach((list, iso) => {
      const filtered = list.filter((b) =>
        effectiveTrainerFilter === 'sin-trainer' ? b.trainer === null : b.trainer === effectiveTrainerFilter,
      );
      if (filtered.length) map.set(iso, filtered);
    });
    return map;
  }, [allBloquesByDia, effectiveTrainerFilter]);

  const permisoBlocksByDia = useMemo(() => {
    if (effectiveTrainerFilter === 'all') return allPermisosByDia;
    const map = new Map<string, PermisoBlock[]>();
    allPermisosByDia.forEach((list, iso) => {
      const filtered =
        effectiveTrainerFilter === 'sin-trainer'
          ? []
          : list.filter((p) => p.trainer === effectiveTrainerFilter);
      if (filtered.length) map.set(iso, filtered);
    });
    return map;
  }, [allPermisosByDia, effectiveTrainerFilter]);

  const isHourOccupied = (iso: string, hour: number): boolean => {
    const hStart = hour * 60;
    const hEnd = hStart + 60;
    const overlaps = (s: string, e: string) => toMinutes(s) < hEnd && toMinutes(e) > hStart;
    const bloques = allBloquesByDia.get(iso) ?? [];
    const permisos = allPermisosByDia.get(iso) ?? [];
    return bloques.some((b) => overlaps(b.horaInicio, b.horaFin)) || permisos.some((p) => overlaps(p.horaInicio, p.horaFin));
  };

  // Selección de bloques estilo Excel: mousedown en una celda libre arranca el arrastre y deja
  // seleccionada solo esa celda (reemplaza cualquier selección previa); mouseenter sobre otra
  // celda mientras se arrastra recalcula el rectángulo completo (todos los días entre el ancla
  // y la celda actual, todas las horas entre ambas) y lo aplica como nueva selección — las
  // celdas ocupadas dentro del rectángulo simplemente no tienen botón propio, así que quedan
  // afuera sin esfuerzo extra. Al soltar el click (mouseup, escuchado en window porque el
  // cursor puede soltarse fuera de una celda) se abre el formulario de creación con lo que haya
  // quedado seleccionado — un click simple sin arrastre selecciona una sola celda y abre igual.
  const [dragAnchor, setDragAnchor] = useState<{ dayIdx: number; hour: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const startDrag = (dayIdx: number, hour: number) => {
    setDragAnchor({ dayIdx, hour });
    setIsDragging(true);
    setSelected(new Set([`${diasISO[dayIdx]}|${hour}`]));
  };

  const extendDrag = (dayIdx: number, hour: number) => {
    if (!isDragging || !dragAnchor) return;
    const dayLo = Math.min(dragAnchor.dayIdx, dayIdx);
    const dayHi = Math.max(dragAnchor.dayIdx, dayIdx);
    const hourLo = Math.min(dragAnchor.hour, hour);
    const hourHi = Math.max(dragAnchor.hour, hour);
    const next = new Set<string>();
    for (let d = dayLo; d <= dayHi; d++) {
      const iso = diasISO[d];
      for (let h = hourLo; h <= hourHi; h++) {
        if (!isHourOccupied(iso, h)) next.add(`${iso}|${h}`);
      }
    }
    setSelected(next);
  };

  useEffect(() => {
    if (!isDragging) return;
    const endDrag = () => {
      setIsDragging(false);
      setDragAnchor(null);
      setSelected((current) => {
        if (current.size > 0) setDialogOpen(true);
        return current;
      });
    };
    window.addEventListener('mouseup', endDrag);
    return () => window.removeEventListener('mouseup', endDrag);
  }, [isDragging]);

  const rangosSeleccionados: RangoSeleccionado[] = useMemo(() => {
    const porDia = new Map<string, number[]>();
    selected.forEach((key) => {
      const [iso, hStr] = key.split('|');
      const list = porDia.get(iso) ?? [];
      list.push(Number(hStr));
      porDia.set(iso, list);
    });
    const resumen: RangoSeleccionado[] = [];
    porDia.forEach((hours, iso) => {
      mergeHours(hours).forEach((r) => resumen.push({ dia: iso, ...r }));
    });
    return resumen.sort((a, b) => (a.dia === b.dia ? toMinutes(a.horaInicio) - toMinutes(b.horaInicio) : a.dia.localeCompare(b.dia)));
  }, [selected]);

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {/* El título "Calendario administrativo" ya no se repite aquí: lo muestra la barra
          superior (TopNavbar). */}
      {/* Una sola fila: filtros de semana/trainer a la izquierda, acciones (bloques
          seleccionados, Integraciones, Nueva Sesión) a la derecha — antes las acciones vivían
          en una segunda fila aparte. Misma altura h-10 en los 6 controles. */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-10 items-center gap-1 rounded-lg border border-border bg-card px-1.5 shadow-xs">
            <button
              type="button"
              onClick={() => setWeekStart((d) => addDays(d, -7))}
              aria-label="Semana anterior"
              title="Semana anterior"
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="whitespace-nowrap px-1.5 text-sm font-semibold text-foreground">{rangeLabel}</span>
            <button
              type="button"
              onClick={() => setWeekStart((d) => addDays(d, 7))}
              aria-label="Semana siguiente"
              title="Semana siguiente"
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setWeekStart(getMondayOfWeek())}
            aria-label="Ir a la semana actual"
            title="Ir a la semana actual"
            className="h-10 px-3 text-sm font-semibold rounded-lg border border-border bg-card text-foreground shadow-xs hover:bg-accent transition-colors"
          >
            Hoy
          </button>

          {scope.isRestrictedTrainer && scope.trainerName ? (
            <div className="flex h-10 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300 shadow-xs">
              <UserCheck className="h-4 w-4" />
              <span>Agenda de: {scope.trainerName}</span>
            </div>
          ) : (
            <FiltrosDesplegable activos={trainerFilter !== 'all' ? 1 : 0} onLimpiar={() => setTrainerFilter('all')}>
              <CampoFiltro etiqueta="Trainer">
                <SelectorFiltro
                  valor={trainerFilter}
                  onChange={setTrainerFilter}
                  valorTodos="all"
                  todos="Todos los trainers"
                  etiqueta="Filtrar por trainer"
                  opciones={[...TRAINERS_FORMACION.map((t) => ({ value: t, label: t })), { value: 'sin-trainer', label: 'Sin trainer' }]}
                  ancho="w-full"
                />
              </CampoFiltro>
            </FiltrosDesplegable>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex h-10 items-center whitespace-nowrap rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            {rangosSeleccionados.length} bloques de sesión
          </span>
          <button
            type="button"
            onClick={() => navigate('/ia-academy/calendario/integraciones')}
            title="Integraciones"
            aria-label="Integraciones"
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-accent"
          >
            <Plug className="h-4 w-4" />
            Integraciones
          </button>
          <Button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="gap-1.5 shadow-xs"
          >
            <CalendarPlus className="h-4 w-4" />
            Nueva Sesión
          </Button>
        </div>
      </div>

      {/* "Selección de bloques" a la izquierda, leyenda de colores por trainer esquinada a la
          derecha, misma fila (antes la leyenda iba suelta en su propia fila). */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <h2 className="shrink-0 text-base font-bold text-foreground">Selección de bloques</h2>
        <div className="flex flex-wrap items-center gap-3">
          {LEYENDA_CALENDARIO.map((l) => (
            <span key={l.label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn('h-2 w-2 rounded-full', getTrainerColor(l.trainer).dot)} />
              {l.label}
            </span>
          ))}
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className="custom-scrollbar min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-card shadow-xs"
      >
        <div className="min-w-[900px]">
          {/* z-15 (no z-20): el overlay de atenuación de la barra lateral usa z-20 — con
              z-20 aquí empataban y, al ir esta fila después en el DOM, ganaba el empate y
              quedaba sin oscurecer al abrir el sidebar. z-15 la deja por debajo del overlay
              pero por encima del contenido con scroll (z-10: línea de "ahora", columna de horas). */}
          {/* Mismo color que la fila de encabezado de las tablas estilo Empresas
              (bg-primary + text-primary-foreground vía ExcelTable headerClassName). */}
          <div ref={headerRowRef} className="sticky top-0 z-15 grid grid-cols-[64px_repeat(6,minmax(0,1fr))] border-b border-border bg-primary">
            <div
              className="sticky left-0 z-10 flex shrink-0 items-center justify-center bg-primary px-2 py-2 text-[11px] font-semibold uppercase tracking-wide text-primary-foreground"
              style={{ width: HORA_COL_WIDTH }}
            >
              Hora
            </div>
            {dias.map((d, i) => (
              <div key={diasISO[i]} className="border-l border-border px-2 py-2 text-center">
                <p className="text-xs font-bold text-primary-foreground">
                  {DIA_NOMBRES[i]} <span className="font-normal text-primary-foreground/70">{d.getDate()} {MES_ABREV[d.getMonth()]}</span>
                </p>
              </div>
            ))}
          </div>

          <div className="relative grid grid-cols-[64px_repeat(6,minmax(0,1fr))]">
            <div className="sticky left-0 z-10 shrink-0 bg-card" style={{ width: HORA_COL_WIDTH }}>
              {HOURS.map((h) => (
                <div
                  key={h}
                  style={{ height: rowHeight }}
                  className="flex items-center justify-center border-b border-border/60 text-[11px] text-muted-foreground"
                >
                  {formatHora(h)}
                </div>
              ))}
            </div>

            {/* Línea de la hora actual: cruza todas las columnas de días (no la de Hora),
                y se mueve sola con useNowMinutes() — solo se ve si hoy está en la semana visible. */}
            {showNowLine && (
              <div
                className="pointer-events-none absolute z-10 flex items-center"
                style={{ top: nowTop, left: HORA_COL_WIDTH, right: 0 }}
              >
                <span className="-ml-1 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                <span className="h-px flex-1 bg-rose-500" />
              </div>
            )}

            {dias.map((_, i) => {
              const iso = diasISO[i];
              const bloques = layoutBloquesDelDia(bloquesByDia.get(iso) ?? []);
              const permisos = layoutBloquesDelDia(permisoBlocksByDia.get(iso) ?? []);
              const esHoy = iso === todayISO;
              return (
                <div
                  key={iso}
                  className={cn(
                    'relative border-l border-border',
                    // En oscuro, un azul oscuro a baja opacidad casi no se distingue del fondo
                    // ya oscuro de la tarjeta — se usa un azul claro a baja opacidad en su lugar,
                    // que sí resalta como tinte visible sobre un fondo oscuro.
                    esHoy && 'bg-sky-50 dark:bg-sky-400/10',
                  )}
                  style={{ height: gridHeight }}
                >
                  {HOURS.map((h, idx) => (
                    <div
                      key={h}
                      className="absolute left-0 right-0 border-b border-border/60"
                      style={{ top: idx * rowHeight, height: rowHeight }}
                    />
                  ))}

                  {HOURS.map((h, idx) => {
                    if (isHourOccupied(iso, h)) return null;
                    const key = `${iso}|${h}`;
                    const isSelected = selected.has(key);
                    return (
                      <button
                        key={`empty-${h}`}
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); startDrag(i, h); }}
                        onMouseEnter={() => extendDrag(i, h)}
                        title={`Seleccionar ${formatHora(h)}`}
                        aria-pressed={isSelected}
                        className={cn(
                          'absolute left-0 right-0 select-none transition-colors',
                          isSelected ? 'bg-primary/20 ring-1 ring-inset ring-primary' : 'hover:bg-accent/40',
                        )}
                        style={{ top: idx * rowHeight, height: rowHeight }}
                      />
                    );
                  })}

                  {bloques.map((b) => {
                    const color = getTrainerColor(b.trainer);
                    const top = ((toMinutes(b.horaInicio) - START_HOUR * 60) / 60) * rowHeight;
                    const height = ((toMinutes(b.horaFin) - toMinutes(b.horaInicio)) / 60) * rowHeight;
                    return (
                      <div
                        key={b.id}
                        title={`${b.empresa} · ${b.sesion} · ${b.horaInicio}-${b.horaFin} · ${b.trainer ?? 'Sin trainer'}`}
                        style={{ top, height, left: `${(b.col / b.cols) * 100}%`, width: `${(1 / b.cols) * 100}%` }}
                        className={cn(
                          'pointer-events-none absolute overflow-hidden rounded-md border px-1.5 py-1 text-left text-[10px] leading-tight shadow-xs',
                          color.block,
                        )}
                      >
                        <p className="truncate font-bold">{b.empresa}</p>
                        <p className="truncate opacity-80">{b.sesion}</p>
                      </div>
                    );
                  })}

                  {permisos.map((p) => {
                    const top = ((toMinutes(p.horaInicio) - START_HOUR * 60) / 60) * rowHeight;
                    const height = ((toMinutes(p.horaFin) - toMinutes(p.horaInicio)) / 60) * rowHeight;
                    return (
                      <div
                        key={p.id}
                        title={`Permiso · ${p.trainer} · ${p.motivo} · ${p.horaInicio}-${p.horaFin}`}
                        style={{ top, height, left: `${(p.col / p.cols) * 100}%`, width: `${(1 / p.cols) * 100}%` }}
                        className="pointer-events-none absolute overflow-hidden rounded-md border border-border bg-muted px-1.5 py-1 text-left text-[10px] leading-tight text-muted-foreground"
                      >
                        <p className="truncate font-bold text-foreground">Permiso</p>
                        <p className="truncate">{p.trainer}</p>
                        <p className="truncate">{p.motivo}</p>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <CrearSesionDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setSelected(new Set());
        }}
        rangosSeleccionados={rangosSeleccionados}
        onCreated={() => setSelected(new Set())}
      />
    </div>
  );
}
