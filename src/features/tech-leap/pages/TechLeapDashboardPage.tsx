import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Handshake, Briefcase, IdCard, ListChecks, UserCheck, ArrowRight, Circle, History, AlertTriangle, Zap,
  type LucideIcon,
} from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import {
  ETAPAS_OPORTUNIDAD_ACTIVAS, DIAS_SIN_MOVIMIENTO_TECH_LEAP,
} from '../data/oportunidadesData';
import { useOportunidadesTechLeap } from '../data/oportunidadesStore';
import { ESTADOS_VACANTE_ACTIVOS } from '../data/vacantesData';
import { useVacantesTechLeap } from '../data/vacantesStore';
import { useCandidatosTechLeap } from '../data/candidatosStore';
import { ESTADOS_POSTULACION_PRESENTADO_O_MAS } from '../data/postulacionesData';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';
import {
  esTareaTechLeapVencida, fechaSoloDiaALocal, formatVencimientoRelativo, PRIORIDAD_TAREA_TECH_LEAP_STYLES,
} from '../data/tareasTechLeapData';
import { useTareasTechLeap, cambiarEstadoTareaTechLeap } from '../data/tareasTechLeapStore';
import { useHistorialReciente } from '../data/historialStore';
import { CrearOportunidadTechLeapDialog } from '../components/CrearOportunidadTechLeapDialog';
import { VacanteDialog } from '../components/VacanteDialog';
import { CandidatoDialog } from '../components/CandidatoDialog';
import { TareaDialog } from '../components/TareaDialog';

const ATENCION_MAX = 8;
const ACTIVIDAD_MAX = 10;

type TipoAtencion = 'Tarea' | 'Oportunidad' | 'Vacante' | 'Candidato' | 'Vinculación';

interface ItemAtencion {
  id: string;
  tipo: TipoAtencion;
  titulo: string;
  detalle: string;
  /** Días vencida (Tarea) o sin movimiento (el resto) — determina el orden y el color. */
  dias: number;
  href: string;
}

const ICONO_ATENCION: Record<TipoAtencion, LucideIcon> = {
  Tarea: ListChecks,
  Oportunidad: Handshake,
  Vacante: Briefcase,
  Candidato: IdCard,
  Vinculación: UserCheck,
};

function diasDesde(fechaIso: string): number {
  return Math.floor((Date.now() - new Date(fechaIso).getTime()) / (24 * 60 * 60 * 1000));
}

