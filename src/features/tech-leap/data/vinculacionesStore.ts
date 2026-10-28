// Store respaldado por Firestore (colección 'tech_leap_vinculaciones') — mismo patrón que el
// resto de Tech Leap (oportunidadesStore.ts, postulacionesStore.ts). Las condiciones económicas viven en su documento
// de valores (tech_leap_vinculaciones_valores, ver coleccionesSensibles.ts).
import { useMemo } from 'react';
import { escribirLote, nuevoIdDocumento, type OperacionLote } from '@/services/firebaseService';
import { crearNotificacion } from '@/services/notificationService';
import { aplicarRequisitos, exigirMotivo, REQUISITO_CLIENTE_FORMAL, RequisitosPendientesError, requisitosVinculacion, type OpcionesCambioEtapa } from './requisitosEtapaTechLeap';
import { empresaTieneClienteFormal } from './clienteFormalStore';
import { cargarDocumentosDeEntidad } from './documentosFormalizacionStore';
import { csvSafe, descargarCSV } from './csvUtils';
import { Vinculacion, EstadoVinculacion } from './vinculacionesData';
import { crearFacturaDesdeVinculacionTechLeap, eliminarFacturaDeVinculacion } from './facturasTechLeapStore';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
import { useValoresSensibles } from './valoresSensiblesStore';
import { combinarValores, sinCampos, separarCampos } from './valoresSensibles';
import { CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS, CAMPOS_VALORES_VINCULACION, COLECCION_VALORES_VINCULACION } from './coleccionesSensibles';

import { diferenciasAuditadas, operacionEliminacion, operacionesAuditoria } from './auditoriaTechLeap';
const COLLECTION = 'tech_leap_vinculaciones';

/** Operación que guarda las condiciones económicas en su documento de valores. Sin campos definidos no hay operación
 * (ver oportunidadesStore.ts): sin permiso no llegan y un `fusionar` vacío no se escribe. */
function operacionValores(id: string, sensible: Record<string, unknown>): OperacionLote[] {
  const campos = Object.fromEntries(Object.entries(sensible).filter(([, valor]) => valor !== undefined));
  return Object.keys(campos).length > 0 ? [{ tipo: 'fusionar', coleccion: COLECCION_VALORES_VINCULACION, id, data: campos }] : [];
}

/** `enabled` (default true): ver la misma nota en oportunidadesStore.ts. */
/** Igual que `useVinculacionesTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useVinculacionesTechLeapConEstado(enabled = true) {
  const { valoresVinculacion } = usePermisosSensiblesTechLeap();
  const { datos, cargando } = useColeccionFirestore<Vinculacion>(COLLECTION, 'createdAt', enabled);
  const valores = useValoresSensibles(COLECCION_VALORES_VINCULACION, enabled && valoresVinculacion);
  // El campo legado con el documento del candidato (ver coleccionesSensibles.ts) se descarta: nunca llega a la pantalla.
  const combinadas = useMemo(
    () => combinarValores(datos, valores, CAMPOS_VALORES_VINCULACION).map((v) => sinCampos(v, [CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS])),
    [datos, valores],
  );
  return { datos: combinadas, cargando };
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
  const completa: Omit<Vinculacion, 'id'> = {
    ...data,
    estado: 'Pendiente de documentos',
    historialEstados: [
      { id: `evt_${Date.now()}`, estado: 'Pendiente de documentos', fecha: now, responsable, motivo: 'Proceso de vinculación iniciado desde la postulación seleccionada.' },
    ],
    createdAt: now,
  };
  const { principal, sensible } = separarCampos(completa, CAMPOS_VALORES_VINCULACION);
  const id = nuevoIdDocumento(COLLECTION);
  await escribirLote([{ tipo: 'crear', coleccion: COLLECTION, id, data: principal }, ...operacionValores(id, sensible)]);
  return id;
}

/** Guarda los cambios en un solo lote: las condiciones económicas van a su documento de valores y el resto al principal. */
export async function actualizarVinculacionTechLeap(anterior: Vinculacion, updates: Partial<Vinculacion>, responsable: string): Promise<void> {
  const { principal, sensible } = separarCampos(updates, CAMPOS_VALORES_VINCULACION);
  const id = anterior.id;
  await escribirLote([
    { tipo: 'actualizar', coleccion: COLLECTION, id, data: { ...principal, updatedAt: new Date().toISOString() } },
    ...operacionValores(id, sensible),
    // G-05: un evento por cada campo auditado que cambió (condiciones de facturación, fecha de fin, observaciones), en el mismo lote.
    ...operacionesAuditoria('Vinculacion', id, diferenciasAuditadas('Vinculacion', anterior, updates), responsable),
  ]);
}

/** Cambia el estado y, opcionalmente, actualiza otros campos en el MISMO lote (`extraUpdates`) — para que guardar un
 * formulario que además cambió de estado sea una sola escritura atómica. Las condiciones económicas de `extraUpdates`
 * van a su documento de valores; el estado, al principal. */
