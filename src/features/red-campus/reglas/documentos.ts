// Documentos de Red Campus (Fase 2): propuestas, presupuestos, convenios, contratos, informes, actas, cartas de intención y acuerdos de
// confidencialidad, con versiones, estados y aprobación por función. Mismo modelo que los documentos de formalización de Tech Leap (seis estados, tres
// de ellos «bloqueados», versiones que nunca se borran). firestore.rules no puede importar este código; reglas.test.ts comprueba que las listas de
// tipos y estados de las reglas coinciden con estas, y la prueba del emulador comprueba quién puede qué.
//
// PROVISIONAL, a confirmar con el área (el levantamiento deja abierto «qué documentos aprueba cada dirección y quién firma por la Junta», decisión 6):
//   · quién aprueba cada tipo (FUNCION_APROBADORA_POR_TIPO): lo financiero, Dirección Financiera; lo académico, Dirección Académica; el resto, el Líder;
//   · que un presupuesto lo escribe y lo aprueba Dirección Financiera (matriz: «validar y aprobar presupuestos») y que el Gestor no lo ve (igual que
//     las cifras: los montos de un presupuesto no los lee el Gestor). Para eso un presupuesto siempre lleva `visiblePara` vacío;
//   · que cada dirección lee solo los tipos que aprueba, y que Junta Directiva todavía no entra (tableros ejecutivos, Fase 3).

import { tieneAccesoTotal, type FuncionRedCampus } from './permisos';

export const TIPOS_DOCUMENTO_RED_CAMPUS = [
  'Propuesta', 'Presupuesto', 'Convenio', 'Contrato', 'Informe', 'Acta', 'Carta de intención', 'Acuerdo de confidencialidad', 'Otro',
] as const;
export type TipoDocumentoRedCampus = (typeof TIPOS_DOCUMENTO_RED_CAMPUS)[number];

export const ESTADOS_DOCUMENTO_RED_CAMPUS = ['Borrador', 'En revisión', 'Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado'] as const;
export type EstadoDocumentoRedCampus = (typeof ESTADOS_DOCUMENTO_RED_CAMPUS)[number];

/** Aprobado, pendiente de firma y firmado: el documento ya no admite versiones ni cambios de texto hasta que lo reabra quien corresponde. */
export const ESTADOS_BLOQUEADOS_DOCUMENTO: readonly EstadoDocumentoRedCampus[] = ['Aprobado', 'Pendiente de firma', 'Firmado'];

/** Estados a los que solo entra quien aprueba el tipo: la aprobación es de la dirección, no de quien redacta. */
export const ESTADOS_APROBATORIOS_DOCUMENTO: readonly EstadoDocumentoRedCampus[] = ['Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado'];

/** Un documento nace en borrador. */
export const ESTADO_INICIAL_DOCUMENTO: EstadoDocumentoRedCampus = 'Borrador';

/** El único tipo financiero: lo escribe y lo aprueba Dirección Financiera, y el Gestor no lo ve. */
export const TIPO_FINANCIERO: TipoDocumentoRedCampus = 'Presupuesto';

export const FUNCION_APROBADORA_POR_TIPO: Record<TipoDocumentoRedCampus, FuncionRedCampus> = {
  Propuesta: 'Dirección Académica',
  Presupuesto: 'Dirección Financiera',
  Convenio: 'Líder',
  Contrato: 'Líder',
  Informe: 'Dirección Académica',
  Acta: 'Líder',
  'Carta de intención': 'Líder',
  'Acuerdo de confidencialidad': 'Líder',
  Otro: 'Líder',
};

/** Tamaño máximo de un archivo: el mismo que `pesoValido()` en storage.rules. */
export const BYTES_MAXIMOS_ARCHIVO = 25 * 1024 * 1024;
export const EXTENSIONES_PERMITIDAS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'txt'] as const;
export const LARGO_MAXIMO_NOMBRE_DOCUMENTO = 200;

/** Para el selector de archivos del navegador y el texto de ayuda de la zona de subida. */
export const ACCEPT_DOCUMENTOS = EXTENSIONES_PERMITIDAS.map((e) => `.${e}`).join(',');
export const TEXTO_FORMATOS_DOCUMENTOS = `${EXTENSIONES_PERMITIDAS.join(', ').toUpperCase()} · menos de 25 MB`;

/** «1,2 MB» o «340 KB». */
export const formatearTamano = (bytes: number): string =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

type Roles = readonly string[] | undefined | null;
type Funcion = FuncionRedCampus | string | undefined | null;

const esBloqueado = (e: EstadoDocumentoRedCampus) => ESTADOS_BLOQUEADOS_DOCUMENTO.includes(e);
const esAprobatorio = (e: EstadoDocumentoRedCampus) => ESTADOS_APROBATORIOS_DOCUMENTO.includes(e);

