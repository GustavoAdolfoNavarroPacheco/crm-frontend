import { useNavigate } from 'react-router-dom';
import { Briefcase, Handshake, UserSearch, UserCheck, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useOportunidadesTechLeap } from '@/features/tech-leap/data/oportunidadesStore';
import { useVacantesTechLeap } from '@/features/tech-leap/data/vacantesStore';
import { useVinculacionesTechLeap } from '@/features/tech-leap/data/vinculacionesStore';
import { ETAPA_TECH_LEAP_COLOR, ETAPA_TECH_LEAP_COLOR_FALLBACK } from '@/features/tech-leap/data/oportunidadesData';
import { ESTADO_VACANTE_STYLES } from '@/features/tech-leap/data/vacantesData';
import { ESTADO_VINCULACION_STYLES } from '@/features/tech-leap/data/vinculacionesData';

interface EmpresaEmpleabilidadSectionProps {
  empresaId: string;
}

/** Sección "Empleabilidad" de la ficha de Empresa (§5.2 de la especificación funcional del
 * módulo Tech Leap) — mismo patrón que EmpresaClientesSection.tsx: muestra las oportunidades,
 * vacantes y vinculaciones asociadas a ESTA empresa, sin duplicar el listado general de cada
 * apartado. Los listados de Tech Leap todavía no soportan abrir un ítem específico por URL
 * (ver la misma limitación ya documentada en VinculacionesTechLeapPage/TechLeapDashboardPage),
 * así que cada fila navega al listado general en vez de abrir directamente el diálogo. */
export function EmpresaEmpleabilidadSection({ empresaId }: EmpresaEmpleabilidadSectionProps) {
  const navigate = useNavigate();
  const oportunidades = useOportunidadesTechLeap().filter((o) => o.empresaId === empresaId);
  const vacantes = useVacantesTechLeap().filter((v) => v.empresaId === empresaId);
  const vinculaciones = useVinculacionesTechLeap().filter((v) => v.empresaId === empresaId);

  return (
    <Card className="md:col-span-2 xl:col-span-4 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500 delay-300 fill-mode-both">
      <CardHeader className="shrink-0 flex flex-row items-start justify-between space-y-0 gap-2 pb-3">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-primary" />
            Empleabilidad (Tech Leap)
          </CardTitle>
          <CardDescription>
            {oportunidades.length} oportunidad{oportunidades.length !== 1 ? 'es' : ''} · {vacantes.length} vacante{vacantes.length !== 1 ? 's' : ''} · {vinculaciones.length} vinculación{vinculaciones.length !== 1 ? 'es' : ''}
          </CardDescription>
        </div>
        <Button type="button" variant="outline" size="sm" className="h-7 shrink-0 gap-1.5 text-xs" onClick={() => navigate('/tech-leap')}>
          Ir a Tech Leap <ArrowRight className="h-3 w-3" />
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="flex flex-col gap-1.5">
            <button type="button" onClick={() => navigate('/tech-leap/oportunidades')} className="flex items-center gap-1.5 font-semibold text-foreground hover:text-primary transition-colors">
              <Handshake className="h-3.5 w-3.5 text-primary" /> Oportunidades
            </button>
            {oportunidades.length === 0 ? (
              <p className="italic text-muted-foreground">Sin oportunidades registradas.</p>
            ) : (
              oportunidades.map((op) => {
                const estilo = ETAPA_TECH_LEAP_COLOR[op.etapa] ?? ETAPA_TECH_LEAP_COLOR_FALLBACK;
                return (
                  <button
                    type="button"
                    key={op.id}
                    onClick={() => navigate('/tech-leap/oportunidades')}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-card p-2 text-left transition-colors hover:bg-muted/30"
                  >
                    <span className="truncate font-medium text-foreground">{op.nombre}</span>
                    <span className={cn('shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold', estilo.badge)}>{op.etapa}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <button type="button" onClick={() => navigate('/tech-leap/vacantes')} className="flex items-center gap-1.5 font-semibold text-foreground hover:text-primary transition-colors">
              <UserSearch className="h-3.5 w-3.5 text-primary" /> Vacantes
            </button>
            {vacantes.length === 0 ? (
              <p className="italic text-muted-foreground">Sin vacantes registradas.</p>
            ) : (
              vacantes.map((v) => {
                const estilo = ESTADO_VACANTE_STYLES[v.estado];
                return (
                  <button
                    type="button"
                    key={v.id}
                    onClick={() => navigate('/tech-leap/vacantes')}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-card p-2 text-left transition-colors hover:bg-muted/30"
                  >
                    <span className="truncate font-medium text-foreground">{v.titulo}</span>
                    <span className={cn('shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold', estilo.badge)}>{v.estado}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <button type="button" onClick={() => navigate('/tech-leap/vinculaciones')} className="flex items-center gap-1.5 font-semibold text-foreground hover:text-primary transition-colors">
              <UserCheck className="h-3.5 w-3.5 text-primary" /> Vinculaciones
            </button>
            {vinculaciones.length === 0 ? (
              <p className="italic text-muted-foreground">Sin vinculaciones registradas.</p>
            ) : (
              vinculaciones.map((v) => {
                const estilo = ESTADO_VINCULACION_STYLES[v.estado];
                return (
                  <button
                    type="button"
                    key={v.id}
                    onClick={() => navigate('/tech-leap/vinculaciones')}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-card p-2 text-left transition-colors hover:bg-muted/30"
                  >
                    <span className="truncate font-medium text-foreground">{v.candidatoNombre}</span>
                    <span className={cn('shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold', estilo.badge)}>{v.estado}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
