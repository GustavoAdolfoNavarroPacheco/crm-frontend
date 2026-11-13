import { escribirLote, nuevoIdDocumento } from '@/services/firebaseService';
import { fechaDeCalendarioValida, ORIGENES_COMPROMISO, type EstadoCompromiso, type OrigenCompromiso } from '../reglas/compromisos';
import { visiblePara } from '../reglas/permisos';
import { diferenciasAuditadas, operacionEliminacion, operacionEvento, operacionesAuditoria } from './auditoriaRedCampus';
import { exigirMotivo } from './erroresRedCampus';
import { COLECCIONES_RED_CAMPUS as COL, hoyISO, type AliadoRedCampus, type CompromisoRedCampus } from './redCampusData';

export interface DatosCompromiso {
  descripcion: string;
  /** aaaa-mm-dd */
  fechaLimite: string;
  origen?: OrigenCompromiso;
  /** Si no se indica, el responsable del aliado. */
  responsable?: string;
  oportunidadId?: string;
}

const LARGO_MAXIMO_DESCRIPCION = 500;
const minusculas = (correo: string) => correo.trim().toLowerCase();
const ahora = () => new Date().toISOString();

function validar(descripcion: string | undefined, fechaLimite: string | undefined): void {
  if (descripcion !== undefined) {
    if (!descripcion.trim()) throw new Error('Describe el compromiso.');
    if (descripcion.trim().length > LARGO_MAXIMO_DESCRIPCION) throw new Error(`La descripción admite hasta ${LARGO_MAXIMO_DESCRIPCION} caracteres.`);
  }
  if (fechaLimite !== undefined && !fechaDeCalendarioValida(fechaLimite)) throw new Error('Indica la fecha límite del compromiso.');
}

/**
 * Crea un compromiso pendiente de un aliado, con su evento «Creación» en el mismo lote. Lo ve su responsable y el responsable y equipo del
 * aliado (`visiblePara`). Lo puede crear el Líder o el Gestor que ve al aliado.
 */
export async function crearCompromiso(
  aliado: Pick<AliadoRedCampus, 'id' | 'nombre' | 'responsable' | 'visiblePara'>,
  datos: DatosCompromiso,
  usuario: string,
): Promise<string> {
  validar(datos.descripcion, datos.fechaLimite);
  if (datos.origen && !ORIGENES_COMPROMISO.includes(datos.origen)) throw new Error('Elige el origen del compromiso.');
  const id = nuevoIdDocumento(COL.compromisos);
  const responsable = minusculas(datos.responsable ?? aliado.responsable);
  if (!responsable) throw new Error('El compromiso necesita un responsable.');
  const vis = visiblePara(responsable, aliado.visiblePara);
  const compromiso: Omit<CompromisoRedCampus, 'id' | 'createdAt'> = {
    aliadoId: aliado.id,
    aliadoNombre: aliado.nombre,
    oportunidadId: datos.oportunidadId,
    descripcion: datos.descripcion.trim(),
    origen: datos.origen ?? 'Reunión',
    responsable,
    fechaLimite: datos.fechaLimite,
    estado: 'Pendiente',
    visiblePara: vis,
    creadoPor: usuario.toLowerCase(),
    updatedAt: ahora(),
  };
  await escribirLote([
    { tipo: 'crear', coleccion: COL.compromisos, id, data: compromiso as unknown as Record<string, unknown> },
    operacionEvento({ entidadTipo: 'Compromiso', entidadId: id, aliadoId: aliado.id, visiblePara: vis, responsable: usuario }, 'Creación', compromiso.descripcion),
  ]);
  return id;
}

export interface OpcionesActualizarCompromiso {
  /** Obligatorio si cambia el responsable o la fecha límite (posponer o adelantar). */
  motivo?: string;
  /** `visiblePara` del aliado: hace falta para recalcular quién ve el compromiso cuando cambia su responsable. */
  visibleAliado?: readonly string[];
}

/**
 * Edita el compromiso (no su estado: tiene su propia función). Cambiar el responsable o la fecha límite exige motivo: una fecha que se corre en
 * silencio esconde un incumplimiento. Cambiar el responsable lo puede hacer solo el Líder (reglas), y recalcula quién lo ve.
 */
