import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { EncabezadoDashboard } from '@/components/shared/dashboard/EncabezadoDashboard';
import { useData } from '@/contexts/DataContext';
import { construirAtencionFullService, resumirMesFullService } from '@/features/fullservice/data/dashboardFullServiceData';
import { getFormacionAvance } from '@/features/ia-academy/data/dashboardMetrics';
import { ETAPAS_OPORTUNIDAD, calcularMetricasCrm } from '@/features/ia-academy/data/crmOportunidadesData';
import { useOportunidadesCrm } from '@/features/ia-academy/data/crmOportunidadesStore';
import { useEstudiantesConEstado } from '@/features/ia-academy/data/estudiantesStore';
import { useFormacionesConEstado } from '@/features/ia-academy/data/formacionesStore';
import { useSesionesConEstado } from '@/features/ia-academy/data/sesionesStore';
import { useSolicitudesContactoConEstado } from '@/features/ia-academy/data/solicitudesStore';
import { FRANJAS_HORA_HUBUX, calcularOcupacionEspacio } from '@/features/hubux/data/agendamientosHubuxData';
import { useAgendamientosHubuxConEstado } from '@/features/hubux/data/agendamientosHubuxStore';
import { useEspaciosHubuxConEstado } from '@/features/hubux/data/espaciosHubuxStore';
import {
  DIAS_SIN_MOVIMIENTO_HUBUX,
  ETAPAS_OPORTUNIDAD_HUBUX_FINALES,
  TIPOS_ESPACIO_HUBUX,
  calcularMetricasHubux,
  type EtapaOportunidadHubux,
} from '@/features/hubux/data/oportunidadesHubuxData';
import { useOportunidadesHubuxConEstado } from '@/features/hubux/data/oportunidadesHubuxStore';
import { ESTADOS_ALIADO, hoyISO } from '@/features/red-campus/data/redCampusData';
import { aliadosSinSeguimiento, oportunidadesSinSeguimiento } from '@/features/red-campus/data/seguimientoRedCampus';
import { useAliados, useCompromisos, useFinancieros, useInteracciones, useMovimientos, useOportunidades, useProyectos } from '@/features/red-campus/hooks/useDatosRedCampus';
import { compromisosQueRequierenAtencion } from '@/features/red-campus/reglas/compromisos';
import { CIERRES_INACTIVOS, FASES_RED_CAMPUS } from '@/features/red-campus/reglas/etapas';
import { resumenFinanciero } from '@/features/red-campus/reglas/finanzas';
import { diasDesde } from '@/features/tech-leap/data/reportesTechLeapCalculos';
import {
  DIAS_SIN_MOVIMIENTO_TECH_LEAP,
  ETAPAS_OPORTUNIDAD_ACTIVAS,
  MODALIDADES_VINCULACION,
  calcularMetricasTechLeap,
  type EtapaOportunidadTechLeap,
} from '@/features/tech-leap/data/oportunidadesData';
import { useOportunidadesTechLeapConEstado } from '@/features/tech-leap/data/oportunidadesStore';
import { calcularMetricasTareasTechLeap } from '@/features/tech-leap/data/tareasTechLeapData';
import { useTareasTechLeapConEstado } from '@/features/tech-leap/data/tareasTechLeapStore';
import { ESTADOS_VACANTE_ACTIVOS } from '@/features/tech-leap/data/vacantesData';
import { useVacantesTechLeapConEstado } from '@/features/tech-leap/data/vacantesStore';
import { GraficaCircularDireccion, GraficaXYDireccion } from '../components/GraficasDireccion';
import {
  BarraPestanasDireccion,
  PanelAtencion,
  PanelCifras,
  PulsoAreas,
  VistaAreaDireccion,
  type PestanaDireccion,
} from '../components/VistaDireccion';
import { armarDireccion, type AreaDireccionId, type AvisoBase, type PuntoXYDireccion, type SegmentoDireccion } from '../data/resumenDireccion';

