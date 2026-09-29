// Exportación a PDF de la pantalla de Reportes Tech Leap (§8.4 de la especificación: "PDF para
// reportes ejecutivos"). Reutiliza jsPDF + jspdf-autotable, ya presentes en el proyecto para la
// cotización de Proyectos (ver FaseCotizacion.tsx) — mismo patrón de tablas (fillColor azul de
// marca, `(doc as any).lastAutoTable.finalY` para encadenar secciones).
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { EtapaOportunidadTechLeap, ETAPAS_OPORTUNIDAD_TECH_LEAP, formatMonedaCop } from './oportunidadesData';

const AZUL_MARCA: [number, number, number] = [30, 58, 138];

interface KpisReporteTechLeap {
  empresasContactadas: number;
  oportunidadesGeneradas: number;
  vacantesActivas: number;
  candidatosPresentados: number;
  entrevistasRealizadas: number;
  candidatosSeleccionados: number;
  vinculacionesEfectivas: number;
  tasaConversion: number;
  procesosSinMovimiento: number;
}

interface FacturacionPDF {
  facturasPorCobrar: number;
  valorPorCobrar: number;
  ingresosPeriodo: number;
  clientesActivos: number;
  empresasRecurrentes: number;
  empresasConVinculacion: number;
}

interface ResultadoResponsablePDF {
  responsable: string;
  total: number;
  ganadas: number;
  perdidas: number;
  valorGanado: number;
}

interface DesempenoCanalPDF {
  canal: string;
  total: number;
  ganadas: number;
}

interface FiltrosAplicadosReporte {
  fechaDesde: string;
  fechaHasta: string;
  modalidad: string;
  responsable: string;
  ciudad: string;
}

function headStyles() {
  return { fillColor: AZUL_MARCA, textColor: [255, 255, 255] as [number, number, number], fontStyle: 'bold' as const, fontSize: 9 };
}

function bodyStyles() {
  return { fontSize: 8.5, cellPadding: 2.5, font: 'helvetica' };
}

