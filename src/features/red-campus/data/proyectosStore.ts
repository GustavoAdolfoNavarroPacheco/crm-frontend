import { escribirLote, nuevoIdDocumento, type OperacionLote } from '@/services/firebaseService';
import { avanceValido, ESTADOS_INICIALES_PROYECTO, ESTADOS_PROYECTO, TIPOS_PROYECTO, vigenciaValida, type EstadoProyecto, type TipoProyecto } from '../reglas/proyectos';
import { visiblePara } from '../reglas/permisos';
import { diferenciasAuditadas, operacionEliminacion, operacionEvento, operacionesAuditoria } from './auditoriaRedCampus';
import { leerPorProyecto } from './consultasRedCampus';
import { operacionesVisibilidadDocumentos } from './documentosStore';
import { exigirMotivo } from './erroresRedCampus';
import {
  COLECCIONES_RED_CAMPUS as COL,
  type ActividadRedCampus, type AliadoRedCampus, type DocumentoRedCampus, type FinancieroProyectoRedCampus, type MovimientoFinancieroRedCampus, type ProyectoRedCampus,
} from './redCampusData';

export interface DatosProyecto {
  nombre: string;
  tipo?: TipoProyecto;
  descripcion?: string;
  oportunidadId?: string;
  /** Con qué estado nace: en revisión (por defecto) o ya en ejecución. */
  estado?: EstadoProyecto;
  avance?: number;
  vigenciaInicio?: string;
  vigenciaFin?: string;
  pais?: string;
  region?: string;
  ciudad?: string;
  fuenteFinanciacion?: string;
  /** Si no se indica, el del aliado. */
  responsable?: string;
  equipo?: string[];
}

const LARGO_MAXIMO_NOMBRE = 200;
const minusculas = (correo: string) => correo.trim().toLowerCase();
const ahora = () => new Date().toISOString();
const limpiarEquipo = (equipo: readonly string[] | undefined, responsable: string) =>
  [...new Set((equipo ?? []).map(minusculas).filter((c) => c.length > 0 && c !== responsable))];

function validar(datos: { nombre?: string; avance?: number; vigenciaInicio?: string; vigenciaFin?: string }): void {
  if (datos.nombre !== undefined) {
    if (!datos.nombre.trim()) throw new Error('El proyecto o convenio necesita un nombre.');
    if (datos.nombre.trim().length > LARGO_MAXIMO_NOMBRE) throw new Error(`El nombre admite hasta ${LARGO_MAXIMO_NOMBRE} caracteres.`);
  }
  if (datos.avance !== undefined && !avanceValido(datos.avance)) throw new Error('El avance es un número entero de 0 a 100.');
  if (!vigenciaValida(datos.vigenciaInicio, datos.vigenciaFin)) throw new Error('Revisa la vigencia: las fechas deben existir y el fin no puede ser anterior al inicio.');
}

/**
 * Crea un proyecto o convenio de un aliado, con su evento «Creación» en el mismo lote. Por defecto hereda responsable y equipo del aliado: así
 * lo ve el Gestor que ya ve al aliado. Nace en revisión (o en ejecución, si se registra uno que ya arrancó) con avance 0.
 */
export async function crearProyecto(aliado: Pick<AliadoRedCampus, 'id' | 'nombre' | 'responsable' | 'equipo'>, datos: DatosProyecto, usuario: string): Promise<string> {
  validar(datos);
  if (datos.tipo && !TIPOS_PROYECTO.includes(datos.tipo)) throw new Error('Elige si es un proyecto o un convenio.');
  const estado = datos.estado ?? 'En revisión';
  if (!ESTADOS_INICIALES_PROYECTO.includes(estado)) throw new Error('Un proyecto nace en revisión o en ejecución.');
  const id = nuevoIdDocumento(COL.proyectos);
  const responsable = minusculas(datos.responsable ?? aliado.responsable);
  if (!responsable) throw new Error('El proyecto necesita un responsable.');
  const equipo = limpiarEquipo(datos.equipo ?? aliado.equipo, responsable);
  const vis = visiblePara(responsable, equipo);
  const proyecto: Omit<ProyectoRedCampus, 'id' | 'createdAt'> = {
    aliadoId: aliado.id,
    aliadoNombre: aliado.nombre,
    oportunidadId: datos.oportunidadId,
    nombre: datos.nombre.trim(),
    descripcion: datos.descripcion?.trim() || undefined,
    tipo: datos.tipo ?? 'Proyecto',
    estado,
    avance: datos.avance ?? 0,
    vigenciaInicio: datos.vigenciaInicio || undefined,
    vigenciaFin: datos.vigenciaFin || undefined,
    pais: datos.pais?.trim() || undefined,
    region: datos.region?.trim() || undefined,
    ciudad: datos.ciudad?.trim() || undefined,
    fuenteFinanciacion: datos.fuenteFinanciacion || undefined,
    responsable,
    equipo,
    visiblePara: vis,
    creadoPor: usuario.toLowerCase(),
    updatedAt: ahora(),
  };
  await escribirLote([
    { tipo: 'crear', coleccion: COL.proyectos, id, data: proyecto as unknown as Record<string, unknown> },
    operacionEvento({ entidadTipo: 'Proyecto', entidadId: id, aliadoId: aliado.id, visiblePara: vis, responsable: usuario }, 'Creación', `${proyecto.tipo}: ${proyecto.nombre}`),
  ]);
  return id;
}

