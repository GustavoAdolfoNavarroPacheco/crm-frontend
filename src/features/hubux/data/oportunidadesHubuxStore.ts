import { addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { OportunidadHubux, EtapaOportunidadHubux, transicionEtapaValidaHubux } from './oportunidadesHubuxData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'hubux_oportunidades';

/** Igual que `useOportunidadesHubux`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useOportunidadesHubuxConEstado(enabled = true) {
  return useColeccionFirestore<OportunidadHubux>(COLLECTION, 'createdAt', enabled);
}

export function useOportunidadesHubux(enabled = true): OportunidadHubux[] {
  return useOportunidadesHubuxConEstado(enabled).datos;
}

export async function crearOportunidadHubux(
  data: Omit<OportunidadHubux, 'id' | 'bitacora' | 'createdAt'>,
): Promise<string> {
  const nueva: Omit<OportunidadHubux, 'id'> = {
    ...data,
    bitacora: [
      {
        id: `nota_${Date.now()}`,
        fecha: new Date().toISOString(),
        usuario: 'Sistema',
        comentario: 'Oportunidad creada.',
      },
    ],
    createdAt: new Date().toISOString(),
  };

  // addItem() devuelve el DocumentReference completo, no el id como string — mismo patrón que
  // crearOportunidadTechLeap() (ver comentario allá).
  const ref = await addItem(COLLECTION, nueva);
  return ref.id;
}

export async function actualizarOportunidadHubux(id: string, updates: Partial<OportunidadHubux>): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
}

/** Valida contra la regla de negocio del plan (§05: el pipeline solo avanza, salvo la reversión
 * puntual Facturado -> Cerrado) antes de escribir — es la única función que de verdad cambia la
 * etapa en Firestore, así que validar aquí cubre Kanban (drag y menú "Mover a otra etapa"),
 * la ficha de detalle y Facturación sin duplicar el chequeo en cada uno. */
export async function cambiarEtapaOportunidadHubux(oportunidad: OportunidadHubux, nuevaEtapa: EtapaOportunidadHubux): Promise<void> {
  if (!transicionEtapaValidaHubux(oportunidad.etapa, nuevaEtapa)) {
    throw new Error(`No se puede mover de "${oportunidad.etapa}" a "${nuevaEtapa}": el pipeline solo avanza (salvo Facturado → Cerrado).`);
  }
  await updateItem(COLLECTION, oportunidad.id, { etapa: nuevaEtapa, updatedAt: new Date().toISOString() });
}

export async function agregarNotaBitacoraHubux(
  oportunidad: OportunidadHubux,
  comentario: string,
  usuario = 'Sistema',
): Promise<void> {
  const nuevaNota = { id: `nota_${Date.now()}`, fecha: new Date().toISOString(), usuario, comentario };
  const updatedBitacora = [nuevaNota, ...(oportunidad.bitacora || [])];
  await updateItem(COLLECTION, oportunidad.id, { bitacora: updatedBitacora, updatedAt: new Date().toISOString() });
}

export async function eliminarOportunidadHubux(id: string): Promise<void> {
  await deleteItem(COLLECTION, id);
}
