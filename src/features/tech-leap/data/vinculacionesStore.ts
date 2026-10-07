// Store respaldado por Firestore (colección 'tech_leap_vinculaciones') — mismo patrón que el
// resto de Tech Leap (oportunidadesStore.ts, postulacionesStore.ts).
import { addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { crearNotificacion } from '@/services/notificationService';
import { aplicarRequisitos, requisitosVinculacion, type OpcionesCambioEtapa } from './requisitosEtapaTechLeap';
import { cargarDocumentosDeEntidad } from './documentosFormalizacionStore';
import { csvSafe, descargarCSV } from './csvUtils';
import { Vinculacion, EstadoVinculacion } from './vinculacionesData';
import { crearFacturaDesdeVinculacionTechLeap, eliminarFacturaDeVinculacion } from './facturasTechLeapStore';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'tech_leap_vinculaciones';

/** `enabled` (default true): ver la misma nota en oportunidadesStore.ts. */
/** Igual que `useVinculacionesTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useVinculacionesTechLeapConEstado(enabled = true) {
  return useColeccionFirestore<Vinculacion>(COLLECTION, 'createdAt', enabled);
}

export function useVinculacionesTechLeap(enabled = true): Vinculacion[] {
  return useVinculacionesTechLeapConEstado(enabled).datos;
}

/** Crea el Proceso de Vinculación a partir de una Postulación en estado "Seleccionado" —
 * ver especificación §5.5/§5.6. El llamador es responsable de validar que esa Postulación
 * no tenga ya una Vinculación asociada (se filtra en el cliente sobre el listener ya
 * suscrito, mismo patrón que el resto del módulo). */
export async function crearVinculacionTechLeap(
  data: Omit<Vinculacion, 'id' | 'estado' | 'clienteId' | 'historialEstados' | 'createdAt'>,
  responsable: string,
): Promise<string> {
  const now = new Date().toISOString();
  const nueva: Omit<Vinculacion, 'id'> = {
    ...data,
    estado: 'Pendiente de documentos',
    historialEstados: [
      { id: `evt_${Date.now()}`, estado: 'Pendiente de documentos', fecha: now, responsable, motivo: 'Proceso de vinculación iniciado desde la postulación seleccionada.' },
    ],
    createdAt: now,
  };
  const ref = await addItem(COLLECTION, nueva);
  return ref.id;
}

export async function actualizarVinculacionTechLeap(id: string, updates: Partial<Vinculacion>): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
}

/** Cambia el estado y, opcionalmente, actualiza otros campos en la MISMA escritura
 * (`extraUpdates`) — para que guardar un formulario que además cambió de estado sea una sola
 * llamada a Firestore en vez de dos round-trips separados. */
export async function cambiarEstadoVinculacionTechLeap(
  vinculacion: Vinculacion,
  nuevoEstado: EstadoVinculacion,
  responsable: string,
  motivo?: string,
  extraUpdates?: Partial<Vinculacion>,
  opciones?: OpcionesCambioEtapa,
): Promise<void> {
  // Requisitos de «Listo para vinculación» / «Vinculado»: documentos aprobados y, en Staffing, las
  // condiciones de facturación — evaluados con lo que se está guardando en este mismo cambio.
  const documentos = vinculacion.estado !== nuevoEstado && (nuevoEstado === 'Listo para vinculación' || nuevoEstado === 'Vinculado')
    ? await cargarDocumentosDeEntidad(vinculacion.id)
    : [];
  const motivoHistorial = aplicarRequisitos(
    vinculacion.estado !== nuevoEstado ? requisitosVinculacion({ ...vinculacion, ...extraUpdates }, nuevoEstado, documentos) : [],
    opciones,
    motivo,
  );
  const now = new Date().toISOString();
  const evento = { id: `evt_${Date.now()}`, estado: nuevoEstado, fecha: now, responsable, motivo: motivoHistorial?.trim() || undefined };
  await updateItem(COLLECTION, vinculacion.id, {
    ...extraUpdates,
    estado: nuevoEstado,
    historialEstados: [evento, ...(vinculacion.historialEstados || [])],
    updatedAt: now,
  });

  // Cambio de estado relevante (§10 de la especificación) — solo los dos desenlaces que
  // cierran o formalizan el proceso, no cada paso intermedio de validación/documentos.
  if (nuevoEstado === 'Vinculado' || nuevoEstado === 'Finalizado') {
    await crearNotificacion({
      tipo: 'tech_leap_vinculacion_estado',
      mensaje:
        nuevoEstado === 'Vinculado'
          ? `${vinculacion.candidatoNombre} quedó formalmente vinculado con ${vinculacion.empresaNombre} (${vinculacion.vacanteTitulo})`
          : `Se finalizó la vinculación de ${vinculacion.candidatoNombre} con ${vinculacion.empresaNombre}`,
      visibilidad: 'todos',
      creadoPor: responsable,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
    }).catch((err) => console.error('Error creando notificación de cambio de estado de vinculación:', err));
  }

  // §6.3: al llegar a "Vinculado", si la modalidad es Staffing, se genera la Factura propia de
  // Tech Leap con los datos ya capturados. Se mezclan `extraUpdates` sobre `vinculacion` porque
  // este objeto es el que trae el diálogo ANTES de guardar — los campos de facturación y el
  // clienteId recién confirmados viven en `extraUpdates`, no en `vinculacion`.
  if (nuevoEstado === 'Vinculado') {
    await crearFacturaDesdeVinculacionTechLeap({ ...vinculacion, ...extraUpdates, estado: nuevoEstado }, responsable)
      .catch((err) => console.error('Error generando la facturación Tech Leap de la vinculación:', err));
  }
}

export async function eliminarVinculacionTechLeap(id: string): Promise<void> {
  await eliminarFacturaDeVinculacion(id);
  await deleteItem(COLLECTION, id);
}

/** `incluirValores`: la columna "Valor Acordado" solo para quien puede ver valores de vinculación
 * (puedeVerValoresVinculacionTechLeap). */
export function exportarVinculacionesTechLeapCSV(vinculaciones: Vinculacion[], incluirValores: boolean) {
  const headers = ['Candidato', 'Documento', 'Empresa', 'Vacante', 'Modalidad', 'Estado', ...(incluirValores ? ['Valor Acordado (COP)'] : []), 'Fecha Inicio Facturación', 'Creado'];

  const rows = vinculaciones.map((v) => [
    csvSafe(v.candidatoNombre),
    csvSafe(v.candidatoDocumento),
    csvSafe(v.empresaNombre),
    csvSafe(v.vacanteTitulo),
    csvSafe(v.modalidad),
    csvSafe(v.estado),
    ...(incluirValores ? [csvSafe(v.valorAcordado ?? '')] : []),
    csvSafe(v.fechaInicioFacturacion || ''),
    csvSafe(new Date(v.createdAt).toLocaleDateString('es-CO')),
  ]);

  descargarCSV(`vinculaciones_tech_leap_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}
