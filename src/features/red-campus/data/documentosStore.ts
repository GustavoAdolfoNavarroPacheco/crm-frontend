import { escribirLote, nuevoIdDocumento, type OperacionLote } from '@/services/firebaseService';
import {
  cambioDeEstadoExigeMotivo, ESTADO_INICIAL_DOCUMENTO, ESTADOS_BLOQUEADOS_DOCUMENTO, ESTADOS_DOCUMENTO_RED_CAMPUS, LARGO_MAXIMO_NOMBRE_DOCUMENTO,
  nombreSeguroDeArchivo, problemaConArchivo, siguienteVersion, TIPO_FINANCIERO, TIPOS_DOCUMENTO_RED_CAMPUS,
  type EstadoDocumentoRedCampus, type TipoDocumentoRedCampus,
} from '../reglas/documentos';
import { visiblePara } from '../reglas/permisos';
import { borrarArchivo, subirArchivo } from './almacenamientoDocumentos';
import { diferenciasAuditadas, operacionEliminacion, operacionEvento, operacionesAuditoria } from './auditoriaRedCampus';
import { exigirMotivo } from './erroresRedCampus';
import { COLECCIONES_RED_CAMPUS as COL, type AliadoRedCampus, type DocumentoRedCampus, type ProyectoRedCampus, type VersionDocumentoRedCampus } from './redCampusData';

export interface DatosDocumento {
  tipo: TipoDocumentoRedCampus;
  nombre: string;
  descripcion?: string;
}

const ahora = () => new Date().toISOString();

function validarNombre(nombre: string | undefined): void {
  if (nombre === undefined) return;
  if (!nombre.trim()) throw new Error('El documento necesita un nombre.');
  if (nombre.trim().length > LARGO_MAXIMO_NOMBRE_DOCUMENTO) throw new Error(`El nombre admite hasta ${LARGO_MAXIMO_NOMBRE_DOCUMENTO} caracteres.`);
}

/** Un documento bloqueado (aprobado, pendiente de firma o firmado) no admite versiones nuevas ni cambios de texto hasta que lo reabra quien corresponde. */
function exigirDesbloqueado(documento: Pick<DocumentoRedCampus, 'estado'>): void {
  if (ESTADOS_BLOQUEADOS_DOCUMENTO.includes(documento.estado)) throw new Error(`El documento está ${documento.estado.toLowerCase()}: reábrelo antes de cambiarlo.`);
}

/**
 * Quién ve el documento: el equipo del proyecto si es de un proyecto o convenio; si no, el del aliado. Un presupuesto no lo ve nadie por esta lista (queda
 * vacía): lo leen el Líder, Dirección Financiera y el acceso total, nunca el Gestor (las reglas exigen que sea así).
 */
const visibilidadDe = (tipo: TipoDocumentoRedCampus, aliado: Pick<AliadoRedCampus, 'responsable' | 'equipo'>, proyecto?: Pick<ProyectoRedCampus, 'visiblePara'>): string[] =>
  tipo === TIPO_FINANCIERO ? [] : proyecto ? [...proyecto.visiblePara] : visiblePara(aliado.responsable, aliado.equipo);

/**
 * Crea el documento, en borrador y sin archivo, con su evento «Creación» en el mismo lote. El archivo se sube después (`subirVersionDocumento`): Storage
 * solo deja subir a una carpeta cuyo documento ya existe, que es lo que comprueba si la persona puede escribir ese tipo.
 */
export async function crearDocumento(
  contexto: { aliado: Pick<AliadoRedCampus, 'id' | 'nombre' | 'responsable' | 'equipo'>; proyecto?: Pick<ProyectoRedCampus, 'id' | 'nombre' | 'visiblePara' | 'aliadoId'> },
  datos: DatosDocumento,
  usuario: string,
): Promise<string> {
  validarNombre(datos.nombre);
  if (!TIPOS_DOCUMENTO_RED_CAMPUS.includes(datos.tipo)) throw new Error('Elige el tipo de documento.');
  const { aliado, proyecto } = contexto;
  if (proyecto && proyecto.aliadoId !== aliado.id) throw new Error('El proyecto no es de ese aliado.');
  const id = nuevoIdDocumento(COL.documentos);
  const vis = visibilidadDe(datos.tipo, aliado, proyecto);
  const documento: Omit<DocumentoRedCampus, 'id' | 'createdAt'> = {
    aliadoId: aliado.id,
    aliadoNombre: aliado.nombre,
    proyectoId: proyecto?.id,
    proyectoNombre: proyecto?.nombre,
    tipo: datos.tipo,
    nombre: datos.nombre.trim(),
    descripcion: datos.descripcion?.trim() || undefined,
    estado: ESTADO_INICIAL_DOCUMENTO,
    versiones: [],
    visiblePara: vis,
    creadoPor: usuario.toLowerCase(),
    updatedAt: ahora(),
  };
  await escribirLote([
    { tipo: 'crear', coleccion: COL.documentos, id, data: documento as unknown as Record<string, unknown> },
    operacionEvento({ entidadTipo: 'Documento', entidadId: id, aliadoId: aliado.id, visiblePara: vis, responsable: usuario }, 'Creación', `${datos.tipo}: ${documento.nombre}`),
  ]);
  return id;
}

