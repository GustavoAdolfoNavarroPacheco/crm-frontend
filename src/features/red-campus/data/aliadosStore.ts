import { escribirLote, nuevoIdDocumento, type OperacionLote } from '@/services/firebaseService';
import { visiblePara } from '../reglas/permisos';
import { diferenciasAuditadas, operacionEliminacion, operacionEvento, operacionesAuditoria } from './auditoriaRedCampus';
import { leerPorAliado } from './consultasRedCampus';
import { operacionesVisibilidadDocumentos } from './documentosStore';
import { exigirMotivo } from './erroresRedCampus';
import {
  COLECCIONES_RED_CAMPUS as COL,
  type AliadoRedCampus, type CompromisoRedCampus, type ContactoRedCampus, type DocumentoRedCampus, type EstadoAliado, type InteraccionRedCampus, type OportunidadRedCampus,
  type ProyectoRedCampus,
} from './redCampusData';

export interface DatosAliado {
  nombre: string;
  tipoOrganizacion: string;
  sector?: string;
  pais?: string;
  region?: string;
  ciudad?: string;
  sitioWeb?: string;
  tipoAlianza?: string;
  intereses?: string;
  estadoGestion?: EstadoAliado;
  responsable: string;
  equipo?: string[];
  notas?: string;
}

const minusculas = (correo: string) => correo.trim().toLowerCase();
const limpiarEquipo = (equipo: readonly string[] | undefined, responsable: string) =>
  [...new Set((equipo ?? []).map(minusculas).filter((c) => c.length > 0 && c !== responsable))];
const ahora = () => new Date().toISOString();

function validar(datos: Pick<DatosAliado, 'nombre' | 'responsable'>): void {
  if (!datos.nombre.trim()) throw new Error('El aliado necesita un nombre.');
  if (!datos.responsable.trim()) throw new Error('El aliado necesita un responsable interno.');
}

/** Crea el aliado y su evento «Creación» en un solo lote. Devuelve el id. */
export async function crearAliado(datos: DatosAliado, usuario: string): Promise<string> {
  validar(datos);
  const id = nuevoIdDocumento(COL.aliados);
  const responsable = minusculas(datos.responsable);
  const equipo = limpiarEquipo(datos.equipo, responsable);
  const vis = visiblePara(responsable, equipo);
  const aliado: Omit<AliadoRedCampus, 'id' | 'createdAt'> = {
    ...datos,
    nombre: datos.nombre.trim(),
    estadoGestion: datos.estadoGestion ?? 'Potencial',
    responsable,
    equipo,
    visiblePara: vis,
    creadoPor: usuario,
    updatedAt: ahora(),
  };
  await escribirLote([
    { tipo: 'crear', coleccion: COL.aliados, id, data: aliado as unknown as Record<string, unknown> },
    operacionEvento({ entidadTipo: 'Aliado', entidadId: id, aliadoId: id, visiblePara: vis, responsable: usuario }, 'Creación', aliado.nombre),
  ]);
  return id;
}

/**
 * Edita el aliado y deja un evento por cada campo auditado que cambió, en el mismo lote. Cambiar el responsable o el equipo (reasignar) exige
 * motivo (preg. 19, 22) y actualiza la visibilidad de sus contactos e interacciones: así el Gestor que entra o sale del equipo ve o deja de
 * ver la ficha completa. Si el aliado tiene más de 500 registros hijos, la propagación se parte en tandas (cada tanda es atómica).
 */
