import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import {
  Handshake, Briefcase, IdCard, ListChecks, UserCheck, ArrowRight, Check, History, AlertTriangle,
  FileClock, CalendarClock, ChevronRight, type LucideIcon,
} from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { EncabezadoDashboard } from '@/components/shared/dashboard/EncabezadoDashboard';
import { AccionesRapidas, type AccionRapida } from '@/components/shared/dashboard/AccionesRapidas';
import { PanelDashboard, EncabezadoGrupo } from '@/components/shared/dashboard/PanelDashboard';
import { useColumnasDashboard } from '@/components/shared/dashboard/useColumnasDashboard';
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
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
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

/** Línea gris leve entre elementos de una lista; no llega a los bordes del panel (queda sangrada a ambos lados). */
const DIVISION = 'relative before:pointer-events-none before:absolute before:inset-x-4 before:-top-0.5 before:h-px before:bg-border/60 first:before:hidden';

/** Un ícono por tipo de elemento y por tipo de entidad del historial (las postulaciones, vinculaciones y documentos también dejan eventos). */
const ICONO_TIPO: Record<TipoElementoTechLeap | 'Postulacion' | 'Vinculacion', LucideIcon> = {
  Tarea: ListChecks,
  Oportunidad: Handshake,
  Vacante: Briefcase,
  Candidato: IdCard,
  Vinculación: UserCheck,
  Vinculacion: UserCheck,
  Postulacion: IdCard,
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

  const oportunidades = useOportunidadesTechLeap();
  const vacantes = useVacantesTechLeap();
  const candidatos = useCandidatosTechLeap();
  const postulaciones = usePostulacionesTechLeap();
  const vinculaciones = useVinculacionesTechLeap();
  const { documentosFormalizacion } = usePermisosSensiblesTechLeap();
  const documentos = useDocumentosFormalizacionPendientes(documentosFormalizacion);
  const tareas = useTareasTechLeap();
  const actividadReciente = useHistorialReciente(ACTIVIDAD_MAX);

  const [crearOportunidadOpen, setCrearOportunidadOpen] = useState(false);
  const [crearVacanteOpen, setCrearVacanteOpen] = useState(false);
  const [crearCandidatoOpen, setCrearCandidatoOpen] = useState(false);
  const [crearTareaOpen, setCrearTareaOpen] = useState(false);
  const [completando, setCompletando] = useState<Set<string>>(new Set());

  const { gridRef, panel } = useColumnasDashboard();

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

  const acciones: AccionRapida[] = [
    { id: 'oportunidad', etiqueta: 'Nueva Oportunidad', icon: Handshake, onClick: () => setCrearOportunidadOpen(true) },
    { id: 'vacante', etiqueta: 'Nueva Vacante', icon: Briefcase, onClick: () => setCrearVacanteOpen(true) },
    { id: 'candidato', etiqueta: 'Nuevo Candidato', icon: IdCard, onClick: () => setCrearCandidatoOpen(true) },
    { id: 'tarea', etiqueta: 'Nueva Tarea', icon: ListChecks, onClick: () => setCrearTareaOpen(true) },
  ];

  const handleCompletarTarea = async (id: string) => {
    setCompletando((prev) => new Set(prev).add(id));
    try {
      await cambiarEstadoTareaTechLeap(id, 'Completada');
    } catch (err) {
      console.error('Error al completar la tarea:', err);
      toast.error('No se pudo completar la tarea', { description: err instanceof Error ? err.message : 'Error desconocido' });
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
      <EncabezadoDashboard area="Tech Leap · Empleabilidad" />

      <AccionesRapidas acciones={acciones} />

      <div ref={gridRef} className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
        <PanelDashboard
          titulo="Requiere tu atención"
          total={atencion.length}
          sereno
          {...panel('atencion')}
        >
          {atencion.length === 0 ? (
            <EmptyState icon={<AlertTriangle />} title="Todo al día" description="No hay entrevistas próximas, documentos pendientes ni procesos detenidos." />
          ) : (
            GRUPOS_ATENCION.map((grupo) => {
              const items = atencion.filter((i) => i.grupo === grupo);
              if (items.length === 0) return null;
              return (
                <div key={grupo}>
                  <EncabezadoGrupo titulo={grupo} cantidad={items.length} sereno />
                  <ul className="space-y-1">
                    {items.map((item) => {
                      const Icon = ICONO_TIPO[item.tipo];
                      return (
                        <li key={item.id} className={DIVISION}>
                          <button
                            type="button"
                            onClick={() => navigate(item.href)}
                            className="group flex w-full items-center gap-4 rounded-lg px-3 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span
                              className={cn(
                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                                item.urgente ? 'bg-destructive/6 text-destructive/70' : 'bg-primary/[0.07] text-primary/80',
                              )}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm text-foreground">{item.titulo}</span>
                              <span className="mt-1 block truncate text-xs text-muted-foreground">{item.detalle}</span>
                            </span>
                            <span className={cn('shrink-0 text-xs tabular-nums', item.urgente ? 'text-destructive' : 'text-muted-foreground')}>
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
        </PanelDashboard>

        <PanelDashboard
          titulo="Mis tareas"
          total={totalMisTareas}
          sereno
          {...panel('tareas')}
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
                <EncabezadoGrupo titulo={grupo} cantidad={lista.length} sereno />
                <ul className="space-y-1">
                  {lista.map((tarea) => {
                    const listo = completando.has(tarea.id);
                    const estiloPrioridad = PRIORIDAD_TAREA_TECH_LEAP_STYLES[tarea.prioridad];
                    return (
                      <li key={tarea.id} className={cn(DIVISION, 'flex items-start gap-3.5 rounded-lg px-3 py-3 transition-opacity hover:bg-muted/50', listo && 'opacity-50')}>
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
                          <span className={cn('block truncate text-sm text-foreground', listo && 'line-through')}>{tarea.titulo}</span>
                          <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                            <span
                              className={cn('h-1.5 w-1.5 shrink-0 rounded-full', estiloPrioridad.bar)}
                              title={`Prioridad ${tarea.prioridad.toLowerCase()}`}
                              aria-label={`Prioridad ${tarea.prioridad.toLowerCase()}`}
                            />
                            <span className={cn('shrink-0', grupo === 'Vencidas' && 'text-destructive')}>{formatVencimientoRelativo(tarea)}</span>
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
        </PanelDashboard>

        <PanelDashboard
          titulo="Actividad reciente"
          total={actividadReciente.length}
          sereno
          {...panel('actividad')}
        >
          {actividadPorDia.length === 0 ? (
            <EmptyState icon={<History />} title="Todavía no hay actividad" description="Los cambios que hagas en el módulo aparecerán aquí." />
          ) : (
            actividadPorDia.map(({ dia, eventos }) => (
              <div key={dia}>
                <EncabezadoGrupo titulo={dia} cantidad={eventos.length} sereno />
                <ol className="relative ml-[1.6rem] border-l border-border/70">
                  {eventos.map((evento) => {
                    const Icon = ICONO_TIPO[evento.entidadTipo];
                    return (
                      <li key={evento.id} className="relative py-3.5 pl-6 pr-3 before:pointer-events-none before:absolute before:left-6 before:right-4 before:top-0 before:h-px before:bg-border/60 first:before:hidden">
                        <span className="absolute -left-3 top-3.5 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-primary/80">
                          <Icon className="h-3 w-3" aria-hidden="true" />
                        </span>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="min-w-0 truncate text-sm text-foreground">
                            {nombrePorEntidad.get(evento.entidadId) || 'Registro eliminado'}
                          </p>
                          <time className="shrink-0 text-xs tabular-nums text-muted-foreground" dateTime={evento.createdAt.toISOString()}>
                            {horaEvento(evento.createdAt)}
                          </time>
                        </div>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {describirEventoHistorial(evento)} · <span className="text-foreground/80">{nombreDe(evento.responsable)}</span>
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))
          )}
        </PanelDashboard>
      </div>

      <CrearOportunidadTechLeapDialog open={crearOportunidadOpen} onOpenChange={setCrearOportunidadOpen} />
      <VacanteDialog open={crearVacanteOpen} onOpenChange={setCrearVacanteOpen} />
      <CandidatoDialog open={crearCandidatoOpen} onOpenChange={setCrearCandidatoOpen} />
      <TareaDialog open={crearTareaOpen} onOpenChange={setCrearTareaOpen} />
    </div>
  );
}
