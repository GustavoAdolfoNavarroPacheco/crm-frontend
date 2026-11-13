import { escribirLote, nuevoIdDocumento } from '@/services/firebaseService';
import { ESTADOS_ACTIVIDAD, fechasActividadValidas, type EstadoActividad } from '../reglas/actividades';
import { visiblePara } from '../reglas/permisos';
import { diferenciasAuditadas, operacionEliminacion, operacionEvento, operacionesAuditoria } from './auditoriaRedCampus';
import { exigirMotivo } from './erroresRedCampus';
import { COLECCIONES_RED_CAMPUS as COL, hoyISO, type ActividadRedCampus, type ProyectoRedCampus } from './redCampusData';

export interface DatosActividad {
  nombre: string;
  descripcion?: string;
  /** aaaa-mm-dd; opcional. */
  fechaInicio?: string;
  /** aaaa-mm-dd; obligatoria. */
  fechaFin: string;
  /** Si no se indica, el responsable del proyecto. */
  responsable?: string;
}

const LARGO_MAXIMO_NOMBRE = 200;
const minusculas = (correo: string) => correo.trim().toLowerCase();
const ahora = () => new Date().toISOString();

function validar(nombre: string | undefined, fechaInicio: string | undefined, fechaFin: string | undefined): void {
  if (nombre !== undefined) {
    if (!nombre.trim()) throw new Error('La actividad necesita un nombre.');
    if (nombre.trim().length > LARGO_MAXIMO_NOMBRE) throw new Error(`El nombre admite hasta ${LARGO_MAXIMO_NOMBRE} caracteres.`);
  }
  if (!fechasActividadValidas(fechaInicio, fechaFin)) throw new Error('Revisa las fechas: el fin es obligatorio, las dos deben existir y el fin no puede ser anterior al inicio.');
}

/**
 * Agrega una actividad pendiente al cronograma de un proyecto, con su evento «Creación» en el mismo lote. Por defecto es del responsable del proyecto.
 * La ve su responsable y quienes ven el proyecto (`visiblePara`).
 */
export async function crearActividad(
  proyecto: Pick<ProyectoRedCampus, 'id' | 'nombre' | 'aliadoId' | 'responsable' | 'visiblePara'>,
  datos: DatosActividad,
  usuario: string,
): Promise<string> {
  validar(datos.nombre, datos.fechaInicio || undefined, datos.fechaFin);
  const id = nuevoIdDocumento(COL.actividades);
  const responsable = minusculas(datos.responsable ?? proyecto.responsable);
  if (!responsable) throw new Error('La actividad necesita un responsable.');
  const vis = visiblePara(responsable, proyecto.visiblePara);
  const actividad: Omit<ActividadRedCampus, 'id' | 'createdAt'> = {
    proyectoId: proyecto.id,
    proyectoNombre: proyecto.nombre,
    aliadoId: proyecto.aliadoId,
    nombre: datos.nombre.trim(),
    descripcion: datos.descripcion?.trim() || undefined,
    responsable,
    fechaInicio: datos.fechaInicio || undefined,
    fechaFin: datos.fechaFin,
    estado: 'Pendiente',
    visiblePara: vis,
    creadoPor: usuario.toLowerCase(),
    updatedAt: ahora(),
  };
  await escribirLote([
    { tipo: 'crear', coleccion: COL.actividades, id, data: actividad as unknown as Record<string, unknown> },
    operacionEvento({ entidadTipo: 'Actividad', entidadId: id, aliadoId: proyecto.aliadoId, visiblePara: vis, responsable: usuario }, 'Creación', `${actividad.nombre} · ${proyecto.nombre}`),
  ]);
  return id;
}

export interface OpcionesActualizarActividad {
  /** Obligatorio si cambia la fecha de fin (reprogramar) o el responsable. */
  motivo?: string;
  /** `visiblePara` del proyecto: hace falta para recalcular quién ve la actividad cuando cambia su responsable. */
  visibleProyecto?: readonly string[];
}

/**
 * Edita la actividad (no su estado: tiene su propia función). Cambiar la fecha de fin o el responsable exige motivo: una fecha que se corre en
 * silencio esconde un retraso. Cambiar el responsable lo puede hacer solo el Líder (reglas), y recalcula quién la ve. La fecha de fin es
 * obligatoria: no se borra.
 */