/** Quién aprueba este tipo. */
export const funcionAprobadora = (tipo: TipoDocumentoRedCampus): FuncionRedCampus => FUNCION_APROBADORA_POR_TIPO[tipo];

/**
 * ¿Puede leer un documento de este tipo? El acceso total y el Líder, todos. El Gestor, los que ve (es responsable o está en el equipo) salvo el
 * presupuesto. Cada dirección, los tipos que aprueba. Junta Directiva y quien no tiene función, ninguno.
 */
export function puedeLeerDocumentoRedCampus(tipo: TipoDocumentoRedCampus, roles: Roles, funcion: Funcion, loVe: boolean): boolean {
  if (tieneAccesoTotal(roles) || funcion === 'Líder') return true;
  if (funcion === 'Gestor de proyectos') return loVe && tipo !== TIPO_FINANCIERO;
  if (funcion === 'Dirección Financiera' || funcion === 'Dirección Académica') return funcionAprobadora(tipo) === funcion;
  return false;
}

/**
 * Los tipos que esta persona puede leer, para armar su consulta (las reglas solo aceptan una consulta que ya excluya lo que no puede leer):
 * `null` = todos; una lista vacía = ninguno. El Gestor no filtra por tipo: lee por `visiblePara`, y un presupuesto nunca lo lleva.
 */
export function tiposQueLeeDocumentoRedCampus(roles: Roles, funcion: Funcion): readonly TipoDocumentoRedCampus[] | null {
  if (tieneAccesoTotal(roles) || funcion === 'Líder') return null;
  if (funcion === 'Gestor de proyectos') return TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => t !== TIPO_FINANCIERO);
  if (funcion === 'Dirección Financiera' || funcion === 'Dirección Académica') return TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => funcionAprobadora(t) === funcion);
  return [];
}

/** ¿Puede redactar (crear, subir versiones, editar el texto) un documento de este tipo? El presupuesto, Dirección Financiera; el resto, el Líder y el Gestor. */
export function puedeEscribirDocumentoRedCampus(tipo: TipoDocumentoRedCampus, roles: Roles, funcion: Funcion): boolean {
  if (tieneAccesoTotal(roles)) return true;
  if (tipo === TIPO_FINANCIERO) return funcion === 'Dirección Financiera';
  return funcion === 'Líder' || funcion === 'Gestor de proyectos';
}

/** ¿Puede crear documentos de algún tipo? Para mostrar el botón «Nuevo documento». */
export const puedeCrearAlgunDocumentoRedCampus = (roles: Roles, funcion: Funcion): boolean =>
  TIPOS_DOCUMENTO_RED_CAMPUS.some((t) => puedeEscribirDocumentoRedCampus(t, roles, funcion));

/** Los tipos que esta persona puede crear. */
export const tiposQueCreaDocumentoRedCampus = (roles: Roles, funcion: Funcion): TipoDocumentoRedCampus[] =>
  TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => puedeEscribirDocumentoRedCampus(t, roles, funcion));

/** ¿Puede aprobar, rechazar o firmar un documento de este tipo? Su dirección (o el Líder, en lo que le toca) o el acceso total. */
export function puedeAprobarDocumentoRedCampus(tipo: TipoDocumentoRedCampus, roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === funcionAprobadora(tipo);
}

/** Reabrir un documento bloqueado (devolverlo a borrador o a revisión) o eliminarlo: quien lo aprueba o el Líder. */
export function puedeReabrirDocumentoRedCampus(tipo: TipoDocumentoRedCampus, roles: Roles, funcion: Funcion): boolean {
  return puedeAprobarDocumentoRedCampus(tipo, roles, funcion) || funcion === 'Líder';
}

/** Eliminar: quien escribe ese tipo, y si el documento está bloqueado, solo quien lo puede reabrir. */
export function puedeEliminarDocumentoRedCampus(doc: { tipo: TipoDocumentoRedCampus; estado: EstadoDocumentoRedCampus }, roles: Roles, funcion: Funcion): boolean {
  const escribe = doc.tipo === TIPO_FINANCIERO
    ? tieneAccesoTotal(roles) || funcion === 'Dirección Financiera'
    : tieneAccesoTotal(roles) || funcion === 'Líder';
  return escribe && (!esBloqueado(doc.estado) || puedeReabrirDocumentoRedCampus(doc.tipo, roles, funcion));
}

/** Subir una versión nueva o cambiar el texto: quien escribe el tipo, y solo mientras el documento no esté bloqueado. */
export const puedeEditarContenidoDocumentoRedCampus = (doc: { tipo: TipoDocumentoRedCampus; estado: EstadoDocumentoRedCampus }, roles: Roles, funcion: Funcion): boolean =>
  puedeEscribirDocumentoRedCampus(doc.tipo, roles, funcion) && !esBloqueado(doc.estado);

