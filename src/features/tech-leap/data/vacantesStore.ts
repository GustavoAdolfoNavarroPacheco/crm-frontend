import { useMemo } from 'react';
import { escribirLote, nuevoIdDocumento, type OperacionLote } from '@/services/firebaseService';
import { aplicarRequisitos, exigirMotivo, requisitosVacante, type OpcionesCambioEtapa } from './requisitosEtapaTechLeap';
import { cargarPostulacionesDeVacante } from './postulacionesStore';
import { registrarEventoHistorial } from './historialStore';
import { Vacante } from './vacantesData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
import { useValoresSensibles } from './valoresSensiblesStore';
import { combinarValores, separarCampos } from './valoresSensibles';
import { CAMPOS_SALARIO_VACANTE, COLECCION_SALARIO_VACANTE } from './coleccionesSensibles';

import { diferenciasAuditadas, operacionEliminacion, operacionesAuditoria } from './auditoriaTechLeap';
const COLLECTION = 'tech_leap_vacantes';

/** Operación que guarda el salario en su documento de valores. Sin campos definidos no hay operación (ver
 * oportunidadesStore.ts): sin permiso no llegan y un `fusionar` vacío no se escribe. */
function operacionSalario(id: string, sensible: Record<string, unknown>): OperacionLote[] {
  const campos = Object.fromEntries(Object.entries(sensible).filter(([, valor]) => valor !== undefined));
  return Object.keys(campos).length > 0 ? [{ tipo: 'fusionar', coleccion: COLECCION_SALARIO_VACANTE, id, data: campos }] : [];
}

/** `enabled` (default true): ver la misma nota en oportunidadesStore.ts. */
/** Igual que `useVacantesTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useVacantesTechLeapConEstado(enabled = true) {
  const { salarioVacante } = usePermisosSensiblesTechLeap();
  const { datos, cargando } = useColeccionFirestore<Vacante>(COLLECTION, 'createdAt', enabled);
  const salarios = useValoresSensibles(COLECCION_SALARIO_VACANTE, enabled && salarioVacante);
  const combinadas = useMemo(() => combinarValores(datos, salarios, CAMPOS_SALARIO_VACANTE), [datos, salarios]);
  return { datos: combinadas, cargando };
}

export function useVacantesTechLeap(enabled = true): Vacante[] {
  return useVacantesTechLeapConEstado(enabled).datos;
}

export async function crearVacanteTechLeap(data: Omit<Vacante, 'id' | 'createdAt'>, responsable: string): Promise<string> {
  const completa: Omit<Vacante, 'id'> = { ...data, createdAt: new Date().toISOString() };
  const { principal, sensible } = separarCampos(completa, CAMPOS_SALARIO_VACANTE);
  const id = nuevoIdDocumento(COLLECTION);
  await escribirLote([{ tipo: 'crear', coleccion: COLLECTION, id, data: principal }, ...operacionSalario(id, sensible)]);
  await registrarEventoHistorial({ entidadTipo: 'Vacante', entidadId: id, accion: 'Creación', responsable, valorNuevo: data.titulo });
  return id;
}

/** Recibe la Vacante previa (no solo su id) para poder registrar en el historial el valor
 * anterior cuando `updates.estado` cambia — una sola escritura a Firestore en cualquier caso. */
/** `motivo`: por qué cambia el estado (obligatorio en la pantalla cuando cambia) — va al historial. */
export async function actualizarVacanteTechLeap(vacante: Vacante, updates: Partial<Vacante>, responsable: string, motivo?: string, opciones?: OpcionesCambioEtapa): Promise<void> {
  const cambiaEstado = !!updates.estado && updates.estado !== vacante.estado;
  // Cambiar el estado exige un motivo válido (editar otros datos de la vacante, no).
  if (cambiaEstado) exigirMotivo(motivo);
  // «Cubierta» exige un candidato seleccionado o vinculado (requisitosEtapaTechLeap.ts).
  const motivoHistorial = aplicarRequisitos(
    cambiaEstado && updates.estado === 'Cubierta' ? requisitosVacante('Cubierta', await cargarPostulacionesDeVacante(vacante.id)) : [],
    opciones,
    motivo,
  );
  const { principal, sensible } = separarCampos(updates, CAMPOS_SALARIO_VACANTE);
  await escribirLote([
    { tipo: 'actualizar', coleccion: COLLECTION, id: vacante.id, data: { ...principal, updatedAt: new Date().toISOString() } },
    ...operacionSalario(vacante.id, sensible),
    // G-05: un evento por cada campo auditado que cambió (responsable, título, salario, cantidad, fecha), en el mismo lote.
    ...operacionesAuditoria('Vacante', vacante.id, diferenciasAuditadas('Vacante', vacante, updates), responsable),
  ]);
  if (updates.estado && updates.estado !== vacante.estado) {
    await registrarEventoHistorial({
      entidadTipo: 'Vacante',
      entidadId: vacante.id,
      accion: 'Cambio de estado',
      campo: 'estado',
      valorAnterior: vacante.estado,
      valorNuevo: updates.estado,
      responsable,
      motivo: motivoHistorial?.trim() || undefined,
    });
  }
}

export async function eliminarVacanteTechLeap(vacante: Vacante, responsable: string): Promise<void> {
  const id = vacante.id;
  await escribirLote([
    { tipo: 'eliminar', coleccion: COLLECTION, id },
    { tipo: 'eliminar', coleccion: COLECCION_SALARIO_VACANTE, id },
    // G-05: el borrado queda registrado (quién, cuándo y qué vacante era).
    operacionEliminacion('Vacante', id, `${vacante.titulo} (${vacante.empresaNombre})`, responsable),
  ]);
}
