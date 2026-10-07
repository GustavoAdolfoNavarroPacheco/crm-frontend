// Mensajes del registro público de estudiantes (/registro/:id). Esa página no puede leer la colección de estudiantes, así
// que un documento ya inscrito solo se descubre al escribir: las reglas de Firestore niegan sobrescribirlo
// (`permission-denied`). Cualquier OTRO fallo (sin conexión, cuota, error del servidor) no es un duplicado y no debe
// presentarse como tal: la persona creería que ya está inscrita y no volvería a intentarlo.

const codigoDe = (err: unknown): string =>
  typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';

const SIN_CONEXION = ['unavailable', 'deadline-exceeded', 'network-request-failed', 'cancelled'];

export type CausaErrorRegistro = 'duplicado' | 'sin-conexion' | 'invalido' | 'desconocida';

export function causaErrorRegistro(err: unknown, enLinea: boolean = typeof navigator === 'undefined' || navigator.onLine): CausaErrorRegistro {
  const codigo = codigoDe(err).replace(/^(firestore|auth|storage)\//, '');
  if (!enLinea || SIN_CONEXION.includes(codigo)) return 'sin-conexion';
  if (codigo === 'permission-denied' || codigo === 'already-exists') return 'duplicado';
  // Errores que lanza nuestro propio código con un texto pensado para la persona (p. ej. «La cédula es obligatoria.»).
  if (err instanceof Error && !codigo && /obligatori|inválid|no disponible/i.test(err.message)) return 'invalido';
  return 'desconocida';
}

/** Mensaje para quien se está inscribiendo. */
export function mensajeErrorRegistro(err: unknown, enLinea?: boolean): string {
  switch (causaErrorRegistro(err, enLinea)) {
    case 'duplicado':
      return 'Ya existe un estudiante registrado con este documento.';
    case 'sin-conexion':
      return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
    case 'invalido':
      return err instanceof Error ? err.message : 'Los datos no son válidos.';
    default:
      return 'No se pudo completar el registro. Inténtalo de nuevo en unos minutos.';
  }
}
