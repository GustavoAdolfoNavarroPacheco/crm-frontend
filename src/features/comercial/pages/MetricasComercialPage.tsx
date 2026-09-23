import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Building2,
  CalendarCheck,
  ClipboardList,
  DollarSign,
  Download,
  Factory,
  Filter,
  TrendingUp,
  Trophy,
  CalendarDays,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useData } from '@/contexts/DataContext';
import { SEGUIMIENTO_ETAPAS_ORDER, EtapaSeguimiento, getEtapaSeguimiento } from '@/types/etapa';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard, type KpiVariacion } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { MetricPanel, Destacado } from '@/components/shared/metricas/MetricPanel';
import { RankingBarras, type RankingItem } from '@/components/shared/metricas/RankingBarras';
import { ColumnasSerie } from '@/components/shared/metricas/ColumnasSerie';
import { FiltrosMetricas, FILTRO_TODOS } from '@/components/shared/metricas/FiltrosMetricas';
import {
  RANGO_VACIO,
  contarPor,
  dentroDeRango,
  fmtCOP,
  fmtPct,
  pct,
  plural,
  rangoAnterior,
  variacion,
  type RangoFechas,
} from '@/components/shared/metricas/formatos';

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DIAS_SEMANA_LARGO = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const aFecha = (f: Date | string | undefined) => (f ? (f instanceof Date ? f : new Date(f)) : undefined);

function calcularKpis<T extends { etapa: EtapaSeguimiento; reunion?: boolean; cotizado?: boolean; montoCotizado?: number }>(lista: T[]) {
  const cotizadas = lista.filter((d) => d.cotizado);
  return {
    total: lista.length,
    conContacto: lista.filter((d) => d.etapa !== 'Sin Contacto').length,
    reuniones: lista.filter((d) => d.reunion).length,
    cotizadas: cotizadas.length,
    valorCotizado: cotizadas.reduce((a, d) => a + (d.montoCotizado || 0), 0),
  };
}

