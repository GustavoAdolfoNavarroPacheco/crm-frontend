import { ROLE_LABELS } from '@/lib/permissions';
import type { UserPermission } from '@/contexts/DataContext';
import { formatearFecha, formatearIngreso, nombreDeQuienAsigno, nombreDeUsuario } from './formatoUsuarios';

// Marca de orden de bytes UTF-8: sin ella, Excel abre el CSV con los acentos rotos.
const BOM_UTF8 = String.fromCharCode(0xfeff);

// Neutraliza inyección de fórmulas CSV (=, +, -, @ al inicio de una celda) antes de exportar.
export const csvSeguro = (valor: string): string => (/^[=+\-@]/.test(valor) ? `'${valor}` : valor);

/** El CSV de la lista (con BOM para que Excel respete los acentos). Las mismas columnas que se ven en la tabla, más el correo. */
export function usuariosACsv(usuarios: UserPermission[], todos: UserPermission[]): string {
  const encabezado = ['Nombre', 'Correo', 'Rol', 'Acceso Cotizador', 'Asignado por', 'Fecha de asignación', 'Último ingreso'];
  const filas = usuarios.map((u) => [
    csvSeguro(nombreDeUsuario(u)),
    u.email || u.id,
    u.roles.length > 0 ? u.roles.map((r) => ROLE_LABELS[r]).join(' + ') : 'Sin rol',
    u.isCotizador ? 'Sí' : 'No',
    csvSeguro(nombreDeQuienAsigno(u, todos)),
    formatearFecha(u.createdAt),
    formatearIngreso(u.ultimoIngreso),
  ]);
  const cuerpo = [encabezado, ...filas].map((fila) => fila.map((celda) => `"${String(celda).replace(/"/g, '""')}"`).join(',')).join('\n');
  return BOM_UTF8 + cuerpo;
}

/** Descarga la lista como archivo CSV. */
export function descargarUsuariosCsv(usuarios: UserPermission[], todos: UserPermission[], nombreArchivo: string): void {
  const blob = new Blob([usuariosACsv(usuarios, todos)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  enlace.click();
  URL.revokeObjectURL(url);
}
