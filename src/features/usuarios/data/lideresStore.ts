// Nombrar o quitar a un líder de área. Va siempre por la Cloud Function usuariosAsignarLiderArea: las reglas de Firestore no dejan escribir las
// marcas de líder desde el navegador (no pueden contar cuántos hay), así que el tope de MAX_LIDERES_POR_AREA se hace cumplir allí.
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/firebase';
import type { AreaUsuariosId } from '@/lib/permissions';

interface DatosAsignacion {
  email: string;
  area: AreaUsuariosId;
  esLider: boolean;
}

/** Los líderes del área tras el cambio, y el tope. Lanza con el mensaje del servidor si no procede (p. ej. «ya tiene 3 líderes»). */
export async function asignarLiderArea(email: string, area: AreaUsuariosId, esLider: boolean): Promise<{ lideres: string[]; max: number }> {
  const llamar = httpsCallable<DatosAsignacion, { lideres: string[]; max: number }>(functions, 'usuariosAsignarLiderArea');
  const respuesta = await llamar({ email, area, esLider });
  return respuesta.data;
}
