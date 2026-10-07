import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronRight, Clock, Receipt, ListChecks, AlertTriangle, History, Handshake, type LucideIcon } from 'lucide-react';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, fmtPct, pct, plural } from '@/components/shared/metricas/formatos';
import { EmptyState } from '@/components/shared/EmptyState';
import { EncabezadoDashboard } from '@/components/shared/dashboard/EncabezadoDashboard';
import { AccionesRapidas, type AccionRapida } from '@/components/shared/dashboard/AccionesRapidas';
import { PanelDashboard, EncabezadoGrupo } from '@/components/shared/dashboard/PanelDashboard';
import { useColumnasDashboard } from '@/components/shared/dashboard/useColumnasDashboard';
import { cn } from '@/lib/utils';
import { etiquetaDia } from '@/features/fullservice/data/dashboardFullServiceData';
import {
  OportunidadHubux,
  type NotaBitacoraHubux,
  ETAPAS_OPORTUNIDAD_HUBUX_FINALES,
  calcularMetricasHubux,
  formatMonedaCop,
} from '../data/oportunidadesHubuxData';
import { useOportunidadesHubux } from '../data/oportunidadesHubuxStore';
import { useEspaciosHubux } from '../data/espaciosHubuxStore';
import { useAgendamientosHubux } from '../data/agendamientosHubuxStore';
import { FRANJAS_HORA_HUBUX, calcularOcupacionEspacio, formatHora12h } from '../data/agendamientosHubuxData';
import { CrearOportunidadHubuxDialog } from '../components/CrearOportunidadHubuxDialog';
import { NuevoAgendamientoManualHubuxDialog } from '../components/NuevoAgendamientoManualHubuxDialog';

/** Umbral de "sin movimiento" para Hubux — más corto que el de Tech Leap (5 días, no semanas):
 * Paola revisa el módulo cada sábado (ver plan de desarrollo, §01), así que una oportunidad
 * activa que lleve más de una semana intacta ya es una señal real, no ruido. */
const DIAS_SIN_MOVIMIENTO_HUBUX = 5;
const ACTIVIDAD_MAX = 15;

type TipoAtencionHubux = 'Oportunidad' | 'Facturar' | 'Agendamiento';

interface ItemAtencionHubux {
  id: string;
  tipo: TipoAtencionHubux;
  titulo: string;
  detalle: string;
  /** Dato corto a la derecha de la fila (horario, valor o días sin movimiento). */
  meta: string;
  href: string;
  urgente?: boolean;
}

/** Orden y título de los grupos de "Requiere tu atención". */
const GRUPOS_ATENCION: { tipo: TipoAtencionHubux; titulo: string }[] = [
  { tipo: 'Agendamiento', titulo: 'Agendamientos sin confirmar' },
  { tipo: 'Facturar', titulo: 'Listas para facturar' },
  { tipo: 'Oportunidad', titulo: 'Sin movimiento' },
];

