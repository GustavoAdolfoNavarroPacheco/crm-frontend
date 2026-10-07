import { Estudiante } from './estudiantesData';
import { Formacion } from './formacionesData';

export interface CertificateData {
  id: string; // Código de verificación, p. ej. CERT-IA-2026-M202-T101-K7QX-9RTM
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

/**
 * Verde institucional del certificado. Es el color IMPRESO en el documento (PDF, vista previa y correo de la sesión): no
 * debe cambiar con el tema claro/oscuro de la app ni con el azul de marca, por eso no es un token. El PDF lo usa en RGB
 * (22, 107, 100) porque jsPDF no lee CSS; si se cambia aquí, cambiar también esos números en pdfCertificateGenerator.ts.
 */
export const COLOR_CERTIFICADO = '#166b64';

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

/** Alfabeto del sufijo: 32 símbolos sin los que se confunden al leerlos o dictarlos (0/O, 1/I/L). 256 es múltiplo de 32,
 * así que `byte % 32` reparte los símbolos de forma uniforme (sin sesgo). */
const ALFABETO_CODIGO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
/** Caracteres aleatorios del sufijo: 32^8 ≈ 1,1 × 10^12 combinaciones (40 bits). */
const LONGITUD_SUFIJO = 8;

/** Sufijo impredecible, tomado del generador criptográfico del navegador (no de Math.random, que es predecible). */
export function generarSufijoCertificado(): string {
  const bytes = new Uint8Array(LONGITUD_SUFIJO);
  crypto.getRandomValues(bytes);
  const caracteres = Array.from(bytes, (b) => ALFABETO_CODIGO[b % ALFABETO_CODIGO.length]).join('');
  return `${caracteres.slice(0, 4)}-${caracteres.slice(4)}`;
}

/**
 * Genera el código institucional del certificado: `CERT-IA-AAAA-FFFF-EEEE-XXXX-XXXX`. Las partes FFFF y EEEE (fin del id de
 * la formación y del estudiante) solo ayudan a leerlo; lo que lo hace impredecible es el sufijo aleatorio. Que no se repita
 * entre estudiantes lo comprueba certificadosStore antes de emitir (verificarCodigosDisponibles).
 */
export function generarCodigoCertificado(formacionId: string, estudianteId: string): string {
  const cleanF = (formacionId || '').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || 'IA';
  const cleanE = (estudianteId || '').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || 'ST';
  const year = new Date().getFullYear();
  return `CERT-IA-${year}-${cleanF}-${cleanE}-${generarSufijoCertificado()}`;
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
    estudianteDocumento: estudiante?.cedula || '0000000000',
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