/**
 * Sube una versión nueva: el archivo a Storage y después su registro, con el evento «Nueva versión», en un lote. Si el registro falla (otra persona subió
 * otra versión al mismo tiempo, o se perdió el permiso), el archivo recién subido se borra para no dejar huérfanos. Las versiones anteriores nunca se tocan.
 */
export async function subirVersionDocumento(documento: DocumentoRedCampus, archivo: File, comentario: string | undefined, usuario: string): Promise<VersionDocumentoRedCampus> {
  exigirDesbloqueado(documento);
  const problema = problemaConArchivo(archivo);
  if (problema) throw new Error(problema);
  const marca = ahora();
  const version: VersionDocumentoRedCampus = {
    version: siguienteVersion(documento.versiones),
    ruta: `red-campus/documentos/${documento.id}/${Date.now()}_${nombreSeguroDeArchivo(archivo.name)}`,
    nombreArchivo: archivo.name,
    tamano: archivo.size,
    subidoPor: usuario.toLowerCase(),
    fecha: marca,
    ...(comentario?.trim() ? { comentario: comentario.trim() } : {}),
  };
  await subirArchivo(version.ruta, archivo);
  try {
    await escribirLote([
      // Las anteriores van intactas detrás de la nueva: las reglas comprueban que solo se agregó una.
      { tipo: 'actualizar', coleccion: COL.documentos, id: documento.id, data: { versiones: [version, ...documento.versiones], actualizadoPor: usuario.toLowerCase(), updatedAt: marca } },
      operacionEvento(
        { entidadTipo: 'Documento', entidadId: documento.id, aliadoId: documento.aliadoId, visiblePara: documento.visiblePara, responsable: usuario },
        'Nueva versión',
        `v${version.version} · ${archivo.name}`,
      ),
    ]);
  } catch (error) {
    await borrarArchivo(version.ruta).catch((e) => console.warn('No se pudo borrar el archivo que quedó sin registro:', e));
    throw error;
  }
  return version;
}

export interface ResultadoCreacionConArchivo {
  id: string;
  /** false si el documento se creó pero el archivo no se pudo subir: queda sin archivo y se sube después desde su fila. */
  conArchivo: boolean;
  errorArchivo?: Error;
}

/** Crea el documento y sube su primer archivo. Si el archivo falla no se pierde el documento: se devuelve con `conArchivo: false`. */
export async function crearDocumentoConArchivo(
  contexto: Parameters<typeof crearDocumento>[0],
  datos: DatosDocumento,
  archivo: File,
  comentario: string | undefined,
  usuario: string,
): Promise<ResultadoCreacionConArchivo> {
  const problema = problemaConArchivo(archivo);
  if (problema) throw new Error(problema);
  const id = await crearDocumento(contexto, datos, usuario);
  const creado: DocumentoRedCampus = {
    id, aliadoId: contexto.aliado.id, aliadoNombre: contexto.aliado.nombre, tipo: datos.tipo, nombre: datos.nombre.trim(), estado: ESTADO_INICIAL_DOCUMENTO, versiones: [],
    visiblePara: visibilidadDe(datos.tipo, contexto.aliado, contexto.proyecto),
  };
  try {
    await subirVersionDocumento(creado, archivo, comentario, usuario);
    return { id, conArchivo: true };
  } catch (error) {
    return { id, conArchivo: false, errorArchivo: error instanceof Error ? error : new Error(String(error)) };
  }
}

export type CambiosDocumento = Partial<Pick<DatosDocumento, 'nombre' | 'descripcion'>> & { proyecto?: Pick<ProyectoRedCampus, 'id' | 'nombre' | 'visiblePara' | 'aliadoId'> | null };

