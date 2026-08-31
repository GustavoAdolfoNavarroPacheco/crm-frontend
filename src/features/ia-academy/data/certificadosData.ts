import { Estudiante } from './estudiantesData';
import { Formacion } from './formacionesData';

export interface CertificateData {
  id: string; // Ej: CERT-IA-2026-08-E123
  estudianteId: string;
  estudianteNombre: string;
  estudianteDocumento: string;
  formacionId: string;
  formacionNombre: string;
  cursoNombre: string;
  horas: number | string;
  fechaFinalizacionLabel?: string;
  fechaEmision: string;
  dia: string;
  mes: string;
  anio: string;
  ciudad: string;
  directorNombre: string;
  directorCargo: string;
  plantilla: 'oficial' | 'moderna';
}

const MESES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Genera un código único institucional para el certificado */
export function generarCodigoCertificado(formacionId: string, estudianteId: string): string {
  const cleanF = (formacionId || '').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || 'IA';
  const cleanE = (estudianteId || '').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || 'ST';
  const year = new Date().getFullYear();
  const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `CERT-IA-${year}-${cleanF}-${cleanE}-${randomSuffix}`;
}

/** Prepara la estructura de datos para renderizar y emitir el certificado */
export function prepararDatosCertificado(
  estudiante: Partial<Estudiante>,
  formacion?: Partial<Formacion>,
  overrides?: Partial<CertificateData>,
): CertificateData {
  const now = new Date();
  const dia = String(now.getDate());
  const mes = MESES_ES[now.getMonth()];
  const anio = String(now.getFullYear());

  const certId = overrides?.id || generarCodigoCertificado(formacion?.id || 'gen', estudiante?.id || 'gen');

  return {
    id: certId,
    estudianteId: estudiante?.id || 'sin-id',
    estudianteNombre: (estudiante?.nombre || 'Nombre del Estudiante').toUpperCase(),
    estudianteDocumento: estudiante?.documento || estudiante?.cedula || '0000000000',
    formacionId: formacion?.id || 'sin-formacion',
    formacionNombre: formacion?.nombre || 'Formación en Inteligencia Artificial',
    cursoNombre: overrides?.cursoNombre || 'Inteligencia Artificial Aplicada',
    horas: overrides?.horas ?? formacion?.horasTotales ?? 40,
    fechaFinalizacionLabel: overrides?.fechaFinalizacionLabel || formacion?.fechaFin || `${dia} de ${mes} de ${anio}`,
    fechaEmision: overrides?.fechaEmision || `${dia} de ${mes} del ${anio}`,
    dia,
    mes,
    anio,
    ciudad: overrides?.ciudad || 'Floridablanca, Santander',
    directorNombre: overrides?.directorNombre || 'Diego Tarazona',
    directorCargo: overrides?.directorCargo || 'Director General',
    plantilla: overrides?.plantilla || 'oficial',
  };
}
