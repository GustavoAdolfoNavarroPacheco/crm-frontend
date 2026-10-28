// Documentos del cliente (G-10): el RUT y la Cámara de Comercio se adjuntan al CLIENTE, que es lo que usa Facturación y lo que exige «Listo para
// vinculación» (ver tech-leap/reglas/requisitos.ts → clienteEsFormal). Solo se validan el tipo y el tamaño; el contenido lo revisa quien lo carga.

export type CampoDocumentoCliente = 'rutArchivo' | 'camaraComercioArchivo';

export const DOCUMENTOS_CLIENTE: { campo: CampoDocumentoCliente; etiqueta: string; carpeta: string }[] = [
  { campo: 'rutArchivo', etiqueta: 'RUT', carpeta: 'rut' },
  { campo: 'camaraComercioArchivo', etiqueta: 'Cámara de Comercio', carpeta: 'camara-comercio' },
];

export const EXTENSIONES_DOCUMENTO_CLIENTE = ['pdf', 'png', 'jpg', 'jpeg'];
export const ACEPTA_DOCUMENTO_CLIENTE = EXTENSIONES_DOCUMENTO_CLIENTE.map((e) => `.${e}`).join(',');
export const MAX_MB_DOCUMENTO_CLIENTE = 10;

/** Motivo por el que el archivo no sirve, o null si sirve. */
export function errorDeArchivoCliente(archivo: { name: string; size: number }): string | null {
  const extension = archivo.name.includes('.') ? archivo.name.split('.').pop()!.toLowerCase() : '';
  if (!EXTENSIONES_DOCUMENTO_CLIENTE.includes(extension)) return 'Adjunta un PDF o una imagen (PNG o JPG).';
  if (archivo.size <= 0) return 'El archivo está vacío.';
  if (archivo.size > MAX_MB_DOCUMENTO_CLIENTE * 1024 * 1024) return `El archivo pesa más de ${MAX_MB_DOCUMENTO_CLIENTE} MB.`;
  return null;
}

/** Nombre seguro para la ruta de Storage: sin tildes, espacios ni caracteres raros. */
export const nombreSeguroArchivo = (nombre: string): string =>
  nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80);

/** Ruta del documento en Storage: por empresa y tipo, con la hora para que un reemplazo no pise al anterior. */
export const rutaDocumentoCliente = (empresaId: string, carpeta: string, nombre: string, ahora = Date.now()): string =>
  `clientes/${empresaId}/${carpeta}/${ahora}_${nombreSeguroArchivo(nombre)}`;
