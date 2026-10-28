import { useMemo } from 'react';
import { collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '@/firebase';
import { addItem, escribirLote, convertDoc } from '@/services/firebaseService';
import { aplicarRequisitos, exigirMotivo, requisitosPostulacion, type OpcionesCambioEtapa } from './requisitosEtapaTechLeap';
import { crearNotificacion } from '@/services/notificationService';
import { Postulacion, EstadoPostulacion, ESTADOS_POSTULACION_CON_AGENDA } from './postulacionesData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';
import { CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS } from './coleccionesSensibles';
import { sinCampos } from './valoresSensibles';

/** Fecha y hora de la entrevista o prueba técnica. */
export interface AgendaPostulacion {
  fecha: string;
  hora?: string;
}

import { diferenciasAuditadas, operacionEliminacion, operacionesAuditoria } from './auditoriaTechLeap';
const COLLECTION = 'tech_leap_postulaciones';

/** Igual que `usePostulacionesTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto.
 * El campo legado con el documento del candidato (ver coleccionesSensibles.ts) se descarta aquí: nunca llega a la pantalla. */
export function usePostulacionesTechLeapConEstado(enabled = true) {
  const { datos, cargando } = useColeccionFirestore<Postulacion>(COLLECTION, 'createdAt', enabled);
  const sinLegado = useMemo(() => datos.map((p) => sinCampos(p, [CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS])), [datos]);
  return { datos: sinLegado, cargando };
}

export function usePostulacionesTechLeap(enabled = true): Postulacion[] {
  return usePostulacionesTechLeapConEstado(enabled).datos;
}

export async function crearPostulacionTechLeap(
  data: Omit<Postulacion, 'id' | 'estado' | 'fechaPostulacion' | 'historialEstados' | 'createdAt'>,
  responsable: string,
): Promise<string> {
  const now = new Date().toISOString();
  const nueva: Omit<Postulacion, 'id'> = {
    ...data,
    estado: 'Identificado',
    fechaPostulacion: now,
    historialEstados: [{ id: `evt_${Date.now()}`, estado: 'Identificado', fecha: now, responsable, motivo: 'Postulación creada' }],
    createdAt: now,
  };
  const ref = await addItem(COLLECTION, nueva);
  return ref.id;
}

export async function cambiarEstadoPostulacionTechLeap(
  postulacion: Postulacion,
  nuevoEstado: EstadoPostulacion,
  responsable: string,
  motivo?: string,
  agenda?: AgendaPostulacion,
  opciones?: OpcionesCambioEtapa,
): Promise<void> {
  // Cambiar el estado exige un motivo válido (reagendar sin cambiar de estado, no).
  if (postulacion.estado !== nuevoEstado) exigirMotivo(motivo);
  const motivoHistorial = aplicarRequisitos(postulacion.estado !== nuevoEstado ? requisitosPostulacion(postulacion, nuevoEstado) : [], opciones, motivo);
  const now = new Date().toISOString();
  const evento = { id: `evt_${Date.now()}`, estado: nuevoEstado, fecha: now, responsable, motivo: motivoHistorial?.trim() || undefined };
  const cambiosAgenda = ESTADOS_POSTULACION_CON_AGENDA.has(nuevoEstado) && agenda ? agendaAFirestore(agenda) : {};
  await escribirLote([
    {
      tipo: 'actualizar',
      coleccion: COLLECTION,
      id: postulacion.id,
      data: { estado: nuevoEstado, historialEstados: [evento, ...(postulacion.historialEstados || [])], ...cambiosAgenda, updatedAt: now },
    },
    // G-05: la fecha y la hora de la entrevista o la prueba, si cambiaron, dejan su evento en el mismo lote.
    ...operacionesAuditoria('Postulacion', postulacion.id, diferenciasAuditadas('Postulacion', postulacion, cambiosAgenda), responsable),
  ]);

  // Cambio de estado relevante (§10 de la especificación) — solo para los 3 desenlaces que
  // el área marcó como dignos de notificar, no para cada paso intermedio del proceso.
  if (nuevoEstado === 'Seleccionado' || nuevoEstado === 'No seleccionado' || nuevoEstado === 'Vinculado') {
    const mensaje =
      nuevoEstado === 'Seleccionado'
        ? `${postulacion.candidatoNombre} fue seleccionado para "${postulacion.vacanteTitulo}" (${postulacion.empresaNombre})`
        : nuevoEstado === 'No seleccionado'
          ? `${postulacion.candidatoNombre} no fue seleccionado para "${postulacion.vacanteTitulo}" (${postulacion.empresaNombre})`
          : `${postulacion.candidatoNombre} quedó vinculado a "${postulacion.vacanteTitulo}" (${postulacion.empresaNombre})`;
    // visibilidad 'todos': ni Postulación ni Vacante tienen hoy un responsable/dueño asignado
    // distinto de quien registra el cambio — mismo criterio que ya usan reunion_cercana/
    // factura_cercana para el resto de la app.
    await crearNotificacion({
      tipo: 'tech_leap_postulacion_estado',
      mensaje,
      visibilidad: 'todos',
      creadoPor: responsable,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
    }).catch((err) => console.error('Error creando notificación de cambio de estado de postulación:', err));
  }
}

function agendaAFirestore(agenda: AgendaPostulacion) {
  return { fechaEntrevista: agenda.fecha, horaEntrevista: agenda.hora || null };
}

/** Reagenda la entrevista/prueba sin cambiar el estado (y sin sumar un evento al historial de
 * estados, que es para cambios de estado). */
export async function actualizarAgendaPostulacionTechLeap(postulacion: Postulacion, agenda: AgendaPostulacion, responsable: string): Promise<void> {
  const cambios = agendaAFirestore(agenda);
  await escribirLote([
    { tipo: 'actualizar', coleccion: COLLECTION, id: postulacion.id, data: { ...cambios, updatedAt: new Date().toISOString() } },
    // G-05: reprogramar una entrevista o prueba queda registrado (quién, cuándo, de qué fecha a cuál), en el mismo lote.
    ...operacionesAuditoria('Postulacion', postulacion.id, diferenciasAuditadas('Postulacion', postulacion, cambios), responsable),
  ]);
}

/** Postulaciones de una vacante, leídas una vez — para comprobar los requisitos de «Cubierta». Sin el campo legado del
 * documento del candidato (ver usePostulacionesTechLeapConEstado). */
export async function cargarPostulacionesDeVacante(vacanteId: string): Promise<Postulacion[]> {
  const snap = await getDocs(query(collection(db, COLLECTION), where('vacanteId', '==', vacanteId)));
  return snap.docs.map((d) => sinCampos(convertDoc<Postulacion>(d), [CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS]));
}

export async function eliminarPostulacionTechLeap(postulacion: Postulacion, responsable: string): Promise<void> {
  await escribirLote([
    { tipo: 'eliminar', coleccion: COLLECTION, id: postulacion.id },
    // G-05: el borrado queda registrado (quién, cuándo y qué postulación era).
    operacionEliminacion('Postulacion', postulacion.id, `${postulacion.candidatoNombre} → ${postulacion.vacanteTitulo} (${postulacion.empresaNombre})`, responsable),
  ]);
}

/** Elimina todas las postulaciones de un candidato (llamar al borrar el candidato del banco
 * de talento — si no, quedan huérfanas referenciando un candidatoId inexistente). */
export async function eliminarPostulacionesPorCandidato(candidatoId: string): Promise<void> {
  if (!candidatoId) return;

  const postulacionesRef = collection(db, COLLECTION);
  const q = query(postulacionesRef, where('candidatoId', '==', candidatoId));
  const snap = await getDocs(q);
  if (snap.empty) return;

  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}
