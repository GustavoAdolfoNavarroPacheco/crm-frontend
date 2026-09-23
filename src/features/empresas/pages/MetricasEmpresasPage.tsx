import { useMemo, useState } from 'react';
import { Building2, Factory, Globe, Landmark, Percent, TrendingUp, Trophy, Users } from 'lucide-react';
import { useData } from '@/contexts/DataContext';
import { getLocationDisplayName } from '@/data/colombiaDivipola';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { MetricPanel, Destacado } from '@/components/shared/metricas/MetricPanel';
import { RankingBarras, type RankingItem } from '@/components/shared/metricas/RankingBarras';
import { FiltrosMetricas, FILTRO_TODOS } from '@/components/shared/metricas/FiltrosMetricas';
import { contarPor, fmtCOP, fmtPct, mediana, pct, plural } from '@/components/shared/metricas/formatos';

/** Tamaño por número de empleados — rangos de la Ley 905 de 2004 (Colombia). */
const TAMANOS: { etiqueta: string; hasta: number }[] = [
  { etiqueta: 'Micro (1–10)', hasta: 10 },
  { etiqueta: 'Pequeña (11–50)', hasta: 50 },
  { etiqueta: 'Mediana (51–200)', hasta: 200 },
  { etiqueta: 'Grande (más de 200)', hasta: Infinity },
];

