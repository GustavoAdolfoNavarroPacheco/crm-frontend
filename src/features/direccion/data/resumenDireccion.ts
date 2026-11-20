// Corte ejecutivo de las cinco áreas. No inventa cifras: arma el tono, los avisos y las filas a
// partir de los mismos cálculos que ya usa cada dashboard (resumirMesFullService,
// calcularMetricasCrm, calcularMetricasTechLeap, calcularMetricasHubux, compromisos y finanzas
// de Red Campus). Las cifras de áreas distintas no se suman: miden objetos distintos.

import { fmtCOP } from '@/components/shared/metricas/formatos';

export type TonoDireccion = 'al-dia' | 'atencion' | 'urgente';
export type FormatoCifra = 'entero' | 'cop' | 'pct';
export type ColorSegmento = 'abierto' | 'bien' | 'atencion' | 'otros' | 'critico';
export type AreaDireccionId = 'fullservice' | 'ia-academy' | 'tech-leap' | 'hubux' | 'red-campus';

export const ETIQUETA_TONO: Record<TonoDireccion, string> = {
  'al-dia': 'Al día',
  atencion: 'Atención',
  urgente: 'Urgente',
};

export const MAX_AVISOS_DIRECCION = 8;

export interface AvisoDireccion {
  id: string;
  area: string;
  titulo: string;
  detalle: string;
  meta: string;
  href: string;
  urgente: boolean;
}

export interface PulsoArea {
  id: AreaDireccionId;
  nombre: string;
  href: string;
  /** Token categórico (`--serie-n`), solo como marca de 2px. El número va en color de texto. */
  acento: string;
  listo: boolean;
  tono: TonoDireccion;
  motivo: string;
  valor: number | null;
  formato: FormatoCifra;
  etiqueta: string;
  contexto: string;
}

export interface CifraDireccion {
  id: string;
  area: string;
  etiqueta: string;
  /** Qué es el número, para que no se lea como si fuera comparable con la fila de al lado. */
  nota: string;
  valor: number;
  formato: FormatoCifra;
  /** Avance contra SU propia base (meta o presupuesto). null = no hay base, no se dibuja barra. */
  porcentaje: number | null;
  /** Superar la base es bueno (meta de facturación) o malo (presupuesto ya gastado). */
  excesoEsBueno: boolean;
  href: string;
}

export interface MetricaDetalle {
  etiqueta: string;
  valor: number | null;
  formato: FormatoCifra;
  contexto?: string;
}

export interface SegmentoDireccion {
  etiqueta: string;
  cantidad: number;
  color: ColorSegmento;
}

export interface DetalleArea {
  id: AreaDireccionId;
  nombre: string;
  href: string;
  listo: boolean;
  tono: TonoDireccion;
  metricas: MetricaDetalle[];
  segmentos: SegmentoDireccion[];
}

export interface IndicadorAreaDireccion {
  id: string;
  etiqueta: string;
  valor: number | null;
  formato: FormatoCifra;
  /** Avance contra su propia base (meta, avance medio, ocupación o presupuesto). */
  porcentaje?: number | null;
  excesoEsBueno?: boolean;
  contexto?: string;
  href: string;
}

export interface DistribucionAreaDireccion {
  id: string;
  titulo: string;
  descripcion?: string;
  segmentos: SegmentoDireccion[];
}

export interface EnlaceAreaDireccion {
  etiqueta: string;
  href: string;
}

export interface PuntoXYDireccion {
  etiqueta: string;
  tituloCompleto?: string;
  valor: number;
  valor2?: number;
  detalle?: string;
}

export interface GraficaXYModelo {
  titulo: string;
  subtitulo?: string;
  serie1Nombre: string;
  serie2Nombre?: string;
  apilada?: boolean;
  formato: FormatoCifra;
  color1: string;
  color2?: string;
  datos: PuntoXYDireccion[];
  vacio?: string;
}

export interface SegmentoCircularDireccion {
  etiqueta: string;
  valor: number;
  color: string;
}

export interface GraficaCircularModelo {
  variante: 'dona' | 'torta';
  titulo: string;
  subtitulo?: string;
  etiquetaCentro?: string;
  valorCentro?: string;
  formato: FormatoCifra;
  segmentos: SegmentoCircularDireccion[];
  vacio?: string;
}

export interface FichaAreaDireccion {
  id: AreaDireccionId;
  nombre: string;
  resumen: string;
  acento: string;
  href: string;
  listo: boolean;
  tono: TonoDireccion;
  motivo: string;
  indicadores: IndicadorAreaDireccion[];
  distribuciones: DistribucionAreaDireccion[];
  graficaXY: GraficaXYModelo;
  graficaCircular: GraficaCircularModelo;
  avisos: AvisoDireccion[];
  enlaces: EnlaceAreaDireccion[];
}

export interface ModeloDireccion {
  pulso: PulsoArea[];
  avisos: AvisoDireccion[];
  cifras: CifraDireccion[];
  detalles: DetalleArea[];
  fichas: FichaAreaDireccion[];
  graficaResumenXY: GraficaXYModelo;
  graficaResumenCircular: GraficaCircularModelo;
}

export interface AvisoBase {
  id: string;
  titulo: string;
  detalle: string;
  meta: string;
  href: string;
  urgente: boolean;
}

export interface EntradaDireccion {
  mes: string;
  fullservice: {
    listo: boolean;
    facturado: number;
    metaFacturacion: number | null;
    porcentajeFacturacion: number | null;
    recaudado: number;
    metaRecaudo: number | null;
    porcentajeRecaudo: number | null;
    proyectosActivos: number;
    start: number;
    develop: number;
    carteraSaldo: number;
    carteraFacturas: number;
    avisos: AvisoBase[];
    /** Serie mensual opcional (facturado vs recaudado de los últimos meses). */
    serieMensual?: PuntoXYDireccion[];
  };
  ia: {
    listo: boolean;
    activas: number;
    avancePromedio: number;
    enFormacion: number;
    formados: number;
    retirados: number;
    solicitudesPendientes: number;
    /** Oportunidades que no están en Ganada ni Perdida. */
    abiertas: number;
    pipelineActivo: number;
    ganado: number;
    ganadas: number;
    perdidas: number;
    tasaConversion: number;
    /** Oportunidades agrupadas por etapa del CRM. */
    oportunidadesPorEtapa?: PuntoXYDireccion[];
  };
  techLeap: {
    listo: boolean;
    pipelineActivo: number;
    ganado: number;
    abiertas: number;
    ganadas: number;
    perdidas: number;
    tasaConversion: number;
    vacantesActivas: number;
    sinMovimiento: number;
    tareasVencidas: number;
    avisos: AvisoBase[];
    oportunidadesPorEtapa?: PuntoXYDireccion[];
    modalidades?: { etiqueta: string; cantidad: number }[];
  };
  hubux: {
    listo: boolean;
    ocupacionHoy: number | null;
    espaciosActivos: number;
    pipelineActivo: number;
    porFacturar: number;
    cierresPorFacturar: number;
    facturado: number;
    facturadas: number;
    cantidadActivas: number;
    sinMovimiento: number;
    reservasHoy: number;
    valorPorEtapa?: PuntoXYDireccion[];
    tiposEspacio?: { etiqueta: string; cantidad: number }[];
  };
  redCampus: {
    listo: boolean;
    aliadosActivos: number;
    oportunidadesEnCurso: number;
    compromisosVencidos: number;
    sinContacto: number;
    proyectosEnEjecucion: number;
    /** null mientras las colecciones financieras no han respondido: no es un presupuesto de 0. */
    presupuesto: number | null;
    ejecutado: number;
    porcentajeEjecutado: number | null;
    fases: SegmentoDireccion[];
    avisos: AvisoBase[];
    estadosAliados?: { etiqueta: string; cantidad: number }[];
  };
}

