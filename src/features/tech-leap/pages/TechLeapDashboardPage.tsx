import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Building2, ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import { ESTADOS_TECH_LEAP, ESTADO_TECH_LEAP_STYLES } from '@/types/techLeap';

/**
 * Primer apartado real de Tech Leap: por ahora solo agrupa las Empresas por su
 * `estadoTechLeap` (ver InfoEmpresaPage.tsx) — el resto de la especificación (Oportunidades,
 * Vacantes, Candidatos, Vinculaciones) se construye en los siguientes pasos, uno a la vez.
 */
export default function TechLeapDashboardPage() {
  const { empresas } = useData();
  const navigate = useNavigate();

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

      <EmptyState
        icon={<Briefcase />}
        title="Oportunidades, Vacantes, Candidatos y Vinculaciones — próximamente"
        description="Se están construyendo de forma incremental sobre este mismo apartado."
      />
    </div>
  );
}
