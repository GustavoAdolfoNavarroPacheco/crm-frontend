import { useMemo, useState } from 'react';
import { Building2, Factory, Globe, Landmark, Percent, TrendingUp, Trophy, Users } from 'lucide-react';
import { useData } from '@/contexts/DataContext';
import { getLocationDisplayName } from '@/data/colombiaDivipola';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { MetricPanel, Destacado } from '@/components/shared/metricas/MetricPanel';
import { RankingBarras, type RankingItem } from '@/components/shared/metricas/RankingBarras';
import { ColumnasSerie, type ColumnaItem } from '@/components/shared/metricas/ColumnasSerie';
import { FiltrosMetricas, FILTRO_TODOS, type SeleccionMetrica } from '@/components/shared/metricas/FiltrosMetricas';
import { fmtCOP, fmtPct, mediana, pct, plural } from '@/components/shared/metricas/formatos';

/** Tamaño por número de empleados — rangos de la Ley 905 de 2004 (Colombia). */
const TAMANOS: { etiqueta: string; rango: string; hasta: number }[] = [
  { etiqueta: 'Micro', rango: '1–10 empleados', hasta: 10 },
  { etiqueta: 'Pequeña', rango: '11–50 empleados', hasta: 50 },
  { etiqueta: 'Mediana', rango: '51–200 empleados', hasta: 200 },
  { etiqueta: 'Grande', rango: 'más de 200 empleados', hasta: Infinity },
];

/**
 * Cuenta elementos por categoría para el ranking, agrupando por nombre visible. El nombre es también el `id` de la
 * fila: una misma ciudad llega con representaciones distintas (código DANE, id del catálogo, texto libre), así que
 * el nombre que ve la persona es la única clave estable para elegirla y filtrar el resto de la página.
 */
function contarPorEtiqueta<T>(lista: T[], etiquetaDe: (e: T) => string): RankingItem[] {
  const conteo = new Map<string, number>();
  for (const e of lista) {
    const etiqueta = etiquetaDe(e);
    conteo.set(etiqueta, (conteo.get(etiqueta) ?? 0) + 1);
  }
  return [...conteo].map(([etiqueta, valor]) => ({ etiqueta, valor, id: etiqueta }));
}