export default function MetricasComercialPage() {
  const { empresas, sectores } = useData();

  const [periodo, setPeriodo] = useState<RangoFechas>(RANGO_VACIO);
  const [empresaFilter, setEmpresaFilter] = useState<string>(FILTRO_TODOS);
  const [sectorFilter, setSectorFilter] = useState<string>(FILTRO_TODOS);
  const [etapaFilter, setEtapaFilter] = useState<string>(FILTRO_TODOS);

  const datos = useMemo(() => {
    const nombreSector = new Map(sectores.map((s) => [s.id, s.nombre]));
    return empresas.map((e) => ({
      ...e,
      etapa: getEtapaSeguimiento(e) as EtapaSeguimiento,
      sectorNombre: nombreSector.get(e.sector) || 'Sin sector',
    }));
  }, [empresas, sectores]);

  const empresasUnicas = useMemo(() => [...new Set(datos.map((d) => d.nombre))].sort(), [datos]);
  const sectoresUnicos = useMemo(() => [...new Set(datos.map((d) => d.sectorNombre))].sort(), [datos]);

  const filtrarPor = useMemo(
    () => (rango: RangoFechas) =>
      datos.filter(
        (d) =>
          (empresaFilter === FILTRO_TODOS || d.nombre === empresaFilter) &&
          (sectorFilter === FILTRO_TODOS || d.sectorNombre === sectorFilter) &&
          (etapaFilter === FILTRO_TODOS || d.etapa === etapaFilter) &&
          dentroDeRango(aFecha(d.fecha), rango),
      ),
    [datos, empresaFilter, sectorFilter, etapaFilter],
  );

  const filtradas = useMemo(() => filtrarPor(periodo), [filtrarPor, periodo]);
  const kpis = useMemo(() => calcularKpis(filtradas), [filtradas]);
  const kpisPrevios = useMemo(() => {
    const previo = rangoAnterior(periodo);
    return previo ? calcularKpis(filtrarPor(previo)) : null;
  }, [filtrarPor, periodo]);

  const conversion = pct(kpis.cotizadas, kpis.total);
  const varDe = (actual: number, clave: keyof ReturnType<typeof calcularKpis>): KpiVariacion | undefined =>
    kpisPrevios ? { porcentaje: variacion(actual, kpisPrevios[clave]) } : undefined;

  const embudo: RankingItem[] = useMemo(
    () => SEGUIMIENTO_ETAPAS_ORDER.map((etapa) => ({ etiqueta: etapa, valor: filtradas.filter((d) => d.etapa === etapa).length })),
    [filtradas],
  );

  const actividadSemanal = useMemo(() => {
    const conteo = [0, 0, 0, 0, 0, 0, 0];
    filtradas.forEach((d) => {
      const fecha = aFecha(d.fecha);
      if (fecha && !Number.isNaN(fecha.getTime())) conteo[(fecha.getDay() + 6) % 7] += 1;
    });
    return DIAS_SEMANA.map((etiqueta, i) => ({ etiqueta, valor: conteo[i] }));
  }, [filtradas]);

  const porSector = useMemo(() => contarPor(filtradas, (d) => d.sectorNombre), [filtradas]);

  const cotizaciones: RankingItem[] = useMemo(
    () =>
      filtradas
        .filter((d) => d.cotizado && (d.montoCotizado || 0) > 0)
        .map((d) => ({ etiqueta: d.nombre, valor: d.montoCotizado || 0, detalle: d.sectorNombre })),
    [filtradas],
  );

  const handleExportExcel = () => {
    const filas = filtradas.map((d) => ({
      Empresa: d.nombre,
      Sector: d.sectorNombre,
      Fecha: d.fecha ? new Date(d.fecha).toLocaleDateString('es-CO') : '',
      Etapa: d.etapa,
      Contacto: d.contactos?.[0]?.nombre || d.contacto || '',
      Cargo: d.cargo || '',
      Reunión: d.reunion ? 'Sí' : 'No',
      Cotizado: d.cotizado ? 'Sí' : 'No',
      'Monto Cotizado': d.montoCotizado || 0,
      Observaciones: d.observaciones || '',
    }));
    const ws = XLSX.utils.json_to_sheet(filas);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Comercial');
    XLSX.writeFile(wb, `Dashboard_Comercial_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const sinContacto = embudo[0]?.valor ?? 0;
  const etapaCuello = embudo.slice(1).reduce<RankingItem | undefined>((a, e) => (!a || e.valor > a.valor ? e : a), undefined);
  const mejorDia = actividadSemanal.reduce((a, d, i) => (d.valor > actividadSemanal[a].valor ? i : a), 0);
  const conActividad = actividadSemanal.reduce((a, d) => a + d.valor, 0);
  const sectorLider = [...porSector].sort((a, b) => b.valor - a.valor)[0];
  const top3Cotizado = [...cotizaciones].sort((a, b) => b.valor - a.valor).slice(0, 3).reduce((a, c) => a + c.valor, 0);

  if (datos.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList />}
        title="Sin empresas en seguimiento"
        description="Registra empresas en el módulo de Empresas para generar el dashboard automáticamente."
        action={{ label: 'Ir a Empresas', href: '/empresas', icon: <ClipboardList className="h-4 w-4" /> }}
        className="min-h-[360px] rounded-xl"
      />
    );
  }

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <FiltrosMetricas
        periodo={{ valor: periodo, onChange: setPeriodo }}
        resumen={plural(kpis.total, 'empresa')}
        acciones={
          <Button variant="outline" onClick={handleExportExcel} disabled={filtradas.length === 0} className="h-9 gap-1.5 bg-card px-3 text-xs">
            <Download className="!size-3.5" />
            Exportar
          </Button>
        }
        filtros={[
          {
            id: 'etapa',
            label: 'Etapa',
            valor: etapaFilter,
            todos: 'Todas las etapas',
            opciones: SEGUIMIENTO_ETAPAS_ORDER.map((e) => ({ value: e, label: e })),
            onChange: setEtapaFilter,
          },
          {
            id: 'sector',
            label: 'Sector',
            valor: sectorFilter,
            todos: 'Todos los sectores',
            opciones: sectoresUnicos.map((s) => ({ value: s, label: s })),
            onChange: setSectorFilter,
          },
          {
            id: 'empresa',
            label: 'Empresa',
            valor: empresaFilter,
            todos: 'Todas las empresas',
            opciones: empresasUnicas.map((e) => ({ value: e, label: e })),
            onChange: setEmpresaFilter,
          },
        ]}
      />

      <KpiGrid>
        <KpiCard
          indice={0}
          icon={Building2}
          label="En seguimiento"
          value={kpis.total}
          variacion={varDe(kpis.total, 'total')}
          contexto={`${fmtPct(pct(kpis.conContacto, kpis.total))} ya tiene contacto`}
        />
        <KpiCard
          indice={1}
          icon={CalendarCheck}
          label="Reuniones"
          value={kpis.reuniones}
          variacion={varDe(kpis.reuniones, 'reuniones')}
          contexto={`${fmtPct(pct(kpis.reuniones, kpis.conContacto))} de los contactados`}
        />
        <KpiCard
          indice={2}
          icon={DollarSign}
          label="Valor cotizado"
          value={kpis.valorCotizado}
          formato={fmtCOP}
          variacion={varDe(kpis.valorCotizado, 'valorCotizado')}
          contexto={plural(kpis.cotizadas, 'empresa cotizada', 'empresas cotizadas')}
        />
        <KpiCard
          indice={3}
          icon={TrendingUp}
          label="Conversión a cotización"
          value={conversion}
          formato={fmtPct}
          progreso={{ porcentaje: conversion, etiqueta: `${kpis.cotizadas} de ${kpis.total}` }}
        />
      </KpiGrid>

      {filtradas.length === 0 ? (
        <EmptyState
          icon={<Filter />}
          title="No hay empresas con estos filtros"
          description="Quita o cambia los filtros o el período para ver las métricas."
          className="min-h-[320px] rounded-xl"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <MetricPanel
            indice={0}
            icon={Filter}
            title="Embudo de seguimiento"
            description="Empresas en cada etapa, en orden de avance"
            resumen={plural(kpis.total, 'empresa')}
            className="lg:col-span-7"
            hallazgo={
              sinContacto > 0 && pct(sinContacto, kpis.total) >= 30 ? (
                <>
                  <Destacado>{fmtPct(pct(sinContacto, kpis.total))}</Destacado> de las empresas sigue <Destacado>sin contacto</Destacado>: es la
                  primera oportunidad de avance.
                </>
              ) : (
                etapaCuello &&
                etapaCuello.valor > 0 && (
                  <>
                    La mayoría de las contactadas está en <Destacado>{etapaCuello.etiqueta}</Destacado> (
                    <Destacado>{plural(etapaCuello.valor, 'empresa')}</Destacado>).
                  </>
                )
              )
            }
          >
            {(modo) => (
              <RankingBarras
                items={embudo}
                modo={modo}
                ordenar={false}
                maxFilas={embudo.length}
                unidad="empresas"
                resaltar={etapaFilter === FILTRO_TODOS ? undefined : etapaFilter}
              />
            )}
          </MetricPanel>

          <MetricPanel
            indice={1}
            icon={CalendarDays}
            title="Actividad por día"
            description="Contactos registrados según el día de la semana"
            resumen={plural(conActividad, 'contacto')}
            className="lg:col-span-5"
            vacio={conActividad === 0 ? { titulo: 'Sin fechas de contacto', descripcion: 'Las empresas filtradas no tienen fecha de contacto registrada.' } : undefined}
            hallazgo={
              conActividad > 0 && (
                <>
                  El <Destacado>{DIAS_SEMANA_LARGO[mejorDia]}</Destacado> concentra el{' '}
                  <Destacado>{fmtPct(pct(actividadSemanal[mejorDia].valor, conActividad))}</Destacado> de los contactos.
                </>
              )
            }
          >
            {(modo) => <ColumnasSerie items={actividadSemanal} modo={modo} />}
          </MetricPanel>

          <MetricPanel
            indice={2}
            icon={Factory}
            title="Por sector"
            description="Industrias con más empresas en seguimiento"
            resumen={`${porSector.length} sectores`}
            className="lg:col-span-7"
            hallazgo={
              sectorLider && (
                <>
                  <Destacado>{sectorLider.etiqueta}</Destacado> lidera con el <Destacado>{fmtPct(pct(sectorLider.valor, kpis.total))}</Destacado>{' '}
                  de las empresas.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={porSector} modo={modo} unidad="empresas" />}
          </MetricPanel>

          <MetricPanel
            indice={3}
            icon={Trophy}
            title="Mayores cotizaciones"
            description="Empresas cotizadas por monto"
            resumen={fmtCOP(kpis.valorCotizado)}
            className="lg:col-span-5"
            vacio={cotizaciones.length === 0 ? { titulo: 'Sin cotizaciones', descripcion: 'Ninguna empresa filtrada tiene un monto cotizado.' } : undefined}
            hallazgo={
              cotizaciones.length > 3 && (
                <>
                  Las <Destacado>3 mayores</Destacado> suman el <Destacado>{fmtPct(pct(top3Cotizado, kpis.valorCotizado))}</Destacado> del valor
                  cotizado.
                </>
              )
            }
          >
            {(modo) => <RankingBarras items={cotizaciones} modo={modo} total={kpis.valorCotizado} formatoValor={fmtCOP} />}
          </MetricPanel>
        </div>
      )}
    </div>
  );
}
