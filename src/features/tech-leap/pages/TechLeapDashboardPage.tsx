import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Handshake, Briefcase, IdCard, ListChecks, UserCheck, ArrowRight, Check, History, AlertTriangle, Zap,
  FileClock, CalendarClock, ChevronRight, ChevronDown, type LucideIcon,
} from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import { useOportunidadesTechLeap } from '../data/oportunidadesStore';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { useCandidatosTechLeap } from '../data/candidatosStore';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';
import { useDocumentosFormalizacionPendientes } from '../data/documentosFormalizacionStore';
import { formatVencimientoRelativo, PRIORIDAD_TAREA_TECH_LEAP_STYLES } from '../data/tareasTechLeapData';
import { useTareasTechLeap, cambiarEstadoTareaTechLeap } from '../data/tareasTechLeapStore';
import { useHistorialReciente } from '../data/historialStore';
import {
  GRUPOS_ATENCION, agruparMisTareas, construirAtencionTechLeap, describirEventoHistorial, etiquetaDia,
  type TipoElementoTechLeap,
} from '../data/dashboardTechLeapData';
import { CrearOportunidadTechLeapDialog } from '../components/CrearOportunidadTechLeapDialog';
import { VacanteDialog } from '../components/VacanteDialog';
import { CandidatoDialog } from '../components/CandidatoDialog';
import { TareaDialog } from '../components/TareaDialog';

const ACTIVIDAD_MAX = 12;

/** Acciones rápidas: crean un registro sin salir del inicio. La descripción dice qué se crea. */
const ACCIONES_RAPIDAS = [
  { id: 'oportunidad', etiqueta: 'Nueva Oportunidad', descripcion: 'Empresa con necesidad de talento', icon: Handshake },
  { id: 'vacante', etiqueta: 'Nueva Vacante', descripcion: 'Cargo de una oportunidad ganada', icon: Briefcase },
  { id: 'candidato', etiqueta: 'Nuevo Candidato', descripcion: 'Perfil para el banco de talento', icon: IdCard },
  { id: 'tarea', etiqueta: 'Nueva Tarea', descripcion: 'Pendiente con fecha y responsable', icon: ListChecks },
] as const;

const formatoHora = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
const formatoFecha = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
const formatoMes = new Intl.DateTimeFormat('es-CO', { month: 'short' });

/** Fecha y hora actuales, en vivo: un calendario en miniatura con el día y, al lado, la hora
 * (segundos y a. m./p. m. en tono suave) y la fecha. Es un componente aparte para que el tic de
 * cada segundo solo vuelva a dibujar el reloj, no todo el tablero. */
function RelojHoy() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const intervalo = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(intervalo);
  }, []);

  const partes = Object.fromEntries(formatoHora.formatToParts(ahora).map((p) => [p.type, p.value]));
  const mes = formatoMes.format(ahora).replace('.', '');

  return (
    <time
      dateTime={ahora.toISOString()}
      className="flex items-center gap-3 rounded-xl border border-border bg-card py-2 pl-2 pr-4 shadow-sm"
    >
      <span className="flex w-11 shrink-0 flex-col overflow-hidden rounded-lg border border-border text-center" aria-hidden="true">
        <span className="bg-primary py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">{mes}</span>
        <span className="py-0.5 text-lg font-bold leading-6 tabular-nums text-foreground">{ahora.getDate()}</span>
      </span>
      <span className="flex flex-col leading-tight">
        <span className="flex items-baseline gap-1 tabular-nums">
          <span className="text-xl font-semibold text-foreground">{partes.hour}:{partes.minute}</span>
          <span className="text-xs font-medium text-muted-foreground">:{partes.second}</span>
          <span className="ml-0.5 text-xs font-medium text-muted-foreground">{partes.dayPeriod}</span>
        </span>
        <span className="text-xs text-muted-foreground first-letter:uppercase">{formatoFecha.format(ahora)}</span>
      </span>
    </time>
  );
}

const ICONO_TIPO: Record<TipoElementoTechLeap, LucideIcon> = {
  Tarea: ListChecks,
  Oportunidad: Handshake,
  Vacante: Briefcase,
  Candidato: IdCard,
  Vinculación: UserCheck,
  Documento: FileClock,
  Entrevista: CalendarClock,
};