const ACENTO = {
  fullservice: 'hsl(var(--serie-1))',
  ia: 'hsl(var(--serie-5))',
  techLeap: 'hsl(var(--serie-4))',
  hubux: 'hsl(var(--serie-2))',
  redCampus: 'hsl(var(--serie-7))',
} as const;

function tonoDe(urgente: boolean, atencion: boolean): TonoDireccion {
  if (urgente) return 'urgente';
  if (atencion) return 'atencion';
  return 'al-dia';
}

function tasaONada(tasa: number, ganadas: number, perdidas: number): number | null {
  return ganadas + perdidas > 0 ? tasa : null;
}

function conArea(area: string, avisos: AvisoBase[]): AvisoDireccion[] {
  return avisos.map((a) => ({ ...a, area }));
}

/** Reparte los cupos entre áreas: primero lo urgente, en ronda, para que una sola área no ocupe la lista. */
export function elegirAvisos(grupos: AvisoDireccion[][], max = MAX_AVISOS_DIRECCION): AvisoDireccion[] {
  const elegidos: AvisoDireccion[] = [];
  const tomar = (listas: AvisoDireccion[][]) => {
    const colas = listas.map((lista) => [...lista]);
    let avanzo = true;
    while (elegidos.length < max && avanzo) {
      avanzo = false;
      for (const cola of colas) {
        const item = cola.shift();
        if (!item) continue;
        elegidos.push(item);
        avanzo = true;
        if (elegidos.length >= max) return;
      }
    }
  };
  tomar(grupos.map((g) => g.filter((a) => a.urgente)));
  tomar(grupos.map((g) => g.filter((a) => !a.urgente)));
  return elegidos;
}

function pulsoVacio(base: Omit<PulsoArea, 'listo' | 'tono' | 'motivo' | 'valor' | 'contexto'> & { formato: FormatoCifra; etiqueta: string }): PulsoArea {
  return { ...base, listo: false, tono: 'al-dia', motivo: 'Cargando', valor: null, contexto: '' };
}

