import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, CalendarDays, Clock, Receipt, ListChecks, AlertTriangle, History, ArrowRight, Handshake, Zap } from 'lucide-react';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, fmtPct, pct, plural } from '@/components/shared/metricas/formatos';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import {
  OportunidadHubux,
  ETAPAS_OPORTUNIDAD_HUBUX_FINALES,
  calcularMetricasHubux,
  formatMonedaCop,
} from '../data/oportunidadesHubuxData';
import { useOportunidadesHubux } from '../data/oportunidadesHubuxStore';
import { useEspaciosHubux } from '../data/espaciosHubuxStore';
import { useAgendamientosHubux } from '../data/agendamientosHubuxStore';
import { FRANJAS_HORA_HUBUX, calcularOcupacionEspacio, formatHora12h } from '../data/agendamientosHubuxData';
import { CrearOportunidadHubuxDialog } from '../components/CrearOportunidadHubuxDialog';

/** Umbral de "sin movimiento" para Hubux — más corto que el de Tech Leap (5 días, no semanas):
 * Paola revisa el módulo cada sábado (ver plan de desarrollo, §01), así que una oportunidad
 * activa que lleve más de una semana intacta ya es una señal real, no ruido. */
const DIAS_SIN_MOVIMIENTO_HUBUX = 5;
const ATENCION_MAX = 8;
const ACTIVIDAD_MAX = 8;

type TipoAtencionHubux = 'Oportunidad' | 'Facturar' | 'Agendamiento';

interface ItemAtencionHubux {
  id: string;
  tipo: TipoAtencionHubux;
  titulo: string;
  detalle: string;
  href: string;
  urgente?: boolean;
}

const ICONO_ATENCION: Record<TipoAtencionHubux, typeof Handshake> = {
  Oportunidad: Handshake,
  Facturar: Receipt,
  Agendamiento: CalendarDays,
};

function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function diasDesde(fechaIso: string): number {
  return Math.floor((Date.now() - new Date(fechaIso).getTime()) / (24 * 60 * 60 * 1000));
}