/** Hora del evento: relativa si es de la última hora, si no la hora del día (el día ya lo da
 * el encabezado del grupo). */
function horaEvento(fecha: Date): string {
  const minutos = Math.floor((Date.now() - fecha.getTime()) / 60000);
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  return fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
}

const MEDIA_ESCRITORIO = '(min-width: 1024px)';

/** En escritorio las columnas se recortan al alto de la página; en móvil fluyen completas. */
function useEsEscritorio(): boolean {
  const [esEscritorio, setEsEscritorio] = useState(() => window.matchMedia(MEDIA_ESCRITORIO).matches);
  useEffect(() => {
    const media = window.matchMedia(MEDIA_ESCRITORIO);
    const actualizar = () => setEsEscritorio(media.matches);
    media.addEventListener('change', actualizar);
    return () => media.removeEventListener('change', actualizar);
  }, []);
  return esEscritorio;
}

/** Alto real (con padding) de un elemento, siguiendo sus cambios. Usa un ref de callback para
 * engancharse aunque el elemento aparezca después del primer render (p. ej. el botón, que solo
 * existe cuando hay contenido que no cabe). */
function useAltoMedido<T extends HTMLElement>(): [(el: T | null) => void, number | null] {
  const [elemento, setElemento] = useState<T | null>(null);
  const [alto, setAlto] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!elemento) {
      setAlto(null);
      return;
    }
    const medir = () => setAlto(elemento.getBoundingClientRect().height);
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(elemento);
    return () => observer.disconnect();
  }, [elemento]);
  return [setElemento, alto];
}

/** Columna del tablero, con el mismo comportamiento que las columnas de Tareas: en escritorio
 * ocupa exactamente el alto disponible de la página (`alturaBase`); si su contenido no cabe, se
 * recorta y aparece "Mostrar todo (N)", que la expande a su alto natural. Solo crece la columna
 * expandida, las demás conservan su alto. */
function Panel({ icon: Icon, titulo, descripcion, contador, accion, total, expandido, onToggleExpandido, alturaBase, children }: {
  icon: LucideIcon;
  titulo: string;
  descripcion: string;
  contador?: number;
  accion?: ReactNode;
  /** Cantidad de elementos, para el texto del botón. */
  total: number;
  expandido: boolean;
  onToggleExpandido: () => void;
  alturaBase: number | null;
  children: ReactNode;
}) {
  const esEscritorio = useEsEscritorio();
  const [refEncabezado, altoEncabezado] = useAltoMedido<HTMLElement>();
  const [refContenido, altoContenido] = useAltoMedido<HTMLDivElement>();
  const [refBoton, altoBoton] = useAltoMedido<HTMLButtonElement>();

  // 2px: el borde superior e inferior de la tarjeta.
  const disponible = esEscritorio && alturaBase !== null && altoEncabezado !== null ? alturaBase - altoEncabezado - 2 : null;
  // Un par de píxeles de tolerancia para que un empate por subpíxeles no haga parpadear el botón.
  const hayMas = disponible !== null && altoContenido !== null && altoContenido > disponible + 2;
  const altoColapsado = disponible !== null ? disponible - (altoBoton ?? 0) : null;

  return (
    <section
      style={esEscritorio && alturaBase !== null ? { minHeight: alturaBase } : undefined}
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm"
    >
      <header ref={refEncabezado} className="flex shrink-0 items-start justify-between gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            {titulo}
            {contador !== undefined && contador > 0 && (
              <span className="rounded-full bg-muted px-1.5 py-px text-[11px] font-medium tabular-nums text-muted-foreground">{contador}</span>
            )}
          </h2>
          <p className="mt-0.5 truncate text-xs text-muted-foreground" title={descripcion}>{descripcion}</p>
        </div>
        {accion}
      </header>
      <div className="flex flex-1 flex-col">
        <div
          style={hayMas ? { maxHeight: (expandido ? altoContenido : altoColapsado) ?? undefined } : undefined}
          className={cn(!hayMas && 'flex-1', hayMas && 'overflow-hidden transition-[max-height] duration-300 ease-in-out motion-reduce:transition-none')}
        >
          <div ref={refContenido} className="p-2">{children}</div>
        </div>
        {hayMas && (
          <button
            ref={refBoton}
            type="button"
            onClick={onToggleExpandido}
            aria-expanded={expandido}
            className="flex shrink-0 items-center justify-center gap-1.5 bg-primary py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-300', expandido && 'rotate-180')} aria-hidden="true" />
            {expandido ? 'Mostrar menos' : `Mostrar todo (${total})`}
          </button>
        )}
      </div>
    </section>
  );
}

