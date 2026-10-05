import { useMemo, useState } from 'react';
import { BarChart3, Building2, CalendarRange, DollarSign, Flag, Receipt, Target, TrendingUp } from 'lucide-react';
import { useData } from '@/contexts/DataContext';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { MetricPanel, Destacado } from '@/components/shared/metricas/MetricPanel';
import { RankingBarras, type RankingItem } from '@/components/shared/metricas/RankingBarras';
import { ColumnasSerie } from '@/components/shared/metricas/ColumnasSerie';
import { GraficaTendencia, type PuntoTendencia } from '@/components/shared/metricas/GraficaTendencia';
import { FiltrosMetricas, FILTRO_TODOS } from '@/components/shared/metricas/FiltrosMetricas';
import { fmtCOP, fmtPct, pct, plural, variacion } from '@/components/shared/metricas/formatos';

interface FacturaMetrica {
  fecha: Date;
  valor: number;
  empresaId?: string;
}

const formatoMes = new Intl.DateTimeFormat('es-CO', { month: 'short' });
const formatoMesAnio = new Intl.DateTimeFormat('es-CO', { month: 'short', year: '2-digit' });
const formatoMesLargo = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' });

const claveMes = (anio: number, mes: number) => `${anio}-${String(mes + 1).padStart(2, '0')}`;

