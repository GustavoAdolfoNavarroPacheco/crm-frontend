import jsPDF from 'jspdf';
import { CertificateData } from './certificadosData';

/**
 * Genera el documento PDF vectorial de alta resolución para un certificado
 * en formato horizontal A4 (297 x 210 mm).
 *
 * ⚠️ Riesgo de desincronización: la previsualización en pantalla
 * (CertificatePreviewDialog.tsx) es una réplica en HTML/Tailwind de este PDF,
 * mantenida a mano por separado — no se renderiza el PDF real como preview.
 * Si cambias el texto, el orden o los campos mostrados aquí, replica el mismo
 * cambio en el bloque "Lienzo de Previsualización Real" de ese diálogo (y
 * viceversa), o la vista previa dejará de coincidir con el PDF descargado.
 */
export function generarCertificadoPDF(data: CertificateData): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 297;
  const pageHeight = 210;
  const centerX = pageWidth / 2;

  // 1. Fondo sutil
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // 2. Marco decorativo exterior e interior
  // Marco exterior (Gris oscuro elegante)
  doc.setDrawColor(20, 35, 33);
  doc.setLineWidth(2.5);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);

  // Marco interior delgado (Esmeralda / Teal institucional)
  doc.setDrawColor(22, 107, 100);
  doc.setLineWidth(0.8);
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24);

  // Esquinas ornamentales
  const cornerSize = 8;
  doc.setFillColor(22, 107, 100);
  // Superior izquierda
  doc.rect(12, 12, cornerSize, 2, 'F');
  doc.rect(12, 12, 2, cornerSize, 'F');
  // Superior derecha
  doc.rect(pageWidth - 12 - cornerSize, 12, cornerSize, 2, 'F');
  doc.rect(pageWidth - 14, 12, 2, cornerSize, 'F');
  // Inferior izquierda
  doc.rect(12, pageHeight - 14, cornerSize, 2, 'F');
  doc.rect(12, pageHeight - 12 - cornerSize, 2, cornerSize, 'F');
  // Inferior derecha
  doc.rect(pageWidth - 12 - cornerSize, pageHeight - 14, cornerSize, 2, 'F');
  doc.rect(pageWidth - 14, pageHeight - 12 - cornerSize, 2, cornerSize, 'F');

  // 3. Encabezado Institucional
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(22, 107, 100);
  doc.text('IA ACADEMY · CAMPUSLANDS', centerX, 26, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text('CERTIFICADO DE APROBACIÓN', centerX, 35, { align: 'center' });

  // Línea divisoria decorativa central
  doc.setDrawColor(22, 107, 100);
  doc.setLineWidth(0.5);
  doc.line(centerX - 35, 38, centerX + 35, 38);

  // 4. "Hace constar que"
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(71, 85, 105);
  doc.text('Hace constar que', centerX, 48, { align: 'center' });

  // 5. Nombre del Estudiante (Grande, Negrita)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text(data.estudianteNombre.toUpperCase(), centerX, 60, { align: 'center', maxWidth: 220 });

  // 6. Documento de Identidad
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text(`Identificado(a) con C.C. No. ${data.estudianteDocumento}`, centerX, 68, { align: 'center' });

  // 7. Texto de Aprobación
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(71, 85, 105);
  doc.text('Cursó y aprobó satisfactoriamente la formación en', centerX, 80, { align: 'center' });

  // 8. Nombre del Curso / Formación
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(22, 107, 100);
  doc.text(data.cursoNombre, centerX, 92, { align: 'center', maxWidth: 220 });

  // 9. Intensidad horaria y fecha
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(71, 85, 105);
  const infoHoras = `Con una intensidad horaria de ${data.horas} horas académicas y fecha de finalización ${data.fechaFinalizacionLabel || 'del programa'}.`;
  doc.text(infoHoras, centerX, 102, { align: 'center', maxWidth: 240 });

  // 10. Expedición
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  const textoExpedicion = `Se expide en ${data.ciudad}, el ${data.dia} de ${data.mes} del ${data.anio}.`;
  doc.text(textoExpedicion, centerX, 116, { align: 'center' });

  // 11. Sección de Firma
  const firmaY = 152;
  // Línea de firma
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.5);
  doc.line(centerX - 45, firmaY, centerX + 45, firmaY);

  // Nombre del Director
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(data.directorNombre, centerX, firmaY + 6, { align: 'center' });

  // Cargo del Director
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(data.directorCargo, centerX, firmaY + 11, { align: 'center' });

  // 12. Pie de página con Código de Validación
  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Código de Verificación: ${data.id}  ·  Campuslands CRM`, centerX, 195, { align: 'center' });

  return doc;
}

/** Descarga el certificado individual en el navegador */
export function descargarCertificadoPDF(data: CertificateData, filename?: string): void {
  const doc = generarCertificadoPDF(data);
  const defaultName = `Certificado_${data.estudianteNombre.replace(/[^a-zA-Z0-9]/g, '_')}_${data.id}.pdf`;
  doc.save(filename || defaultName);
}

/** Descarga un conjunto de certificados secuencialmente */
export async function descargarCertificadosLote(
  certificados: CertificateData[],
  onProgress?: (current: number, total: number) => void,
): Promise<void> {
  const total = certificados.length;
  for (let i = 0; i < total; i++) {
    const cert = certificados[i];
    descargarCertificadoPDF(cert);
    onProgress?.(i + 1, total);
    // Pausa breve de 250ms para permitir al navegador gestionar las descargas
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
