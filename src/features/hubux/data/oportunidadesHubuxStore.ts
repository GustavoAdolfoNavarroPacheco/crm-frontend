import { useEffect, useState } from 'react';
import { subscribeToCollection, addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { OportunidadHubux, EtapaOportunidadHubux } from './oportunidadesHubuxData';

const COLLECTION = 'hubux_oportunidades';

export function useOportunidadesHubux(enabled = true): OportunidadHubux[] {
  const [oportunidades, setOportunidades] = useState<OportunidadHubux[]>([]);

  useEffect(() => {
    if (!enabled) return;
    return subscribeToCollection<OportunidadHubux>(COLLECTION, setOportunidades, 'createdAt');
  }, [enabled]);

  return oportunidades;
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

export async function cambiarEtapaOportunidadHubux(oportunidad: OportunidadHubux, nuevaEtapa: EtapaOportunidadHubux): Promise<void> {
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