export default function MetricasEmpresasPage() {
  const { empresas, proyectos, sectores, ciudades } = useData();
  const [sectorFilter, setSectorFilter] = useState<string>(FILTRO_TODOS);
  const [ciudadFilter, setCiudadFilter] = useState<string>(FILTRO_TODOS);
  // Elegidos con un clic en una barra de los rankings (por nombre visible, ver `contarPorEtiqueta`).
  const [ciudadElegida, setCiudadElegida] = useState<string>(FILTRO_TODOS);
  const [sectorElegido, setSectorElegido] = useState<string>(FILTRO_TODOS);

  const m = useMemo(() => {
    const nombreSector = (id: string) => sectores.find((s) => s.id === id)?.nombre || 'Sin sector';
    const nombreCiudad = (e: (typeof empresas)[number]) => getLocationDisplayName(e.ciudad, e.departamento, ciudades, e.pais);

    const pasaFiltros = (e: (typeof empresas)[number]) =>
      (sectorFilter === FILTRO_TODOS || e.sector === sectorFilter) && (ciudadFilter === FILTRO_TODOS || e.ciudad === ciudadFilter);
    const pasaCiudadElegida = (e: (typeof empresas)[number]) => ciudadElegida === FILTRO_TODOS || nombreCiudad(e) === ciudadElegida;
    const pasaSectorElegido = (e: (typeof empresas)[number]) => sectorElegido === FILTRO_TODOS || nombreSector(e.sector) === sectorElegido;

    const filtradas = empresas.filter((e) => pasaFiltros(e) && pasaCiudadElegida(e) && pasaSectorElegido(e));
    const total = filtradas.length;

    // Filtro cruzado: los rankings de ciudad y de sector no se recortan con su propia elección (siguen mostrando todas
    // las categorías, con la elegida resaltada); lo que cambia con la elección son los demás paneles y los KPIs.
    const baseCiudad = empresas.filter((e) => pasaFiltros(e) && pasaSectorElegido(e));
    const baseSector = empresas.filter((e) => pasaFiltros(e) && pasaCiudadElegida(e));
    const porCiudad = contarPorEtiqueta(baseCiudad, nombreCiudad);
    const porSector = contarPorEtiqueta(baseSector, (e) => nombreSector(e.sector));
    const ciudadesEnVista = new Set(filtradas.map(nombreCiudad)).size;
    const sectoresEnVista = new Set(filtradas.map((e) => nombreSector(e.sector))).size;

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
    const conteoTamano = TAMANOS.map((t, i) =>
      conEmpleados.filter((e) => {
        const n = e.cantidadEmpleados || 0;
        return n <= t.hasta && n > (i === 0 ? 0 : TAMANOS[i - 1].hasta);
      }).length,
    );
    const porTamano: ColumnaItem[] = TAMANOS.map((t, i) => ({
      etiqueta: t.etiqueta,
      valor: conteoTamano[i],
      detalle: `${fmtPct(pct(conteoTamano[i], conEmpleados.length))} · ${t.rango}`,
    }));

    return {
      total,
      totalCiudad: baseCiudad.length,
      totalSector: baseSector.length,
      ciudadesEnVista,
      sectoresEnVista,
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
  }, [empresas, proyectos, sectores, ciudades, sectorFilter, ciudadFilter, ciudadElegida, sectorElegido]);

  const lider = (items: { etiqueta: string; valor: number }[]) => [...items].sort((a, b) => b.valor - a.valor)[0];
  const alternar = (actual: string, setter: (v: string) => void) => (item: RankingItem) => {
    if (item.id) setter(actual === item.id ? FILTRO_TODOS : item.id);
  };

  const ciudadSeleccionada = ciudadElegida === FILTRO_TODOS ? undefined : m.porCiudad.find((c) => c.id === ciudadElegida);
  const sectorSeleccionado = sectorElegido === FILTRO_TODOS ? undefined : m.porSector.find((c) => c.id === sectorElegido);
  const seleccionados: SeleccionMetrica[] = [
    ...(ciudadElegida !== FILTRO_TODOS ? [{ id: 'ciudad-elegida', label: 'Ciudad', valor: ciudadElegida, onQuitar: () => setCiudadElegida(FILTRO_TODOS) }] : []),
    ...(sectorElegido !== FILTRO_TODOS ? [{ id: 'sector-elegido', label: 'Sector', valor: sectorElegido, onQuitar: () => setSectorElegido(FILTRO_TODOS) }] : []),
  ];
  const ciudadLider = lider(m.porCiudad);
  const sectorLider = lider(m.porSector);
  const tamanoLider = lider(m.porTamano.filter((t) => t.valor > 0));
  const top5 = m.topFacturacion.slice(0, 5).reduce((a, i) => a + i.valor, 0);

  const sinDatos = m.total === 0;

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <FiltrosMetricas
        resumen={plural(m.total, 'empresa')}
        seleccionados={seleccionados}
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
          contexto={`En ${plural(m.ciudadesEnVista, 'ciudad', 'ciudades')} · ${plural(m.sectoresEnVista, 'sector', 'sectores')}`}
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
              ciudadSeleccionada ? (
                <>
                  Filtrando por <Destacado>{ciudadSeleccionada.etiqueta}</Destacado>: {plural(ciudadSeleccionada.valor, 'empresa')}. Haz clic de nuevo para quitarlo.
                </>
              ) : (
                ciudadLider && (
                  <>
                    <Destacado>{ciudadLider.etiqueta}</Destacado> concentra el{' '}
                    <Destacado>{fmtPct(pct(ciudadLider.valor, m.totalCiudad))}</Destacado> de las empresas. Haz clic en una ciudad para filtrar.
                  </>
                )
              )
            }
          >
            {(modo) => (
              <RankingBarras
                items={m.porCiudad}
                modo={modo}
                unidad="empresas"
                seleccionadoId={ciudadElegida === FILTRO_TODOS ? undefined : ciudadElegida}
                onSeleccionar={alternar(ciudadElegida, setCiudadElegida)}
              />
            )}
          </MetricPanel>

          <MetricPanel
            indice={1}
            icon={Factory}
            title="Por sector"
            description="Segmentación por industria"
            resumen={`${m.porSector.length} sectores`}
            className="lg:col-span-5"
            hallazgo={
              sectorSeleccionado ? (
                <>
                  Filtrando por <Destacado>{sectorSeleccionado.etiqueta}</Destacado>: {plural(sectorSeleccionado.valor, 'empresa')}. Haz clic de nuevo para quitarlo.
                </>
              ) : (
                sectorLider && (
                  <>
                    <Destacado>{sectorLider.etiqueta}</Destacado> es el sector principal, con el{' '}
                    <Destacado>{fmtPct(pct(sectorLider.valor, m.totalSector))}</Destacado>. Haz clic en un sector para filtrar.
                  </>
                )
              )
            }
          >
            {(modo) => (
              <RankingBarras
                items={m.porSector}
                modo={modo}
                unidad="empresas"
                seleccionadoId={sectorElegido === FILTRO_TODOS ? undefined : sectorElegido}
                onSeleccionar={alternar(sectorElegido, setSectorElegido)}
              />
            )}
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
                maxFilas={6}
                concentracion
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
            {(modo) => <ColumnasSerie items={m.porTamano} modo={modo} alto="h-[236px]" />}
          </MetricPanel>
        </div>
      )}
    </div>
  );
}
