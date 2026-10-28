import { useMemo } from 'react';
import { escribirLote, nuevoIdDocumento, updateItem, type OperacionLote } from '@/services/firebaseService';
import { crearNotificacion } from '@/services/notificationService';
import { registrarEventoHistorial } from './historialStore';
import { crearTareaTechLeap } from './tareasTechLeapStore';
import { csvSafe, descargarCSV } from './csvUtils';
import { aplicarRequisitos, exigirMotivo, requisitosOportunidad, type OpcionesCambioEtapa } from './requisitosEtapaTechLeap';
import {
  OportunidadTechLeap,
  EtapaOportunidadTechLeap,
  NuevaOportunidadTechLeap,
  CHECKLIST_DEFAULT_ETAPAS_TECH_LEAP,
  generarChecklistInicialTechLeap,
} from './oportunidadesData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
import { useValoresSensibles } from './valoresSensiblesStore';
import { combinarValores, separarCampos } from './valoresSensibles';
import { CAMPOS_VALORES_OPORTUNIDAD, COLECCION_VALORES_OPORTUNIDAD } from './coleccionesSensibles';

import { diferenciasAuditadas, operacionEliminacion, operacionesAuditoria } from './auditoriaTechLeap';
const COLLECTION = 'tech_leap_oportunidades';

/** Operación que guarda los campos sensibles en su documento de valores. Sin campos definidos no hay operación: sin permiso
 * no llegan, y un `fusionar` vacío intentaría escribir un documento de valores que las reglas no permiten. */
function operacionValores(id: string, sensible: Record<string, unknown>): OperacionLote[] {
  const campos = Object.fromEntries(Object.entries(sensible).filter(([, valor]) => valor !== undefined));
  return Object.keys(campos).length > 0 ? [{ tipo: 'fusionar', coleccion: COLECCION_VALORES_OPORTUNIDAD, id, data: campos }] : [];
}

/** Plazo por defecto de las tareas creadas automáticamente al entrar a una etapa (§6.1 de la
 * verificación de requerimientos: "creación de tareas según la etapa"). Como cualquier otra
 * tarea del módulo, queda 100% editable después de creada (fecha, responsable, prioridad) desde
 * su propio diálogo — este valor es solo el punto de partida. */
const DIAS_PLAZO_TAREA_AUTOMATICA = 2;