export async function actualizarActividad(
  anterior: ActividadRedCampus,
  cambios: Partial<Pick<DatosActividad, 'nombre' | 'descripcion' | 'fechaInicio' | 'fechaFin' | 'responsable'>>,
  usuario: string,
  opciones: OpcionesActualizarActividad = {},
): Promise<void> {
  const normalizados: Record<string, unknown> = { ...cambios };
  if (cambios.fechaFin === '') delete normalizados.fechaFin;
  if (cambios.fechaInicio === '' && !anterior.fechaInicio) normalizados.fechaInicio = undefined;
  const inicio = cambios.fechaInicio !== undefined ? cambios.fechaInicio || undefined : anterior.fechaInicio;
  const fin = (normalizados.fechaFin as string | undefined) ?? anterior.fechaFin;
  validar(cambios.nombre, inicio, fin);
  if (cambios.nombre !== undefined) normalizados.nombre = cambios.nombre.trim();
  if (cambios.descripcion !== undefined) normalizados.descripcion = cambios.descripcion.trim();

  const responsable = cambios.responsable !== undefined ? minusculas(cambios.responsable) : anterior.responsable;
  if (!responsable) throw new Error('La actividad necesita un responsable.');
  if (cambios.responsable !== undefined) normalizados.responsable = responsable;

  const reasigna = responsable !== anterior.responsable;
  const cambiaFin = normalizados.fechaFin !== undefined && normalizados.fechaFin !== anterior.fechaFin;
  if (reasigna || cambiaFin) exigirMotivo(opciones.motivo);

  const datos: Record<string, unknown> = { ...normalizados };
  let vis = anterior.visiblePara;
  if (reasigna) {
    if (!opciones.visibleProyecto) throw new Error('Falta quién ve el proyecto para saber quién ve la actividad.');
    vis = visiblePara(responsable, opciones.visibleProyecto);
    datos.visiblePara = vis;
  }
  const marca = ahora();
  const contexto = { entidadTipo: 'Actividad' as const, entidadId: anterior.id, aliadoId: anterior.aliadoId, visiblePara: vis, responsable: usuario };
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.actividades, id: anterior.id, data: { ...datos, updatedAt: marca } },
    ...operacionesAuditoria(contexto, diferenciasAuditadas('Actividad', anterior, normalizados), { motivo: reasigna || cambiaFin ? opciones.motivo : undefined, marca }),
  ]);
}

const ACCION_ESTADO: Record<EstadoActividad, string> = {
  Pendiente: 'Reapertura',
  'En curso': 'Inicio',
  Completada: 'Cumplimiento',
  Cancelada: 'Cancelación',
};

/**
 * Cambia el estado de una actividad (iniciarla, completarla, cancelarla o reabrirla). Todo cambio de estado exige motivo y queda en el historial.
 * Al completarla se guarda la fecha de cumplimiento, con la que se mide si fue a tiempo.
 */
export async function cambiarEstadoActividad(actividad: ActividadRedCampus, nuevoEstado: EstadoActividad, usuario: string, motivo: string): Promise<void> {
  if (!ESTADOS_ACTIVIDAD.includes(nuevoEstado)) throw new Error('Elige el estado de la actividad.');
  if (actividad.estado === nuevoEstado) return;
  exigirMotivo(motivo);
  const marca = ahora();
  const contexto = { entidadTipo: 'Actividad' as const, entidadId: actividad.id, aliadoId: actividad.aliadoId, visiblePara: actividad.visiblePara, responsable: usuario };
  await escribirLote([
    {
      tipo: 'actualizar', coleccion: COL.actividades, id: actividad.id,
      data: {
        estado: nuevoEstado,
        motivoCierre: nuevoEstado === 'Completada' || nuevoEstado === 'Cancelada' ? motivo.trim() : '',
        fechaCompletada: nuevoEstado === 'Completada' ? hoyISO() : '',
        updatedAt: marca,
      },
    },
    ...operacionesAuditoria(contexto, [{ campo: 'estado', valorAnterior: actividad.estado, valorNuevo: nuevoEstado }], { accion: ACCION_ESTADO[nuevoEstado], motivo, marca }),
  ]);
}

/** Elimina una actividad: solo con motivo y solo el Líder (reglas). Queda el evento «Eliminación» con sus datos clave. */
export async function eliminarActividad(actividad: ActividadRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  await escribirLote([
    { tipo: 'eliminar', coleccion: COL.actividades, id: actividad.id },
    operacionEliminacion(
      { entidadTipo: 'Actividad', entidadId: actividad.id, aliadoId: actividad.aliadoId, visiblePara: actividad.visiblePara, responsable: usuario },
      `${actividad.nombre} · vence ${actividad.fechaFin}`,
      motivo,
    ),
  ]);
}