function EncabezadoGrupo({ titulo, cantidad }: { titulo: string; cantidad: number }) {
  return (
    <p className="flex items-center gap-1.5 px-2.5 pb-1 pt-2.5 text-[11px] font-semibold text-muted-foreground first:pt-1">
      {titulo}
      <span className="tabular-nums font-normal">· {cantidad}</span>
    </p>
  );
}

/**
 * Dashboard de Tech Leap — segunda versión (la primera se sentía "Reportes en miniatura":
 * mismos KPIs y gráficas agregadas que ya existen ahí). Este rediseño le da un rol distinto:
 * Reportes responde "cuánto hay" (analítica, filtros, exportar); el Dashboard responde "qué
 * necesito hacer ahora" — accesos rápidos de creación, un feed unificado de elementos que
 * requieren atención (por elemento individual, no agregado) y el pulso de actividad reciente de
 * todo el módulo (el log de auditoría de `tech_leap_historial`, que hasta ahora solo se veía
 * dentro de la ficha de una entidad, nunca de forma agregada).
 */
export default function TechLeapDashboardPage() {
  const { currentUser } = useAuth();
  const { allowedUsers } = useData();
  const navigate = useNavigate();

  // Primer nombre de la persona logueada, para el saludo. Prioriza el nombre curado en
  // `allowed_users` (más confiable/consistente que el `displayName` de Google/Microsoft, que a
  // veces trae el nombre completo o viene vacío en cuentas de prueba) y cae en cascada hasta el
  // usuario de correo si no hay nada mejor.
  const primerNombre = useMemo(() => {
    const nombreCompleto =
      allowedUsers.find((u) => u.email === currentUser?.email)?.nombre ||
      currentUser?.displayName ||
      currentUser?.email?.split('@')[0] ||
      '';
    return nombreCompleto.trim().split(' ')[0];
  }, [allowedUsers, currentUser]);

  const oportunidades = useOportunidadesTechLeap();
  const vacantes = useVacantesTechLeap();
  const candidatos = useCandidatosTechLeap();
  const postulaciones = usePostulacionesTechLeap();
  const vinculaciones = useVinculacionesTechLeap();
  const documentos = useDocumentosFormalizacionPendientes();
  const tareas = useTareasTechLeap();
  const actividadReciente = useHistorialReciente(ACTIVIDAD_MAX);

  const [crearOportunidadOpen, setCrearOportunidadOpen] = useState(false);
  const [crearVacanteOpen, setCrearVacanteOpen] = useState(false);
  const [crearCandidatoOpen, setCrearCandidatoOpen] = useState(false);
  const [crearTareaOpen, setCrearTareaOpen] = useState(false);
  const [completando, setCompletando] = useState<Set<string>>(new Set());

  // Qué columnas tienen "Mostrar todo" abierto, independientes entre sí.
  const [expandidas, setExpandidas] = useState<Set<string>>(new Set());
  const hayExpandida = expandidas.size > 0;
  const toggleExpandida = (columna: string) => {
    setExpandidas((prev) => {
      const siguiente = new Set(prev);
      if (siguiente.has(columna)) siguiente.delete(columna);
      else siguiente.add(columna);
      return siguiente;
    });
  };

  // Alto disponible para las columnas: el alto visible del contenedor con scroll de MainLayout,
  // menos lo que hay encima de la grilla y el padding inferior (16px). Se mide respecto al
  // CONTENIDO del contenedor (restando su scrollTop), no al viewport, para que no cambie con el
  // scroll. Se congela mientras haya una columna expandida: medirla entonces daría el alto de la
  // página ya crecida (mismo criterio que TareasTechLeapPage).
  const gridRef = useRef<HTMLDivElement>(null);
  const [alturaBase, setAlturaBase] = useState<number | null>(null);
  const medicionCongeladaRef = useRef(false);
  if (hayExpandida) medicionCongeladaRef.current = true;

  const recalcularAlturaBase = useCallback(() => {
    if (medicionCongeladaRef.current) return;
    const grid = gridRef.current;
    const contenedor = grid?.closest<HTMLElement>('.overflow-y-auto');
    if (!grid || !contenedor) return;
    const topEnContenido = grid.getBoundingClientRect().top - contenedor.getBoundingClientRect().top + contenedor.scrollTop;
    setAlturaBase(Math.max(contenedor.clientHeight - topEnContenido - 16, 240));
  }, []);

  useEffect(() => {
    if (hayExpandida) return;
    const timeout = setTimeout(() => {
      medicionCongeladaRef.current = false;
      recalcularAlturaBase();
    }, 320);
    return () => clearTimeout(timeout);
  }, [hayExpandida, recalcularAlturaBase]);

  useLayoutEffect(() => {
    recalcularAlturaBase();
    window.addEventListener('resize', recalcularAlturaBase);
    return () => window.removeEventListener('resize', recalcularAlturaBase);
  }, [recalcularAlturaBase]);

  const usuario = currentUser?.email?.toLowerCase() || '';

  const nombreDe = useMemo(() => {
    const nombres = new Map(allowedUsers.map((u) => [u.email.toLowerCase(), u.nombre?.trim()]));
    return (email: string) => nombres.get(email.toLowerCase()) || email.split('@')[0];
  }, [allowedUsers]);

  // "Requiere tu atención" (entrevistas de hoy/mañana, documentos pendientes, tareas vencidas del
  // resto del equipo y procesos sin movimiento): tus propias tareas van solo en "Mis tareas",
  // así nada aparece dos veces. Mismos criterios que Reportes y que las alertas.
  const atencion = useMemo(
    () => construirAtencionTechLeap({ tareas, oportunidades, vacantes, postulaciones, vinculaciones, documentos, usuario, nombreDe, hoy: new Date() }),
    [tareas, oportunidades, vacantes, postulaciones, vinculaciones, documentos, usuario, nombreDe],
  );
  const misTareas = useMemo(() => agruparMisTareas(tareas, usuario, new Date()), [tareas, usuario]);
  const totalMisTareas = misTareas.reduce((s, g) => s + g.tareas.length, 0);

  const abrirAccion: Record<(typeof ACCIONES_RAPIDAS)[number]['id'], (open: boolean) => void> = {
    oportunidad: setCrearOportunidadOpen,
    vacante: setCrearVacanteOpen,
    candidato: setCrearCandidatoOpen,
    tarea: setCrearTareaOpen,
  };

  const handleCompletarTarea = async (id: string) => {
    setCompletando((prev) => new Set(prev).add(id));
    try {
      await cambiarEstadoTareaTechLeap(id, 'Completada');
    } catch (err) {
      console.error('Error al completar la tarea:', err);
      setCompletando((prev) => {
        const siguiente = new Set(prev);
        siguiente.delete(id);
        return siguiente;
      });
    }
  };

  // La colección de auditoría solo guarda `entidadId` (no el nombre desnormalizado): se
  // resuelve aquí contra las listas ya cargadas para mostrar un título legible en el feed.
  const nombrePorEntidad = useMemo(() => {
    const map = new Map<string, string>();
    oportunidades.forEach((o) => map.set(o.id, o.nombre));
    vacantes.forEach((v) => map.set(v.id, v.titulo));
    candidatos.forEach((c) => map.set(c.id, c.nombreCompleto));
    return map;
  }, [oportunidades, vacantes, candidatos]);

  const actividadPorDia = useMemo(() => {
    const hoy = new Date();
    const grupos: { dia: string; eventos: typeof actividadReciente }[] = [];
    actividadReciente.forEach((evento) => {
      const dia = etiquetaDia(evento.createdAt, hoy);
      const ultimo = grupos[grupos.length - 1];
      if (ultimo?.dia === dia) ultimo.eventos.push(evento);
      else grupos.push({ dia, eventos: [evento] });
    });
    return grupos;
  }, [actividadReciente]);

  return (
    <div className="flex flex-col gap-4">
      {/* El título "Tech Leap" ya no se repite aquí: lo muestra la barra superior (TopNavbar).
          En escritorio las 3 columnas llenan el resto de la pantalla (alturaBase) y, si su
          contenido no cabe, muestran "Mostrar todo" como las columnas de Tareas. En móvil
          crecen con su contenido y solo hace scroll la página. */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Bienvenido(a) de nuevo{primerNombre ? <>, <span className="text-primary">{primerNombre}</span></> : ''}
        </h1>
        <RelojHoy />
      </div>

      <section aria-labelledby="acciones-rapidas-titulo">
        <h2 id="acciones-rapidas-titulo" className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Zap className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Acciones rápidas
          <span className="font-normal text-muted-foreground">· crea un registro sin salir del inicio</span>
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {ACCIONES_RAPIDAS.map(({ id, etiqueta, descripcion, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => abrirAccion[id](true)}
              className="group flex min-w-0 flex-col items-start gap-2.5 rounded-xl border border-border bg-card p-3 text-left sm:flex-row sm:items-center sm:gap-3 shadow-sm transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-px hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 sm:w-auto">
                <span className="block text-sm font-semibold text-foreground sm:truncate">{etiqueta}</span>
                <span className="line-clamp-2 text-xs text-muted-foreground sm:line-clamp-none sm:block sm:truncate" title={descripcion}>{descripcion}</span>
              </span>
              <Plus className="hidden h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary sm:block" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <div ref={gridRef} className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
        <Panel
          icon={AlertTriangle}
          titulo="Requiere tu atención"
          descripcion="Agenda de hoy y mañana, documentos pendientes y procesos detenidos."
          contador={atencion.length}
          total={atencion.length}
          expandido={expandidas.has('atencion')}
          onToggleExpandido={() => toggleExpandida('atencion')}
          alturaBase={alturaBase}
        >
          {atencion.length === 0 ? (
            <EmptyState icon={<AlertTriangle />} title="Todo al día" description="No hay entrevistas próximas, documentos pendientes ni procesos detenidos." />
          ) : (
            GRUPOS_ATENCION.map((grupo) => {
              const items = atencion.filter((i) => i.grupo === grupo);
              if (items.length === 0) return null;
              return (
                <div key={grupo}>
                  <EncabezadoGrupo titulo={grupo} cantidad={items.length} />
                  <ul>
                    {items.map((item) => {
                      const Icon = ICONO_TIPO[item.tipo];
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => navigate(item.href)}
                            className="group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span
                              className={cn(
                                'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                                item.urgente ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
                              )}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-medium text-foreground">{item.titulo}</span>
                              <span className="block truncate text-xs text-muted-foreground">{item.detalle}</span>
                            </span>
                            <span className={cn('shrink-0 text-xs tabular-nums', item.urgente ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                              {item.meta}
                            </span>
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-transparent transition-colors group-hover:text-muted-foreground" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })
          )}
        </Panel>

        <Panel
          icon={ListChecks}
          titulo="Mis tareas"
          descripcion="Tus tareas abiertas, de la más urgente a la más lejana."
          contador={totalMisTareas}
          total={totalMisTareas}
          expandido={expandidas.has('tareas')}
          onToggleExpandido={() => toggleExpandida('tareas')}
          alturaBase={alturaBase}
          accion={
            <Button type="button" variant="ghost" size="sm" className="h-7 shrink-0 gap-1 px-2 text-xs text-muted-foreground" onClick={() => navigate('/tech-leap/tareas')}>
              Ver todas <ArrowRight className="h-3 w-3" />
            </Button>
          }
        >
          {totalMisTareas === 0 ? (
            <EmptyState icon={<ListChecks />} title="No tienes tareas pendientes" description="Las tareas que te asignen aparecerán aquí." action={{ label: 'Ir a Tareas', href: '/tech-leap/tareas', icon: <ArrowRight className="h-3.5 w-3.5" /> }} />
          ) : (
            misTareas.map(({ grupo, tareas: lista }) => (
              <div key={grupo}>
                <EncabezadoGrupo titulo={grupo} cantidad={lista.length} />
                <ul>
                  {lista.map((tarea) => {
                    const listo = completando.has(tarea.id);
                    const estiloPrioridad = PRIORIDAD_TAREA_TECH_LEAP_STYLES[tarea.prioridad];
                    return (
                      <li key={tarea.id} className={cn('flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-opacity hover:bg-muted/60', listo && 'opacity-50')}>
                        <button
                          type="button"
                          onClick={() => handleCompletarTarea(tarea.id)}
                          disabled={listo}
                          aria-label={`Marcar "${tarea.titulo}" como completada`}
                          title="Marcar completada"
                          className={cn(
                            'group/check mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                            listo ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50 hover:border-primary hover:bg-primary/10',
                          )}
                        >
                          <Check className={cn('h-2.5 w-2.5', listo ? 'opacity-100' : 'text-primary opacity-0 group-hover/check:opacity-100')} strokeWidth={3} />
                        </button>
                        <button type="button" onClick={() => navigate('/tech-leap/tareas')} className="min-w-0 flex-1 text-left">
                          <span className={cn('block truncate text-[13px] font-medium text-foreground', listo && 'line-through')}>{tarea.titulo}</span>
                          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                            <span
                              className={cn('h-1.5 w-1.5 shrink-0 rounded-full', estiloPrioridad.bar)}
                              title={`Prioridad ${tarea.prioridad.toLowerCase()}`}
                              aria-label={`Prioridad ${tarea.prioridad.toLowerCase()}`}
                            />
                            <span className={cn('shrink-0', grupo === 'Vencidas' && 'font-medium text-destructive')}>{formatVencimientoRelativo(tarea)}</span>
                            {tarea.entidadNombre && <span className="truncate">· {tarea.entidadNombre}</span>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </Panel>

        <Panel
          icon={History}
          titulo="Actividad reciente"
          descripcion="Quién movió qué en Oportunidades, Vacantes y Candidatos."
          total={actividadReciente.length}
          expandido={expandidas.has('actividad')}
          onToggleExpandido={() => toggleExpandida('actividad')}
          alturaBase={alturaBase}
        >
          {actividadPorDia.length === 0 ? (
            <EmptyState icon={<History />} title="Todavía no hay actividad" description="Los cambios que hagas en el módulo aparecerán aquí." />
          ) : (
            actividadPorDia.map(({ dia, eventos }) => (
              <div key={dia}>
                <EncabezadoGrupo titulo={dia} cantidad={eventos.length} />
                <ol className="relative ml-[1.35rem] border-l border-border">
                  {eventos.map((evento) => {
                    const Icon = ICONO_TIPO[evento.entidadTipo];
                    return (
                      <li key={evento.id} className="relative py-2 pl-5 pr-2.5">
                        <span className="absolute -left-3 top-2 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-primary">
                          <Icon className="h-3 w-3" aria-hidden="true" />
                        </span>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="min-w-0 truncate text-[13px] font-medium text-foreground">
                            {nombrePorEntidad.get(evento.entidadId) || 'Registro eliminado'}
                          </p>
                          <time className="shrink-0 text-[11px] tabular-nums text-muted-foreground" dateTime={evento.createdAt.toISOString()}>
                            {horaEvento(evento.createdAt)}
                          </time>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {describirEventoHistorial(evento)} · <span className="text-foreground/80">{nombreDe(evento.responsable)}</span>
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))
          )}
        </Panel>
      </div>

      <CrearOportunidadTechLeapDialog open={crearOportunidadOpen} onOpenChange={setCrearOportunidadOpen} />
      <VacanteDialog open={crearVacanteOpen} onOpenChange={setCrearVacanteOpen} />
      <CandidatoDialog open={crearCandidatoOpen} onOpenChange={setCrearCandidatoOpen} />
      <TareaDialog open={crearTareaOpen} onOpenChange={setCrearTareaOpen} />
    </div>
  );
}
