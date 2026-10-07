import jsPDF from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import type { CotizacionItem, Empresa, Proyecto } from '@/types';
import { HOUR_FACTOR, aplanarFilas, formatCurrency } from './cotizacionFormato';

export interface DatosPdfCotizacion {
  proyecto: Proyecto;
  empresas: Empresa[];
  items: CotizacionItem[];
  margen: number;
  observaciones: string;
  /** Costo total de TODA la cotización (se usa cuando no se filtran módulos). */
  totalCosto: number;
  calcNodeStats: (node: CotizacionItem) => { costo: number; totalesRoles: Record<string, number>; totalDias: number };
  /** Módulos de primer nivel a incluir; sin esto, se exporta todo. */
  filteredItemIds?: string[];
  unit?: 'dias' | 'horas';
}

/** Genera y descarga el PDF de la cotización comercial (logo, datos del cliente, tabla de módulos con su valor y total). */
export async function generarPdfCotizacion({ proyecto, empresas, items, margen, observaciones, totalCosto, calcNodeStats, filteredItemIds, unit = 'dias' }: DatosPdfCotizacion): Promise<void> {
  const doc = new jsPDF();
  const factorMargen = 1 - (margen / 100);

  // Filter items if requested
  let rowsToExport = aplanarFilas(items);
  if (filteredItemIds && filteredItemIds.length > 0) {
    // Find the items and their descendants
    const selectedTopLevel = items.filter(i => filteredItemIds.includes(i.id));
    rowsToExport = aplanarFilas(selectedTopLevel);
  }
  
  // Recalculate totals for the PDF based only on selected items
  const calculateFilteredCosto = (nodes: CotizacionItem[]) => {
    let total = 0;
    nodes.forEach(node => {
      if (filteredItemIds ? filteredItemIds.includes(node.id) : true) {
        const stats = calcNodeStats(node);
        total += stats.costo;
      }
    });
    return total;
  };
  const exportTotalCosto = filteredItemIds && filteredItemIds.length > 0
    ? calculateFilteredCosto(items.filter(i => filteredItemIds.includes(i.id)))
    : totalCosto;
    
  const exportPrecioVenta = exportTotalCosto / factorMargen;

  // Colors
  const DARK_BLUE = [30, 58, 138]; // #1e3a8a
  const TEXT_GRAY = [60, 60, 60];
  const LIGHT_GRAY = [245, 247, 250];

  // --- HEADER: BRANDING ---
  // Dark Blue Accent Bar at the top
  doc.setFillColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
  doc.rect(0, 0, 210, 15, 'F');

  // Logo
  const logoUrl = '/logo.png';
  const img = new Image();
  img.src = logoUrl;
  await new Promise((resolve) => {
    img.onload = resolve;
    img.onerror = resolve;
  });

  const logoMaxWidth = 40;
  const logoMaxHeight = 20;
  let logoWidth = logoMaxWidth;
  let logoHeight = img.height > 0 ? (img.height * logoWidth) / img.width : 15;
  if (logoHeight > logoMaxHeight) {
    logoHeight = logoMaxHeight;
    logoWidth = (img.width * logoHeight) / img.height;
  }

  doc.addImage(img, 'PNG', 15, 20, logoWidth, logoHeight);

  // Company Info (Right Aligned in Header Area)
  doc.setTextColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('CAMPUSLANDS S.A.S BIC', 195, 28, { align: 'right' });
  
  doc.setTextColor(100, 100, 100);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('NIT: 901.393.686', 195, 33, { align: 'right' });
  doc.text('Zona Franca Santander, Edificio Zenith, piso 6', 195, 37, { align: 'right' });
  doc.text('Floridablanca, Santander, Colombia', 195, 41, { align: 'right' });

  // Document Title
  doc.setTextColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text('COTIZACIÓN COMERCIAL', 15, 55);
  
  doc.setDrawColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
  doc.setLineWidth(1.5);
  doc.line(15, 58, 80, 58);

  // --- CLIENT & PROJECT INFO SECTION ---
  const sectionY = 65;
  doc.setFillColor(LIGHT_GRAY[0], LIGHT_GRAY[1], LIGHT_GRAY[2]);
  doc.roundedRect(15, sectionY, 180, 30, 2, 2, 'F');

  // Labels
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
  doc.text('INFORMACIÓN DEL CLIENTE', 25, sectionY + 8);
  doc.text('DETALLES DEL PROYECTO', 110, sectionY + 8);

  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.2);
  doc.line(105, sectionY + 5, 105, sectionY + 25);

  // Values
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(TEXT_GRAY[0], TEXT_GRAY[1], TEXT_GRAY[2]);
  const empresaCliente = empresas.find(e => e.id === proyecto.empresaId);
  doc.text(`Nombre: ${empresaCliente?.nombre || proyecto.empresaNombre || 'N/A'}`, 25, sectionY + 15);
  doc.text(`Fecha: ${new Date().toLocaleDateString('es-CO')}`, 25, sectionY + 20);
  
  doc.text(`Proyecto: ${proyecto.nombre}`, 110, sectionY + 15);
  doc.text(`Moneda: COP`, 110, sectionY + 20);

  // --- TABLE SECTION ---
  const tableStartY = 105;

  // Table Data
  const tableRows = rowsToExport.map(item => {
    const stats = calcNodeStats(item);
    const saleValue = stats.costo / factorMargen;
    const indentation = '  '.repeat(item.level);

    const timeVal = unit === 'horas' ? (stats.totalDias / HOUR_FACTOR) : stats.totalDias;
    const timeLabel = `${timeVal.toFixed(1)} ${unit === 'horas' ? 'h' : 'd'}`;

    const row = [
      `${indentation}${item.nombre}`, 
      item.fase || '-',
      timeLabel
    ];

    // Only show value for top-level modules (level 0)
    row.push(item.level === 0 ? formatCurrency(saleValue) : '-');

    return row;
  });

  const columns = [
    { header: 'Módulo / Tarea', dataKey: 'nombre' },
    { header: 'Fase', dataKey: 'fase' },
    { header: `Tiempo (${unit === 'horas' ? 'H' : 'D'})`, dataKey: 'tiempo' },
    { header: 'Valor', dataKey: 'valor' },
  ];

  // Footer/Totals Data
  const totalCols = columns.length;
  const tableFoot: RowInput[] = [
    [
      {
        content: 'TOTAL INVERSIÓN COP',
        colSpan: 3,
        styles: { halign: 'right', fontStyle: 'bold' }
      },
      {
        content: formatCurrency(exportPrecioVenta),
        colSpan: totalCols - 3,
        styles: { halign: 'right', fontStyle: 'bold' }
      }
    ]
  ];

  autoTable(doc, {
    startY: tableStartY,
    head: [columns.map(c => c.header)],
    body: tableRows,
    foot: tableFoot,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 9
    },
    footStyles: {
      fillColor: [240, 245, 255],
      textColor: [30, 58, 138],
      fontSize: 10,
      lineWidth: 0.2
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      font: 'helvetica',
      lineColor: [200, 200, 200],
      lineWidth: 0.1
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'center', cellWidth: 12 },
      2: { halign: 'center', cellWidth: 22 },
      3: { halign: 'right', cellWidth: 33 },
    },
    alternateRowStyles: { fillColor: [252, 252, 252] }
  });

  // Final Y position after table
  const finalY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 15;
  const currentY = finalY;

  // Observations Section
  if (observaciones) {
    const obsY = currentY;
    if (obsY < 270) { // Check if it fits on page
      doc.setTextColor(30, 58, 138);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('OBSERVACIONES Y NOTAS:', 15, obsY);

      doc.setDrawColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
      doc.setLineWidth(0.5);
      doc.line(15, obsY + 2, 40, obsY + 2);

      doc.setTextColor(TEXT_GRAY[0], TEXT_GRAY[1], TEXT_GRAY[2]);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const splitObs = doc.splitTextToSize(observaciones, 180);
      doc.text(splitObs, 15, obsY + 8);
    }
  }

  // Footer Page Number and Note
  doc.setDrawColor(230, 230, 230);
  doc.setLineWidth(0.2);
  doc.line(15, 280, 195, 280);

  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.setFont('helvetica', 'normal');
  doc.text('CAMPUSLANDS S.A.S BIC - Este documento es una cotización formal generada automáticamente.', 15, 285);
  doc.text('Página 1 de 1', 195, 285, { align: 'right' });

  doc.save(`Cotizacion_${proyecto.nombre.replace(/\s+/g, '_')}.pdf`);
}