export function exportarReportesTechLeapPDF(params: {
  kpis: KpisReporteTechLeap;
  cantidadGanadas: number;
  cantidadPerdidas: number;
  tiempoPromedioCubrirVacante: number | null;
  muestraTiempoCubrimiento: number;
  tiempoRespuestaEmpresa: { promedio: number | null; muestra: number };
  tiempoRespuestaCandidato: { promedio: number | null; muestra: number };
  porEtapa: Record<EtapaOportunidadTechLeap, { cantidad: number; totalValor: number }>;
  resultadosPorResponsable: ResultadoResponsablePDF[];
  desempenoPorCanal: DesempenoCanalPDF[];
  filtros: FiltrosAplicadosReporte;
  /** Sin permiso para ver valores comerciales, el PDF omite las columnas de dinero. */
  facturacion: FacturacionPDF;
  /** Montos de facturación solo con permiso (valores de vinculación). */
  mostrarValoresVinculacion: boolean;
  mostrarValores: boolean;
}) {
  const {
    kpis, cantidadGanadas, cantidadPerdidas, tiempoPromedioCubrirVacante, muestraTiempoCubrimiento,
    tiempoRespuestaEmpresa, tiempoRespuestaCandidato, porEtapa, resultadosPorResponsable, desempenoPorCanal, filtros, mostrarValores, facturacion, mostrarValoresVinculacion,
  } = params;

  const doc = new jsPDF();
  const marginX = 14;
  let y = 20;

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Reporte de Tech Leap', marginX, y);
  y += 6;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text('Campuslands — Empleabilidad', marginX, y);
  y += 8;

  const filtrosTexto: string[] = [];
  if (filtros.fechaDesde || filtros.fechaHasta) {
    filtrosTexto.push(`Fechas: ${filtros.fechaDesde || 'inicio'} a ${filtros.fechaHasta || 'hoy'}`);
  }
  if (filtros.modalidad !== 'Todas') filtrosTexto.push(`Modalidad: ${filtros.modalidad}`);
  if (filtros.responsable !== 'Todos') filtrosTexto.push(`Responsable: ${filtros.responsable}`);
  if (filtros.ciudad !== 'Todas') filtrosTexto.push(`Ciudad: ${filtros.ciudad}`);

  doc.setFontSize(8.5);
  doc.text(
    `Generado el ${new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' })}`,
    marginX,
    y,
  );
  y += 4.5;
  doc.text(
    filtrosTexto.length > 0 ? `Filtros aplicados: ${filtrosTexto.join(' · ')}` : 'Sin filtros aplicados (todos los datos)',
    marginX,
    y,
  );
  doc.setTextColor(0);
  y += 8;

  const kpiRows: string[][] = [
    ['Empresas contactadas', String(kpis.empresasContactadas)],
    ['Oportunidades generadas', `${kpis.oportunidadesGeneradas} (${cantidadGanadas} ganadas · ${cantidadPerdidas} perdidas)`],
    ['Vacantes activas', String(kpis.vacantesActivas)],
    ['Candidatos presentados', String(kpis.candidatosPresentados)],
    ['Entrevistas realizadas', String(kpis.entrevistasRealizadas)],
    ['Candidatos seleccionados', String(kpis.candidatosSeleccionados)],
    ['Vinculaciones efectivas', String(kpis.vinculacionesEfectivas)],
    ['Tasa de conversión', `${kpis.tasaConversion}%`],
    ['Procesos sin movimiento', String(kpis.procesosSinMovimiento)],
    ['Facturas por cobrar', mostrarValoresVinculacion ? `${facturacion.facturasPorCobrar} (${formatMonedaCop(facturacion.valorPorCobrar)})` : String(facturacion.facturasPorCobrar)],
    ...(mostrarValoresVinculacion ? [['Ingresos del período', formatMonedaCop(facturacion.ingresosPeriodo)]] : []),
    ['Clientes activos', String(facturacion.clientesActivos)],
    ['Empresas recurrentes', `${facturacion.empresasRecurrentes} de ${facturacion.empresasConVinculacion}`],
    [
      'Tiempo promedio para cubrir vacante',
      tiempoPromedioCubrirVacante !== null
        ? `${tiempoPromedioCubrirVacante} día(s) (muestra: ${muestraTiempoCubrimiento})`
        : 'Sin datos suficientes',
    ],
    [
      'Tiempo de respuesta — empresa',
      tiempoRespuestaEmpresa.promedio !== null
        ? `${tiempoRespuestaEmpresa.promedio} día(s) (muestra: ${tiempoRespuestaEmpresa.muestra})`
        : 'Sin datos suficientes',
    ],
    [
      'Tiempo de respuesta — candidato',
      tiempoRespuestaCandidato.promedio !== null
        ? `${tiempoRespuestaCandidato.promedio} día(s) (muestra: ${tiempoRespuestaCandidato.muestra})`
        : 'Sin datos suficientes',
    ],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Indicador', 'Valor']],
    body: kpiRows,
    theme: 'grid',
    headStyles: headStyles(),
    styles: bodyStyles(),
    columnStyles: { 0: { cellWidth: 95 } },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 10;

  const pipelineRows = ETAPAS_OPORTUNIDAD_TECH_LEAP.map((etapa) => [
    etapa,
    String(porEtapa[etapa]?.cantidad || 0),
    ...(mostrarValores ? [formatMonedaCop(porEtapa[etapa]?.totalValor || 0)] : []),
  ]);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Pipeline de Oportunidades por Etapa', marginX, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    head: [['Etapa', 'Cantidad', ...(mostrarValores ? ['Valor Total'] : [])]],
    body: pipelineRows,
    theme: 'grid',
    headStyles: headStyles(),
    styles: bodyStyles(),
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 10;
  if (y > 250) { doc.addPage(); y = 20; }

  if (resultadosPorResponsable.length > 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Resultados por Responsable', marginX, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Responsable', 'Total', 'Ganadas', 'Perdidas', ...(mostrarValores ? ['Valor Ganado'] : [])]],
      body: resultadosPorResponsable.map((r) => [
        r.responsable, String(r.total), String(r.ganadas), String(r.perdidas), ...(mostrarValores ? [formatMonedaCop(r.valorGanado)] : []),
      ]),
      theme: 'grid',
      headStyles: headStyles(),
      styles: bodyStyles(),
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 10;
    if (y > 250) { doc.addPage(); y = 20; }
  }

  if (desempenoPorCanal.length > 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Desempeño por Canal de Prospección', marginX, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Canal', 'Oportunidades', 'Ganadas', 'Tasa']],
      body: desempenoPorCanal.map((c) => [
        c.canal, String(c.total), String(c.ganadas), `${c.total > 0 ? Math.round((c.ganadas / c.total) * 100) : 0}%`,
      ]),
      theme: 'grid',
      headStyles: headStyles(),
      styles: bodyStyles(),
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const totalPages = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(150);
    doc.text(`Página ${i} de ${totalPages}`, 195, 290, { align: 'right' });
  }

  doc.save(`reporte_tech_leap_${new Date().toISOString().slice(0, 10)}.pdf`);
}