const ICONO_ATENCION: Record<TipoAtencionHubux, LucideIcon> = {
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

/** Hora del evento: relativa si es de la última hora, si no la hora del día (el día ya lo da
 * el encabezado del grupo). Igual que en el Dashboard de FullService. */
function horaEvento(fecha: Date): string {
  const minutos = Math.floor((Date.now() - fecha.getTime()) / 60000);
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  return fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
}

/**
 * Dashboard de Hubux — punto de entrada del módulo (§04 del plan de desarrollo). Mismo esquema que
 * el de FullService: encabezado común, acciones rápidas, la franja de KPIs estándar y dos columnas
 * ("Requiere tu atención" y "Actividad reciente") con "Mostrar todo" cuando su contenido no cabe.
 * No repite lo que ya hace Oportunidades (pipeline completo) ni Agendamiento (grilla del día).
 *
 * No existe (todavía) una colección `hubux_historial` general — "Actividad reciente" se arma
 * aplanando la `bitacora` que cada oportunidad ya trae (creación + notas manuales), en vez de
 * inventar un log agregado que no existe. Si Fase 2 del plan agrega ese historial general, esta
 * sección puede apuntar ahí sin cambiar el resto de la pantalla.
 */
export default function DashboardHubuxPage() {
  const navigate = useNavigate();
  const { gridRef, panel } = useColumnasDashboard();

  const oportunidades = useOportunidadesHubux();
  const espacios = useEspaciosHubux();
  const agendamientos = useAgendamientosHubux();
  const [crearOportunidadOpen, setCrearOportunidadOpen] = useState(false);
  const [agendamientoOpen, setAgendamientoOpen] = useState(false);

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
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio))
      .forEach((a) => {
        items.push({
          id: `agenda-${a.id}`,
          tipo: 'Agendamiento',
          titulo: a.cliente || espacioPorId.get(a.espacioId) || 'Espacio',
          detalle: `${espacioPorId.get(a.espacioId) || 'Espacio'} · falta confirmar`,
          meta: `${formatHora12h(a.horaInicio)} - ${formatHora12h(a.horaFin)}`,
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
          detalle: `${op.tipoEspacio} · lista para facturar`,
          meta: formatMonedaCop(op.valor),
          href: '/hubux/facturacion',
        });
      });

    [...oportunidadesStale]
      .sort((a, b) => diasDesde(b.updatedAt || b.createdAt) - diasDesde(a.updatedAt || a.createdAt))
      .forEach((op) => {
        items.push({
          id: `op-${op.id}`,
          tipo: 'Oportunidad',
          titulo: op.cliente,
          detalle: `${op.tipoEspacio} · ${op.etapa}`,
          meta: `${diasDesde(op.updatedAt || op.createdAt)} d`,
          href: '/hubux/oportunidades',
        });
      });

    return items;
  }, [agendamientos, oportunidades, oportunidadesStale, espacios, fechaHoy]);

  // Bitácora de las oportunidades (creación + notas), de la más nueva a la más vieja y por día.
  const actividadPorDia = useMemo(() => {
    const hoy = new Date();
    const grupos: { dia: string; notas: (NotaBitacoraHubux & { oportunidadCliente: string })[] }[] = [];
    oportunidades
      .flatMap((op: OportunidadHubux) => op.bitacora.map((nota) => ({ ...nota, oportunidadCliente: op.cliente })))
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
      .slice(0, ACTIVIDAD_MAX)
      .forEach((nota) => {
        const dia = etiquetaDia(new Date(nota.fecha), hoy);
        const ultimo = grupos[grupos.length - 1];
        if (ultimo?.dia === dia) ultimo.notas.push(nota);
        else grupos.push({ dia, notas: [nota] });
      });
    return grupos;
  }, [oportunidades]);
  const totalActividad = actividadPorDia.reduce((s, g) => s + g.notas.length, 0);

  const acciones: AccionRapida[] = [
    { id: 'oportunidad', etiqueta: 'Nueva Oportunidad', icon: Handshake, onClick: () => setCrearOportunidadOpen(true) },
    { id: 'agendamiento', etiqueta: 'Nuevo Agendamiento', icon: CalendarDays, onClick: () => setAgendamientoOpen(true) },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* El título "Dashboard" lo muestra la barra superior (TopNavbar). En escritorio las 2
          columnas llenan el resto de la pantalla y, si su contenido no cabe, muestran "Mostrar
          todo"; en móvil crecen con su contenido y solo hace scroll la página. */}
      <EncabezadoDashboard area="Hubux · Espacios del Ecosistema" />

      <AccionesRapidas acciones={acciones} />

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

      <div ref={gridRef} className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <PanelDashboard titulo="Requiere tu atención" total={itemsAtencion.length} {...panel('atencion')}>
          {itemsAtencion.length === 0 ? (
            <EmptyState icon={<AlertTriangle />} title="Todo al día" description="No hay agendamientos sin confirmar, cierres por facturar ni oportunidades detenidas." />
          ) : (
            GRUPOS_ATENCION.map(({ tipo, titulo }) => {
              const items = itemsAtencion.filter((i) => i.tipo === tipo);
              if (items.length === 0) return null;
              const Icon = ICONO_ATENCION[tipo];
              return (
                <div key={tipo}>
                  <EncabezadoGrupo titulo={titulo} cantidad={items.length} />
                  <ul>
                    {items.map((item) => (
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
                    ))}
                  </ul>
                </div>
              );
            })
          )}
        </PanelDashboard>

        <PanelDashboard titulo="Actividad reciente" total={totalActividad} {...panel('actividad')}>
          {actividadPorDia.length === 0 ? (
            <EmptyState icon={<History />} title="Todavía no hay actividad" description="Los cambios que hagas en Oportunidades aparecerán aquí." />
          ) : (
            actividadPorDia.map(({ dia, notas }) => (
              <div key={dia}>
                <EncabezadoGrupo titulo={dia} cantidad={notas.length} />
                <ol className="relative ml-[1.35rem] border-l border-border">
                  {notas.map((nota) => (
                    <li key={nota.id} className="relative">
                      <button
                        type="button"
                        onClick={() => navigate('/hubux/oportunidades')}
                        className="block w-full rounded-r-lg py-2 pl-5 pr-2.5 text-left transition-colors hover:bg-muted/40"
                      >
                        <span className="absolute -left-3 top-2 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-primary">
                          <ListChecks className="h-3 w-3" aria-hidden="true" />
                        </span>
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate text-[13px] font-medium text-foreground">{nota.oportunidadCliente}</span>
                          <time className="shrink-0 text-[11px] tabular-nums text-muted-foreground" dateTime={nota.fecha}>
                            {horaEvento(new Date(nota.fecha))}
                          </time>
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">{nota.comentario}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            ))
          )}
        </PanelDashboard>
      </div>

      <CrearOportunidadHubuxDialog open={crearOportunidadOpen} onOpenChange={setCrearOportunidadOpen} />
      <NuevoAgendamientoManualHubuxDialog
        open={agendamientoOpen}
        onOpenChange={setAgendamientoOpen}
        espacios={espacios}
        agendamientos={agendamientos}
        fechaInicial={fechaHoy}
      />
    </div>
  );
}