export async function actualizarAliado(anterior: AliadoRedCampus, cambios: Partial<DatosAliado>, usuario: string, motivo?: string): Promise<void> {
  const responsable = cambios.responsable !== undefined ? minusculas(cambios.responsable) : anterior.responsable;
  const equipo = cambios.equipo !== undefined ? limpiarEquipo(cambios.equipo, responsable) : limpiarEquipo(anterior.equipo, responsable);
  validar({ nombre: cambios.nombre ?? anterior.nombre, responsable });

  const reasigna = responsable !== anterior.responsable || equipo.join(',') !== limpiarEquipo(anterior.equipo, anterior.responsable).join(',');
  if (reasigna) exigirMotivo(motivo);

  const vis = visiblePara(responsable, equipo);
  const normalizados: Record<string, unknown> = { ...cambios, responsable, equipo };
  if (cambios.nombre !== undefined) normalizados.nombre = cambios.nombre.trim();
  const contexto = { entidadTipo: 'Aliado' as const, entidadId: anterior.id, aliadoId: anterior.id, visiblePara: vis, responsable: usuario };

  const marca = ahora();
  const operaciones: OperacionLote[] = [
    { tipo: 'actualizar', coleccion: COL.aliados, id: anterior.id, data: { ...normalizados, visiblePara: vis, updatedAt: marca } },
    ...operacionesAuditoria(contexto, diferenciasAuditadas('Aliado', anterior, normalizados), { motivo: reasigna ? motivo : undefined, marca }),
  ];

  if (vis.join(',') !== anterior.visiblePara.join(',')) {
    const [contactos, interacciones, compromisos, documentos] = await Promise.all([
      leerPorAliado<ContactoRedCampus>(COL.contactos, anterior.id),
      leerPorAliado<InteraccionRedCampus>(COL.interacciones, anterior.id),
      leerPorAliado<CompromisoRedCampus>(COL.compromisos, anterior.id),
      leerPorAliado<DocumentoRedCampus>(COL.documentos, anterior.id),
    ]);
    for (const hijo of contactos) operaciones.push({ tipo: 'actualizar', coleccion: COL.contactos, id: hijo.id, data: { visiblePara: vis } });
    for (const hijo of interacciones) operaciones.push({ tipo: 'actualizar', coleccion: COL.interacciones, id: hijo.id, data: { visiblePara: vis } });
    // Un compromiso lo ve su responsable además del equipo del aliado: se recalcula con el responsable propio de cada uno.
    for (const hijo of compromisos) operaciones.push({ tipo: 'actualizar', coleccion: COL.compromisos, id: hijo.id, data: { visiblePara: visiblePara(hijo.responsable, vis) } });
    // Los documentos del aliado los ve su equipo; los de un proyecto o convenio siguen al equipo del proyecto, que no cambia aquí.
    operaciones.push(...operacionesVisibilidadDocumentos(documentos.filter((d) => !d.proyectoId), vis));
  }
  await escribirLote(operaciones);
}

/**
 * Elimina un aliado: solo con motivo, y solo si ya no tiene oportunidades, contactos, interacciones, compromisos, proyectos ni documentos (no se dejan registros huérfanos). Queda
 * el evento «Eliminación» con los datos clave del aliado.
 */
export async function eliminarAliado(aliado: AliadoRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  const [oportunidades, contactos, interacciones, compromisos, proyectos, documentos] = await Promise.all([
    leerPorAliado<OportunidadRedCampus>(COL.oportunidades, aliado.id),
    leerPorAliado<ContactoRedCampus>(COL.contactos, aliado.id),
    leerPorAliado<InteraccionRedCampus>(COL.interacciones, aliado.id),
    leerPorAliado<CompromisoRedCampus>(COL.compromisos, aliado.id),
    leerPorAliado<ProyectoRedCampus>(COL.proyectos, aliado.id),
    leerPorAliado<DocumentoRedCampus>(COL.documentos, aliado.id),
  ]);
  const pendientes = [
    oportunidades.length > 0 && `${oportunidades.length} oportunidad(es)`,
    contactos.length > 0 && `${contactos.length} contacto(s)`,
    interacciones.length > 0 && `${interacciones.length} interacción(es)`,
    compromisos.length > 0 && `${compromisos.length} compromiso(s)`,
    proyectos.length > 0 && `${proyectos.length} proyecto(s) o convenio(s)`,
    documentos.length > 0 && `${documentos.length} documento(s)`,
  ].filter(Boolean);
  if (pendientes.length > 0) {
    throw new Error(`Antes de eliminar el aliado hay que eliminar sus ${pendientes.join(', ')}.`);
  }
  await escribirLote([
    { tipo: 'eliminar', coleccion: COL.aliados, id: aliado.id },
    operacionEliminacion(
      { entidadTipo: 'Aliado', entidadId: aliado.id, aliadoId: aliado.id, visiblePara: aliado.visiblePara, responsable: usuario },
      `${aliado.nombre} · ${aliado.tipoOrganizacion}`,
      motivo,
    ),
  ]);
}