/** Cambia el nombre, la descripción o el proyecto al que pertenece (no el tipo: de él depende quién lo aprueba). No se hace con el documento bloqueado. */
export async function actualizarDocumento(anterior: DocumentoRedCampus, cambios: CambiosDocumento, aliado: Pick<AliadoRedCampus, 'responsable' | 'equipo'>, usuario: string): Promise<void> {
  exigirDesbloqueado(anterior);
  validarNombre(cambios.nombre);
  const datos: Record<string, unknown> = {};
  if (cambios.nombre !== undefined) datos.nombre = cambios.nombre.trim();
  if (cambios.descripcion !== undefined) datos.descripcion = cambios.descripcion.trim() || undefined;
  if (cambios.proyecto !== undefined) {
    if (cambios.proyecto && cambios.proyecto.aliadoId !== anterior.aliadoId) throw new Error('El proyecto no es de ese aliado.');
    datos.proyectoId = cambios.proyecto?.id;
    datos.proyectoNombre = cambios.proyecto?.nombre;
    datos.visiblePara = visibilidadDe(anterior.tipo, aliado, cambios.proyecto ?? undefined);
  }
  const marca = ahora();
  const vis = (datos.visiblePara as string[] | undefined) ?? anterior.visiblePara;
  const diferencias = diferenciasAuditadas('Documento', anterior, datos);
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.documentos, id: anterior.id, data: { ...datos, updatedAt: marca } },
    ...operacionesAuditoria({ entidadTipo: 'Documento', entidadId: anterior.id, aliadoId: anterior.aliadoId, visiblePara: vis, responsable: usuario }, diferencias, { marca }),
  ]);
}

/**
 * Cambia el estado del documento (revisión, aprobación, rechazo, firma, o reabrirlo). Rechazar y reabrir uno bloqueado exigen motivo, y lo comprueban las
 * reglas; quién puede cada cambio también lo deciden las reglas (reglas/documentos.ts es el espejo que decide qué se ofrece en pantalla).
 */
export async function cambiarEstadoDocumento(documento: DocumentoRedCampus, nuevoEstado: EstadoDocumentoRedCampus, usuario: string, motivo?: string): Promise<void> {
  if (!ESTADOS_DOCUMENTO_RED_CAMPUS.includes(nuevoEstado)) throw new Error('Elige el estado del documento.');
  if (documento.estado === nuevoEstado) return;
  const exige = cambioDeEstadoExigeMotivo(documento.estado, nuevoEstado);
  if (exige) exigirMotivo(motivo);
  const marca = ahora();
  const contexto = { entidadTipo: 'Documento' as const, entidadId: documento.id, aliadoId: documento.aliadoId, visiblePara: documento.visiblePara, responsable: usuario };
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.documentos, id: documento.id, data: { estado: nuevoEstado, motivoEstado: motivo?.trim() || undefined, actualizadoPor: usuario.toLowerCase(), updatedAt: marca } },
    ...operacionesAuditoria(contexto, [{ campo: 'estado', valorAnterior: documento.estado, valorNuevo: nuevoEstado }], { accion: 'Cambio de estado', motivo: exige || motivo?.trim() ? motivo : undefined, marca }),
  ]);
}

/**
 * Elimina el documento: con motivo, y uno bloqueado solo quien lo puede reabrir (reglas). Queda el evento «Eliminación» con sus datos clave. Después se
 * borran sus archivos de Storage (si alguno falla, el registro ya no existe y solo queda un aviso en consola).
 */
export async function eliminarDocumento(documento: DocumentoRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  await escribirLote([
    { tipo: 'eliminar', coleccion: COL.documentos, id: documento.id },
    operacionEliminacion(
      { entidadTipo: 'Documento', entidadId: documento.id, aliadoId: documento.aliadoId, visiblePara: documento.visiblePara, responsable: usuario },
      `${documento.tipo}: ${documento.nombre} · ${documento.estado} · ${documento.versiones.length} versión(es)`,
      motivo,
    ),
  ]);
  await Promise.all(documento.versiones.map((v) => borrarArchivo(v.ruta).catch((e) => console.warn('No se pudo borrar un archivo del documento eliminado:', e))));
}

/**
 * Operaciones que recalculan quién ve estos documentos (al reasignar el aliado o el proyecto). Se omiten los presupuestos: el Gestor no los lee nunca y
 * quien reasigna (el Líder) no los puede escribir (los escribe Dirección Financiera), así que incluirlos haría rechazar todo el lote.
 */
export function operacionesVisibilidadDocumentos(documentos: readonly Pick<DocumentoRedCampus, 'id' | 'tipo'>[], visibles: string[]): OperacionLote[] {
  return documentos
    .filter((d) => d.tipo !== TIPO_FINANCIERO)
    .map((d) => ({ tipo: 'actualizar' as const, coleccion: COL.documentos, id: d.id, data: { visiblePara: visibles } }));
}
