/**
 * Textos de la pantalla de acceso. Viven fuera de AuthContext para que el login y las rutas protegidas digan lo mismo
 * sin exportar constantes desde un archivo de contexto.
 */

/** El servidor no confirmó el correo (sin conexión o lectura rechazada): no se afirma que no esté autorizado. */
export const MENSAJE_ACCESO_NO_VERIFICADO = 'No pudimos verificar tu acceso. Revisa tu conexión e inténtalo de nuevo.';

/** El servidor confirmó que el correo no tiene documento en allowed_users. */
export const MENSAJE_NO_AUTORIZADO = 'Tu usuario no está autorizado para acceder. Contacta con el administrador.';

/** Acceso denegado por una ruta protegida, sin más detalle. */
export const MENSAJE_SIN_PERMISO = 'No tienes permiso para acceder a esta aplicación.';