export function armarDireccion(e: EntradaDireccion): ModeloDireccion {
  const fs = e.fullservice;
  const ia = e.ia;
  const tl = e.techLeap;
  const hx = e.hubux;
  const rc = e.redCampus;

  const tonoFs = tonoDe(fs.carteraFacturas > 0, fs.avisos.length > 0);
  const tonoIa = tonoDe(false, ia.solicitudesPendientes > 0);
  const tonoTl = tonoDe(tl.tareasVencidas > 0, tl.sinMovimiento > 0);
  const tonoHx = tonoDe(hx.reservasHoy > 0, hx.cierresPorFacturar > 0 || hx.sinMovimiento > 0);
  const tonoRc = tonoDe(rc.compromisosVencidos > 0, rc.sinContacto > 0);

  const motivoFs = !fs.listo
    ? 'Cargando'
    : fs.carteraFacturas > 0
      ? `${fs.carteraFacturas === 1 ? '1 factura vencida' : `${fs.carteraFacturas} facturas vencidas`}`
      : fs.avisos.length > 0
        ? `${fs.avisos.length === 1 ? '1 pendiente' : `${fs.avisos.length} pendientes`} de hoy`
        : 'Sin cartera vencida ni pendientes en la ventana de alerta';
  const motivoIa = !ia.listo
    ? 'Cargando'
    : ia.solicitudesPendientes > 0
      ? `${ia.solicitudesPendientes === 1 ? '1 solicitud pendiente' : `${ia.solicitudesPendientes} solicitudes pendientes`}`
      : 'Sin solicitudes pendientes';
  const motivoTl = !tl.listo
    ? 'Cargando'
    : tl.tareasVencidas > 0
      ? `${tl.tareasVencidas === 1 ? '1 tarea vencida' : `${tl.tareasVencidas} tareas vencidas`}`
      : tl.sinMovimiento > 0
        ? `${tl.sinMovimiento === 1 ? '1 proceso' : `${tl.sinMovimiento} procesos`} sin movimiento`
        : 'Sin tareas vencidas ni procesos detenidos';
  const motivoHx = !hx.listo
    ? 'Cargando'
    : hx.reservasHoy > 0
      ? `${hx.reservasHoy === 1 ? '1 reserva de hoy' : `${hx.reservasHoy} reservas de hoy`} sin confirmar`
      : hx.cierresPorFacturar > 0
        ? `${hx.cierresPorFacturar === 1 ? '1 cierre' : `${hx.cierresPorFacturar} cierres`} por facturar`
        : hx.sinMovimiento > 0
          ? `${hx.sinMovimiento === 1 ? '1 oportunidad' : `${hx.sinMovimiento} oportunidades`} sin movimiento`
          : 'Sin reservas sin confirmar ni cierres pendientes';
  const motivoRc = !rc.listo
    ? 'Cargando'
    : rc.compromisosVencidos > 0
      ? `${rc.compromisosVencidos === 1 ? '1 compromiso vencido' : `${rc.compromisosVencidos} compromisos vencidos`}`
      : rc.sinContacto > 0
        ? `${rc.sinContacto === 1 ? '1 registro' : `${rc.sinContacto} registros`} sin contacto reciente`
        : 'Sin compromisos vencidos ni contactos atrasados';

  const pulso: PulsoArea[] = [
    fs.listo
      ? {
          id: 'fullservice',
          nombre: 'FullService',
          href: '/fullservice',
          acento: ACENTO.fullservice,
          listo: true,
          tono: tonoFs,
          motivo: motivoFs,
          valor: fs.facturado,
          formato: 'cop',
          etiqueta: `Facturado en ${e.mes}`,
          contexto: fs.porcentajeFacturacion !== null ? `${fs.porcentajeFacturacion} % de la meta del mes` : 'Sin meta de facturación este mes',
        }
      : pulsoVacio({ id: 'fullservice', nombre: 'FullService', href: '/fullservice', acento: ACENTO.fullservice, formato: 'cop', etiqueta: `Facturado en ${e.mes}` }),
    ia.listo
      ? {
          id: 'ia-academy',
          nombre: 'IA Academy',
          href: '/ia-academy',
          acento: ACENTO.ia,
          listo: true,
          tono: tonoIa,
          motivo: motivoIa,
          valor: ia.activas,
          formato: 'entero',
          etiqueta: 'Formaciones activas',
          contexto: ia.activas > 0 ? `Avance medio ${Math.round(ia.avancePromedio)} % de sesiones` : 'Ninguna en curso',
        }
      : pulsoVacio({ id: 'ia-academy', nombre: 'IA Academy', href: '/ia-academy', acento: ACENTO.ia, formato: 'entero', etiqueta: 'Formaciones activas' }),
    tl.listo
      ? {
          id: 'tech-leap',
          nombre: 'Tech Leap',
          href: '/tech-leap',
          acento: ACENTO.techLeap,
          listo: true,
          tono: tonoTl,
          motivo: motivoTl,
          valor: tl.pipelineActivo,
          formato: 'cop',
          etiqueta: 'Pipeline activo',
          contexto: `${tl.vacantesActivas === 1 ? '1 vacante activa' : `${tl.vacantesActivas} vacantes activas`}`,
        }
      : pulsoVacio({ id: 'tech-leap', nombre: 'Tech Leap', href: '/tech-leap', acento: ACENTO.techLeap, formato: 'cop', etiqueta: 'Pipeline activo' }),
    hx.listo
      ? {
          id: 'hubux',
          nombre: 'Hubux',
          href: '/hubux',
          acento: ACENTO.hubux,
          listo: true,
          tono: tonoHx,
          motivo: motivoHx,
          valor: hx.ocupacionHoy,
          formato: 'pct',
          etiqueta: 'Ocupación hoy',
          contexto: hx.espaciosActivos > 0 ? `${hx.espaciosActivos === 1 ? '1 espacio activo' : `${hx.espaciosActivos} espacios activos`}` : 'Sin espacios activos',
        }
      : pulsoVacio({ id: 'hubux', nombre: 'Hubux', href: '/hubux', acento: ACENTO.hubux, formato: 'pct', etiqueta: 'Ocupación hoy' }),
    rc.listo
      ? {
          id: 'red-campus',
          nombre: 'Red Campus',
          href: '/red-campus',
          acento: ACENTO.redCampus,
          listo: true,
          tono: tonoRc,
          motivo: motivoRc,
          valor: rc.aliadosActivos,
          formato: 'entero',
          etiqueta: 'Aliados activos',
          contexto: `${rc.oportunidadesEnCurso === 1 ? '1 oportunidad en curso' : `${rc.oportunidadesEnCurso} oportunidades en curso`}`,
        }
      : pulsoVacio({ id: 'red-campus', nombre: 'Red Campus', href: '/red-campus', acento: ACENTO.redCampus, formato: 'entero', etiqueta: 'Aliados activos' }),
  ];

  const avisosHx: AvisoBase[] = [];
  if (hx.listo && hx.reservasHoy > 0) {
    avisosHx.push({
      id: 'hx-reservas',
      titulo: hx.reservasHoy === 1 ? '1 reserva de hoy sin confirmar' : `${hx.reservasHoy} reservas de hoy sin confirmar`,
      detalle: 'Agendamiento · estado Reservado',
      meta: 'Hoy',
      href: '/hubux/agendamiento',
      urgente: true,
    });
  }
  if (hx.listo && hx.cierresPorFacturar > 0) {
    avisosHx.push({
      id: 'hx-facturar',
      titulo: hx.cierresPorFacturar === 1 ? '1 cierre listo para facturar' : `${hx.cierresPorFacturar} cierres listos para facturar`,
      detalle: 'Etapa Cerrado del CRM, todavía no Facturado',
      meta: 'Por facturar',
      href: '/hubux/facturacion',
      urgente: false,
    });
  }
  if (hx.listo && hx.sinMovimiento > 0) {
    avisosHx.push({
      id: 'hx-quietas',
      titulo: hx.sinMovimiento === 1 ? '1 oportunidad sin movimiento' : `${hx.sinMovimiento} oportunidades sin movimiento`,
      detalle: 'Activas con 5 días o más sin cambio',
      meta: '5+ d',
      href: '/hubux/oportunidades',
      urgente: false,
    });
  }

  const avisosFs = fs.listo ? conArea('FullService', fs.avisos) : [];
  const avisosIa = ia.listo && ia.solicitudesPendientes > 0
    ? conArea('IA Academy', [{
        id: 'ia-solicitudes',
        titulo: ia.solicitudesPendientes === 1 ? '1 solicitud de contacto pendiente' : `${ia.solicitudesPendientes} solicitudes de contacto pendientes`,
        detalle: 'Aún no se aprueban ni se rechazan',
        meta: 'Pendiente',
        href: '/ia-academy/solicitudes',
        urgente: false,
      }])
    : [];
  const avisosTlArea = tl.listo ? conArea('Tech Leap', tl.avisos) : [];
  const avisosHxArea = conArea('Hubux', avisosHx);
  const avisosRcArea = rc.listo ? conArea('Red Campus', rc.avisos) : [];

  const avisos = elegirAvisos([avisosFs, avisosIa, avisosTlArea, avisosHxArea, avisosRcArea]);

  const cifras: CifraDireccion[] = [];
  if (fs.listo) {
    cifras.push(
      {
        id: 'fs-facturado',
        area: 'FullService',
        etiqueta: `Facturado en ${e.mes}`,
        nota: 'Suma de facturas emitidas este mes. No es recaudo.',
        valor: fs.facturado,
        formato: 'cop',
        porcentaje: fs.porcentajeFacturacion,
        excesoEsBueno: true,
        href: '/fullservice',
      },
      {
        id: 'fs-recaudado',
        area: 'FullService',
        etiqueta: `Recaudado en ${e.mes}`,
        nota: 'Suma de recaudos de este mes, contra la meta de recaudo.',
        valor: fs.recaudado,
        formato: 'cop',
        porcentaje: fs.porcentajeRecaudo,
        excesoEsBueno: true,
        href: '/fullservice/cartera',
      },
    );
  }
  if (ia.listo) {
    cifras.push({
      id: 'ia-pipeline',
      area: 'IA Academy',
      etiqueta: 'Pipeline comercial',
      nota: 'Valor estimado de oportunidades abiertas. No es ingreso cobrado.',
      valor: ia.pipelineActivo,
      formato: 'cop',
      porcentaje: null,
      excesoEsBueno: true,
      href: '/ia-academy/oportunidades',
    });
  }
  if (tl.listo) {
    cifras.push({
      id: 'tl-pipeline',
      area: 'Tech Leap',
      etiqueta: 'Pipeline de empleabilidad',
      nota: 'Valor estimado de oportunidades abiertas. No es facturación Staffing.',
      valor: tl.pipelineActivo,
      formato: 'cop',
      porcentaje: null,
      excesoEsBueno: true,
      href: '/tech-leap/oportunidades',
    });
  }
  if (hx.listo) {
    cifras.push(
      {
        id: 'hx-por-facturar',
        area: 'Hubux',
        etiqueta: 'Por facturar',
        nota: 'Etapa Cerrado del CRM. No es una factura DIAN.',
        valor: hx.porFacturar,
        formato: 'cop',
        porcentaje: null,
        excesoEsBueno: true,
        href: '/hubux/facturacion',
      },
      {
        id: 'hx-facturado',
        area: 'Hubux',
        etiqueta: 'Marcado facturado',
        nota: 'Etapa Facturado del CRM, no un comprobante emitido.',
        valor: hx.facturado,
        formato: 'cop',
        porcentaje: null,
        excesoEsBueno: true,
        href: '/hubux/facturacion',
      },
    );
  }
  if (rc.listo && rc.presupuesto !== null && (rc.presupuesto > 0 || rc.ejecutado > 0)) {
    cifras.push({
      id: 'rc-presupuesto',
      area: 'Red Campus',
      etiqueta: 'Presupuesto de proyectos',
      nota: 'Suma de presupuestos. La barra es lo ejecutado (inversión + desembolso), no ingresos.',
      valor: rc.presupuesto,
      formato: 'cop',
      porcentaje: rc.porcentajeEjecutado,
      excesoEsBueno: false,
      href: '/red-campus/finanzas',
    });
  }

  const otrasEtapasFs = Math.max(0, fs.proyectosActivos - fs.start - fs.develop);
  const tasaIa = tasaONada(ia.tasaConversion, ia.ganadas, ia.perdidas);
  const tasaTl = tasaONada(tl.tasaConversion, tl.ganadas, tl.perdidas);

  const detalles: DetalleArea[] = [
    {
      id: 'fullservice',
      nombre: 'FullService',
      href: '/fullservice',
      listo: fs.listo,
      tono: tonoFs,
      metricas: [
        { etiqueta: 'Proyectos activos', valor: fs.proyectosActivos, formato: 'entero', contexto: `${fs.start} en comercial · ${fs.develop} en ejecución` },
        { etiqueta: 'Cartera vencida', valor: fs.carteraSaldo, formato: 'cop', contexto: fs.carteraFacturas > 0 ? `${fs.carteraFacturas === 1 ? '1 factura' : `${fs.carteraFacturas} facturas`}` : 'Sin facturas vencidas' },
        { etiqueta: 'Recaudado del mes', valor: fs.recaudado, formato: 'cop', contexto: fs.porcentajeRecaudo !== null ? `${fs.porcentajeRecaudo} % de la meta` : 'Sin meta de recaudo' },
      ],
      segmentos: [
        { etiqueta: 'Comercial', cantidad: fs.start, color: 'abierto' },
        { etiqueta: 'Ejecución', cantidad: fs.develop, color: 'bien' },
        { etiqueta: 'Otra etapa', cantidad: otrasEtapasFs, color: 'otros' },
      ],
    },
    {
      id: 'ia-academy',
      nombre: 'IA Academy',
      href: '/ia-academy',
      listo: ia.listo,
      tono: tonoIa,
      metricas: [
        { etiqueta: 'En formación', valor: ia.enFormacion, formato: 'entero', contexto: `${ia.formados} formados · ${ia.retirados} retirados` },
        { etiqueta: 'Pipeline', valor: ia.pipelineActivo, formato: 'cop', contexto: `${ia.ganadas} ganadas en el CRM` },
        { etiqueta: 'Conversión CRM', valor: tasaIa, formato: 'pct', contexto: tasaIa === null ? 'Aún no hay cierres' : 'Ganadas sobre ganadas + perdidas' },
      ],
      segmentos: [
        { etiqueta: 'En pipeline', cantidad: ia.abiertas, color: 'abierto' },
        { etiqueta: 'Ganadas', cantidad: ia.ganadas, color: 'bien' },
        { etiqueta: 'Perdidas', cantidad: ia.perdidas, color: 'critico' },
      ],
    },
    {
      id: 'tech-leap',
      nombre: 'Tech Leap',
      href: '/tech-leap',
      listo: tl.listo,
      tono: tonoTl,
      metricas: [
        { etiqueta: 'Vacantes activas', valor: tl.vacantesActivas, formato: 'entero' },
        { etiqueta: 'Sin movimiento', valor: tl.sinMovimiento, formato: 'entero', contexto: 'Oportunidades o vacantes activas, 7+ días' },
        { etiqueta: 'Conversión', valor: tasaTl, formato: 'pct', contexto: tasaTl === null ? 'Aún no hay cierres' : 'Ganadas sobre ganadas + perdidas' },
      ],
      segmentos: [
        { etiqueta: 'En pipeline', cantidad: tl.abiertas, color: 'abierto' },
        { etiqueta: 'Ganadas', cantidad: tl.ganadas, color: 'bien' },
        { etiqueta: 'Perdidas', cantidad: tl.perdidas, color: 'critico' },
      ],
    },
    {
      id: 'hubux',
      nombre: 'Hubux',
      href: '/hubux',
      listo: hx.listo,
      tono: tonoHx,
      metricas: [
        { etiqueta: 'Oportunidades activas', valor: hx.cantidadActivas, formato: 'entero', contexto: 'Todo menos Facturado, Perdido y Cancelado' },
        { etiqueta: 'Por facturar', valor: hx.porFacturar, formato: 'cop', contexto: hx.cierresPorFacturar === 1 ? '1 en etapa Cerrado' : `${hx.cierresPorFacturar} en etapa Cerrado` },
        { etiqueta: 'Sin movimiento', valor: hx.sinMovimiento, formato: 'entero', contexto: '5 días o más sin cambio' },
      ],
      segmentos: [
        { etiqueta: 'Pipeline', cantidad: Math.max(0, hx.cantidadActivas - hx.cierresPorFacturar), color: 'abierto' },
        { etiqueta: 'Por facturar', cantidad: hx.cierresPorFacturar, color: 'atencion' },
        { etiqueta: 'Facturado', cantidad: hx.facturadas, color: 'bien' },
      ],
    },
    {
      id: 'red-campus',
      nombre: 'Red Campus',
      href: '/red-campus',
      listo: rc.listo,
      tono: tonoRc,
      metricas: [
        { etiqueta: 'En curso', valor: rc.oportunidadesEnCurso, formato: 'entero' },
        { etiqueta: 'Compromisos vencidos', valor: rc.compromisosVencidos, formato: 'entero' },
        { etiqueta: 'Proyectos en ejecución', valor: rc.proyectosEnEjecucion, formato: 'entero', contexto: rc.porcentajeEjecutado !== null ? `${rc.porcentajeEjecutado} % del presupuesto ejecutado` : 'Sin presupuesto cargado' },
      ],
      segmentos: rc.fases,
    },
  ];

  const ordenarAvisosArea = (lista: AvisoDireccion[]) => elegirAvisos([lista], lista.length);

  const PALETA_CIRCULAR = [
    'hsl(var(--chart-1))',
    'hsl(var(--chart-bien))',
    'hsl(var(--chart-atencion))',
    'hsl(var(--serie-5))',
    'hsl(var(--chart-otros))',
  ];

  const serieMensualFs: PuntoXYDireccion[] = fs.serieMensual && fs.serieMensual.length > 0
    ? fs.serieMensual
    : [{ etiqueta: e.mes.slice(0, 3), tituloCompleto: e.mes, valor: fs.facturado, valor2: fs.recaudado }];

  const etapasIaXY: PuntoXYDireccion[] = ia.oportunidadesPorEtapa && ia.oportunidadesPorEtapa.length > 0
    ? ia.oportunidadesPorEtapa
    : [
        { etiqueta: 'Abiertas', valor: ia.abiertas },
        { etiqueta: 'Ganadas', valor: ia.ganadas },
        { etiqueta: 'Perdidas', valor: ia.perdidas },
      ];

  const etapasTlXY: PuntoXYDireccion[] = tl.oportunidadesPorEtapa && tl.oportunidadesPorEtapa.length > 0
    ? tl.oportunidadesPorEtapa
    : [
        { etiqueta: 'Abiertas', valor: tl.abiertas },
        { etiqueta: 'Ganadas', valor: tl.ganadas },
        { etiqueta: 'Perdidas', valor: tl.perdidas },
      ];

  const modalidadesTl = (tl.modalidades ?? []).filter((m) => m.cantidad > 0);
  const circularTl: GraficaCircularModelo = modalidadesTl.length > 0
    ? {
        variante: 'dona',
        titulo: 'Por modalidad',
        subtitulo: 'Distribución de oportunidades',
        etiquetaCentro: 'oport.',
        formato: 'entero',
        segmentos: modalidadesTl.map((m, i) => ({
          etiqueta: m.etiqueta,
          valor: m.cantidad,
          color: PALETA_CIRCULAR[i % PALETA_CIRCULAR.length],
        })),
      }
    : {
        variante: 'dona',
        titulo: 'Embudo comercial',
        subtitulo: 'Estado de oportunidades',
        etiquetaCentro: 'oport.',
        formato: 'entero',
        segmentos: [
          { etiqueta: 'En pipeline', valor: tl.abiertas, color: 'hsl(var(--chart-1))' },
          { etiqueta: 'Ganadas', valor: tl.ganadas, color: 'hsl(var(--chart-bien))' },
          { etiqueta: 'Perdidas', valor: tl.perdidas, color: 'hsl(var(--chart-critico))' },
        ],
      };

  const etapasHxXY: PuntoXYDireccion[] = hx.valorPorEtapa && hx.valorPorEtapa.length > 0
    ? hx.valorPorEtapa
    : [
        { etiqueta: 'Pipeline', valor: hx.pipelineActivo },
        { etiqueta: 'Por fact.', valor: hx.porFacturar },
        { etiqueta: 'Facturado', valor: hx.facturado },
      ];

  const tiposHx = (hx.tiposEspacio ?? []).filter((t) => t.cantidad > 0);
  const circularHx: GraficaCircularModelo = tiposHx.length > 0
    ? {
        variante: 'torta',
        titulo: 'Por tipo de espacio',
        subtitulo: 'Oportunidades registradas',
        etiquetaCentro: 'Oportunidades',
        formato: 'entero',
        segmentos: tiposHx.map((t, i) => ({
          etiqueta: t.etiqueta,
          valor: t.cantidad,
          color: PALETA_CIRCULAR[i % PALETA_CIRCULAR.length],
        })),
      }
    : {
        variante: 'torta',
        titulo: 'Estado comercial',
        subtitulo: 'Pipeline, por facturar y facturado',
        etiquetaCentro: 'Oportunidades',
        formato: 'entero',
        segmentos: [
          { etiqueta: 'Pipeline', valor: Math.max(0, hx.cantidadActivas - hx.cierresPorFacturar), color: 'hsl(var(--chart-1))' },
          { etiqueta: 'Por facturar', valor: hx.cierresPorFacturar, color: 'hsl(var(--chart-atencion))' },
          { etiqueta: 'Facturado', valor: hx.facturadas, color: 'hsl(var(--chart-bien))' },
        ],
      };

  const circularRc: GraficaCircularModelo = rc.presupuesto !== null && rc.presupuesto > 0
    ? {
        variante: 'dona',
        titulo: 'Ejecución presupuestal',
        subtitulo: 'Ejecutado sobre presupuesto total',
        etiquetaCentro: 'ejecutado',
        valorCentro: `${rc.porcentajeEjecutado ?? 0} %`,
        formato: 'cop',
        segmentos: rc.ejecutado > rc.presupuesto
          ? [
              { etiqueta: 'Presupuesto', valor: rc.presupuesto, color: 'hsl(var(--chart-1))' },
              { etiqueta: 'Sobreejecución', valor: rc.ejecutado - rc.presupuesto, color: 'hsl(var(--chart-critico))' },
            ]
          : [
              { etiqueta: 'Ejecutado', valor: rc.ejecutado, color: 'hsl(var(--chart-1))' },
              { etiqueta: 'Disponible', valor: Math.max(0, rc.presupuesto - rc.ejecutado), color: 'hsl(var(--chart-otros))' },
            ],
      }
    : {
        variante: 'dona',
        titulo: 'Estado de aliados',
        subtitulo: 'Gestión de relaciones',
        etiquetaCentro: 'aliados',
        formato: 'entero',
        segmentos: (rc.estadosAliados && rc.estadosAliados.length > 0
          ? rc.estadosAliados
          : [{ etiqueta: 'Activos', cantidad: rc.aliadosActivos }]
        ).map((s, i) => ({
          etiqueta: s.etiqueta,
          valor: s.cantidad,
          color: PALETA_CIRCULAR[i % PALETA_CIRCULAR.length],
        })),
      };

  const fichas: FichaAreaDireccion[] = [
    {
      id: 'fullservice',
      nombre: 'FullService',
      resumen: 'Facturación emitida, recaudo, cartera vencida y estado actual de proyectos del mes.',
      acento: ACENTO.fullservice,
      href: '/fullservice',
      listo: fs.listo,
      tono: tonoFs,
      motivo: motivoFs,
      indicadores: [
        {
          id: 'fs-facturado',
          etiqueta: `Facturado en ${e.mes}`,
          valor: fs.facturado,
          formato: 'cop',
          porcentaje: fs.porcentajeFacturacion,
          excesoEsBueno: true,
          contexto: fs.metaFacturacion !== null
            ? `Meta ${fmtCOP(fs.metaFacturacion)} · Facturas emitidas, no recaudo`
            : 'Facturas emitidas este mes · Sin meta definida',
          href: '/fullservice/facturacion',
        },
        {
          id: 'fs-recaudado',
          etiqueta: `Recaudado en ${e.mes}`,
          valor: fs.recaudado,
          formato: 'cop',
          porcentaje: fs.porcentajeRecaudo,
          excesoEsBueno: true,
          contexto: fs.metaRecaudo !== null
            ? `Meta ${fmtCOP(fs.metaRecaudo)} · Recaudos registrados este mes`
            : 'Recaudos del mes · Sin meta definida',
          href: '/fullservice/cartera',
        },
        {
          id: 'fs-cartera',
          etiqueta: 'Cartera vencida',
          valor: fs.carteraSaldo,
          formato: 'cop',
          contexto: fs.carteraFacturas > 0 ? `${fs.carteraFacturas === 1 ? '1 factura vencida' : `${fs.carteraFacturas} facturas vencidas`}` : 'Sin facturas vencidas',
          href: '/fullservice/cartera',
        },
        {
          id: 'fs-proyectos',
          etiqueta: 'Proyectos activos',
          valor: fs.proyectosActivos,
          formato: 'entero',
          contexto: `${fs.start} en comercial · ${fs.develop} en ejecución`,
          href: '/fullservice/proyectos',
        },
      ],
      distribuciones: [
        {
          id: 'fs-etapas',
          titulo: 'Distribución de proyectos activos',
          descripcion: 'Reparto de proyectos abiertos según su etapa operativa.',
          segmentos: [
            { etiqueta: 'Comercial', cantidad: fs.start, color: 'abierto' },
            { etiqueta: 'Ejecución', cantidad: fs.develop, color: 'bien' },
            { etiqueta: 'Otra etapa', cantidad: otrasEtapasFs, color: 'otros' },
          ],
        },
      ],
      graficaXY: {
        titulo: 'Facturación vs Recaudo',
        subtitulo: 'Comparativo mensual (últimos 6 meses)',
        serie1Nombre: 'Facturado',
        serie2Nombre: 'Recaudado',
        formato: 'cop',
        color1: 'hsl(var(--chart-1))',
        color2: 'hsl(var(--chart-bien))',
        datos: serieMensualFs,
        vacio: 'Sin facturación ni recaudos en los últimos 6 meses.',
      },
      graficaCircular: {
        variante: 'dona',
        titulo: 'Proyectos por etapa',
        subtitulo: 'Proyectos activos',
        etiquetaCentro: 'proyectos',
        formato: 'entero',
        segmentos: [
          { etiqueta: 'Comercial', valor: fs.start, color: 'hsl(var(--chart-1))' },
          { etiqueta: 'Ejecución', valor: fs.develop, color: 'hsl(var(--chart-bien))' },
          ...(otrasEtapasFs > 0 ? [{ etiqueta: 'Otra etapa', valor: otrasEtapasFs, color: 'hsl(var(--chart-otros))' }] : []),
        ],
      },
      avisos: ordenarAvisosArea(avisosFs),
      enlaces: [
        { etiqueta: 'Proyectos', href: '/fullservice/proyectos' },
        { etiqueta: 'Facturación', href: '/fullservice/facturacion' },
        { etiqueta: 'Cartera', href: '/fullservice/cartera' },
        { etiqueta: 'Proyección', href: '/fullservice/proyeccion' },
      ],
    },
    {
      id: 'ia-academy',
      nombre: 'IA Academy',
      resumen: 'Formaciones en curso, avance de sesiones, estudiantes y embudo comercial del área.',
      acento: ACENTO.ia,
      href: '/ia-academy',
      listo: ia.listo,
      tono: tonoIa,
      motivo: motivoIa,
      indicadores: [
        {
          id: 'ia-formaciones',
          etiqueta: 'Formaciones activas',
          valor: ia.activas,
          formato: 'entero',
          porcentaje: ia.activas > 0 ? Math.round(ia.avancePromedio) : null,
          excesoEsBueno: true,
          contexto: ia.activas > 0 ? 'Avance promedio de sesiones realizadas' : 'Ninguna formación en curso',
          href: '/ia-academy/formaciones',
        },
        {
          id: 'ia-estudiantes',
          etiqueta: 'En formación',
          valor: ia.enFormacion,
          formato: 'entero',
          contexto: `${ia.formados} formados · ${ia.retirados} retirados`,
          href: '/ia-academy/estudiantes',
        },
        {
          id: 'ia-pipeline',
          etiqueta: 'Pipeline comercial',
          valor: ia.pipelineActivo,
          formato: 'cop',
          contexto: `${ia.abiertas === 1 ? '1 oportunidad abierta' : `${ia.abiertas} oportunidades abiertas`}. No es ingreso cobrado.`,
          href: '/ia-academy/oportunidades',
        },
        {
          id: 'ia-conversion',
          etiqueta: 'Conversión CRM',
          valor: tasaIa,
          formato: 'pct',
          porcentaje: tasaIa,
          excesoEsBueno: true,
          contexto: tasaIa === null ? 'Aún no hay cierres registrados' : `${ia.ganadas} ganadas · ${ia.perdidas} perdidas`,
          href: '/ia-academy/oportunidades',
        },
      ],
      distribuciones: [
        {
          id: 'ia-dist-estudiantes',
          titulo: 'Estado de estudiantes',
          descripcion: 'Población total según su estado académico.',
          segmentos: [
            { etiqueta: 'En formación', cantidad: ia.enFormacion, color: 'abierto' },
            { etiqueta: 'Formados', cantidad: ia.formados, color: 'bien' },
            { etiqueta: 'Retirados', cantidad: ia.retirados, color: 'critico' },
          ],
        },
        {
          id: 'ia-dist-embudo',
          titulo: 'Embudo comercial',
          descripcion: 'Oportunidades del CRM por resultado.',
          segmentos: [
            { etiqueta: 'En pipeline', cantidad: ia.abiertas, color: 'abierto' },
            { etiqueta: 'Ganadas', cantidad: ia.ganadas, color: 'bien' },
            { etiqueta: 'Perdidas', cantidad: ia.perdidas, color: 'critico' },
          ],
        },
      ],
      graficaXY: {
        titulo: 'Oportunidades CRM por etapa',
        subtitulo: 'Distribución del embudo comercial',
        serie1Nombre: 'Oportunidades',
        formato: 'entero',
        color1: ACENTO.ia,
        datos: etapasIaXY,
        vacio: 'Sin oportunidades registradas en IA Academy.',
      },
      graficaCircular: {
        variante: 'torta',
        titulo: 'Estado de estudiantes',
        subtitulo: 'Población académica',
        etiquetaCentro: 'Estudiantes',
        formato: 'entero',
        segmentos: [
          { etiqueta: 'En formación', valor: ia.enFormacion, color: 'hsl(var(--chart-1))' },
          { etiqueta: 'Formados', valor: ia.formados, color: 'hsl(var(--chart-bien))' },
          { etiqueta: 'Retirados', valor: ia.retirados, color: 'hsl(var(--chart-critico))' },
        ],
      },
      avisos: ordenarAvisosArea(avisosIa),
      enlaces: [
        { etiqueta: 'Formaciones', href: '/ia-academy/formaciones' },
        { etiqueta: 'Estudiantes', href: '/ia-academy/estudiantes' },
        { etiqueta: 'Oportunidades', href: '/ia-academy/oportunidades' },
        { etiqueta: 'Solicitudes', href: '/ia-academy/solicitudes' },
      ],
    },
    {
      id: 'tech-leap',
      nombre: 'Tech Leap',
      resumen: 'Pipeline de empleabilidad, cierres ganados, vacantes activas y control de tareas.',
      acento: ACENTO.techLeap,
      href: '/tech-leap',
      listo: tl.listo,
      tono: tonoTl,
      motivo: motivoTl,
      indicadores: [
        {
          id: 'tl-pipeline',
          etiqueta: 'Pipeline de empleabilidad',
          valor: tl.pipelineActivo,
          formato: 'cop',
          contexto: `${tl.abiertas === 1 ? '1 oportunidad abierta' : `${tl.abiertas} oportunidades abiertas`}. No es facturación Staffing.`,
          href: '/tech-leap/oportunidades',
        },
        {
          id: 'tl-ganado',
          etiqueta: 'Valor ganado',
          valor: tl.ganado,
          formato: 'cop',
          porcentaje: tasaTl,
          excesoEsBueno: true,
          contexto: tasaTl === null ? 'Aún no hay cierres registrados' : `${tl.ganadas} ganadas · ${tl.perdidas} perdidas (conversión)`,
          href: '/tech-leap/oportunidades',
        },
        {
          id: 'tl-vacantes',
          etiqueta: 'Vacantes activas',
          valor: tl.vacantesActivas,
          formato: 'entero',
          contexto: tl.sinMovimiento > 0 ? `${tl.sinMovimiento} procesos con 7+ días sin cambio` : 'Sin procesos detenidos (7+ días)',
          href: '/tech-leap/vacantes',
        },
        {
          id: 'tl-tareas',
          etiqueta: 'Tareas vencidas',
          valor: tl.tareasVencidas,
          formato: 'entero',
          contexto: tl.tareasVencidas > 0 ? 'Pendientes o en progreso con fecha pasada' : 'Sin tareas vencidas',
          href: '/tech-leap/tareas',
        },
      ],
      distribuciones: [
        {
          id: 'tl-embudo',
          titulo: 'Embudo de oportunidades',
          descripcion: 'Distribución entre oportunidades abiertas, ganadas y perdidas.',
          segmentos: [
            { etiqueta: 'En pipeline', cantidad: tl.abiertas, color: 'abierto' },
            { etiqueta: 'Ganadas', cantidad: tl.ganadas, color: 'bien' },
            { etiqueta: 'Perdidas', cantidad: tl.perdidas, color: 'critico' },
          ],
        },
      ],
      graficaXY: {
        titulo: 'Pipeline por etapa',
        subtitulo: 'Oportunidades en gestión y cierre',
        serie1Nombre: 'Oportunidades',
        formato: 'entero',
        color1: ACENTO.techLeap,
        datos: etapasTlXY,
        vacio: 'Sin oportunidades registradas en Tech Leap.',
      },
      graficaCircular: circularTl,
      avisos: ordenarAvisosArea(avisosTlArea),
      enlaces: [
        { etiqueta: 'Oportunidades', href: '/tech-leap/oportunidades' },
        { etiqueta: 'Vacantes', href: '/tech-leap/vacantes' },
        { etiqueta: 'Tareas', href: '/tech-leap/tareas' },
        { etiqueta: 'Reportes', href: '/tech-leap/reportes' },
      ],
    },
    {
      id: 'hubux',
      nombre: 'Hubux',
      resumen: 'Ocupación diaria de espacios, reservas por confirmar y avance comercial del ecosistema.',
      acento: ACENTO.hubux,
      href: '/hubux',
      listo: hx.listo,
      tono: tonoHx,
      motivo: motivoHx,
      indicadores: [
        {
          id: 'hx-ocupacion',
          etiqueta: 'Ocupación hoy',
          valor: hx.ocupacionHoy,
          formato: 'pct',
          porcentaje: hx.ocupacionHoy,
          excesoEsBueno: true,
          contexto: hx.espaciosActivos > 0 ? `${hx.espaciosActivos === 1 ? '1 espacio activo' : `${hx.espaciosActivos} espacios activos`}` : 'Sin espacios activos',
          href: '/hubux/agendamiento',
        },
        {
          id: 'hx-pipeline',
          etiqueta: 'Pipeline activo',
          valor: hx.pipelineActivo,
          formato: 'cop',
          contexto: `${hx.cantidadActivas} activas · ${hx.sinMovimiento > 0 ? `${hx.sinMovimiento} sin movimiento (5+ d)` : 'con movimiento reciente'}`,
          href: '/hubux/oportunidades',
        },
        {
          id: 'hx-por-facturar',
          etiqueta: 'Por facturar',
          valor: hx.porFacturar,
          formato: 'cop',
          contexto: `${hx.cierresPorFacturar === 1 ? '1 en etapa Cerrado' : `${hx.cierresPorFacturar} en etapa Cerrado`}. No es factura DIAN.`,
          href: '/hubux/facturacion',
        },
        {
          id: 'hx-facturado',
          etiqueta: 'Marcado facturado',
          valor: hx.facturado,
          formato: 'cop',
          contexto: `${hx.facturadas === 1 ? '1 en etapa Facturado' : `${hx.facturadas} en etapa Facturado`}. Etapa CRM.`,
          href: '/hubux/facturacion',
        },
      ],
      distribuciones: [
        {
          id: 'hx-estado',
          titulo: 'Estado comercial de oportunidades',
          descripcion: 'Reparto entre pipeline abierto, cierres por facturar y marcados como facturados.',
          segmentos: [
            { etiqueta: 'Pipeline', cantidad: Math.max(0, hx.cantidadActivas - hx.cierresPorFacturar), color: 'abierto' },
            { etiqueta: 'Por facturar', cantidad: hx.cierresPorFacturar, color: 'atencion' },
            { etiqueta: 'Facturado', cantidad: hx.facturadas, color: 'bien' },
          ],
        },
      ],
      graficaXY: {
        titulo: 'Valor comercial por etapa',
        subtitulo: 'Flujo del pipeline de Hubux (COP)',
        serie1Nombre: 'Valor',
        formato: 'cop',
        color1: ACENTO.hubux,
        datos: etapasHxXY,
        vacio: 'Sin valor comercial registrado en las etapas de Hubux.',
      },
      graficaCircular: circularHx,
      avisos: ordenarAvisosArea(avisosHxArea),
      enlaces: [
        { etiqueta: 'Agendamiento', href: '/hubux/agendamiento' },
        { etiqueta: 'Oportunidades', href: '/hubux/oportunidades' },
        { etiqueta: 'Facturación', href: '/hubux/facturacion' },
        { etiqueta: 'Reportes', href: '/hubux/reportes' },
      ],
    },
    {
      id: 'red-campus',
      nombre: 'Red Campus',
      resumen: 'Aliados estratégicos activos, oportunidades por fase, compromisos y ejecución presupuestal.',
      acento: ACENTO.redCampus,
      href: '/red-campus',
      listo: rc.listo,
      tono: tonoRc,
      motivo: motivoRc,
      indicadores: [
        {
          id: 'rc-aliados',
          etiqueta: 'Aliados activos',
          valor: rc.aliadosActivos,
          formato: 'entero',
          contexto: rc.sinContacto > 0 ? `${rc.sinContacto} registros sin contacto reciente (15+ d)` : 'Seguimiento de contactos al día',
          href: '/red-campus/aliados',
        },
        {
          id: 'rc-oportunidades',
          etiqueta: 'Oportunidades en curso',
          valor: rc.oportunidadesEnCurso,
          formato: 'entero',
          contexto: `${rc.proyectosEnEjecucion === 1 ? '1 proyecto en ejecución' : `${rc.proyectosEnEjecucion} proyectos en ejecución`}`,
          href: '/red-campus/oportunidades',
        },
        {
          id: 'rc-compromisos',
          etiqueta: 'Compromisos vencidos',
          valor: rc.compromisosVencidos,
          formato: 'entero',
          contexto: rc.compromisosVencidos > 0 ? 'Requieren seguimiento prioritario' : 'Sin compromisos vencidos',
          href: '/red-campus/compromisos',
        },
        {
          id: 'rc-presupuesto',
          etiqueta: 'Presupuesto de proyectos',
          valor: rc.presupuesto,
          formato: 'cop',
          porcentaje: rc.porcentajeEjecutado,
          excesoEsBueno: false,
          contexto: rc.presupuesto !== null && rc.porcentajeEjecutado !== null
            ? `Ejecutado ${fmtCOP(rc.ejecutado)} (inversión + desembolso), no ingresos`
            : 'Sin presupuesto cargado',
          href: '/red-campus/finanzas',
        },
      ],
      distribuciones: [
        {
          id: 'rc-fases',
          titulo: 'Oportunidades en curso por fase',
          descripcion: 'Conteo de oportunidades activas en cada etapa de gestión.',
          segmentos: rc.fases,
        },
      ],
      graficaXY: {
        titulo: 'Oportunidades por fase',
        subtitulo: 'Gestión activa de alianzas',
        serie1Nombre: 'En curso',
        formato: 'entero',
        color1: ACENTO.redCampus,
        datos: rc.fases.map((f) => ({
          etiqueta: f.etiqueta.length > 10 ? `${f.etiqueta.slice(0, 9)}.` : f.etiqueta,
          tituloCompleto: f.etiqueta,
          valor: f.cantidad,
        })),
        vacio: 'Sin oportunidades en curso en Red Campus.',
      },
      graficaCircular: circularRc,
      avisos: ordenarAvisosArea(avisosRcArea),
      enlaces: [
        { etiqueta: 'Aliados', href: '/red-campus/aliados' },
        { etiqueta: 'Oportunidades', href: '/red-campus/oportunidades' },
        { etiqueta: 'Compromisos', href: '/red-campus/compromisos' },
        { etiqueta: 'Proyectos', href: '/red-campus/proyectos' },
        { etiqueta: 'Finanzas', href: '/red-campus/finanzas' },
      ],
    },
  ];

  const contarPendientes = (lista: AvisoDireccion[]) => ({
    urgentes: lista.filter((a) => a.urgente).length,
    atencion: lista.filter((a) => !a.urgente).length,
  });

  const graficaResumenXY: GraficaXYModelo = {
    titulo: 'Pendientes por área',
    subtitulo: 'Alertas activas en la ventana',
    serie1Nombre: 'Urgentes',
    serie2Nombre: 'Atención',
    apilada: true,
    formato: 'entero',
    color1: 'hsl(var(--chart-critico))',
    color2: 'hsl(var(--chart-atencion))',
    datos: [
      { etiqueta: 'FS', tituloCompleto: 'FullService', valor: contarPendientes(avisosFs).urgentes, valor2: contarPendientes(avisosFs).atencion },
      { etiqueta: 'IA', tituloCompleto: 'IA Academy', valor: contarPendientes(avisosIa).urgentes, valor2: contarPendientes(avisosIa).atencion },
      { etiqueta: 'TL', tituloCompleto: 'Tech Leap', valor: contarPendientes(avisosTlArea).urgentes, valor2: contarPendientes(avisosTlArea).atencion },
      { etiqueta: 'HX', tituloCompleto: 'Hubux', valor: contarPendientes(avisosHxArea).urgentes, valor2: contarPendientes(avisosHxArea).atencion },
      { etiqueta: 'RC', tituloCompleto: 'Red Campus', valor: contarPendientes(avisosRcArea).urgentes, valor2: contarPendientes(avisosRcArea).atencion },
    ],
    vacio: 'Sin alertas activas en las cinco áreas.',
  };

  const listasPulso = pulso.filter((p) => p.listo);
  const graficaResumenCircular: GraficaCircularModelo = {
    variante: 'dona',
    titulo: 'Salud de las áreas',
    subtitulo: 'Estado operativo actual',
    etiquetaCentro: 'áreas',
    formato: 'entero',
    segmentos: [
      { etiqueta: 'Al día', valor: listasPulso.filter((p) => p.tono === 'al-dia').length, color: 'hsl(var(--chart-bien))' },
      { etiqueta: 'Atención', valor: listasPulso.filter((p) => p.tono === 'atencion').length, color: 'hsl(var(--chart-atencion))' },
      { etiqueta: 'Urgente', valor: listasPulso.filter((p) => p.tono === 'urgente').length, color: 'hsl(var(--chart-critico))' },
    ],
    vacio: 'Cargando estado de las áreas.',
  };

  return { pulso, avisos, cifras, detalles, fichas, graficaResumenXY, graficaResumenCircular };
}