function formatTiempoRelativo(fechaIso: string): string {
  const fecha = new Date(fechaIso);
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
 * Dashboard de Hubux — punto de entrada del módulo (§04 del plan de desarrollo). No repite lo
 * que ya hace Oportunidades (pipeline completo) ni Agendamiento (grilla del día): responde "qué
 * necesita mi atención hoy", con accesos rápidos de creación y el pulso de actividad reciente.
 *
 * No existe (todavía) una colección `hubux_historial` general — "Actividad reciente" se arma
 * aplanando la `bitacora` que cada oportunidad ya trae (creación + notas manuales), en vez de
 * inventar un log agregado que no existe. Si Fase 2 del plan agrega ese historial general, esta
 * sección puede apuntar ahí sin cambiar el resto de la pantalla.
 */
export default function DashboardHubuxPage() {
  const { currentUser } = useAuth();
  const { allowedUsers } = useData();
  const navigate = useNavigate();

  const primerNombre = useMemo(() => {
    const nombreCompleto =
      allowedUsers.find((u) => u.email === currentUser?.email)?.nombre ||
      currentUser?.displayName ||
      currentUser?.email?.split('@')[0] ||
      '';
    return nombreCompleto.trim().split(' ')[0];
  }, [allowedUsers, currentUser]);

  const oportunidades = useOportunidadesHubux();
  const espacios = useEspaciosHubux();
  const agendamientos = useAgendamientosHubux();
  const [crearOportunidadOpen, setCrearOportunidadOpen] = useState(false);

  const metricas = useMemo(() => calcularMetricasHubux(oportunidades), [oportunidades]);

  const fechaHoy = hoyISO();
  const espaciosActivos = useMemo(() => espacios.filter((e) => e.activo), [espacios]);

  const ocupacionHoy = useMemo(() => {
    if (espaciosActivos.length === 0 || FRANJAS_HORA_HUBUX.length === 0) return 0;
    const total = espaciosActivos.reduce((acc, e) => acc + calcularOcupacionEspacio(agendamientos, e.id, fechaHoy), 0);
    return Math.round(total / espaciosActivos.length);
  }, [espaciosActivos, agendamientos, fechaHoy]);

  const oportunidadesStale = useMemo(
    () =>
      oportunidades.filter(
        (op) => !ETAPAS_OPORTUNIDAD_HUBUX_FINALES.has(op.etapa) && op.etapa !== 'Cerrado' && diasDesde(op.updatedAt || op.createdAt) >= DIAS_SIN_MOVIMIENTO_HUBUX,
      ),
    [oportunidades],
  );

  const itemsAtencion = useMemo<ItemAtencionHubux[]>(() => {
    const items: ItemAtencionHubux[] = [];
    const espacioPorId = new Map(espacios.map((e) => [e.id, e.nombre]));

    agendamientos
      .filter((a) => a.fecha === fechaHoy && a.estado === 'Reservado')
      .forEach((a) => {
        items.push({
          id: `agenda-${a.id}`,
          tipo: 'Agendamiento',
          titulo: a.cliente || espacioPorId.get(a.espacioId) || 'Espacio',
          detalle: `${espacioPorId.get(a.espacioId) || 'Espacio'} · ${formatHora12h(a.horaInicio)}-${formatHora12h(a.horaFin)} · falta confirmar`,
          href: '/hubux/agendamiento',
          urgente: true,
        });
      });

    oportunidades
      .filter((op) => op.etapa === 'Cerrado')
      .forEach((op) => {
        items.push({
          id: `facturar-${op.id}`,
          tipo: 'Facturar',
          titulo: op.cliente,
          detalle: `${formatMonedaCop(op.valor)} · listo para facturar`,
          href: '/hubux/facturacion',
        });
      });

    oportunidadesStale
      .sort((a, b) => diasDesde(b.updatedAt || b.createdAt) - diasDesde(a.updatedAt || a.createdAt))
      .forEach((op) => {
        const dias = diasDesde(op.updatedAt || op.createdAt);
        items.push({
          id: `op-${op.id}`,
          tipo: 'Oportunidad',
          titulo: op.cliente,
          detalle: `${op.tipoEspacio} · sin movimiento hace ${dias} días (${op.etapa})`,
          href: '/hubux/oportunidades',
        });
      });

    return items.slice(0, ATENCION_MAX);
  }, [agendamientos, oportunidades, oportunidadesStale, espacios, fechaHoy]);

  const actividadReciente = useMemo(() => {
    return oportunidades
      .flatMap((op: OportunidadHubux) => op.bitacora.map((nota) => ({ ...nota, oportunidadCliente: op.cliente })))
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
      .slice(0, ACTIVIDAD_MAX);
  }, [oportunidades]);

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {/* El título "Dashboard" ya no se repite aquí: lo muestra la barra superior (TopNavbar). */}
      <h1 className="shrink-0 text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
        Buenos días{primerNombre ? <>, <span className="text-primary">{primerNombre}</span></> : ''}
      </h1>

      <KpiGrid>
        <KpiCard
          indice={0}
          icon={CalendarDays}
          label="Ocupación hoy"
          value={espaciosActivos.length > 0 ? ocupacionHoy : '—'}
          formato={fmtPct}
          progreso={espaciosActivos.length > 0 ? { porcentaje: ocupacionHoy, etiqueta: plural(espaciosActivos.length, 'espacio activo', 'espacios activos') } : undefined}
          contexto={espaciosActivos.length > 0 ? undefined : 'Sin espacios activos'}
        />
        <KpiCard
          indice={1}
          icon={Handshake}
          label="Oportunidades activas"
          value={metricas.cantidadActivas}
          contexto={`${fmtCOP(metricas.totalPipelineActivo)} en pipeline`}
        />
        <KpiCard
          indice={2}
          icon={Receipt}
          label="Por facturar"
          value={metricas.totalPorFacturar}
          formato={fmtCOP}
          contexto={
            metricas.porEtapa.Cerrado.cantidad > 0
              ? plural(metricas.porEtapa.Cerrado.cantidad, 'oportunidad cerrada', 'oportunidades cerradas')
              : 'Sin cierres pendientes de factura'
          }
        />
        <KpiCard
          indice={3}
          icon={Clock}
          label="Sin movimiento"
          value={oportunidadesStale.length}
          progreso={
            metricas.cantidadActivas > 0
              ? { porcentaje: pct(oportunidadesStale.length, metricas.cantidadActivas), etiqueta: `de ${plural(metricas.cantidadActivas, 'activa')}` }
              : undefined
          }
          contexto={metricas.cantidadActivas > 0 ? undefined : `Sin cambios hace ${DIAS_SIN_MOVIMIENTO_HUBUX}+ días`}
        />
      </KpiGrid>

      <Card className="shrink-0">
        <CardHeader className="p-3 pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" />
            Acciones Rápidas
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0">
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" size="sm" onClick={() => setCrearOportunidadOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" /> Nueva Oportunidad
            </Button>
            <Button type="button" variant="outline" size="sm" className="bg-card" onClick={() => navigate('/hubux/agendamiento')}>
              <CalendarDays className="h-3.5 w-3.5 mr-1.5" /> Nuevo Agendamiento
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid flex-1 min-h-0 grid-cols-1 gap-3 lg:grid-cols-2">
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <CardHeader className="shrink-0 p-3 pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-primary" />
              Requiere tu atención
            </CardTitle>
            <CardDescription className="text-[11px]">
              Agendamientos de hoy sin confirmar, oportunidades listas para facturar y sin movimiento hace {DIAS_SIN_MOVIMIENTO_HUBUX}+ días.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 overflow-y-auto p-3 pt-0">
            {itemsAtencion.length === 0 ? (
              <EmptyState icon={<AlertTriangle />} title="Todo al día" description="No hay nada urgente por ahora." />
            ) : (
              <div className="flex flex-col gap-2">
                {itemsAtencion.map((item) => {
                  const Icon = ICONO_ATENCION[item.tipo];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.href)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs shadow-sm transition-colors hover:bg-accent',
                        item.urgente ? 'border-sky-400/40 bg-sky-500/5' : 'border-border bg-card',
                      )}
                    >
                      <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md', item.urgente ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400')}>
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
                <History className="h-4 w-4 text-primary" />
                Actividad reciente
              </CardTitle>
              <CardDescription className="text-[11px]">Últimas notas y creaciones en Oportunidades.</CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" className="h-7 shrink-0 gap-1.5 text-xs" onClick={() => navigate('/hubux/oportunidades')}>
              Ver todas <ArrowRight className="h-3 w-3" />
            </Button>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 overflow-y-auto p-3 pt-0">
            {actividadReciente.length === 0 ? (
              <EmptyState icon={<History />} title="Todavía no hay actividad" description="Los cambios que hagas en Oportunidades aparecerán aquí." />
            ) : (
              <div className="flex flex-col gap-2">
                {actividadReciente.map((nota) => (
                  <div key={nota.id} className="flex items-start gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-sm">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <ListChecks className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground truncate">{nota.oportunidadCliente}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{nota.comentario}</p>
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{formatTiempoRelativo(nota.fecha)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <CrearOportunidadHubuxDialog open={crearOportunidadOpen} onOpenChange={setCrearOportunidadOpen} />
    </div>
  );
}
