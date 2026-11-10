import { escribirLote, nuevoIdDocumento } from '@/services/firebaseService';
import { diferenciasAuditadas, operacionEliminacion, operacionEvento, operacionesAuditoria } from './auditoriaRedCampus';
import { exigirMotivo } from './erroresRedCampus';
import { COLECCIONES_RED_CAMPUS as COL, TIPOS_INTERACCION, hoyISO, type AliadoRedCampus, type InteraccionRedCampus, type TipoInteraccion } from './redCampusData';

export interface DatosInteraccion {
  tipo: TipoInteraccion;
  /** aaaa-mm-dd; si falta, hoy. */
  fecha?: string;
  resumen?: string;
  participantes?: string;
  formal?: boolean;
  oportunidadId?: string;
  proximaInteraccion?: string;
}

function validarFechas(fecha: string, proxima?: string): void {
  if (proxima && proxima < fecha) throw new Error('La próxima interacción no puede ser anterior a la fecha de esta.');
}

/**
 * Registra una reunión, llamada, correo o mensaje con un aliado (preg. 42). La puede registrar el Líder o el Gestor del aliado: por eso
 * NO actualiza el aliado (el Gestor no lo edita); la última interacción y la próxima se calculan a partir de estos registros.
 */
export async function registrarInteraccion(aliado: Pick<AliadoRedCampus, 'id' | 'visiblePara'>, datos: DatosInteraccion, usuario: string): Promise<string> {
  if (!TIPOS_INTERACCION.includes(datos.tipo)) throw new Error('Elige el tipo de interacción.');
  const fecha = datos.fecha || hoyISO();
  validarFechas(fecha, datos.proximaInteraccion);
  const id = nuevoIdDocumento(COL.interacciones);
  await escribirLote([
    {
      tipo: 'crear', coleccion: COL.interacciones, id,
      data: {
        aliadoId: aliado.id, oportunidadId: datos.oportunidadId, tipo: datos.tipo, fecha, resumen: datos.resumen, participantes: datos.participantes,
        formal: datos.formal === true, proximaInteraccion: datos.proximaInteraccion, autor: usuario.toLowerCase(), visiblePara: aliado.visiblePara,
      },
    },
    operacionEvento({ entidadTipo: 'Interaccion', entidadId: id, aliadoId: aliado.id, visiblePara: aliado.visiblePara, responsable: usuario }, 'Registro de interacción', `${datos.tipo} · ${fecha}`),
  ]);
  return id;
}

export async function actualizarInteraccion(anterior: InteraccionRedCampus, cambios: Partial<DatosInteraccion>, usuario: string): Promise<void> {
  validarFechas(cambios.fecha ?? anterior.fecha, cambios.proximaInteraccion ?? anterior.proximaInteraccion);
  const contexto = { entidadTipo: 'Interaccion' as const, entidadId: anterior.id, aliadoId: anterior.aliadoId, visiblePara: anterior.visiblePara, responsable: usuario };
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.interacciones, id: anterior.id, data: { ...cambios } },
    ...operacionesAuditoria(contexto, diferenciasAuditadas('Interaccion', anterior, cambios)),
  ]);
}

export async function eliminarInteraccion(interaccion: InteraccionRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  await escribirLote([
    { tipo: 'eliminar', coleccion: COL.interacciones, id: interaccion.id },
    operacionEliminacion(
      { entidadTipo: 'Interaccion', entidadId: interaccion.id, aliadoId: interaccion.aliadoId, visiblePara: interaccion.visiblePara, responsable: usuario },
      `${interaccion.tipo} · ${interaccion.fecha}`,
      motivo,
    ),
  ]);
}
