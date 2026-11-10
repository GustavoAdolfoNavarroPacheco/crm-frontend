// Nombrar o quitar a un líder de área. Se escribe la marca directo en `allowed_users` (sin Cloud Functions, que exigen facturación): las reglas de
// Firestore solo dejan a quien gestiona usuarios cambiar la marca, y únicamente la marca (ver esCambioDeMarcasDeLider en firestore.rules).
// Las reglas no pueden contar cuántos líderes hay, así que el tope de MAX_LIDERES_POR_AREA se comprueba aquí, con la lista viva de personas.
import { updateItem } from '@/services/firebaseService';
import { MAX_LIDERES_POR_AREA, type AreaUsuariosId } from '@/lib/permissions';
import type { UserPermission } from '@/contexts/DataContext';
import { definicionDeArea, esDelArea, esLiderDeArea, lideresDeArea } from './lideres';

/**
 * Marca o desmarca a `email` como líder de `area`. Lanza con el mensaje que ve la persona si no procede (p. ej. «ya tiene 3 líderes»).
 * Si ya estaba en ese estado no escribe nada.
 */
export async function asignarLiderArea(usuarios: UserPermission[], email: string, area: AreaUsuariosId, esLider: boolean): Promise<void> {
  const objetivo = usuarios.find((u) => u.id === email.trim().toLowerCase());
  if (!objetivo) throw new Error('Esa persona no tiene acceso al CRM.');

  const definicion = definicionDeArea(area);
  // Para NOMBRAR hace falta el rol del área; para QUITAR no: si a alguien le cambiaron el rol, su marca vieja se puede (y se debe) limpiar.
  if (esLider && !esDelArea(objetivo, area)) throw new Error(`Para liderar ${definicion.nombre} la persona debe tener el rol de esa área.`);

  if (esLider === esLiderDeArea(objetivo, area)) {
    // Una marca vieja sin el rol no cuenta como liderazgo: quitarla igual la limpia.
    if (esLider || objetivo[definicion.marca] !== true) return;
  } else if (esLider && lideresDeArea(usuarios, area).length >= MAX_LIDERES_POR_AREA) {
    throw new Error(`${definicion.nombre} ya tiene ${MAX_LIDERES_POR_AREA} líderes. Quita a uno antes de nombrar a otro.`);
  }

  await updateItem('allowed_users', objetivo.id, { [definicion.marca]: esLider });
}
