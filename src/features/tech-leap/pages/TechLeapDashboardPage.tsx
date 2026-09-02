import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Building2, ArrowRight, UserCheck, ListChecks, Circle } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { ESTADOS_TECH_LEAP, ESTADO_TECH_LEAP_STYLES } from '@/types/techLeap';
import { ESTADOS_VINCULACION, ESTADO_VINCULACION_STYLES } from '../data/vinculacionesData';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';
import { EntidadActividadTechLeap, esTareaVencida } from '../data/actividadesData';
import { useTareasTechLeap, actualizarEstadoTareaTechLeap } from '../data/actividadesStore';

/** A qué ruta navegar desde "Mis tareas" según la entidad de origen — Empresa tiene ficha
 * propia con id en la URL; el resto de entidades de Tech Leap todavía se editan por diálogo
 * desde su listado (no tienen una ruta con id propia), así que se navega al listado. */
function rutaEntidadActividad(entidadTipo: EntidadActividadTechLeap, entidadId: string): string {
  switch (entidadTipo) {
    case 'Empresa': return `/empresas/${entidadId}`;
    case 'Oportunidad': return '/tech-leap/oportunidades';
    case 'Vacante': return '/tech-leap/vacantes';
    case 'Candidato': return '/tech-leap/candidatos';
    case 'Vinculacion': return '/tech-leap/vinculaciones';
  }
}

/**
 * Apartado de Tech Leap construido de forma incremental, uno a la vez: Empresas por
 * `estadoTechLeap` (ver InfoEmpresaPage.tsx), Vinculaciones por estado, panel "Mis tareas". El
 * resto de la especificación (Oportunidades/Vacantes/Candidatos ya tienen sus propias páginas;
 * falta Reportes/KPIs) se sigue sumando en los siguientes pasos.
 */
export default function TechLeapDashboardPage() {
  const { empresas } = useData();
  const { currentUser } = useAuth();
  const vinculaciones = useVinculacionesTechLeap();
  const tareas = useTareasTechLeap();
  const navigate = useNavigate();

  const misTareasPendientes = useMemo(() => {
    return tareas
      .filter((t) => t.responsable === currentUser?.email && t.estado === 'Pendiente')
      .sort((a, b) => new Date(a.fechaVencimiento || 0).getTime() - new Date(b.fechaVencimiento || 0).getTime());
  }, [tareas, currentUser]);

  const handleCompletarTarea = async (id: string) => {
    try {
      await actualizarEstadoTareaTechLeap(id, 'Completada');
    } catch (err) {
      console.error('Error al completar la tarea:', err);
    }
  };

  const conteoPorEstadoVinculacion = useMemo(() => {
    const map = new Map<string, number>();
    ESTADOS_VINCULACION.forEach((e) => map.set(e, 0));
    vinculaciones.forEach((v) => map.set(v.estado, (map.get(v.estado) ?? 0) + 1));
    return map;
  }, [vinculaciones]);

  const conteoPorEstado = useMemo(() => {
    const map = new Map<string, number>();
    ESTADOS_TECH_LEAP.forEach((e) => map.set(e, 0));
    empresas.forEach((e) => {
      if (e.estadoTechLeap) map.set(e.estadoTechLeap, (map.get(e.estadoTechLeap) ?? 0) + 1);
    });
    return map;
  }, [empresas]);

  const totalConEstado = Array.from(conteoPorEstado.values()).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={Briefcase}
        title="Tech Leap"
        description="Empleabilidad — conectamos empresas con talento tecnológico."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-primary" />
            Mis tareas
          </CardTitle>
          <CardDescription>Tareas pendientes asignadas a ti, de cualquier empresa, oportunidad, vacante, candidato o vinculación.</CardDescription>
        </CardHeader>
        <CardContent>
          {misTareasPendientes.length === 0 ? (
            <EmptyState icon={<ListChecks />} title="No tienes tareas pendientes" description="Las tareas se crean desde la sección de Actividades y Tareas de cada ficha." />
          ) : (
            <div className="flex flex-col gap-2 max-h-[280px] overflow-y-auto pr-1">
              {misTareasPendientes.map((tarea) => {
                const vencida = esTareaVencida(tarea);
                return (
                  <div key={tarea.id} className={cn('flex items-start gap-2 rounded-lg border p-2.5 text-xs shadow-sm', vencida ? 'border-destructive/40 bg-destructive/5' : 'border-border bg-card')}>
                    <button type="button" onClick={() => handleCompletarTarea(tarea.id)} className="mt-0.5 shrink-0" title="Marcar completada">
                      <Circle className="h-3.5 w-3.5 text-muted-foreground hover:text-emerald-600 transition-colors" />
                    </button>
                    <button type="button" onClick={() => navigate(rutaEntidadActividad(tarea.entidadTipo, tarea.entidadId))} className="min-w-0 flex-1 text-left">
                      <p className="font-medium text-foreground truncate">{tarea.comentario}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {tarea.entidadTipo} · {tarea.entidadNombre}
                        {tarea.fechaVencimiento && <> · Vence {new Date(tarea.fechaVencimiento).toLocaleDateString()}</>}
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            Empresas por estado
          </CardTitle>
          <CardDescription>
            Se edita desde la ficha de cada empresa (badge "Tech Leap" junto al título).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {totalConEstado === 0 ? (
            <EmptyState
              icon={<Building2 />}
              title="Ninguna empresa tiene estado Tech Leap todavía"
              description='Ve a Empresas, abre una ficha y asigna un estado en el badge "Tech Leap" del encabezado.'
              action={{ label: 'Ir a Empresas', href: '/empresas', icon: <ArrowRight className="h-3.5 w-3.5" /> }}
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {ESTADOS_TECH_LEAP.map((estado) => (
                <button
                  key={estado}
                  type="button"
                  onClick={() => navigate('/empresas')}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors hover:bg-accent',
                    ESTADO_TECH_LEAP_STYLES[estado].badge,
                  )}
                >
                  <span className="text-2xl font-bold">{conteoPorEstado.get(estado) ?? 0}</span>
                  <span className="text-xs font-semibold uppercase tracking-wide">{estado}</span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-primary" />
            Vinculaciones por estado
          </CardTitle>
          <CardDescription>Formalización final: empresa, vacante y candidato ganador.</CardDescription>
        </CardHeader>
        <CardContent>
          {vinculaciones.length === 0 ? (
            <EmptyState
              icon={<UserCheck />}
              title="Todavía no hay procesos de vinculación"
              description='Se inician desde una Postulación en estado "Seleccionado".'
              action={{ label: 'Ir a Vinculaciones', href: '/tech-leap/vinculaciones', icon: <ArrowRight className="h-3.5 w-3.5" /> }}
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {ESTADOS_VINCULACION.map((estado) => (
                <button
                  key={estado}
                  type="button"
                  onClick={() => navigate('/tech-leap/vinculaciones')}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors hover:bg-accent',
                    ESTADO_VINCULACION_STYLES[estado].badge,
                  )}
                >
                  <span className="text-2xl font-bold">{conteoPorEstadoVinculacion.get(estado) ?? 0}</span>
                  <span className="text-xs font-semibold uppercase tracking-wide">{estado}</span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <EmptyState
        icon={<Briefcase />}
        title="Reportes e Indicadores (KPIs) — próximamente"
        description="Se está construyendo de forma incremental sobre este mismo apartado."
      />
    </div>
  );
}
