import { useMemo, useState } from 'react';
import { Building2, CheckCircle2, FolderKanban, Layers, ListChecks, Target, Trophy, Wallet } from 'lucide-react';
import { useData } from '@/contexts/DataContext';
import { ESTADOS_PROYECTO_ORDENADOS, getEstadoProyectoConfig } from '@/features/proyectos/data/estadosProyecto';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { MetricPanel, Destacado } from '@/components/shared/metricas/MetricPanel';
import { RankingBarras, type RankingItem } from '@/components/shared/metricas/RankingBarras';
import { FiltrosMetricas, FILTRO_TODOS } from '@/components/shared/metricas/FiltrosMetricas';
import { fmtCOP, fmtPct, pct, plural } from '@/components/shared/metricas/formatos';
import type { FaseProyecto, Proyecto } from '@/types';

/** Fases en su orden operativo real (START → DEVELOP), no alfabético ni por cantidad. */
const FASES: { valor: FaseProyecto; etiqueta: string }[] = [
  { valor: 'trazabilidad', etiqueta: 'Trazabilidad' },
  { valor: 'identificacion', etiqueta: 'Identificación' },
  { valor: 'alcances', etiqueta: 'Alcances' },
  { valor: 'propuesta', etiqueta: 'Propuesta' },
  { valor: 'proyeccion', etiqueta: 'Proyección' },
  { valor: 'cotizacion', etiqueta: 'Cotización' },
  { valor: 'cierre', etiqueta: 'Cierre' },
  { valor: 'kickoff', etiqueta: 'Kick Off' },
  { valor: 'factura1', etiqueta: 'Factura 1' },
  { valor: 'entrega1', etiqueta: 'Entrega 1' },
  { valor: 'factura2', etiqueta: 'Factura 2' },
  { valor: 'entrega2', etiqueta: 'Entrega 2' },
  { valor: 'factura3', etiqueta: 'Factura 3' },
  { valor: 'entrega3', etiqueta: 'Entrega 3' },
];

const ESTADOS_EXCLUIDOS_POR_DEFECTO = ['archivado', 'perdido', 'perdida', 'cancelado', 'cancelada'];

/** Valor de referencia de un proyecto: el final si ya existe, si no el aproximado. */
const valorProyecto = (p: Proyecto) => (p.valorFinal > 0 ? p.valorFinal : p.valorAproximado || 0);