export interface CambioEstadoDocumento {
  tipo: TipoDocumentoRedCampus;
  estadoActual: EstadoDocumentoRedCampus;
  nuevoEstado: EstadoDocumentoRedCampus;
}

/**
 * ¿Puede esta persona llevar el documento de un estado a otro? Espejo cliente de las reglas (la regla es la barrera real): entrar a un estado
 * aprobatorio exige aprobar el tipo; salir de uno bloqueado exige poder reabrirlo; pasar a borrador o a revisión lo hace quien redacta el tipo o quien lo aprueba.
 */
export function puedeCambiarEstadoDocumentoRedCampus(cambio: CambioEstadoDocumento, roles: Roles, funcion: Funcion): boolean {
  const { tipo, estadoActual, nuevoEstado } = cambio;
  if (!ESTADOS_DOCUMENTO_RED_CAMPUS.includes(nuevoEstado) || nuevoEstado === estadoActual) return false;
  // Salir de un estado bloqueado es reabrir: lo hace quien aprueba el tipo o el Líder, y con eso basta para dejarlo en borrador o en revisión. Volver
  // a entrar a un estado aprobatorio sigue siendo de quien aprueba.
  if (esBloqueado(estadoActual)) {
    if (!puedeReabrirDocumentoRedCampus(tipo, roles, funcion)) return false;
    return esAprobatorio(nuevoEstado) ? puedeAprobarDocumentoRedCampus(tipo, roles, funcion) : true;
  }
  if (esAprobatorio(nuevoEstado)) return puedeAprobarDocumentoRedCampus(tipo, roles, funcion);
  return puedeEscribirDocumentoRedCampus(tipo, roles, funcion) || puedeAprobarDocumentoRedCampus(tipo, roles, funcion);
}

/** Los estados a los que esta persona puede llevar el documento, para ofrecerlos en el menú. */
export const estadosSiguientesDocumento = (doc: { tipo: TipoDocumentoRedCampus; estado: EstadoDocumentoRedCampus }, roles: Roles, funcion: Funcion): EstadoDocumentoRedCampus[] =>
  ESTADOS_DOCUMENTO_RED_CAMPUS.filter((e) => puedeCambiarEstadoDocumentoRedCampus({ tipo: doc.tipo, estadoActual: doc.estado, nuevoEstado: e }, roles, funcion));

/**
 * ¿Este cambio de estado exige motivo? Rechazar (quien redactó necesita saber por qué) y reabrir un documento bloqueado (deshace una aprobación):
 * queda en el historial y lo comprueban las reglas. Aprobar, mandar a revisión o a firma no lo piden.
 */
export const cambioDeEstadoExigeMotivo = (estadoActual: EstadoDocumentoRedCampus, nuevoEstado: EstadoDocumentoRedCampus): boolean =>
  nuevoEstado === 'Rechazado' || (esBloqueado(estadoActual) && !esBloqueado(nuevoEstado));

/** Número de la versión siguiente: 1 si todavía no hay ninguna. */
export const siguienteVersion = (versiones: readonly { version: number }[]): number => versiones.reduce((m, v) => Math.max(m, v.version), 0) + 1;

/** Extensión en minúsculas, sin el punto ('' si no tiene). */
export const extensionDe = (nombre: string): string => {
  const i = nombre.lastIndexOf('.');
  return i < 0 ? '' : nombre.slice(i + 1).toLowerCase();
};

/** Valida un archivo antes de subirlo: devuelve el mensaje de lo que está mal, o null si sirve. */
export function problemaConArchivo(archivo: { name: string; size: number }): string | null {
  if (!archivo.name.trim()) return 'El archivo no tiene nombre.';
  if (archivo.size <= 0) return 'El archivo está vacío.';
  if (archivo.size >= BYTES_MAXIMOS_ARCHIVO) return 'El archivo pesa 25 MB o más: el máximo es menos de 25 MB.';
  if (!(EXTENSIONES_PERMITIDAS as readonly string[]).includes(extensionDe(archivo.name))) return `Ese tipo de archivo no se admite. Usa ${EXTENSIONES_PERMITIDAS.join(', ')}.`;
  return null;
}

/** Nombre del archivo apto para una ruta de Storage: sin separadores ni caracteres raros, conservando la extensión. */
export const nombreSeguroDeArchivo = (nombre: string): string => {
  const ext = extensionDe(nombre);
  const base = (ext ? nombre.slice(0, nombre.length - ext.length - 1) : nombre).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^[._]+|[._]+$/g, '').slice(0, 80);
  return `${base || 'documento'}${ext ? `.${ext}` : ''}`;
};