function fechaVencimientoEnDias(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Crea, en el módulo de Tareas (tablero Kanban con responsable/prioridad/fecha — no el
 * checklist informativo embebido en la propia Oportunidad), una tarea por cada acción ya
 * definida para esa etapa en CHECKLIST_DEFAULT_ETAPAS_TECH_LEAP. Se dispara tanto al crear una
 * Oportunidad directamente en una etapa con checklist, como al cambiarla de etapa después (ver
 * los dos call-sites). "Perdida" y "Pausada" no tienen checklist definido — no hay una
 * "siguiente acción" natural al llegar ahí — así que esas etapas no generan tareas. Responsable
 * de la tarea = responsable de la Oportunidad (a quien ya se le asignó el proceso); si no tiene
 * uno asignado, cae al creador para no dejar la tarea sin dueño. */
async function crearTareasAutomaticasPorEtapa(
  oportunidad: Pick<OportunidadTechLeap, 'id' | 'nombre' | 'responsable'>,
  etapa: EtapaOportunidadTechLeap,
  creadoPor: string,
): Promise<void> {
  const grupo = CHECKLIST_DEFAULT_ETAPAS_TECH_LEAP.find((g) => g.etapa === etapa);
  if (!grupo) return;

  const fechaVencimiento = fechaVencimientoEnDias(DIAS_PLAZO_TAREA_AUTOMATICA);
  await Promise.all(
    grupo.tareas.map((titulo) => crearTareaTechLeap({
      titulo,
      entidadTipo: 'Oportunidad',
      entidadId: oportunidad.id,
      entidadNombre: oportunidad.nombre,
      prioridad: 'Media',
      responsable: oportunidad.responsable || creadoPor,
      creadoPor,
      fechaVencimiento,
    })),
  );
}

/** `enabled` (default true) permite NO suscribirse — usado por NotificationContext.tsx, que
 * corre para cualquier usuario autenticado: sin esto, alguien sin el rol 'tech-leap' abriría
 * igual un listener que firestore.rules le niega, llenando la consola de errores de permisos. */
/** Igual que `useOportunidadesTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useOportunidadesTechLeapConEstado(enabled = true) {
  const { valoresComerciales } = usePermisosSensiblesTechLeap();
  const { datos, cargando } = useColeccionFirestore<OportunidadTechLeap>(COLLECTION, 'createdAt', enabled);
  const valores = useValoresSensibles(COLECCION_VALORES_OPORTUNIDAD, enabled && valoresComerciales);
  const combinadas = useMemo(() => combinarValores(datos, valores, CAMPOS_VALORES_OPORTUNIDAD), [datos, valores]);
  return { datos: combinadas, cargando };
}

export function useOportunidadesTechLeap(enabled = true): OportunidadTechLeap[] {
  return useOportunidadesTechLeapConEstado(enabled).datos;
}

export async function crearOportunidadTechLeap(data: NuevaOportunidadTechLeap, responsable: string): Promise<string> {
  const fechaCierreReal = data.etapa === 'Ganada' || data.etapa === 'Perdida' ? new Date().toISOString() : data.fechaCierreReal;

  const completa: Omit<OportunidadTechLeap, 'id'> = {
    ...data,
    fechaCierreReal,
    checklist: generarChecklistInicialTechLeap(),
    bitacora: [
      {
        id: `nota_${Date.now()}`,
        fecha: new Date().toISOString(),
        usuario: 'Sistema',
        comentario: 'Oportunidad creada en el pipeline de Tech Leap.',
      },
    ],
    createdAt: new Date().toISOString(),
  };

  const { principal, sensible } = separarCampos(completa, CAMPOS_VALORES_OPORTUNIDAD);
  const id = nuevoIdDocumento(COLLECTION);
  await escribirLote([{ tipo: 'crear', coleccion: COLLECTION, id, data: principal }, ...operacionValores(id, sensible)]);
  await registrarEventoHistorial({
    entidadTipo: 'Oportunidad', entidadId: id, accion: 'Creación', responsable, valorNuevo: data.nombre,
  });
  await crearTareasAutomaticasPorEtapa({ id, nombre: data.nombre, responsable: data.responsable }, data.etapa, responsable);
  return id;
}

/** Guarda los cambios en un solo lote: los campos sensibles (`valorEstimado`) van a su documento de valores, el resto al
 * principal. Quien no puede ver valores comerciales no debe incluir `valorEstimado` en `updates`. */
export async function actualizarOportunidadTechLeap(anterior: OportunidadTechLeap, updates: Partial<OportunidadTechLeap>, responsable: string): Promise<void> {
  const { principal, sensible } = separarCampos(updates, CAMPOS_VALORES_OPORTUNIDAD);
  const id = anterior.id;
  await escribirLote([
    { tipo: 'actualizar', coleccion: COLLECTION, id, data: { ...principal, updatedAt: new Date().toISOString() } },
    ...operacionValores(id, sensible),
    // G-05: un evento por cada campo auditado que cambió (valor, modalidad, responsable, canal, observaciones), en el mismo lote.
    ...operacionesAuditoria('Oportunidad', id, diferenciasAuditadas('Oportunidad', anterior, updates), responsable),
  ]);
}

export async function cambiarEtapaOportunidadTechLeap(
  oportunidad: OportunidadTechLeap,
  nuevaEtapa: EtapaOportunidadTechLeap,
  responsable: string,
  /** Motivo del cambio (obligatorio en las pantallas): queda en el historial y, si la
   * oportunidad pasa a "Perdida", también como motivo de pérdida. */
  motivo?: string,
  opciones?: OpcionesCambioEtapa,
): Promise<void> {
  // Cambiar de etapa exige un motivo válido (si solo se actualiza otra cosa de la oportunidad, no).
  if (oportunidad.etapa !== nuevaEtapa) exigirMotivo(motivo);
  // Requisitos para avanzar (requisitosEtapaTechLeap.ts): lanza si faltan, salvo excepción de Líderes.
  const motivoHistorial = aplicarRequisitos(oportunidad.etapa !== nuevaEtapa ? requisitosOportunidad(oportunidad, nuevaEtapa) : [], opciones, motivo);
  const updates: Partial<OportunidadTechLeap> = { etapa: nuevaEtapa, updatedAt: new Date().toISOString() };

  if (nuevaEtapa === 'Ganada') {
    updates.fechaCierreReal = new Date().toISOString();
  } else if (nuevaEtapa === 'Perdida') {
    updates.fechaCierreReal = new Date().toISOString();
    if (motivo) updates.motivoPerdida = motivo;
  }

  await updateItem(COLLECTION, oportunidad.id, updates);
  await registrarEventoHistorial({
    entidadTipo: 'Oportunidad',
    entidadId: oportunidad.id,
    accion: 'Cambio de etapa',
    campo: 'etapa',
    valorAnterior: oportunidad.etapa,
    valorNuevo: nuevaEtapa,
    responsable,
    motivo: motivoHistorial?.trim() || undefined,
  });

  // Solo si la etapa realmente cambió: evita crear tareas duplicadas si esta función se llama
  // para actualizar otra cosa (p. ej. el motivo de pérdida) sin mover la etapa de verdad.
  if (nuevaEtapa !== oportunidad.etapa) {
    await crearTareasAutomaticasPorEtapa(oportunidad, nuevaEtapa, responsable);
  }

  // Cambio de estado relevante (§10 de la especificación): cerrada (ganada/perdida), pausada
  // o reactivada (vuelve a estar activa tras haber estado pausada) — no cada movimiento del
  // pipeline, solo los desenlaces que el área marcó como dignos de notificar.
  const reactivada = oportunidad.etapa === 'Pausada' && nuevaEtapa !== 'Pausada';
  if (nuevaEtapa === 'Ganada' || nuevaEtapa === 'Perdida' || nuevaEtapa === 'Pausada' || reactivada) {
    const mensaje = reactivada
      ? `La oportunidad "${oportunidad.nombre}" (${oportunidad.empresaNombre}) se reactivó — pasó a "${nuevaEtapa}"`
      : `La oportunidad "${oportunidad.nombre}" (${oportunidad.empresaNombre}) pasó a "${nuevaEtapa}"`;
    await crearNotificacion({
      tipo: 'tech_leap_oportunidad_etapa',
      mensaje,
      visibilidad: 'todos',
      creadoPor: responsable,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/oportunidades' },
    }).catch((err) => console.error('Error creando notificación de cambio de etapa:', err));
  }
}

export async function toggleChecklistItemTechLeap(oportunidad: OportunidadTechLeap, itemId: string): Promise<void> {
  const updatedChecklist = oportunidad.checklist.map((item) => {
    if (item.id === itemId) {
      const nowCompletada = !item.completada;
      return { ...item, completada: nowCompletada, fechaCompletada: nowCompletada ? new Date().toISOString() : undefined };
    }
    return item;
  });

  await updateItem(COLLECTION, oportunidad.id, { checklist: updatedChecklist, updatedAt: new Date().toISOString() });
}

export async function agregarNotaBitacoraTechLeap(
  oportunidad: OportunidadTechLeap,
  comentario: string,
  usuario = 'Comercial',
): Promise<void> {
  const nuevaNota = { id: `nota_${Date.now()}`, fecha: new Date().toISOString(), usuario, comentario };
  const updatedBitacora = [nuevaNota, ...(oportunidad.bitacora || [])];
  await updateItem(COLLECTION, oportunidad.id, { bitacora: updatedBitacora, updatedAt: new Date().toISOString() });
}

export async function eliminarOportunidadTechLeap(oportunidad: OportunidadTechLeap, responsable: string): Promise<void> {
  const id = oportunidad.id;
  await escribirLote([
    { tipo: 'eliminar', coleccion: COLLECTION, id },
    { tipo: 'eliminar', coleccion: COLECCION_VALORES_OPORTUNIDAD, id },
    // G-05: el borrado queda registrado (quién, cuándo y qué oportunidad era).
    operacionEliminacion('Oportunidad', id, `${oportunidad.nombre} (${oportunidad.empresaNombre})`, responsable),
  ]);
}

/** `incluirValores`: la columna "Valor (COP)" solo va para quien puede ver valores comerciales
 * (puedeVerValoresComercialesTechLeap) — sin ella, el CSV filtraba el dato que la pantalla oculta. */
export function exportarOportunidadesTechLeapCSV(oportunidades: OportunidadTechLeap[], incluirValores: boolean) {
  const headers = [
    'Oportunidad', 'Empresa', 'Contacto', 'Correo', 'Teléfono', 'Responsable', 'Canal de Prospección', 'Modalidad',
    ...(incluirValores ? ['Valor (COP)'] : []), 'Etapa', 'Perfiles estimados', 'Fecha Cierre Estimada', 'Motivo Pérdida',
  ];

  const rows = oportunidades.map((op) => [
    csvSafe(op.nombre),
    csvSafe(op.empresaNombre),
    csvSafe(op.contactoNombre),
    csvSafe(op.contactoEmail),
    csvSafe(op.contactoTelefono || ''),
    csvSafe(op.responsable),
    csvSafe(op.canalProspeccion || ''),
    csvSafe(op.modalidad),
    ...(incluirValores ? [csvSafe(op.valorEstimado)] : []),
    csvSafe(op.etapa),
    csvSafe(op.cantidadPerfilesEstimada ?? ''),
    csvSafe(op.fechaEstimadaCierre),
    csvSafe(op.motivoPerdida || ''),
  ]);

  descargarCSV(`oportunidades_tech_leap_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}
