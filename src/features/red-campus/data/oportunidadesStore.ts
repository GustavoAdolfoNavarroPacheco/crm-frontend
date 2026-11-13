import { escribirLote, nuevoIdDocumento, type OperacionLote } from '@/services/firebaseService';
import {
  CIERRES_INACTIVOS, esRetroceso, requisitosOportunidad,
  type ContextoRequisitos, type EstadoCierreRedCampus, type EtapaRedCampus,
} from '../reglas/etapas';
import { visiblePara } from '../reglas/permisos';
import { diferenciasAuditadas, operacionEliminacion, operacionEvento, operacionesAuditoria } from './auditoriaRedCampus';
import { aplicarRequisitos, exigirMotivo, type OpcionesCambioEtapa } from './erroresRedCampus';
import {
  COLECCIONES_RED_CAMPUS as COL,
  type AliadoRedCampus, type InteraccionRedCampus, type OportunidadRedCampus,
} from './redCampusData';

export interface DatosOportunidad {
  nombre: string;
  descripcion?: string;
  tipoAlianza?: string;
  /** Si no se indica, el del aliado. */
  responsable?: string;
  equipo?: string[];
}

const minusculas = (correo: string) => correo.trim().toLowerCase();
const ahora = () => new Date().toISOString();
const limpiarEquipo = (equipo: readonly string[] | undefined, responsable: string) =>
  [...new Set((equipo ?? []).map(minusculas).filter((c) => c.length > 0 && c !== responsable))];

/** Crea la oportunidad en «Identificado» y activa, con su evento «Creación», en un solo lote. Por defecto hereda responsable y equipo del aliado. */
export async function crearOportunidad(aliado: AliadoRedCampus, datos: DatosOportunidad, usuario: string): Promise<string> {
  if (!datos.nombre.trim()) throw new Error('La oportunidad necesita un nombre.');
  const id = nuevoIdDocumento(COL.oportunidades);
  const responsable = minusculas(datos.responsable ?? aliado.responsable);
  const equipo = limpiarEquipo(datos.equipo ?? aliado.equipo, responsable);
  const vis = visiblePara(responsable, equipo);
  const oportunidad: Omit<OportunidadRedCampus, 'id' | 'createdAt'> = {
    aliadoId: aliado.id,
    aliadoNombre: aliado.nombre,
    nombre: datos.nombre.trim(),
    descripcion: datos.descripcion,
    tipoAlianza: datos.tipoAlianza,
    etapa: 'Identificado',
    estadoCierre: 'Activa',
    responsable,
    equipo,
    visiblePara: vis,
    creadoPor: usuario,
    updatedAt: ahora(),
  };
  await escribirLote([
    { tipo: 'crear', coleccion: COL.oportunidades, id, data: oportunidad as unknown as Record<string, unknown> },
    operacionEvento({ entidadTipo: 'Oportunidad', entidadId: id, aliadoId: aliado.id, visiblePara: vis, responsable: usuario }, 'Creación', oportunidad.nombre),
  ]);
  return id;
}

/** Edita campos de la oportunidad (no la etapa ni el cierre: tienen sus propias funciones). Reasignar responsable o equipo exige motivo. */
export async function actualizarOportunidad(
  anterior: OportunidadRedCampus,
  cambios: Partial<Pick<OportunidadRedCampus, 'nombre' | 'descripcion' | 'tipoAlianza' | 'responsable' | 'equipo' | 'fechaEnvioPropuesta' | 'aprobacionesVerificadas'>>,
  usuario: string,
  motivo?: string,
): Promise<void> {
  const responsable = cambios.responsable !== undefined ? minusculas(cambios.responsable) : anterior.responsable;
  const equipo = cambios.equipo !== undefined ? limpiarEquipo(cambios.equipo, responsable) : limpiarEquipo(anterior.equipo, responsable);
  if (!responsable) throw new Error('La oportunidad necesita un responsable.');
  const reasigna = responsable !== anterior.responsable || equipo.join(',') !== limpiarEquipo(anterior.equipo, anterior.responsable).join(',');
  if (reasigna) exigirMotivo(motivo);

  const vis = visiblePara(responsable, equipo);
  const normalizados: Record<string, unknown> = { ...cambios, responsable, equipo };
  const contexto = { entidadTipo: 'Oportunidad' as const, entidadId: anterior.id, aliadoId: anterior.aliadoId, visiblePara: vis, responsable: usuario };
  const marca = ahora();
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.oportunidades, id: anterior.id, data: { ...normalizados, visiblePara: vis, updatedAt: marca } },
    ...operacionesAuditoria(contexto, diferenciasAuditadas('Oportunidad', anterior, normalizados), { motivo: reasigna ? motivo : undefined, marca }),
  ]);
}