export type CambiosProyecto = Partial<Pick<DatosProyecto, 'nombre' | 'descripcion' | 'oportunidadId' | 'avance' | 'vigenciaInicio' | 'vigenciaFin' | 'pais' | 'region' | 'ciudad' | 'fuenteFinanciacion' | 'responsable' | 'equipo'>>;

/**
 * Edita el proyecto (no su estado: tiene su propia función). Cambiar la vigencia, el responsable o el equipo exige motivo: una vigencia que se
 * corre en silencio esconde un convenio vencido. Reasignar es del Líder (reglas); el Gestor actualiza el resto (avance, vigencia, texto, territorio).
 * La vigencia, una vez puesta, solo se cambia por otra fecha: no se borra.
 */
export async function actualizarProyecto(anterior: ProyectoRedCampus, cambios: CambiosProyecto, usuario: string, motivo?: string): Promise<void> {
  const normalizados: Record<string, unknown> = { ...cambios };
  for (const campo of ['vigenciaInicio', 'vigenciaFin'] as const) {
    if (cambios[campo] === '' && anterior[campo]) delete normalizados[campo];
    else if (cambios[campo] === '') normalizados[campo] = undefined;
  }
  validar({
    nombre: cambios.nombre, avance: cambios.avance,
    vigenciaInicio: (normalizados.vigenciaInicio as string | undefined) ?? anterior.vigenciaInicio,
    vigenciaFin: (normalizados.vigenciaFin as string | undefined) ?? anterior.vigenciaFin,
  });
  if (cambios.nombre !== undefined) normalizados.nombre = cambios.nombre.trim();

  const responsable = cambios.responsable !== undefined ? minusculas(cambios.responsable) : anterior.responsable;
  if (!responsable) throw new Error('El proyecto necesita un responsable.');
  const equipo = cambios.equipo !== undefined ? limpiarEquipo(cambios.equipo, responsable) : limpiarEquipo(anterior.equipo, responsable);
  const reasigna = responsable !== anterior.responsable || equipo.join(',') !== limpiarEquipo(anterior.equipo, anterior.responsable).join(',');
  const cambiaVigencia = (['vigenciaInicio', 'vigenciaFin'] as const).some((c) => normalizados[c] !== undefined && normalizados[c] !== anterior[c]);
  if (reasigna || cambiaVigencia) exigirMotivo(motivo);

  const vis = visiblePara(responsable, equipo);
  if (cambios.responsable !== undefined) normalizados.responsable = responsable;
  if (cambios.equipo !== undefined) normalizados.equipo = equipo;
  const datos: Record<string, unknown> = { ...normalizados };
  // Solo se reescribe quién lo ve si cambió: el Gestor no puede tocarlo (reglas).
  if (reasigna) datos.visiblePara = vis;
  const marca = ahora();
  const contexto = { entidadTipo: 'Proyecto' as const, entidadId: anterior.id, aliadoId: anterior.aliadoId, visiblePara: reasigna ? vis : anterior.visiblePara, responsable: usuario };
  const operaciones: OperacionLote[] = [
    { tipo: 'actualizar', coleccion: COL.proyectos, id: anterior.id, data: { ...datos, updatedAt: marca } },
    ...operacionesAuditoria(contexto, diferenciasAuditadas('Proyecto', anterior, normalizados), { motivo: reasigna || cambiaVigencia ? motivo : undefined, marca }),
  ];
  if (reasigna && vis.join(',') !== anterior.visiblePara.join(',')) {
    // Una actividad la ve su responsable además de quienes ven el proyecto: se recalcula con el responsable propio de cada una.
    for (const actividad of await leerPorProyecto<ActividadRedCampus>(COL.actividades, anterior.id)) {
      operaciones.push({ tipo: 'actualizar', coleccion: COL.actividades, id: actividad.id, data: { visiblePara: visiblePara(actividad.responsable, vis) } });
    }
    // Los documentos del proyecto los ve su equipo.
    operaciones.push(...operacionesVisibilidadDocumentos(await leerPorProyecto<DocumentoRedCampus>(COL.documentos, anterior.id), vis));
  }
  await escribirLote(operaciones);
}