const PESTANAS_VALIDAS = new Set<PestanaDireccion>(['resumen', 'fullservice', 'ia-academy', 'tech-leap', 'hubux', 'red-campus']);

const nombreMes = new Intl.DateTimeFormat('es-CO', { month: 'long' });
const nombreMesCorto = new Intl.DateTimeFormat('es-CO', { month: 'short' });
const MS_POR_DIA = 24 * 60 * 60 * 1000;

const ETIQUETA_ETAPA_IA: Record<(typeof ETAPAS_OPORTUNIDAD)[number], string> = {
  Identificación: 'Identif.',
  'Primer Contacto': 'Contacto',
  Reunión: 'Reunión',
  Propuesta: 'Propuesta',
  Negociación: 'Negoc.',
  Ganada: 'Ganada',
  Perdida: 'Perdida',
};

const ETAPAS_XY_TECH_LEAP: { etapa: EtapaOportunidadTechLeap; corta: string }[] = [
  { etapa: 'Identificada', corta: 'Identif.' },
  { etapa: 'Requerimiento levantado', corta: 'Levant.' },
  { etapa: 'En gestión', corta: 'Gestión' },
  { etapa: 'Perfiles enviados', corta: 'Perfiles' },
  { etapa: 'En entrevistas', corta: 'Entrev.' },
  { etapa: 'En negociación', corta: 'Negoc.' },
  { etapa: 'Ganada', corta: 'Ganada' },
  { etapa: 'Perdida', corta: 'Perdida' },
];

const ETAPAS_XY_HUBUX: { etapa: EtapaOportunidadHubux; corta: string }[] = [
  { etapa: 'Prospecto', corta: 'Prosp.' },
  { etapa: 'Cotizado', corta: 'Cotiz.' },
  { etapa: 'Disponibilidad', corta: 'Dispon.' },
  { etapa: 'Reservado', corta: 'Reserv.' },
  { etapa: 'Cerrado', corta: 'Cerrado' },
  { etapa: 'Facturado', corta: 'Factur.' },
];

function comoFecha(valor: Date | string | undefined): Date | null {
  if (!valor) return null;
  const f = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(f.getTime()) ? null : f;
}

function diasHubux(fecha: string | undefined, ahora: number): number {
  if (!fecha) return 0;
  const t = new Date(fecha).getTime();
  return Number.isNaN(t) ? 0 : Math.floor((ahora - t) / MS_POR_DIA);
}

/**
 * Corte de DEV, CEO y Coordinador de Operaciones. Reutiliza los cálculos de cada área; no
 * inventa un total. Cada bloque enlaza al dashboard o al reporte de donde sale la cifra.
 */
