import { useState, type ReactNode } from 'react';
import { Check, ClipboardList, Clock, Radar, Users, Wallet } from 'lucide-react';
import { GraficaBarrasH, GraficaColumnas } from '@/components/shared/metricas/GraficasMetrica';
import { PanelLateralMetrica } from '@/components/shared/metricas/PanelLateralMetrica';
import { PestanasMetrica } from '@/components/shared/metricas/PestanasMetrica';
import { TablaMetrica } from '@/components/shared/metricas/TablaMetrica';
import { fmtCOP, fmtDias, fmtPct, pct, plural } from '@/components/shared/metricas/formatos';
import type { calcularFacturacionTechLeap } from '../../data/reportesFacturacionTechLeap';
import type { PendienteFuncion, ResultadoCanal, ResultadoResponsable } from '../../data/reportesTechLeapCalculos';

/** Los tres paneles que se abren desde la derecha en Reportes (el desglose pesado vive aquí para
 * que el tablero principal quede limpio). Reciben todo ya calculado: no leen datos por su cuenta. */

interface PropsBase {
  open: boolean;
  onOpenChange: (abierto: boolean) => void;
  hallazgo: ReactNode;
}

// ---------- Tiempos de ciclo ----------
export interface TiempoCiclo {
  etiqueta: string;
  valor: number | null;
  muestra: number;
  unidad: string;
}

export function PanelTiemposCiclo({ tiempos, ...base }: PropsBase & { tiempos: TiempoCiclo[] }) {
  return (
    <PanelLateralMetrica {...base} icon={Clock} title="Tiempos de ciclo" description="Promedios en días calendario, sobre los procesos con historial">
      <div className="flex flex-col gap-5">
        <GraficaBarrasH
          datos={tiempos.map((t) => ({ etiqueta: t.etiqueta, valor: t.valor ?? 0 }))}
          modo="panel"
          nombreValor="Días promedio"
          formatoValor={fmtDias}
          anchoEtiqueta={150}
          altoFila={48}
        />
        <dl className="flex flex-col divide-y divide-border/60">
          {tiempos.map((t) => (
            <div key={t.etiqueta} className="flex items-baseline justify-between gap-3 py-3 first:pt-0">
              <dt className="min-w-0">
                <p className="truncate text-xs text-foreground">{t.etiqueta}</p>
                <p className="text-xs text-muted-foreground">
                  {t.muestra > 0 ? `Promedio de ${plural(t.muestra, t.unidad, t.unidad === 'postulación' ? 'postulaciones' : `${t.unidad}s`)}` : 'Sin datos suficientes'}
                </p>
              </dt>
              <dd className="shrink-0 text-xl font-semibold tabular-nums text-foreground">{t.valor !== null ? fmtDias(t.valor) : '—'}</dd>
            </div>
          ))}
        </dl>
      </div>
    </PanelLateralMetrica>
  );
}