export default function MetricasCarteraPage() {
  const { facturas, proyectos, metas, empresas } = useData();
  const anioActual = new Date().getFullYear();
  const [empresaFilter, setEmpresaFilter] = useState<string>(FILTRO_TODOS);
  const [anioFilter, setAnioFilter] = useState<string>(String(anioActual));

  // Facturas de proyectos + módulo de facturación, sin duplicar por número de factura (las del
  // proyecto tienen prioridad, igual que antes del rediseño).
  const todas = useMemo(() => {
    const mapa = new Map<string, FacturaMetrica>();
    proyectos.forEach((p) =>
      (p.facturas || []).forEach((f) => {
        if (!f.numeroFactura) return;
        mapa.set(String(f.numeroFactura).trim().toLowerCase(), { fecha: new Date(f.fecha), valor: f.valor, empresaId: p.empresaId });
      }),
    );
    facturas.forEach((f) => {
      if (!f.numeroFactura) return;
      const clave = String(f.numeroFactura).trim().toLowerCase();
      if (!mapa.has(clave)) mapa.set(clave, { fecha: new Date(f.fecha), valor: f.valorTotal, empresaId: f.empresaId });
    });
    return [...mapa.values()].filter((f) => !Number.isNaN(f.fecha.getTime()));
  }, [facturas, proyectos]);

  const aniosDisponibles = useMemo(() => {
    const anios = new Set<number>([anioActual]);
    todas.forEach((f) => anios.add(f.fecha.getFullYear()));
    return [...anios].sort((a, b) => b - a);
  }, [todas, anioActual]);

  const m = useMemo(() => {
    const deEmpresa = todas.filter((f) => empresaFilter === FILTRO_TODOS || f.empresaId === empresaFilter);
    const anio = anioFilter === FILTRO_TODOS ? null : Number(anioFilter);
    const filtradas = anio === null ? deEmpresa : deEmpresa.filter((f) => f.fecha.getFullYear() === anio);
    const total = filtradas.reduce((a, f) => a + f.valor, 0);

    // Las metas son globales del área: contra una sola empresa no significan nada, así que solo
    // se muestran sin filtro de empresa.
    const usarMetas = empresaFilter === FILTRO_TODOS;
    const metaMes = new Map<string, number>();
    if (usarMetas) {
      metas
        .filter((mt) => mt.tipo === 'facturacion')
        .forEach((mt) => metaMes.set(claveMes(Number(mt.anio), Number(mt.mes)), mt.valor));
    }

    // Serie mensual: con año elegido, sus 12 meses (hasta el mes actual si es el año en curso,
    // o más allá si ya hay meta definida); sin año, solo los meses con facturación.
    const porMes = new Map<string, number>();
    filtradas.forEach((f) => {
      const k = claveMes(f.fecha.getFullYear(), f.fecha.getMonth());
      porMes.set(k, (porMes.get(k) ?? 0) + f.valor);
    });
    let serie: (PuntoTendencia & { clave: string })[];
    if (anio !== null) {
      const hoy = new Date();
      serie = Array.from({ length: 12 }, (_, mes) => {
        const clave = claveMes(anio, mes);
        return { clave, etiqueta: formatoMes.format(new Date(anio, mes, 1)), valor: porMes.get(clave) ?? 0, meta: metaMes.get(clave) };
      }).filter((p, mes) => anio < hoy.getFullYear() || mes <= hoy.getMonth() || p.meta !== undefined);
    } else {
      serie = [...porMes.keys()].sort().map((clave) => {
        const [y, mm] = clave.split('-').map(Number);
        return { clave, etiqueta: formatoMesAnio.format(new Date(y, mm - 1, 1)), valor: porMes.get(clave) ?? 0, meta: metaMes.get(clave) };
      });
    }

    // Mismo corte del año anterior (YTD si es el año en curso) para la variación del total.
    let anterior: number | null = null;
    if (anio !== null) {
      const hoy = new Date();
      const corte = anio === hoy.getFullYear() ? new Date(anio - 1, hoy.getMonth(), hoy.getDate(), 23, 59, 59) : new Date(anio - 1, 11, 31, 23, 59, 59);
      anterior = deEmpresa.filter((f) => f.fecha.getFullYear() === anio - 1 && f.fecha <= corte).reduce((a, f) => a + f.valor, 0);
    }

    const porAnioMapa = new Map<number, number>();
    deEmpresa.forEach((f) => porAnioMapa.set(f.fecha.getFullYear(), (porAnioMapa.get(f.fecha.getFullYear()) ?? 0) + f.valor));
    const porAnio = [...porAnioMapa].sort(([a], [b]) => a - b).map(([y, valor]) => ({ etiqueta: String(y), valor }));

    const porTrimestre = [0, 1, 2, 3].map((q) => ({
      etiqueta: `T${q + 1}`,
      valor: filtradas.filter((f) => Math.floor(f.fecha.getMonth() / 3) === q).reduce((a, f) => a + f.valor, 0),
    }));

    const nombreEmpresa = new Map(empresas.map((e) => [e.id, e.nombre || e.razonSocial]));
    const valorEmpresa = new Map<string, { valor: number; n: number }>();
    filtradas.forEach((f) => {
      const nombre = (f.empresaId && nombreEmpresa.get(f.empresaId)) || 'Sin empresa';
      const actual = valorEmpresa.get(nombre) ?? { valor: 0, n: 0 };
      valorEmpresa.set(nombre, { valor: actual.valor + f.valor, n: actual.n + 1 });
    });
    const porEmpresa: RankingItem[] = [...valorEmpresa].map(([etiqueta, v]) => ({ etiqueta, valor: v.valor, detalle: plural(v.n, 'factura') }));

    const metaAnual = anio !== null ? serie.reduce((a, p) => a + (p.meta ?? 0), 0) : 0;
    const hoy = new Date();
    const claveHoy = claveMes(hoy.getFullYear(), hoy.getMonth());
    const mesActual = anio === null || anio === hoy.getFullYear()
      ? { facturado: porMes.get(claveHoy) ?? 0, meta: metaMes.get(claveHoy) }
      : null;

    return {
      total,
      cantidad: filtradas.length,
      anio,
      anterior,
      usarMetas,
      serie,
      porAnio,
      porTrimestre,
      porEmpresa,
      metaAnual,
      mesActual,
      mesesConMeta: serie.filter((p) => p.meta).length,
      mesesCumplidos: serie.filter((p) => p.meta && p.valor >= p.meta).length,
    };
  }, [todas, metas, empresas, empresaFilter, anioFilter]);

  const cumplimientoMes = m.mesActual?.meta ? pct(m.mesActual.facturado, m.mesActual.meta) : null;
  const cumplimientoAnual = m.metaAnual > 0 ? pct(m.total, m.metaAnual) : null;
  const mejorMes = [...m.serie].sort((a, b) => b.valor - a.valor)[0];
  const empresaLider = [...m.porEmpresa].sort((a, b) => b.valor - a.valor)[0];
  const etiquetaAnioPrevio = m.anio !== null ? String(m.anio - 1) : null;
  const anioPrevio = m.porAnio.length > 1 && etiquetaAnioPrevio ? m.porAnio.find((a) => a.etiqueta === etiquetaAnioPrevio) : undefined;
  const trimestreLider = [...m.porTrimestre].sort((a, b) => b.valor - a.valor)[0];
  const etiquetaPeriodo = m.anio !== null ? String(m.anio) : 'histórico';

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <FiltrosMetricas
        resumen={plural(m.cantidad, 'factura')}
        filtros={[
          {
            id: 'anio',
            label: 'Año',
            valor: anioFilter,
            todos: 'Todos los años',
            opciones: aniosDisponibles.map((a) => ({ value: String(a), label: String(a) })),
            onChange: setAnioFilter,
          },
          {
            id: 'empresa',
            label: 'Empresa',
            valor: empresaFilter,
            todos: 'Todas las empresas',
            opciones: [...empresas]
              .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
              .map((e) => ({ value: e.id, label: e.nombre || e.razonSocial })),
            onChange: setEmpresaFilter,
          },
        ]}
      />

      <KpiGrid>
        <KpiCard
          indice={0}
          icon={DollarSign}
          label={`Facturado ${etiquetaPeriodo}`}
          value={m.total}
          formato={fmtCOP}
          tendencia={m.serie.length > 1 ? m.serie.map((p) => p.valor) : undefined}
          variacion={
            m.anio !== null && m.anterior !== null
              ? { porcentaje: variacion(m.total, m.anterior), referencia: `vs mismo corte de ${m.anio - 1}` }
              : undefined
          }
          contexto={m.anio === null ? 'Todas las facturas registradas' : undefined}
        />
        {cumplimientoMes !== null && m.mesActual?.meta ? (
          <KpiCard
            indice={1}
            icon={Target}
            label="Cumplimiento del mes"
            value={cumplimientoMes}
            formato={fmtPct}
            progreso={{ porcentaje: cumplimientoMes, etiqueta: formatoMesLargo.format(new Date()) }}
            contexto={`${fmtCOP(m.mesActual.facturado)} de ${fmtCOP(m.mesActual.meta)}`}
          />
        ) : (
          <KpiCard
            indice={1}
            icon={Target}
            label="Cumplimiento del mes"
            value="—"
            contexto={
              !m.usarMetas
                ? 'Las metas son globales: quita el filtro de empresa'
                : m.mesActual
                  ? `Sin meta definida para ${formatoMesLargo.format(new Date())}`
                  : `Solo aplica al año en curso`
            }
          />
        )}
        <KpiCard
          indice={2}
          icon={Flag}
          label="Cumplimiento meta anual"
          value={cumplimientoAnual ?? '—'}
          formato={fmtPct}
          progreso={cumplimientoAnual !== null ? { porcentaje: cumplimientoAnual, etiqueta: `Meta ${fmtCOP(m.metaAnual)}` } : undefined}
          contexto={
            cumplimientoAnual !== null
              ? `${m.mesesCumplidos} de ${m.mesesConMeta} meses con meta cumplida`
              : !m.usarMetas
                ? 'Las metas son globales: quita el filtro de empresa'
                : m.anio === null
                  ? 'Elige un año para ver su meta'
                  : `Sin metas definidas para ${m.anio}`
          }
        />
        <KpiCard
          indice={3}
          icon={Receipt}
          label="Facturas emitidas"
          value={m.cantidad}
          contexto={m.cantidad > 0 ? `Ticket promedio ${fmtCOP(m.total / m.cantidad)}` : 'Sin facturas en el período'}
        />
      </KpiGrid>

      {m.cantidad === 0 && m.porAnio.length === 0 ? (
        <EmptyState
          icon={<DollarSign />}
          title="Sin facturas registradas"
          description="Registra facturas o ajusta los filtros para ver la tendencia de facturación y el cumplimiento de metas."
          className="min-h-[320px] rounded-xl"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <MetricPanel
            indice={0}
            icon={BarChart3}
            title={m.usarMetas ? 'Facturación vs meta por mes' : 'Facturación por mes'}
            description={m.anio !== null ? `Meses de ${m.anio}` : 'Meses con facturación registrada'}
            resumen={fmtCOP(m.total)}
            className="lg:col-span-8"
            vacio={m.serie.length === 0 ? { titulo: `Sin facturación en ${etiquetaPeriodo}` } : undefined}
            hallazgo={
              mejorMes && mejorMes.valor > 0 && (
                <>
                  El mejor mes fue <Destacado>{mejorMes.etiqueta}</Destacado> con <Destacado>{fmtCOP(mejorMes.valor)}</Destacado>
                  {m.mesesConMeta > 0 && (
                    <>
                      ; se cumplió la meta en <Destacado>{m.mesesCumplidos} de {m.mesesConMeta}</Destacado> meses
                    </>
                  )}
                  .
                </>
              )
            }
          >
            {(modo) => <GraficaTendencia datos={m.serie} modo={modo} nombreValor="Facturado" formatoValor={fmtCOP} />}
          </MetricPanel>

          <MetricPanel
            indice={1}
            icon={CalendarRange}
            title="Por año"
            description="Cierre por año calendario"
            resumen={`${m.porAnio.length} años`}
            className="lg:col-span-4"
            vacio={m.porAnio.length === 0 ? { titulo: 'Sin facturación registrada' } : undefined}
            hallazgo={
              anioPrevio && m.anio !== null && anioPrevio.valor > 0 && (
                <>
                  {m.anio} va en <Destacado>{fmtPct(pct(m.total, anioPrevio.valor))}</Destacado> de lo facturado en todo {m.anio - 1}.
                </>
              )
            }
          >
            {(modo) => (
              <ColumnasSerie
                items={m.porAnio}
                modo={modo}
                formatoValor={fmtCOP}
                destacar={m.anio !== null ? String(m.anio) : undefined}
              />
            )}
          </MetricPanel>

          <MetricPanel
            indice={2}
            icon={Building2}
            title="Mayor facturación por empresa"
            description={`Clientes que más facturaron · ${etiquetaPeriodo}`}
            resumen={`${m.porEmpresa.length} empresas`}
            className="lg:col-span-7"
            vacio={m.porEmpresa.length === 0 ? { titulo: `Sin facturación en ${etiquetaPeriodo}` } : undefined}
            hallazgo={
              empresaLider && m.porEmpresa.length > 1 && (
                <>
                  <Destacado>{empresaLider.etiqueta}</Destacado> aporta el <Destacado>{fmtPct(pct(empresaLider.valor, m.total))}</Destacado> de lo
                  facturado.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={m.porEmpresa} modo={modo} total={m.total} formatoValor={fmtCOP} />}
          </MetricPanel>

          <MetricPanel
            indice={3}
            icon={TrendingUp}
            title="Por trimestre"
            description={m.anio !== null ? `Trimestres de ${m.anio}` : 'Todos los años, agrupados por trimestre'}
            className="lg:col-span-5"
            vacio={m.cantidad === 0 ? { titulo: `Sin facturación en ${etiquetaPeriodo}` } : undefined}
            hallazgo={
              trimestreLider && trimestreLider.valor > 0 && (
                <>
                  <Destacado>{trimestreLider.etiqueta}</Destacado> concentra el <Destacado>{fmtPct(pct(trimestreLider.valor, m.total))}</Destacado>{' '}
                  de la facturación.
                </>
              )
            }
          >
            {(modo) => <ColumnasSerie items={m.porTrimestre} modo={modo} formatoValor={fmtCOP} />}
          </MetricPanel>
        </div>
      )}
    </div>
  );
}