export default function DashboardDireccionPage() {
  const { empresas, facturas, recaudos, proyectos, metas, estaCargada } = useData();
  const formaciones = useFormacionesConEstado();
  const sesiones = useSesionesConEstado();
  const estudiantes = useEstudiantesConEstado();
  const oportunidadesIa = useOportunidadesCrm();
  const solicitudes = useSolicitudesContactoConEstado();
  const oportunidadesTl = useOportunidadesTechLeapConEstado();
  const vacantes = useVacantesTechLeapConEstado();
  const tareas = useTareasTechLeapConEstado();
  const oportunidadesHx = useOportunidadesHubuxConEstado();
  const espacios = useEspaciosHubuxConEstado();
  const agendamientos = useAgendamientosHubuxConEstado();
  const aliados = useAliados();
  const oportunidadesRc = useOportunidades();
  const compromisos = useCompromisos();
  const interacciones = useInteracciones();
  const proyectosRc = useProyectos();
  const financieros = useFinancieros();
  const movimientos = useMovimientos();

  const hoy = useMemo(() => new Date(), []);
  const fechaHoy = hoyISO(hoy);
  const ahora = hoy.getTime();

  const modelo = useMemo(() => {
    const fsListo = estaCargada('facturas') && estaCargada('recaudos') && estaCargada('metas') && estaCargada('proyectos') && estaCargada('empresas');
    const resumenFs = resumirMesFullService({ facturas, recaudos, metas, proyectos, hoy });
    const atencionFs = construirAtencionFullService({ empresas, facturas, recaudos, hoy });

    const iaListo = !formaciones.cargando && !sesiones.cargando && !estudiantes.cargando && !oportunidadesIa.cargando && !solicitudes.cargando;
    const activas = formaciones.datos.filter((f) => f.estado !== 'Finalizada' && f.estado !== 'Cancelada');
    const avancePromedio = activas.length === 0
      ? 0
      : activas.reduce((acc, f) => {
          const deLaFormacion = sesiones.datos.filter((s) => s.formacionId === f.id);
          const completadas = deLaFormacion.filter((s) => s.estado === 'Realizada').length;
          return acc + getFormacionAvance({
            nombre: f.nombre,
            sesionesCompletadas: completadas,
            sesionesTotales: f.sesionesTotales || deLaFormacion.length,
            proximaSesion: '',
          });
        }, 0) / activas.length;
    const crm = calcularMetricasCrm(oportunidadesIa.datos);

    const tlListo = !oportunidadesTl.cargando && !vacantes.cargando && !tareas.cargando;
    const metricasTl = calcularMetricasTechLeap(oportunidadesTl.datos);
    const tareasTl = calcularMetricasTareasTechLeap(tareas.datos);
    const vacantesActivas = vacantes.datos.filter((v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado)).length;
    const quietasTl = [
      ...oportunidadesTl.datos.filter((op) => ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa) && diasDesde(op.updatedAt || op.createdAt, ahora) >= DIAS_SIN_MOVIMIENTO_TECH_LEAP),
    ];
    const vacantesQuietas = vacantes.datos.filter((v) => ESTADOS_VACANTE_ACTIVOS.has(v.estado) && diasDesde(v.updatedAt || v.createdAt, ahora) >= DIAS_SIN_MOVIMIENTO_TECH_LEAP).length;
    const avisosTl: AvisoBase[] = [];
    if (vacantesQuietas > 0) {
      avisosTl.push({
        id: 'tl-vacantes-quietas',
        titulo: vacantesQuietas === 1 ? '1 vacante sin movimiento' : `${vacantesQuietas} vacantes sin movimiento`,
        detalle: 'Activas con 7 días o más sin cambio',
        meta: '7+ d',
        href: '/tech-leap/vacantes',
        urgente: false,
      });
    }
    if (tareasTl.totalVencidas > 0) {
      avisosTl.push({
        id: 'tl-vencidas',
        titulo: tareasTl.totalVencidas === 1 ? '1 tarea vencida' : `${tareasTl.totalVencidas} tareas vencidas`,
        detalle: 'Pendientes o en progreso con fecha pasada',
        meta: 'Vencida',
        href: '/tech-leap/tareas',
        urgente: true,
      });
    }
    quietasTl
      .sort((a, b) => diasDesde(b.updatedAt || b.createdAt, ahora) - diasDesde(a.updatedAt || a.createdAt, ahora))
      .slice(0, 2)
      .forEach((op) => {
        avisosTl.push({
          id: `tl-${op.id}`,
          titulo: op.nombre,
          detalle: `${op.etapa} · sin movimiento`,
          meta: `${diasDesde(op.updatedAt || op.createdAt, ahora)} d`,
          href: '/tech-leap/oportunidades',
          urgente: false,
        });
      });

    const hxListo = !oportunidadesHx.cargando && !espacios.cargando && !agendamientos.cargando;
    const metricasHx = calcularMetricasHubux(oportunidadesHx.datos);
    const espaciosActivos = espacios.datos.filter((espacio) => espacio.activo);
    const ocupacionHoy = espaciosActivos.length === 0 || FRANJAS_HORA_HUBUX.length === 0
      ? null
      : Math.round(espaciosActivos.reduce((acc, espacio) => acc + calcularOcupacionEspacio(agendamientos.datos, espacio.id, fechaHoy), 0) / espaciosActivos.length);
    const sinMovimientoHx = oportunidadesHx.datos.filter(
      (op) => !ETAPAS_OPORTUNIDAD_HUBUX_FINALES.has(op.etapa) && op.etapa !== 'Cerrado' && diasHubux(op.updatedAt || op.createdAt, ahora) >= DIAS_SIN_MOVIMIENTO_HUBUX,
    ).length;

    const rcListo = !aliados.cargando && !oportunidadesRc.cargando && !compromisos.cargando && !interacciones.cargando && !proyectosRc.cargando;
    const finanzasListas = !financieros.cargando && !movimientos.cargando;
    const atencionCompromisos = compromisosQueRequierenAtencion(compromisos.datos, fechaHoy);
    const sinContacto = aliadosSinSeguimiento(aliados.datos, interacciones.datos, hoy).length
      + oportunidadesSinSeguimiento(oportunidadesRc.datos, interacciones.datos, hoy).length;
    const enCurso = oportunidadesRc.datos.filter((o) => !CIERRES_INACTIVOS.includes(o.estadoCierre) && o.etapa !== 'Finalizado');
    const fases: SegmentoDireccion[] = FASES_RED_CAMPUS.map((fase) => ({
      etiqueta: fase.nombre,
      cantidad: enCurso.filter((o) => (fase.etapas as readonly string[]).includes(o.etapa)).length,
      color: 'abierto',
    }));
    const presupuesto = financieros.datos.reduce((s, f) => s + (f.presupuestoTotal || 0), 0);
    const finanzas = resumenFinanciero(presupuesto, movimientos.datos.map((m) => ({ tipo: m.tipo, monto: m.monto })));
    const avisosRc: AvisoBase[] = atencionCompromisos.vencidos.slice(0, 3).map((c) => ({
      id: `rc-${c.id}`,
      titulo: c.descripcion,
      detalle: c.aliadoNombre,
      meta: 'Vencido',
      href: `/red-campus/aliados/${c.aliadoId}`,
      urgente: true,
    }));
    if (sinContacto > 0) {
      avisosRc.push({
        id: 'rc-contacto',
        titulo: sinContacto === 1 ? '1 registro sin contacto reciente' : `${sinContacto} registros sin contacto reciente`,
        detalle: 'Aliados u oportunidades con 15 días o más',
        meta: '15+ d',
        href: '/red-campus/aliados',
        urgente: false,
      });
    }

    const serieMensualFs: PuntoXYDireccion[] = Array.from({ length: 6 }, (_, i) => {
      const ref = new Date(hoy.getFullYear(), hoy.getMonth() - (5 - i), 1);
      const anioRef = ref.getFullYear();
      const mesRef = ref.getMonth();
      const facturadoMes = facturas
        .filter((f) => {
          const d = comoFecha(f.fecha);
          return !!d && d.getFullYear() === anioRef && d.getMonth() === mesRef;
        })
        .reduce((s, f) => s + (f.valorTotal || 0), 0);
      const recaudadoMes = recaudos
        .filter((r) => {
          const d = comoFecha(r.fecha);
          return !!d && d.getFullYear() === anioRef && d.getMonth() === mesRef;
        })
        .reduce((s, r) => s + (r.valor || 0), 0);
      const corta = nombreMesCorto.format(ref).replace('.', '');
      return {
        etiqueta: corta.charAt(0).toUpperCase() + corta.slice(1),
        tituloCompleto: `${nombreMes.format(ref)} ${anioRef}`,
        valor: facturadoMes,
        valor2: recaudadoMes,
      };
    });

    const oportunidadesPorEtapaIa: PuntoXYDireccion[] = ETAPAS_OPORTUNIDAD.map((etapa) => {
      const grupo = oportunidadesIa.datos.filter((op) => op.etapa === etapa);
      return {
        etiqueta: ETIQUETA_ETAPA_IA[etapa],
        tituloCompleto: etapa,
        valor: grupo.length,
      };
    });

    const oportunidadesPorEtapaTl: PuntoXYDireccion[] = ETAPAS_XY_TECH_LEAP.map(({ etapa, corta }) => ({
      etiqueta: corta,
      tituloCompleto: etapa,
      valor: oportunidadesTl.datos.filter((op) => op.etapa === etapa).length,
    }));

    const modalidadesTl = MODALIDADES_VINCULACION.map((mod) => ({
      etiqueta: mod,
      cantidad: oportunidadesTl.datos.filter((op) => op.modalidad === mod).length,
    }));

    const valorPorEtapaHx: PuntoXYDireccion[] = ETAPAS_XY_HUBUX.map(({ etapa, corta }) => ({
      etiqueta: corta,
      tituloCompleto: etapa,
      valor: oportunidadesHx.datos.filter((op) => op.etapa === etapa).reduce((s, op) => s + (op.valor || 0), 0),
    }));

    const tiposEspacioHx = TIPOS_ESPACIO_HUBUX.map((tipo) => ({
      etiqueta: tipo,
      cantidad: oportunidadesHx.datos.filter((op) => op.tipoEspacio === tipo).length,
    }));

    const estadosAliadosRc = ESTADOS_ALIADO.map((estado) => ({
      etiqueta: estado,
      cantidad: aliados.datos.filter((a) => a.estadoGestion === estado).length,
    }));

    return armarDireccion({
      mes: nombreMes.format(hoy),
      fullservice: {
        listo: fsListo,
        facturado: resumenFs.facturacion.valor,
        metaFacturacion: resumenFs.facturacion.meta,
        porcentajeFacturacion: resumenFs.facturacion.porcentaje,
        recaudado: resumenFs.recaudo.valor,
        metaRecaudo: resumenFs.recaudo.meta,
        porcentajeRecaudo: resumenFs.recaudo.porcentaje,
        proyectosActivos: resumenFs.proyectosActivos,
        start: resumenFs.porEtapa.START,
        develop: resumenFs.porEtapa.DEVELOP,
        carteraSaldo: resumenFs.carteraVencida.saldo,
        carteraFacturas: resumenFs.carteraVencida.facturas,
        serieMensual: serieMensualFs,
        avisos: atencionFs.map((item) => ({
          id: item.id,
          titulo: item.titulo,
          detalle: item.detalle,
          meta: item.meta,
          href: item.href,
          urgente: item.urgente,
        })),
      },
      ia: {
        listo: iaListo,
        activas: activas.length,
        avancePromedio,
        enFormacion: estudiantes.datos.filter((est) => est.estado === 'En formación').length,
        formados: estudiantes.datos.filter((est) => est.estado === 'Formado').length,
        retirados: estudiantes.datos.filter((est) => est.estado === 'Retirado').length,
        solicitudesPendientes: solicitudes.datos.filter((s) => s.estado === 'Pendiente').length,
        abiertas: crm.cantidadOportunidades - crm.cantidadGanadas - crm.cantidadPerdidas,
        pipelineActivo: crm.totalPipelineActivo,
        ganado: crm.totalGanado,
        ganadas: crm.cantidadGanadas,
        perdidas: crm.cantidadPerdidas,
        tasaConversion: crm.tasaConversion,
        oportunidadesPorEtapa: oportunidadesPorEtapaIa,
      },
      techLeap: {
        listo: tlListo,
        pipelineActivo: metricasTl.totalPipelineActivo,
        ganado: metricasTl.totalGanado,
        abiertas: metricasTl.cantidadOportunidades - metricasTl.cantidadGanadas - metricasTl.cantidadPerdidas,
        ganadas: metricasTl.cantidadGanadas,
        perdidas: metricasTl.cantidadPerdidas,
        tasaConversion: metricasTl.tasaConversion,
        vacantesActivas,
        sinMovimiento: quietasTl.length + vacantesQuietas,
        tareasVencidas: tareasTl.totalVencidas,
        oportunidadesPorEtapa: oportunidadesPorEtapaTl,
        modalidades: modalidadesTl,
        avisos: avisosTl,
      },
      hubux: {
        listo: hxListo,
        ocupacionHoy,
        espaciosActivos: espaciosActivos.length,
        pipelineActivo: metricasHx.totalPipelineActivo,
        porFacturar: metricasHx.totalPorFacturar,
        cierresPorFacturar: metricasHx.porEtapa.Cerrado.cantidad,
        facturado: metricasHx.totalFacturado,
        facturadas: metricasHx.porEtapa.Facturado.cantidad,
        cantidadActivas: metricasHx.cantidadActivas,
        sinMovimiento: sinMovimientoHx,
        reservasHoy: agendamientos.datos.filter((a) => a.fecha === fechaHoy && a.estado === 'Reservado').length,
        valorPorEtapa: valorPorEtapaHx,
        tiposEspacio: tiposEspacioHx,
      },
      redCampus: {
        listo: rcListo,
        aliadosActivos: aliados.datos.filter((a) => a.estadoGestion === 'Activo').length,
        oportunidadesEnCurso: enCurso.length,
        compromisosVencidos: atencionCompromisos.vencidos.length,
        sinContacto,
        proyectosEnEjecucion: proyectosRc.datos.filter((p) => p.estado === 'En ejecución').length,
        presupuesto: finanzasListas ? presupuesto : null,
        ejecutado: finanzas.ejecutado,
        porcentajeEjecutado: finanzasListas ? finanzas.porcentajeEjecutado : null,
        fases,
        estadosAliados: estadosAliadosRc,
        avisos: avisosRc,
      },
    });
  }, [
    ahora, fechaHoy, hoy,
    empresas, facturas, recaudos, proyectos, metas, estaCargada,
    formaciones, sesiones, estudiantes, oportunidadesIa, solicitudes,
    oportunidadesTl, vacantes, tareas,
    oportunidadesHx, espacios, agendamientos,
    aliados, oportunidadesRc, compromisos, interacciones, proyectosRc, financieros, movimientos,
  ]);

  const [searchParams, setSearchParams] = useSearchParams();
  const parametroArea = searchParams.get('area') as PestanaDireccion | null;
  const pestanaActiva: PestanaDireccion = parametroArea && PESTANAS_VALIDAS.has(parametroArea) ? parametroArea : 'resumen';

  const cambiarPestana = (valor: string) => {
    const siguiente = PESTANAS_VALIDAS.has(valor as PestanaDireccion) ? (valor as PestanaDireccion) : 'resumen';
    if (siguiente === 'resumen') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ area: siguiente }, { replace: true });
    }
  };

  const seleccionarArea = (id: AreaDireccionId) => cambiarPestana(id);

  const esperando = modelo.pulso.some((area) => !area.listo);

  return (
    <div className="flex flex-col gap-3">
      <EncabezadoDashboard area="Dirección" />
      <Tabs value={pestanaActiva} onValueChange={cambiarPestana} className="flex flex-col gap-3">
        <BarraPestanasDireccion pestanaActiva={pestanaActiva} fichas={modelo.fichas} />

        <TabsContent value="resumen" className="mt-0 flex flex-col gap-3">
          <PulsoAreas pulso={modelo.pulso} onSeleccionarArea={seleccionarArea} />
          <div className="grid grid-cols-1 items-stretch gap-3 xl:grid-cols-12">
            <div className="flex min-w-0 flex-col xl:col-span-4">
              <GraficaXYDireccion grafica={modelo.graficaResumenXY} esperando={esperando} className="h-full" />
            </div>
            <div className="flex min-w-0 flex-col xl:col-span-3">
              <GraficaCircularDireccion grafica={modelo.graficaResumenCircular} esperando={esperando} className="h-full" />
            </div>
            <div className="flex min-w-0 flex-col xl:col-span-5">
              <PanelAtencion avisos={modelo.avisos} esperando={esperando} unaColumna compactoScroll className="h-full" />
            </div>
          </div>
          <PanelCifras cifras={modelo.cifras} esperando={esperando} />
        </TabsContent>

        {modelo.fichas.map((ficha) => (
          <TabsContent key={ficha.id} value={ficha.id} className="mt-0">
            <VistaAreaDireccion ficha={ficha} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
