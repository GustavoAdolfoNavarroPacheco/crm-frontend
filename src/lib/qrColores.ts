/**
 * Colores de los códigos QR de asistencia y encuesta. Se dibujan en un canvas (no admite variables CSS) y un QR debe ser
 * siempre oscuro sobre fondo claro para que lo lea la cámara, también con la app en modo oscuro: por eso son fijos.
 */
export const QR_COLORES = { dark: '#0f172a', light: '#ffffff' } as const;
