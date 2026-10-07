import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Building2, CalendarClock, ChevronRight, FileText, FileWarning, FolderKanban, History, Receipt, Wallet, type LucideIcon,
} from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { EncabezadoDashboard } from '@/components/shared/dashboard/EncabezadoDashboard';
import { AccionesRapidas, type AccionRapida } from '@/components/shared/dashboard/AccionesRapidas';
import { PanelDashboard, EncabezadoGrupo } from '@/components/shared/dashboard/PanelDashboard';
import { useColumnasDashboard } from '@/components/shared/dashboard/useColumnasDashboard';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, plural } from '@/components/shared/metricas/formatos';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import { ProyectoDialog } from '@/features/proyectos/components/ProyectoDialog';
import { FacturaDialog } from '@/features/finanzas/components/FacturaDialog';
import { RecaudoDialog } from '@/features/finanzas/components/RecaudoDialog';
import { EmpresaDialog } from '@/features/empresas/components/EmpresaDialog';
import {
  GRUPOS_ATENCION_FULLSERVICE, actividadRecienteFullService, construirAtencionFullService, etiquetaDia, resumirMesFullService,
  type AvanceMeta, type EventoActividadFullService,
} from '../data/dashboardFullServiceData';

const ACTIVIDAD_MAX = 15;

const ICONO_ATENCION: Record<'Reunión' | 'Factura', LucideIcon> = { Reunión: CalendarClock, Factura: FileText };
const ICONO_ACTIVIDAD: Record<EventoActividadFullService['tipo'], LucideIcon> = { Proyecto: FolderKanban, Factura: Receipt, Recaudo: Wallet };

const nombreMes = new Intl.DateTimeFormat('es-CO', { month: 'long' });

/** Hora del evento: relativa si es de la última hora, si no la hora del día (el día ya lo da
 * el encabezado del grupo). */
function horaEvento(fecha: Date): string {
  const minutos = Math.floor((Date.now() - fecha.getTime()) / 60000);
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  return fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
}

/** Props de KpiCard para el avance frente a la meta del mes: barra con "N % de $meta", o un
 * texto si el mes no tiene meta definida. */
function avanceKpi(avance: AvanceMeta) {
  return avance.meta !== null && avance.porcentaje !== null
    ? { progreso: { porcentaje: avance.porcentaje, etiqueta: `${avance.porcentaje}\u00a0% de ${fmtCOP(avance.meta)}` } }
    : { contexto: 'Sin meta definida para este mes' };
}

/**
 * Dashboard de FullService: encabezado común, acciones rápidas, la franja de KPIs estándar (cómo
 * va el mes frente a las metas de facturación y recaudo, proyectos activos y cartera vencida) y
 * dos columnas: reuniones próximas y cartera por atender, y lo último que se registró
 * (proyectos, facturas y recaudos).
 */