/**
 * Cambia el estado del proyecto (en revisión, en ejecución, suspendido, finalizado o cancelado, y reabrirlo). Siempre con motivo; queda en el
 * historial. Es del Líder (reglas): el Gestor actualiza el avance y los datos, no el estado.
 */
export async function cambiarEstadoProyecto(proyecto: ProyectoRedCampus, nuevoEstado: EstadoProyecto, usuario: string, motivo: string): Promise<void> {
  if (!ESTADOS_PROYECTO.includes(nuevoEstado)) throw new Error('Elige el estado del proyecto.');
  if (proyecto.estado === nuevoEstado) return;
  exigirMotivo(motivo);
  const marca = ahora();
  const contexto = { entidadTipo: 'Proyecto' as const, entidadId: proyecto.id, aliadoId: proyecto.aliadoId, visiblePara: proyecto.visiblePara, responsable: usuario };
  await escribirLote([
    // Finalizar lo deja al 100 %: un proyecto terminado no puede mostrar menos.
    { tipo: 'actualizar', coleccion: COL.proyectos, id: proyecto.id, data: { estado: nuevoEstado, motivoEstado: motivo.trim(), ...(nuevoEstado === 'Finalizado' ? { avance: 100 } : {}), updatedAt: marca } },
    ...operacionesAuditoria(
      contexto,
      [
        { campo: 'estado', valorAnterior: proyecto.estado, valorNuevo: nuevoEstado },
        ...(nuevoEstado === 'Finalizado' && proyecto.avance !== 100 ? [{ campo: 'avance', valorAnterior: String(proyecto.avance), valorNuevo: '100' }] : []),
      ],
      { accion: 'Cambio de estado', motivo, marca },
    ),
  ]);
}

/**
 * Elimina un proyecto o convenio: solo con motivo, solo el Líder (reglas) y solo si ya no tiene actividades, presupuesto, movimientos financieros ni documentos (no
 * se dejan registros huérfanos). Queda el evento «Eliminación» con sus datos clave.
 */
export async function eliminarProyecto(proyecto: ProyectoRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  const [actividades, presupuestos, movimientos, documentos] = await Promise.all([
    leerPorProyecto<ActividadRedCampus>(COL.actividades, proyecto.id),
    leerPorProyecto<FinancieroProyectoRedCampus>(COL.financiero, proyecto.id),
    leerPorProyecto<MovimientoFinancieroRedCampus>(COL.movimientos, proyecto.id),
    leerPorProyecto<DocumentoRedCampus>(COL.documentos, proyecto.id),
  ]);
  const pendientes = [
    actividades.length > 0 && `${actividades.length} actividad(es)`,
    presupuestos.length > 0 && 'su presupuesto',
    movimientos.length > 0 && `${movimientos.length} movimiento(s) financiero(s)`,
    documentos.length > 0 && `${documentos.length} documento(s)`,
  ].filter(Boolean);
  if (pendientes.length > 0) throw new Error(`Antes de eliminar el proyecto hay que eliminar ${pendientes.join(', ')}.`);
  await escribirLote([
    { tipo: 'eliminar', coleccion: COL.proyectos, id: proyecto.id },
    operacionEliminacion(
      { entidadTipo: 'Proyecto', entidadId: proyecto.id, aliadoId: proyecto.aliadoId, visiblePara: proyecto.visiblePara, responsable: usuario },
      `${proyecto.tipo}: ${proyecto.nombre} · ${proyecto.estado}`,
      motivo,
    ),
  ]);
}