function formatTiempoRelativo(fecha: Date): string {
  const minutos = Math.floor((Date.now() - fecha.getTime()) / 60000);
  if (minutos < 1) return 'ahora mismo';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return `hace ${dias} día${dias === 1 ? '' : 's'}`;
  return fecha.toLocaleDateString('es-CO');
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
  const tareas = useTareasTechLeap();
  const actividadReciente = useHistorialReciente(ACTIVIDAD_MAX);

  const [crearOportunidadOpen, setCrearOportunidadOpen] = useState(false);
  const [crearVacanteOpen, setCrearVacanteOpen] = useState(false);
  const [crearCandidatoOpen, setCrearCandidatoOpen] = useState(false);
  const [crearTareaOpen, setCrearTareaOpen] = useState(false);

  const misTareasPendientes = useMemo(() => {
    return tareas
      .filter((t) => t.responsable === currentUser?.email && t.estado !== 'Completada')
      .sort((a, b) => fechaSoloDiaALocal(a.fechaVencimiento).getTime() - fechaSoloDiaALocal(b.fechaVencimiento).getTime());
  }, [tareas, currentUser]);

  const handleCompletarTarea = async (id: string) => {
    try {
      await cambiarEstadoTareaTechLeap(id, 'Completada');
    } catch (err) {
      console.error('Error al completar la tarea:', err);
    }
  };

  // Feed unificado "Requiere tu atención": a diferencia de un KPI ("7 vacantes activas"), cada
  // fila es UN elemento concreto con link directo — tareas vencidas o por vencer, y
  // oportunidades/vacantes/candidatos/vinculaciones estancados. Mismo criterio de "activo" y
  // "sin movimiento" que usa Reportes (constantes compartidas en oportunidadesData/vacantesData/
  // postulacionesData), para que ambas pantallas cuenten lo mismo.
  const itemsAtencion = useMemo<ItemAtencion[]>(() => {
    const items: ItemAtencion[] = [];

    tareas.forEach((t) => {
      if (t.estado === 'Completada') return;
      const dias = Math.floor((Date.now() - fechaSoloDiaALocal(t.fechaVencimiento).getTime()) / (24 * 60 * 60 * 1000));
      if (dias < -1) return; // ni vencida, ni vence hoy/mañana
      items.push({
        id: `tarea-${t.id}`,
        tipo: 'Tarea',
        titulo: t.titulo,
        detalle: `${formatVencimientoRelativo(t)} · ${t.responsable}`,
        dias,
        href: '/tech-leap/tareas',
      });
    });

    oportunidades.forEach((op) => {
      if (!ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa)) return;
      const dias = diasDesde(op.updatedAt || op.createdAt);
      if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
      items.push({
        id: `op-${op.id}`,
        tipo: 'Oportunidad',
        titulo: op.nombre,
        detalle: `${op.empresaNombre} · sin movimiento hace ${dias} días (${op.etapa})`,
        dias,
        href: '/tech-leap/oportunidades',
      });
    });

    vacantes.forEach((v) => {
      if (!ESTADOS_VACANTE_ACTIVOS.has(v.estado)) return;
      const dias = diasDesde(v.updatedAt || v.createdAt);
      if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
      items.push({
        id: `vac-${v.id}`,
        tipo: 'Vacante',
        titulo: v.titulo,
        detalle: `${v.empresaNombre} · sin movimiento hace ${dias} días (${v.estado})`,
        dias,
        href: '/tech-leap/vacantes',
      });
    });

    postulaciones.forEach((p) => {
      if (p.estado !== 'Presentado a empresa') return;
      const dias = diasDesde(p.updatedAt || p.fechaPostulacion);
      if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
      items.push({
        id: `post-${p.id}`,
        tipo: 'Candidato',
        titulo: p.candidatoNombre,
        detalle: `${p.vacanteTitulo} · ${p.empresaNombre} sin responder hace ${dias} días`,
        dias,
        href: '/tech-leap/candidatos',
      });
    });

    vinculaciones.forEach((v) => {
      if (v.estado !== 'Pendiente de documentos') return;
      const dias = diasDesde(v.updatedAt || v.createdAt);
      if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
      items.push({
        id: `vinc-${v.id}`,
        tipo: 'Vinculación',
        titulo: v.candidatoNombre,
        detalle: `${v.empresaNombre} · documentos pendientes hace ${dias} días`,
        dias,
        href: '/tech-leap/vinculaciones',
      });
    });

    return items.sort((a, b) => b.dias - a.dias).slice(0, ATENCION_MAX);
  }, [tareas, oportunidades, vacantes, postulaciones, vinculaciones]);

  // La colección de auditoría solo guarda `entidadId` (no el nombre desnormalizado) — se
  // resuelve aquí contra las listas ya cargadas para mostrar un título legible en el feed.
  const nombrePorEntidad = useMemo(() => {
    const map = new Map<string, string>();
    oportunidades.forEach((o) => map.set(o.id, o.nombre));
    vacantes.forEach((v) => map.set(v.id, v.titulo));
    candidatos.forEach((c) => map.set(c.id, c.nombreCompleto));
    return map;
  }, [oportunidades, vacantes, candidatos]);

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {/* El título "Tech Leap" ya no se repite aquí: lo muestra la barra superior (TopNavbar).
          Todo el layout está pensado para caber en una sola pantalla, sin scroll de página: el
          wrapper es h-full/overflow-hidden, "Acciones Rápidas" tiene alto fijo (shrink-0) y las
          3 columnas de abajo se reparten el resto (flex-1 min-h-0), cada una con su propio
          scroll interno si su contenido no cabe — mismo patrón que ya usan las columnas del
          tablero Kanban de Tareas. */}
      <h1 className="shrink-0 text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
        Bienvenido de nuevo{primerNombre ? <>, <span className="text-primary">{primerNombre}</span></> : ''}
      </h1>

      <Card className="shrink-0">
        <CardHeader className="p-3 pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" />
            Acciones Rápidas
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Button type="button" size="sm" onClick={() => setCrearOportunidadOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" /> Nueva Oportunidad
            </Button>
            <Button type="button" variant="outline" size="sm" className="bg-card" onClick={() => setCrearVacanteOpen(true)}>
              <Briefcase className="h-3.5 w-3.5 mr-1.5" /> Nueva Vacante
            </Button>
            <Button type="button" variant="outline" size="sm" className="bg-card" onClick={() => setCrearCandidatoOpen(true)}>
              <IdCard className="h-3.5 w-3.5 mr-1.5" /> Nuevo Candidato
            </Button>
            <Button type="button" variant="outline" size="sm" className="bg-card" onClick={() => setCrearTareaOpen(true)}>
              <ListChecks className="h-3.5 w-3.5 mr-1.5" /> Nueva Tarea
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid flex-1 min-h-0 grid-cols-1 gap-3 lg:grid-cols-3">
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <CardHeader className="shrink-0 p-3 pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-primary" />
              Requiere tu atención
            </CardTitle>
            <CardDescription className="text-[11px]">
              Tareas vencidas/por vencer y procesos sin movimiento hace {DIAS_SIN_MOVIMIENTO_TECH_LEAP}+ días.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 overflow-y-auto p-3 pt-0">
            {itemsAtencion.length === 0 ? (
              <EmptyState icon={<AlertTriangle />} title="Todo al día" description="No hay tareas vencidas ni procesos estancados por ahora." />
            ) : (
              <div className="flex flex-col gap-2">
                {itemsAtencion.map((item) => {
                  const Icon = ICONO_ATENCION[item.tipo];
                  const urgente = item.tipo === 'Tarea' && item.dias > 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.href)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs shadow-sm transition-colors hover:bg-accent',
                        urgente ? 'border-destructive/40 bg-destructive/5' : 'border-border bg-card',
                      )}
                    >
                      <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md', urgente ? 'bg-destructive/10 text-destructive' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400')}>
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground truncate">{item.titulo}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{item.detalle}</p>
                      </div>
                      <span className="shrink-0 rounded-full border border-border bg-muted px-2 py-0.5 text-[9px] font-bold uppercase text-muted-foreground">{item.tipo}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex min-h-0 flex-col overflow-hidden">
          <CardHeader className="shrink-0 flex flex-row items-start justify-between space-y-0 gap-2 p-3 pb-2">
            <div>
              <CardTitle className="text-sm flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-primary" />
                Mis tareas
              </CardTitle>
              <CardDescription className="text-[11px]">Pendientes o en progreso, de cualquier tipo.</CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" className="h-7 shrink-0 gap-1.5 text-xs" onClick={() => navigate('/tech-leap/tareas')}>
              Ver todas <ArrowRight className="h-3 w-3" />
            </Button>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 overflow-y-auto p-3 pt-0">
            {misTareasPendientes.length === 0 ? (
              <EmptyState icon={<ListChecks />} title="No tienes tareas pendientes" description="Crea una desde el apartado Tareas." action={{ label: 'Ir a Tareas', href: '/tech-leap/tareas', icon: <ArrowRight className="h-3.5 w-3.5" /> }} />
            ) : (
              <div className="flex flex-col gap-2">
                {misTareasPendientes.slice(0, 8).map((tarea) => {
                  const vencida = esTareaTechLeapVencida(tarea);
                  const estiloPrioridad = PRIORIDAD_TAREA_TECH_LEAP_STYLES[tarea.prioridad];
                  return (
                    <div key={tarea.id} className={cn('relative flex items-start gap-2 overflow-hidden rounded-lg border pl-3 pr-2.5 py-2 text-xs shadow-sm', vencida ? 'border-destructive/40 bg-destructive/5' : 'border-border bg-card')}>
                      <span className={cn('absolute inset-y-0 left-0 w-1', estiloPrioridad.bar)} aria-hidden="true" />
                      <button type="button" onClick={() => handleCompletarTarea(tarea.id)} className="mt-0.5 shrink-0" title="Marcar completada">
                        <Circle className="h-3.5 w-3.5 text-muted-foreground hover:text-emerald-600 transition-colors" />
                      </button>
                      <button type="button" onClick={() => navigate('/tech-leap/tareas')} className="min-w-0 flex-1 text-left">
                        <p className="font-medium text-foreground truncate">{tarea.titulo}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {tarea.entidadNombre ? `${tarea.entidadTipo} · ${tarea.entidadNombre} · ` : ''}Vence {fechaSoloDiaALocal(tarea.fechaVencimiento).toLocaleDateString('es-CO')}
                        </p>
                      </button>
                      {vencida && <span className="shrink-0 rounded-full border border-destructive/40 bg-destructive/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-destructive">Vencida</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex min-h-0 flex-col overflow-hidden">
          <CardHeader className="shrink-0 p-3 pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              Actividad reciente
            </CardTitle>
            <CardDescription className="text-[11px]">Últimos cambios en Oportunidades, Vacantes y Candidatos.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 overflow-y-auto p-3 pt-0">
            {actividadReciente.length === 0 ? (
              <EmptyState icon={<History />} title="Todavía no hay actividad" description="Los cambios que hagas en el módulo aparecerán aquí." />
            ) : (
              <div className="flex flex-col gap-2">
                {actividadReciente.map((evento) => (
                  <div key={evento.id} className="flex items-start gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-sm">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      {(() => { const Icon = ICONO_ATENCION[evento.entidadTipo]; return <Icon className="h-3.5 w-3.5" />; })()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground truncate">{nombrePorEntidad.get(evento.entidadId) || 'Registro eliminado'}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {evento.accion}{evento.campo ? `: ${evento.valorAnterior} → ${evento.valorNuevo}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{formatTiempoRelativo(evento.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <CrearOportunidadTechLeapDialog open={crearOportunidadOpen} onOpenChange={setCrearOportunidadOpen} />
      <VacanteDialog open={crearVacanteOpen} onOpenChange={setCrearVacanteOpen} />
      <CandidatoDialog open={crearCandidatoOpen} onOpenChange={setCrearCandidatoOpen} />
      <TareaDialog open={crearTareaOpen} onOpenChange={setCrearTareaOpen} />
    </div>
  );
}