export default function MetricasEmpresasPage() {
  const { empresas, proyectos, sectores, ciudades } = useData();
  const [sectorFilter, setSectorFilter] = useState<string>(FILTRO_TODOS);
  const [ciudadFilter, setCiudadFilter] = useState<string>(FILTRO_TODOS);

  const m = useMemo(() => {
    const filtradas = empresas.filter(
      (e) =>
        (sectorFilter === FILTRO_TODOS || e.sector === sectorFilter) &&
        (ciudadFilter === FILTRO_TODOS || e.ciudad === ciudadFilter),
    );
    const total = filtradas.length;
    const nombreSector = (id: string) => sectores.find((s) => s.id === id)?.nombre || 'Sin sector';

    const porCiudad = contarPor(filtradas, (e) => getLocationDisplayName(e.ciudad, e.departamento, ciudades, e.pais));
    const porSector = contarPor(filtradas, (e) => nombreSector(e.sector));

    const facturaciones = filtradas.map((e) => e.facturacionAnual || 0).filter((v) => v > 0);
    const facturacionTotal = facturaciones.reduce((a, v) => a + v, 0);
    const facturacionPromedio = facturaciones.length > 0 ? facturacionTotal / facturaciones.length : 0;

    const conUtilidad = filtradas.filter((e) => e.porcentajeTecnologia !== undefined && e.porcentajeTecnologia !== null);
    const utilidadPromedio =
      conUtilidad.length > 0 ? conUtilidad.reduce((a, e) => a + (e.porcentajeTecnologia || 0), 0) / conUtilidad.length : 0;

    const ids = new Set(filtradas.map((e) => e.id));
    const conProyectos = new Set(
      proyectos
        .filter((p) => {
          const estado = p.estado?.toLowerCase();
          return ids.has(p.empresaId) && estado !== 'archivado' && estado !== 'perdido';
        })
        .map((p) => p.empresaId),
    ).size;

    const topFacturacion: RankingItem[] = filtradas
      .filter((e) => (e.facturacionAnual || 0) > 0)
      .sort((a, b) => (b.facturacionAnual || 0) - (a.facturacionAnual || 0))
      .map((e) => ({ etiqueta: e.nombre || e.razonSocial, valor: e.facturacionAnual || 0 }));

    const conEmpleados = filtradas.filter((e) => (e.cantidadEmpleados || 0) > 0);
    const porTamano: RankingItem[] = TAMANOS.map((t, i) => ({
      etiqueta: t.etiqueta,
      valor: conEmpleados.filter((e) => {
        const n = e.cantidadEmpleados || 0;
        return n <= t.hasta && n > (i === 0 ? 0 : TAMANOS[i - 1].hasta);
      }).length,
    }));

    return {
      total,
      porCiudad,
      porSector,
      facturacionTotal,
      facturacionPromedio,
      facturacionMediana: mediana(facturaciones),
      conFacturacion: facturaciones.length,
      utilidadPromedio,
      conUtilidad: conUtilidad.length,
      conProyectos,
      topFacturacion,
      porTamano,
      conEmpleados: conEmpleados.length,
    };
  }, [empresas, proyectos, sectores, ciudades, sectorFilter, ciudadFilter]);

  const lider = (items: RankingItem[]) => [...items].sort((a, b) => b.valor - a.valor)[0];

  const ciudadLider = lider(m.porCiudad);
  const sectorLider = lider(m.porSector);
  const tamanoLider = lider(m.porTamano.filter((t) => t.valor > 0));
  const top5 = m.topFacturacion.slice(0, 5).reduce((a, i) => a + i.valor, 0);

  const sinDatos = m.total === 0;

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <FiltrosMetricas
        resumen={plural(m.total, 'empresa')}
        filtros={[
          {
            id: 'sector',
            label: 'Sector',
            valor: sectorFilter,
            todos: 'Todos los sectores',
            opciones: sectores.map((s) => ({ value: s.id, label: s.nombre })),
            onChange: setSectorFilter,
          },
          {
            id: 'ciudad',
            label: 'Ciudad',
            valor: ciudadFilter,
            todos: 'Todas las ciudades',
            opciones: ciudades.map((c) => ({ value: c.id, label: c.nombre })),
            onChange: setCiudadFilter,
          },
        ]}
      />

      <KpiGrid>
        <KpiCard
          indice={0}
          icon={Landmark}
          label="Empresas"
          value={m.total}
          contexto={`En ${plural(m.porCiudad.length, 'ciudad', 'ciudades')} · ${plural(m.porSector.length, 'sector', 'sectores')}`}
        />
        <KpiCard
          indice={1}
          icon={TrendingUp}
          label="Facturación anual promedio"
          value={m.facturacionPromedio}
          formato={fmtCOP}
          contexto={`Mediana ${fmtCOP(m.facturacionMediana)} · ${m.conFacturacion} con dato`}
        />
        <KpiCard
          indice={2}
          icon={Percent}
          label="Utilidad neta promedio"
          value={m.utilidadPromedio}
          formato={fmtPct}
          contexto={`Sobre ${plural(m.conUtilidad, 'empresa')} con dato`}
        />
        <KpiCard
          indice={3}
          icon={Building2}
          label="Con proyectos activos"
          value={m.conProyectos}
          progreso={{ porcentaje: pct(m.conProyectos, m.total), etiqueta: `${fmtPct(pct(m.conProyectos, m.total))} del total` }}
        />
      </KpiGrid>

      {sinDatos ? (
        <EmptyState
          icon={<Landmark />}
          title="No hay empresas con estos filtros"
          description="Quita o cambia los filtros para ver las métricas."
          className="min-h-[320px] rounded-xl"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <MetricPanel
            indice={0}
            icon={Globe}
            title="Por ciudad"
            description="Dónde están las empresas registradas"
            resumen={`${m.porCiudad.length} ciudades`}
            className="lg:col-span-7"
            hallazgo={
              ciudadLider && (
                <>
                  <Destacado>{ciudadLider.etiqueta}</Destacado> concentra el{' '}
                  <Destacado>{fmtPct(pct(ciudadLider.valor, m.total))}</Destacado> de las empresas.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={m.porCiudad} modo={modo} unidad="empresas" />}
          </MetricPanel>

          <MetricPanel
            indice={1}
            icon={Factory}
            title="Por sector"
            description="Segmentación por industria"
            resumen={`${m.porSector.length} sectores`}
            className="lg:col-span-5"
            hallazgo={
              sectorLider && (
                <>
                  <Destacado>{sectorLider.etiqueta}</Destacado> es el sector principal, con el{' '}
                  <Destacado>{fmtPct(pct(sectorLider.valor, m.total))}</Destacado>.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={m.porSector} modo={modo} unidad="empresas" />}
          </MetricPanel>

          <MetricPanel
            indice={2}
            icon={Trophy}
            title="Mayor facturación anual"
            description="Empresas con más ingresos estimados"
            resumen={fmtCOP(m.facturacionTotal)}
            className="lg:col-span-7"
            hallazgo={
              m.topFacturacion.length > 5 && (
                <>
                  Las <Destacado>5 primeras</Destacado> suman el{' '}
                  <Destacado>{fmtPct(pct(top5, m.facturacionTotal))}</Destacado> de la facturación total.
                </>
              )
            }
          >
            {(modo) => (
              <RankingBarras
                items={m.topFacturacion}
                modo={modo}
                total={m.facturacionTotal}
                formatoValor={(v) => fmtCOP(v)}
              />
            )}
          </MetricPanel>

          <MetricPanel
            indice={3}
            icon={Users}
            title="Por tamaño"
            description="Número de empleados (Ley 905 de 2004)"
            resumen={`${m.conEmpleados} con dato`}
            className="lg:col-span-5"
            hallazgo={
              tamanoLider && (
                <>
                  La mayoría son de tamaño <Destacado>{tamanoLider.etiqueta.split(' ')[0].toLowerCase()}</Destacado>:{' '}
                  <Destacado>{fmtPct(pct(tamanoLider.valor, m.conEmpleados))}</Destacado>.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={m.porTamano} modo={modo} ordenar={false} unidad="empresas" />}
          </MetricPanel>
        </div>
      )}
    </div>
  );
}