export async function cambiarEstadoVinculacionTechLeap(
  vinculacion: Vinculacion,
  nuevoEstado: EstadoVinculacion,
  responsable: string,
  motivo?: string,
  extraUpdates?: Partial<Vinculacion>,
  opciones?: OpcionesCambioEtapa,
): Promise<void> {
  const cambiaEstado = vinculacion.estado !== nuevoEstado;
  // Cambiar el estado exige un motivo válido (guardar otros datos sin cambiar de estado, no).
  if (cambiaEstado) exigirMotivo(motivo);
  // Requisitos de «Listo para vinculación» / «Vinculado»: documentos aprobados, el Cliente formal de la empresa y, en Staffing, las
  // condiciones de facturación — evaluados con lo que se está guardando en este mismo cambio.
  const documentos = cambiaEstado && (nuevoEstado === 'Listo para vinculación' || nuevoEstado === 'Vinculado')
    ? await cargarDocumentosDeEntidad(vinculacion.id)
    : [];
  const tieneClienteFormal = cambiaEstado && nuevoEstado === 'Listo para vinculación' ? await empresaTieneClienteFormal(vinculacion.empresaId) : true;
  const faltantes = cambiaEstado ? requisitosVinculacion({ ...vinculacion, ...extraUpdates, tieneClienteFormal }, nuevoEstado, documentos) : [];
  // El Cliente formal no se puede omitir ni con la excepción de Líderes: igual que en la pantalla, que bloquea el guardado.
  if (faltantes.includes(REQUISITO_CLIENTE_FORMAL)) throw new RequisitosPendientesError([REQUISITO_CLIENTE_FORMAL]);
  const motivoHistorial = aplicarRequisitos(faltantes, opciones, motivo);
  const now = new Date().toISOString();
  const evento = { id: `evt_${Date.now()}`, estado: nuevoEstado, fecha: now, responsable, motivo: motivoHistorial?.trim() || undefined };
  const { principal, sensible } = separarCampos({ ...extraUpdates }, CAMPOS_VALORES_VINCULACION);
  await escribirLote([
    {
      tipo: 'actualizar',
      coleccion: COLLECTION,
      id: vinculacion.id,
      data: { ...principal, estado: nuevoEstado, historialEstados: [evento, ...(vinculacion.historialEstados || [])], updatedAt: now },
    },
    ...operacionValores(vinculacion.id, sensible),
    // G-05: los campos del formulario que cambiaron junto con el estado también dejan su evento, en el mismo lote.
    ...operacionesAuditoria('Vinculacion', vinculacion.id, diferenciasAuditadas('Vinculacion', vinculacion, { ...extraUpdates }), responsable),
  ]);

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

/** Borra la vinculación, su factura (y los recaudos de esta) y las condiciones económicas de su documento de valores. */
export async function eliminarVinculacionTechLeap(vinculacion: Vinculacion, responsable: string): Promise<void> {
  const id = vinculacion.id;
  await eliminarFacturaDeVinculacion(id);
  await escribirLote([
    { tipo: 'eliminar', coleccion: COLLECTION, id },
    { tipo: 'eliminar', coleccion: COLECCION_VALORES_VINCULACION, id },
    // G-05: el borrado queda registrado (quién, cuándo y qué vinculación era).
    operacionEliminacion('Vinculacion', id, `${vinculacion.candidatoNombre} · ${vinculacion.vacanteTitulo} (${vinculacion.empresaNombre})`, responsable),
  ]);
}

/** `incluirValores`: las columnas de condiciones económicas (valor, periodicidad y fecha de inicio de facturación) solo
 * van para quien puede ver valores de vinculación (puedeVerValoresVinculacionTechLeap). El documento del candidato no se
 * exporta: es un dato personal. */
export function exportarVinculacionesTechLeapCSV(vinculaciones: Vinculacion[], incluirValores: boolean) {
  const headers = [
    'Candidato', 'Empresa', 'Vacante', 'Modalidad', 'Estado',
    ...(incluirValores ? ['Valor Acordado (COP)', 'Periodicidad Facturación', 'Fecha Inicio Facturación'] : []),
    'Creado',
  ];

  const rows = vinculaciones.map((v) => [
    csvSafe(v.candidatoNombre),
    csvSafe(v.empresaNombre),
    csvSafe(v.vacanteTitulo),
    csvSafe(v.modalidad),
    csvSafe(v.estado),
    ...(incluirValores ? [csvSafe(v.valorAcordado ?? ''), csvSafe(v.periodicidadFacturacion || ''), csvSafe(v.fechaInicioFacturacion || '')] : []),
    csvSafe(new Date(v.createdAt).toLocaleDateString('es-CO')),
  ]);

  descargarCSV(`vinculaciones_tech_leap_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}