/**
 * Qué interacciones cuentan para los requisitos de una oportunidad: las suyas y las del aliado que no están ligadas a ninguna oportunidad.
 * Las de otra oportunidad del mismo aliado no cuentan.
 */
export function contextoRequisitos(oportunidad: Pick<OportunidadRedCampus, 'id' | 'aliadoId'>, interacciones: readonly InteraccionRedCampus[]): ContextoRequisitos {
  const propias = interacciones.filter(
    (i) => i.aliadoId === oportunidad.aliadoId && (i.oportunidadId === oportunidad.id || !i.oportunidadId),
  );
  return { interacciones: propias.length, interaccionesFormales: propias.filter((i) => i.formal).length };
}

/**
 * Mueve la oportunidad de etapa. Exige motivo (también al retroceder, preg. 22), que no esté pausada, rechazada ni cancelada, y los requisitos
 * de la etapa de destino; el Líder puede omitirlos y queda anotado. La etapa y su evento van en el mismo lote.
 */
export async function cambiarEtapaOportunidad(
  oportunidad: OportunidadRedCampus,
  nuevaEtapa: EtapaRedCampus,
  usuario: string,
  motivo: string,
  contexto: ContextoRequisitos,
  opciones?: OpcionesCambioEtapa,
): Promise<void> {
  if (oportunidad.etapa === nuevaEtapa) return;
  if (CIERRES_INACTIVOS.includes(oportunidad.estadoCierre)) {
    throw new Error(`La oportunidad está ${oportunidad.estadoCierre.toLowerCase()}: reábrela antes de cambiar su etapa.`);
  }
  exigirMotivo(motivo);
  const motivoHistorial = aplicarRequisitos(requisitosOportunidad(oportunidad, oportunidad.etapa, nuevaEtapa, contexto), opciones, motivo);
  const eventoContexto = { entidadTipo: 'Oportunidad' as const, entidadId: oportunidad.id, aliadoId: oportunidad.aliadoId, visiblePara: oportunidad.visiblePara, responsable: usuario };
  const marca = ahora();
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.oportunidades, id: oportunidad.id, data: { etapa: nuevaEtapa, updatedAt: marca } },
    ...operacionesAuditoria(
      eventoContexto,
      [{ campo: 'etapa', valorAnterior: oportunidad.etapa, valorNuevo: nuevaEtapa }],
      { accion: esRetroceso(oportunidad.etapa, nuevaEtapa) ? 'Retroceso de etapa' : 'Cambio de etapa', motivo: motivoHistorial, marca },
    ),
  ]);
}

const ACCION_CIERRE: Record<EstadoCierreRedCampus, string> = {
  Activa: 'Reapertura',
  Pausada: 'Pausa',
  Rechazada: 'Rechazo',
  Cancelada: 'Cancelación',
};

/** Pausa, rechaza, cancela o reabre una oportunidad (preg. 23). Siempre con motivo; la etapa se conserva. */
export async function cambiarEstadoCierreOportunidad(
  oportunidad: OportunidadRedCampus,
  nuevoEstado: EstadoCierreRedCampus,
  usuario: string,
  motivo: string,
): Promise<void> {
  if (oportunidad.estadoCierre === nuevoEstado) return;
  exigirMotivo(motivo);
  const eventoContexto = { entidadTipo: 'Oportunidad' as const, entidadId: oportunidad.id, aliadoId: oportunidad.aliadoId, visiblePara: oportunidad.visiblePara, responsable: usuario };
  const marca = ahora();
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.oportunidades, id: oportunidad.id, data: { estadoCierre: nuevoEstado, motivoCierre: nuevoEstado === 'Activa' ? '' : motivo.trim(), updatedAt: marca } },
    ...operacionesAuditoria(
      eventoContexto,
      [{ campo: 'estadoCierre', valorAnterior: oportunidad.estadoCierre, valorNuevo: nuevoEstado }],
      { accion: ACCION_CIERRE[nuevoEstado], motivo, marca },
    ),
  ]);
}

export async function eliminarOportunidad(oportunidad: OportunidadRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  const operaciones: OperacionLote[] = [
    { tipo: 'eliminar', coleccion: COL.oportunidades, id: oportunidad.id },
    operacionEliminacion(
      { entidadTipo: 'Oportunidad', entidadId: oportunidad.id, aliadoId: oportunidad.aliadoId, visiblePara: oportunidad.visiblePara, responsable: usuario },
      `${oportunidad.nombre} · ${oportunidad.aliadoNombre} · ${oportunidad.etapa}`,
      motivo,
    ),
  ];
  await escribirLote(operaciones);
}