// ---------- Facturación y clientes ----------
export function PanelFacturacionClientes({
  facturacion, puedeVerValores, ...base
}: PropsBase & { facturacion: ReturnType<typeof calcularFacturacionTechLeap>; puedeVerValores: boolean }) {
  const filas = [
    { etiqueta: 'Por cobrar', detalle: plural(facturacion.facturasPorCobrar, 'factura'), valor: puedeVerValores ? fmtCOP(facturacion.valorPorCobrar) : '•••' },
    { etiqueta: 'Ingresos del período', detalle: 'Recaudos registrados', valor: puedeVerValores ? fmtCOP(facturacion.ingresosPeriodo) : '•••' },
    { etiqueta: 'Clientes activos', detalle: 'Activo o con vinculación en curso', valor: String(facturacion.clientesActivos) },
    { etiqueta: 'Empresas recurrentes', detalle: `De ${plural(facturacion.empresasConVinculacion, 'empresa')} con vinculaciones`, valor: String(facturacion.empresasRecurrentes) },
  ];
  return (
    <PanelLateralMetrica
      {...base}
      icon={Wallet}
      title="Facturación y clientes"
      description={puedeVerValores ? 'Por cobrar es el saldo actual; los ingresos son lo recaudado en el período' : 'Tu función no ve montos: se muestran solo cantidades'}
    >
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-2 gap-3">
          {filas.map((fila) => (
            <div key={fila.etiqueta} className="rounded-lg border border-border bg-muted/30 px-3 py-3">
              <dt className="text-xs text-muted-foreground">{fila.etiqueta}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{fila.valor}</dd>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{fila.detalle}</p>
            </div>
          ))}
        </dl>
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Ingresos por modalidad</p>
          {puedeVerValores ? (
            <GraficaColumnas
              datos={facturacion.ingresosPorModalidad.map((m) => ({ etiqueta: m.modalidad, valor: m.valor }))}
              modo="panel"
              nombreValor="Ingresos"
              formatoValor={fmtCOP}
              altura={220}
            />
          ) : (
            <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">Los montos están ocultos para tu función.</p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">Solo Staffing factura directamente; las otras modalidades aparecen en cero.</p>
        </div>
      </div>
    </PanelLateralMetrica>
  );
}

// ---------- Desglose del equipo ----------
type PestanaDesglose = 'responsable' | 'canal' | 'pendientes';

interface PanelEquipoProps extends PropsBase {
  porResponsable: ResultadoResponsable[];
  porCanal: ResultadoCanal[];
  pendientes: PendienteFuncion[];
  totalPendientes: number;
  puedeVerValores: boolean;
  nombreResponsable: (correo: string) => string;
}

export function PanelDesgloseEquipo({ porResponsable, porCanal, pendientes, totalPendientes, puedeVerValores, nombreResponsable, ...base }: PanelEquipoProps) {
  const [pestana, setPestana] = useState<PestanaDesglose>('responsable');
  return (
    <PanelLateralMetrica
      {...base}
      icon={Users}
      title="Desglose del equipo"
      description="Por responsable y canal respetan los filtros; Pendientes muestra lo que hay ahora mismo"
    >
      <PestanasMetrica<PestanaDesglose>
        activa={pestana}
        onChange={setPestana}
        pestanas={[
          { clave: 'responsable', etiqueta: 'Por responsable', icon: Users },
          { clave: 'canal', etiqueta: 'Por canal', icon: Radar },
          { clave: 'pendientes', etiqueta: 'Pendientes', icon: ClipboardList, contador: totalPendientes },
        ]}
      >
        {pestana === 'responsable' && (
          <div className="flex flex-col gap-4">
            {porResponsable.length > 0 && (
              <GraficaBarrasH
                datos={porResponsable.slice(0, 8).map((r) => ({ etiqueta: nombreResponsable(r.responsable), valor: r.total, valor2: r.ganadas }))}
                modo="panel"
                nombreValor="Oportunidades"
                nombreValor2="Ganadas"
                anchoEtiqueta={120}
              />
            )}
            <TablaMetrica
              filas={porResponsable}
              clave={(r) => r.responsable}
              vacio="No hay oportunidades con los filtros actuales."
              columnas={[
                { titulo: 'Responsable', celda: (r) => <span className="font-medium">{nombreResponsable(r.responsable)}</span> },
                { titulo: 'Total', alinear: 'derecha', celda: (r) => r.total },
                { titulo: 'Ganadas', alinear: 'derecha', celda: (r) => r.ganadas },
                { titulo: 'Perdidas', alinear: 'derecha', celda: (r) => r.perdidas, secundaria: true },
                ...(puedeVerValores ? [{ titulo: 'Valor ganado', alinear: 'derecha' as const, celda: (r: ResultadoResponsable) => fmtCOP(r.valorGanado) }] : []),
              ]}
            />
          </div>
        )}
        {pestana === 'canal' && (
          <div className="flex flex-col gap-4">
            {porCanal.length > 0 && (
              <GraficaBarrasH
                datos={porCanal.slice(0, 8).map((c) => ({ etiqueta: c.canal, valor: c.total, valor2: c.ganadas }))}
                modo="panel"
                nombreValor="Oportunidades"
                nombreValor2="Ganadas"
                anchoEtiqueta={120}
              />
            )}
            <TablaMetrica
              filas={porCanal}
              clave={(c) => c.canal}
              vacio="No hay oportunidades con los filtros actuales."
              columnas={[
                { titulo: 'Canal', celda: (c) => <span className="font-medium">{c.canal}</span> },
                { titulo: 'Oportunidades', alinear: 'derecha', celda: (c) => c.total },
                { titulo: 'Ganadas', alinear: 'derecha', celda: (c) => c.ganadas },
                { titulo: 'Tasa', alinear: 'derecha', celda: (c) => fmtPct(pct(c.ganadas, c.total)) },
              ]}
            />
          </div>
        )}
        {pestana === 'pendientes' && (
          <div className="flex flex-col gap-4">
            <GraficaBarrasH
              datos={pendientes.map((p) => ({ etiqueta: p.funcion, valor: p.pendientes }))}
              modo="panel"
              nombreValor="Pendientes"
              anchoEtiqueta={140}
            />
            <TablaMetrica
              filas={pendientes}
              clave={(p) => p.funcion}
              vacio="Sin funciones configuradas."
              columnas={[
                { titulo: 'Función', celda: (p) => <span className="font-medium">{p.funcion}</span> },
                { titulo: 'Qué falta', celda: (p) => <span className="text-muted-foreground">{p.detalle}</span>, secundaria: true },
                {
                  titulo: 'Pendientes',
                  alinear: 'derecha',
                  celda: (p) =>
                    p.pendientes > 0 ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                        {p.pendientes}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Al día
                      </span>
                    ),
                },
              ]}
            />
          </div>
        )}
      </PestanasMetrica>
    </PanelLateralMetrica>
  );
}
