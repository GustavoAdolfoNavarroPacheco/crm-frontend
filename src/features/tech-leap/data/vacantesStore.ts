import { addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { aplicarRequisitos, requisitosVacante, type OpcionesCambioEtapa } from './requisitosEtapaTechLeap';
import { cargarPostulacionesDeVacante } from './postulacionesStore';
import { registrarEventoHistorial } from './historialStore';
import { Vacante } from './vacantesData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'tech_leap_vacantes';

/** `enabled` (default true): ver la misma nota en oportunidadesStore.ts. */
/** Igual que `useVacantesTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useVacantesTechLeapConEstado(enabled = true) {
  return useColeccionFirestore<Vacante>(COLLECTION, 'createdAt', enabled);
}

export function useVacantesTechLeap(enabled = true): Vacante[] {
  return useVacantesTechLeapConEstado(enabled).datos;
}

export async function crearVacanteTechLeap(data: Omit<Vacante, 'id' | 'createdAt'>, responsable: string): Promise<string> {
  const nueva: Omit<Vacante, 'id'> = { ...data, createdAt: new Date().toISOString() };
  // addItem() devuelve el DocumentReference completo (addDoc de Firestore), no el id como
  // string — hay que extraerlo explícitamente (ver el mismo bug ya corregido en
  // crmOportunidadesStore.ts de IA Academy).
  const ref = await addItem(COLLECTION, nueva);
  await registrarEventoHistorial({ entidadTipo: 'Vacante', entidadId: ref.id, accion: 'Creación', responsable, valorNuevo: data.titulo });
  return ref.id;
}

/** Recibe la Vacante previa (no solo su id) para poder registrar en el historial el valor
 * anterior cuando `updates.estado` cambia — una sola escritura a Firestore en cualquier caso. */
/** `motivo`: por qué cambia el estado (obligatorio en la pantalla cuando cambia) — va al historial. */
export async function actualizarVacanteTechLeap(vacante: Vacante, updates: Partial<Vacante>, responsable: string, motivo?: string, opciones?: OpcionesCambioEtapa): Promise<void> {
  const cambiaEstado = !!updates.estado && updates.estado !== vacante.estado;
  // «Cubierta» exige un candidato seleccionado o vinculado (requisitosEtapaTechLeap.ts).
  const motivoHistorial = aplicarRequisitos(
    cambiaEstado && updates.estado === 'Cubierta' ? requisitosVacante('Cubierta', await cargarPostulacionesDeVacante(vacante.id)) : [],
    opciones,
    motivo,
  );
  await updateItem(COLLECTION, vacante.id, { ...updates, updatedAt: new Date().toISOString() });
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

export async function eliminarVacanteTechLeap(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}