export default function DashboardFullServicePage() {
  const navigate = useNavigate();
  const { isCotizador } = useAuth();
  const { empresas, facturas, recaudos, proyectos, metas } = useData();
  const { gridRef, panel } = useColumnasDashboard();

  const [proyectoOpen, setProyectoOpen] = useState(false);
  const [facturaOpen, setFacturaOpen] = useState(false);
  const [recaudoOpen, setRecaudoOpen] = useState(false);
  const [empresaOpen, setEmpresaOpen] = useState(false);

  // El rol Cotizador no maneja Cartera (ver fullServiceOwnItems en AppSidebar): solo reuniones.
  const atencion = useMemo(
    () =>
      construirAtencionFullService({ empresas, facturas, recaudos, hoy: new Date() })
        .filter((i) => !isCotizador || i.grupo === 'Reuniones'),
    [empresas, facturas, recaudos, isCotizador],
  );
  const resumen = useMemo(
    () => resumirMesFullService({ facturas, recaudos, metas, proyectos, hoy: new Date() }),
    [facturas, recaudos, metas, proyectos],
  );
  const actividadPorDia = useMemo(() => {
    const hoy = new Date();
    const grupos: { dia: string; eventos: EventoActividadFullService[] }[] = [];
    actividadRecienteFullService({ proyectos, facturas, recaudos }, ACTIVIDAD_MAX).forEach((evento) => {
      const dia = etiquetaDia(evento.fecha, hoy);
      const ultimo = grupos[grupos.length - 1];
      if (ultimo?.dia === dia) ultimo.eventos.push(evento);
      else grupos.push({ dia, eventos: [evento] });
    });
    return grupos;
  }, [proyectos, facturas, recaudos]);
  const totalActividad = actividadPorDia.reduce((s, g) => s + g.eventos.length, 0);

  // Sin recaudos para el rol Cotizador (no maneja Cartera).
  const acciones: AccionRapida[] = [
    { id: 'proyecto', etiqueta: 'Nuevo Proyecto', icon: FolderKanban, onClick: () => setProyectoOpen(true) },
    { id: 'factura', etiqueta: 'Nueva Factura', icon: Receipt, onClick: () => setFacturaOpen(true) },
    ...(isCotizador ? [] : [{ id: 'recaudo', etiqueta: 'Registrar Recaudo', icon: Wallet, onClick: () => setRecaudoOpen(true) }]),
    { id: 'empresa', etiqueta: 'Nueva Empresa', icon: Building2, onClick: () => setEmpresaOpen(true) },
  ];

  const mes = nombreMes.format(new Date());

  return (
    <div className="flex flex-col gap-4">
      {/* El título "Dashboard" lo muestra la barra superior (TopNavbar). En escritorio las 2
          columnas llenan el resto de la pantalla y, si su contenido no cabe, muestran "Mostrar
          todo"; en móvil crecen con su contenido y solo hace scroll la página. */}
      <EncabezadoDashboard area="FullService" />

      <AccionesRapidas acciones={acciones} />

      <KpiGrid>
        <KpiCard indice={0} icon={Receipt} label={`Facturado en ${mes}`} value={resumen.facturacion.valor} formato={fmtCOP} {...avanceKpi(resumen.facturacion)} />
        {!isCotizador && (
          <KpiCard indice={1} icon={Wallet} label={`Recaudado en ${mes}`} value={resumen.recaudo.valor} formato={fmtCOP} {...avanceKpi(resumen.recaudo)} />
        )}
        <KpiCard
          indice={2}
          icon={FolderKanban}
          label="Proyectos activos"
          value={resumen.proyectosActivos}
          contexto={`${resumen.porEtapa.START} en etapa comercial · ${resumen.porEtapa.DEVELOP} en ejecución`}
        />
        {!isCotizador && (
          <KpiCard
            indice={3}
            icon={FileWarning}
            label="Cartera vencida"
            value={resumen.carteraVencida.saldo}
            formato={fmtCOP}
            contexto={
              resumen.carteraVencida.facturas > 0
                ? plural(resumen.carteraVencida.facturas, 'factura vencida', 'facturas vencidas')
                : 'Sin facturas vencidas'
            }
          />
        )}
      </KpiGrid>

      <div ref={gridRef} className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <PanelDashboard titulo="Requiere tu atención" total={atencion.length} {...panel('atencion')}>
          {atencion.length === 0 ? (
            <EmptyState icon={<AlertTriangle />} title="Todo al día" description="No hay reuniones próximas ni facturas vencidas o por vencer." />
          ) : (
            GRUPOS_ATENCION_FULLSERVICE.map((grupo) => {
              const items = atencion.filter((i) => i.grupo === grupo);
              if (items.length === 0) return null;
              return (
                <div key={grupo}>
                  <EncabezadoGrupo titulo={grupo} cantidad={items.length} />
                  <ul>
                    {items.map((item) => {
                      const Icon = ICONO_ATENCION[item.tipo];
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => navigate(item.href)}
                            className="group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', item.urgente ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}>
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-medium text-foreground">{item.titulo}</span>
                              <span className="block truncate text-xs text-muted-foreground">{item.detalle}</span>
                            </span>
                            <span className={cn('shrink-0 text-xs tabular-nums', item.urgente ? 'font-medium text-destructive' : 'text-muted-foreground')}>{item.meta}</span>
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

        <PanelDashboard titulo="Actividad reciente" total={totalActividad} {...panel('actividad')}>
          {actividadPorDia.length === 0 ? (
            <EmptyState icon={<History />} title="Todavía no hay actividad" description="Los proyectos, facturas y recaudos que registres aparecerán aquí." />
          ) : (
            actividadPorDia.map(({ dia, eventos }) => (
              <div key={dia}>
                <EncabezadoGrupo titulo={dia} cantidad={eventos.length} />
                <ol className="relative ml-[1.35rem] border-l border-border">
                  {eventos.map((evento) => {
                    const Icon = ICONO_ACTIVIDAD[evento.tipo];
                    return (
                      <li key={evento.id} className="relative">
                        <button
                          type="button"
                          onClick={() => navigate(evento.href)}
                          className="block w-full rounded-r-lg py-2 pl-5 pr-2.5 text-left transition-colors hover:bg-muted/40"
                        >
                          <span className="absolute -left-3 top-2 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-primary">
                            <Icon className="h-3 w-3" aria-hidden="true" />
                          </span>
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="min-w-0 truncate text-[13px] font-medium text-foreground">{evento.titulo}</span>
                            <time className="shrink-0 text-[11px] tabular-nums text-muted-foreground" dateTime={evento.fecha.toISOString()}>
                              {horaEvento(evento.fecha)}
                            </time>
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">{evento.detalle}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))
          )}
        </PanelDashboard>
      </div>

      <ProyectoDialog open={proyectoOpen} onClose={() => setProyectoOpen(false)} proyecto={null} />
      <FacturaDialog open={facturaOpen} onClose={() => setFacturaOpen(false)} factura={null} />
      {!isCotizador && <RecaudoDialog open={recaudoOpen} onClose={() => setRecaudoOpen(false)} recaudo={null} />}
      <EmpresaDialog open={empresaOpen} onClose={() => setEmpresaOpen(false)} empresa={null} />
    </div>
  );
}
