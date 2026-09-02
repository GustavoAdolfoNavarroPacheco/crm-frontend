import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Building2, ArrowRight, UserCheck } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import { ESTADOS_TECH_LEAP, ESTADO_TECH_LEAP_STYLES } from '@/types/techLeap';
import { ESTADOS_VINCULACION, ESTADO_VINCULACION_STYLES } from '../data/vinculacionesData';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';

/**
 * Apartado de Tech Leap construido de forma incremental, uno a la vez: Empresas por
 * `estadoTechLeap` (ver InfoEmpresaPage.tsx), Vinculaciones por estado. El resto de la
 * especificación (Oportunidades/Vacantes/Candidatos ya tienen sus propias páginas; falta
 * Reportes/KPIs) se sigue sumando en los siguientes pasos.
 */
export default function TechLeapDashboardPage() {
  const { empresas } = useData();
  const vinculaciones = useVinculacionesTechLeap();
  const navigate = useNavigate();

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