export default function MetricasProyectosPage() {
  const { proyectos, empresas } = useData();
  const [etapaFilter, setEtapaFilter] = useState<string>(FILTRO_TODOS);
  const [estadoFilter, setEstadoFilter] = useState<string>(FILTRO_TODOS);

  const m = useMemo(() => {
    const filtrados = proyectos.filter((p) => {
      const estado = p.estado?.toLowerCase() || '';
      const matchEtapa = etapaFilter === FILTRO_TODOS || p.etapaActual === etapaFilter;
      const matchEstado =
        estadoFilter === FILTRO_TODOS
          ? !ESTADOS_EXCLUIDOS_POR_DEFECTO.some((x) => estado.includes(x))
          : estado === estadoFilter.toLowerCase();
      return matchEtapa && matchEstado;
    });

    const total = filtrados.length;
    const cerrados = filtrados.filter((p) => p.estado === 'cerrado').length;
    const valorTotal = filtrados.reduce((a, p) => a + valorProyecto(p), 0);
    const start = filtrados.filter((p) => p.etapaActual === 'START').length;

    const porFase: RankingItem[] = FASES.map((f) => ({
      etiqueta: f.etiqueta,
      valor: filtrados.filter((p) => p.faseActual === f.valor).length,
    })).filter((f) => f.valor > 0);
    const sinFase = filtrados.filter((p) => !FASES.some((f) => f.valor === p.faseActual)).length;
    if (sinFase > 0) porFase.push({ etiqueta: 'Sin fase', valor: sinFase });

    const conteoEstado = new Map<string, number>();
    filtrados.forEach((p) => {
      const cfg = getEstadoProyectoConfig(p.estado);
      conteoEstado.set(cfg.value, (conteoEstado.get(cfg.value) ?? 0) + 1);
    });
    const ordenEstado = (v: string) => {
      const i = ESTADOS_PROYECTO_ORDENADOS.findIndex((e) => e.value === v);
      return i === -1 ? Infinity : i;
    };
    const porEstado: RankingItem[] = [...conteoEstado]
      .sort(([a], [b]) => ordenEstado(a) - ordenEstado(b))
      .map(([valor, n]) => ({ etiqueta: getEstadoProyectoConfig(valor).shortLabel, valor: n }));

    const nombreEmpresa = new Map(empresas.map((e) => [e.id, e.nombre || e.razonSocial]));
    const topValor: RankingItem[] = filtrados
      .filter((p) => valorProyecto(p) > 0)
      .sort((a, b) => valorProyecto(b) - valorProyecto(a))
      .map((p) => ({ etiqueta: p.nombre, valor: valorProyecto(p), detalle: nombreEmpresa.get(p.empresaId) }));

    const valorEmpresa = new Map<string, number>();
    filtrados.forEach((p) => {
      const nombre = nombreEmpresa.get(p.empresaId) || 'Sin empresa';
      valorEmpresa.set(nombre, (valorEmpresa.get(nombre) ?? 0) + valorProyecto(p));
    });
    const porEmpresa: RankingItem[] = [...valorEmpresa].filter(([, v]) => v > 0).map(([etiqueta, valor]) => ({ etiqueta, valor }));

    return { total, cerrados, valorTotal, start, develop: total - start, porFase, porEstado, topValor, porEmpresa };
  }, [proyectos, empresas, etapaFilter, estadoFilter]);

  const efectividad = pct(m.cerrados, m.total);
  const lider = (items: RankingItem[]) => [...items].sort((a, b) => b.valor - a.valor)[0];
  const faseLider = lider(m.porFase);
  const estadoLider = lider(m.porEstado);
  const empresaLider = lider(m.porEmpresa);
  const top3 = m.topValor.slice(0, 3).reduce((a, i) => a + i.valor, 0);

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <FiltrosMetricas
        resumen={plural(m.total, 'proyecto')}
        filtros={[
          {
            id: 'estado',
            label: 'Estado',
            valor: estadoFilter,
            todos: 'En curso (sin archivados ni perdidos)',
            opciones: [
              ...ESTADOS_PROYECTO_ORDENADOS.map((e) => ({ value: e.value, label: e.shortLabel })),
              { value: 'archivado', label: 'Archivado' },
            ],
            onChange: setEstadoFilter,
          },
          {
            id: 'etapa',
            label: 'Etapa',
            valor: etapaFilter,
            todos: 'Todas las etapas',
            opciones: [
              { value: 'START', label: 'START' },
              { value: 'DEVELOP', label: 'DEVELOP' },
            ],
            onChange: setEtapaFilter,
          },
        ]}
      />

      <KpiGrid>
        <KpiCard indice={0} icon={FolderKanban} label="Proyectos" value={m.total} contexto={`${m.start} en START · ${m.develop} en DEVELOP`} />
        <KpiCard indice={1} icon={CheckCircle2} label="Cerrados" value={m.cerrados} contexto="Objetivo comercial cumplido" />
        <KpiCard
          indice={2}
          icon={Target}
          label="Efectividad comercial"
          value={efectividad}
          formato={fmtPct}
          progreso={{ porcentaje: efectividad, etiqueta: `${m.cerrados} de ${m.total}` }}
        />
        <KpiCard
          indice={3}
          icon={Wallet}
          label="Valor en pipeline"
          value={m.valorTotal}
          formato={fmtCOP}
          contexto={m.total > 0 ? `Promedio ${fmtCOP(m.valorTotal / m.total)} por proyecto` : 'Sin proyectos'}
        />
      </KpiGrid>

      {m.total === 0 ? (
        <EmptyState
          icon={<FolderKanban />}
          title="No hay proyectos con estos filtros"
          description="Quita o cambia los filtros para ver las métricas."
          className="min-h-[320px] rounded-xl"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <MetricPanel
            indice={0}
            icon={Layers}
            title="Por fase"
            description="Dónde está cada proyecto en el flujo START → DEVELOP"
            resumen={`${m.porFase.length} fases`}
            className="lg:col-span-7"
            hallazgo={
              faseLider && (
                <>
                  <Destacado>{faseLider.etiqueta}</Destacado> es la fase con más proyectos:{' '}
                  <Destacado>{fmtPct(pct(faseLider.valor, m.total))}</Destacado> del portafolio.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={m.porFase} modo={modo} ordenar={false} maxFilas={m.porFase.length} unidad="proyectos" />}
          </MetricPanel>

          <MetricPanel
            indice={1}
            icon={ListChecks}
            title="Por estado"
            description="Estado comercial en orden de avance"
            resumen={`${m.porEstado.length} estados`}
            className="lg:col-span-5"
            hallazgo={
              estadoLider && (
                <>
                  <Destacado>{fmtPct(pct(estadoLider.valor, m.total))}</Destacado> de los proyectos está en{' '}
                  <Destacado>{estadoLider.etiqueta.toLowerCase()}</Destacado>.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={m.porEstado} modo={modo} ordenar={false} maxFilas={m.porEstado.length} unidad="proyectos" />}
          </MetricPanel>

          <MetricPanel
            indice={2}
            icon={Trophy}
            title="Proyectos de mayor valor"
            description="Valor final, o aproximado si aún no hay final"
            resumen={fmtCOP(m.valorTotal)}
            className="lg:col-span-7"
            vacio={m.topValor.length === 0 ? { titulo: 'Sin valores registrados', descripcion: 'Ningún proyecto filtrado tiene valor final ni aproximado.' } : undefined}
            hallazgo={
              m.topValor.length > 3 && (
                <>
                  Los <Destacado>3 primeros</Destacado> suman el <Destacado>{fmtPct(pct(top3, m.valorTotal))}</Destacado> del valor del
                  pipeline.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={m.topValor} modo={modo} total={m.valorTotal} formatoValor={fmtCOP} />}
          </MetricPanel>

          <MetricPanel
            indice={3}
            icon={Building2}
            title="Valor por empresa"
            description="Concentración del pipeline por cliente"
            resumen={`${m.porEmpresa.length} empresas`}
            className="lg:col-span-5"
            vacio={m.porEmpresa.length === 0 ? { titulo: 'Sin valores registrados' } : undefined}
            hallazgo={
              empresaLider && (
                <>
                  <Destacado>{empresaLider.etiqueta}</Destacado> concentra el{' '}
                  <Destacado>{fmtPct(pct(empresaLider.valor, m.valorTotal))}</Destacado> del valor.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={m.porEmpresa} modo={modo} total={m.valorTotal} formatoValor={fmtCOP} />}
          </MetricPanel>
        </div>
      )}
    </div>
  );
}

