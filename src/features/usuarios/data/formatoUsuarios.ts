// Cómo se muestran las personas en todas las listas de «Usuarios» (Configuración y las cuatro áreas): nombre, iniciales, fechas y el correo
// que se propone al agregar a alguien. Un solo lugar, para que las cinco listas digan lo mismo.
import type { UserPermission } from '@/contexts/DataContext';

export const EMAIL_DOMAIN = '@campuslands.com';

// "john.doe@example.com" -> "John Doe"
function nombreDesdeCorreo(email: string): string {
  const parteLocal = email.split('@')[0] || email;
  return parteLocal
    .split(/[.\-_]+/)
    .filter(Boolean)
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join(' ') || email;
}

/** El nombre guardado, o uno armado con el correo si la persona aún no lo tiene. */
export function nombreDeUsuario(usuario: Pick<UserPermission, 'nombre' | 'email' | 'id'>): string {
  return usuario.nombre?.trim() || nombreDesdeCorreo(usuario.email || usuario.id);
}

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

// Convierte "Gustavo Navarro" en un usuario de correo tipo "gustavo.navarro" (solo minúsculas, sin acentos ni caracteres especiales).
export function parteLocalDeCorreo(nombreCompleto: string): string {
  return nombreCompleto
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join('.')
    .replace(/[^a-z0-9.]/g, '');
}

/** El correo que se propone para un nombre, o cadena vacía si el nombre no da para uno. */
export function correoPropuesto(nombreCompleto: string): string {
  const parte = parteLocalDeCorreo(nombreCompleto);
  return parte ? `${parte}${EMAIL_DOMAIN}` : '';
}

const SIN_FECHA = '—';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const esFecha = (fecha?: Date): fecha is Date => !!fecha && !Number.isNaN(fecha.getTime());

/** «19 oct 2026». Armada a mano (no con `toLocaleDateString`, cuyo resultado cambia según el navegador) para que todas las columnas de fechas queden iguales. */
export function formatearFecha(fecha?: Date): string {
  if (!esFecha(fecha)) return SIN_FECHA;
  return `${fecha.getDate()} ${MESES[fecha.getMonth()]} ${fecha.getFullYear()}`;
}

/** «19 oct 2026, 9:07 a. m.» — el último ingreso lleva la hora; «Aún no ingresa» si la persona nunca ha entrado. */
export function formatearIngreso(fecha?: Date): string {
  if (!esFecha(fecha)) return 'Aún no ingresa';
  const hora24 = fecha.getHours();
  const hora = hora24 % 12 === 0 ? 12 : hora24 % 12;
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${formatearFecha(fecha)}, ${hora}:${minutos} ${hora24 < 12 ? 'a. m.' : 'p. m.'}`;
}

/** Quién dio el acceso, por su nombre si esa persona está en la lista; «—» en las cuentas anteriores a que se registrara. */
export function nombreDeQuienAsigno(usuario: Pick<UserPermission, 'asignadoPor'>, todos: UserPermission[]): string {
  const correo = usuario.asignadoPor?.toLowerCase().trim();
  if (!correo) return SIN_FECHA;
  const persona = todos.find((u) => (u.email || u.id).toLowerCase() === correo);
  return persona ? nombreDeUsuario(persona) : nombreDesdeCorreo(correo);
}