export async function actualizarCompromiso(
  anterior: CompromisoRedCampus,
  cambios: Partial<Pick<DatosCompromiso, 'descripcion' | 'fechaLimite' | 'origen' | 'responsable' | 'oportunidadId'>>,
  usuario: string,
  opciones: OpcionesActualizarCompromiso = {},
): Promise<void> {
  validar(cambios.descripcion, cambios.fechaLimite);
  if (cambios.origen && !ORIGENES_COMPROMISO.includes(cambios.origen)) throw new Error('Elige el origen del compromiso.');
  const normalizados: Record<string, unknown> = { ...cambios };
  if (cambios.descripcion !== undefined) normalizados.descripcion = cambios.descripcion.trim();
  const responsable = cambios.responsable !== undefined ? minusculas(cambios.responsable) : anterior.responsable;
  if (!responsable) throw new Error('El compromiso necesita un responsable.');
  if (cambios.responsable !== undefined) normalizados.responsable = responsable;

  const reasigna = responsable !== anterior.responsable;
  const cambiaFecha = cambios.fechaLimite !== undefined && cambios.fechaLimite !== anterior.fechaLimite;
  if (reasigna || cambiaFecha) exigirMotivo(opciones.motivo);

  const datos: Record<string, unknown> = { ...normalizados };
  let vis = anterior.visiblePara;
  if (reasigna) {
    if (!opciones.visibleAliado) throw new Error('Falta el equipo del aliado para saber quién ve el compromiso.');
    vis = visiblePara(responsable, opciones.visibleAliado);
    datos.visiblePara = vis;
  }
  const marca = ahora();
  const contexto = { entidadTipo: 'Compromiso' as const, entidadId: anterior.id, aliadoId: anterior.aliadoId, visiblePara: vis, responsable: usuario };
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.compromisos, id: anterior.id, data: { ...datos, updatedAt: marca } },
    ...operacionesAuditoria(contexto, diferenciasAuditadas('Compromiso', anterior, normalizados), { motivo: reasigna || cambiaFecha ? opciones.motivo : undefined, marca }),
  ]);
}

const ACCION_ESTADO: Record<EstadoCompromiso, string> = {
  Pendiente: 'Reapertura',
  Cumplido: 'Cumplimiento',
  Cancelado: 'Cancelación',
};

/**
 * Cumple, cancela o reabre un compromiso. Todo cambio de estado exige motivo (cómo se cumplió, por qué se cancela, por qué se reabre) y queda en
 * el historial. Al cumplirlo se guarda la fecha de cumplimiento, con la que se mide si fue a tiempo.
 */
export async function cambiarEstadoCompromiso(compromiso: CompromisoRedCampus, nuevoEstado: EstadoCompromiso, usuario: string, motivo: string): Promise<void> {
  if (compromiso.estado === nuevoEstado) return;
  exigirMotivo(motivo);
  const marca = ahora();
  const contexto = { entidadTipo: 'Compromiso' as const, entidadId: compromiso.id, aliadoId: compromiso.aliadoId, visiblePara: compromiso.visiblePara, responsable: usuario };
  await escribirLote([
    {
      tipo: 'actualizar', coleccion: COL.compromisos, id: compromiso.id,
      data: {
        estado: nuevoEstado,
        motivoCierre: nuevoEstado === 'Pendiente' ? '' : motivo.trim(),
        fechaCumplimiento: nuevoEstado === 'Cumplido' ? hoyISO() : '',
        updatedAt: marca,
      },
    },
    ...operacionesAuditoria(contexto, [{ campo: 'estado', valorAnterior: compromiso.estado, valorNuevo: nuevoEstado }], { accion: ACCION_ESTADO[nuevoEstado], motivo, marca }),
  ]);
}

/** Elimina un compromiso: solo con motivo y solo el Líder (reglas). Queda el evento «Eliminación» con sus datos clave. */
export async function eliminarCompromiso(compromiso: CompromisoRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  await escribirLote([
    { tipo: 'eliminar', coleccion: COL.compromisos, id: compromiso.id },
    operacionEliminacion(
      { entidadTipo: 'Compromiso', entidadId: compromiso.id, aliadoId: compromiso.aliadoId, visiblePara: compromiso.visiblePara, responsable: usuario },
      `${compromiso.descripcion} · vence ${compromiso.fechaLimite}`,
      motivo,
    ),
  ]);
}
