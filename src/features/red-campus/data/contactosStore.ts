import { escribirLote, nuevoIdDocumento } from '@/services/firebaseService';
import { diferenciasAuditadas, operacionEliminacion, operacionEvento, operacionesAuditoria } from './auditoriaRedCampus';
import { exigirMotivo } from './erroresRedCampus';
import { COLECCIONES_RED_CAMPUS as COL, type AliadoRedCampus, type ContactoRedCampus } from './redCampusData';

export interface DatosContacto {
  nombre: string;
  cargo?: string;
  correo?: string;
  telefono?: string;
  esDecisor?: boolean;
  principal?: boolean;
}

const ahora = () => new Date().toISOString();

/** Un contacto hereda la visibilidad de su aliado: lo ve quien ve al aliado. */
export async function crearContacto(aliado: Pick<AliadoRedCampus, 'id' | 'visiblePara'>, datos: DatosContacto, usuario: string): Promise<string> {
  if (!datos.nombre.trim()) throw new Error('El contacto necesita un nombre.');
  const id = nuevoIdDocumento(COL.contactos);
  await escribirLote([
    {
      tipo: 'crear', coleccion: COL.contactos, id,
      data: { ...datos, nombre: datos.nombre.trim(), aliadoId: aliado.id, visiblePara: aliado.visiblePara, updatedAt: ahora() },
    },
    operacionEvento({ entidadTipo: 'Contacto', entidadId: id, aliadoId: aliado.id, visiblePara: aliado.visiblePara, responsable: usuario }, 'Creación', datos.nombre.trim()),
  ]);
  return id;
}

export async function actualizarContacto(anterior: ContactoRedCampus, cambios: Partial<DatosContacto>, usuario: string): Promise<void> {
  if (cambios.nombre !== undefined && !cambios.nombre.trim()) throw new Error('El contacto necesita un nombre.');
  const contexto = { entidadTipo: 'Contacto' as const, entidadId: anterior.id, aliadoId: anterior.aliadoId, visiblePara: anterior.visiblePara, responsable: usuario };
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.contactos, id: anterior.id, data: { ...cambios, updatedAt: ahora() } },
    ...operacionesAuditoria(contexto, diferenciasAuditadas('Contacto', anterior, cambios)),
  ]);
}

/** Elimina un contacto con motivo; el evento no copia su correo ni su teléfono. */
export async function eliminarContacto(contacto: ContactoRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  await escribirLote([
    { tipo: 'eliminar', coleccion: COL.contactos, id: contacto.id },
    operacionEliminacion(
      { entidadTipo: 'Contacto', entidadId: contacto.id, aliadoId: contacto.aliadoId, visiblePara: contacto.visiblePara, responsable: usuario },
      `${contacto.nombre}${contacto.cargo ? ` · ${contacto.cargo}` : ''}`,
      motivo,
    ),
  ]);
}
