import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import type { FuncionRedCampus } from '@/lib/permissions';
import {
  leeSoloLoSuyo, puedeCerrarRedCampus, puedeEliminarRedCampus, puedeEscribirRedCampus, puedeLeerRedCampus, puedeOmitirRequisitosRedCampus,
  puedeReasignarRedCampus, tieneAccesoTotal,
} from '../reglas/permisos';

/**
 * Qué puede hacer en Red Campus la persona autenticada, según su función (matriz en reglas/permisos.ts). Es la parte visible de la regla; la
 * barrera real está en firestore.rules. Mientras la función no ha cargado (o no tiene ninguna) nada se lee: así no se disparan consultas que las
 * reglas rechazarían.
 */
export function usePermisosRedCampus() {
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const email = (currentUser?.email || '').toLowerCase();
  const funcion: FuncionRedCampus | undefined = allowedUsers.find((u) => u.email.toLowerCase() === email)?.funcionRedCampus;
  const accesoTotal = tieneAccesoTotal(roles);
  const esDelArea = accesoTotal || roles.includes('red-campus');

  return {
    email,
    funcion,
    accesoTotal,
    /** Lee las colecciones de la Fase 1 (aliados, contactos, oportunidades, interacciones e historial). */
    puedeLeer: esDelArea && puedeLeerRedCampus('aliados', roles, funcion),
    /** El Gestor de proyectos solo ve lo suyo: su consulta debe filtrar por `visiblePara`. */
    soloLoSuyo: leeSoloLoSuyo(roles, funcion),
    escribe: {
      aliados: esDelArea && puedeEscribirRedCampus('aliados', roles, funcion),
      contactos: esDelArea && puedeEscribirRedCampus('contactos', roles, funcion),
      oportunidades: esDelArea && puedeEscribirRedCampus('oportunidades', roles, funcion),
      interacciones: esDelArea && puedeEscribirRedCampus('interacciones', roles, funcion),
    },
    puedeReasignar: esDelArea && puedeReasignarRedCampus(roles, funcion),
    puedeCerrar: esDelArea && puedeCerrarRedCampus(roles, funcion),
    puedeEliminar: esDelArea && puedeEliminarRedCampus(roles, funcion),
    puedeOmitirRequisitos: esDelArea && puedeOmitirRequisitosRedCampus(roles, funcion),
  };
}

/** Texto del aviso «solo lectura» cuando la función no permite escribir. */
export function textoSoloLecturaRedCampus(que: string, funcion: FuncionRedCampus | undefined): string {
  return funcion
    ? `Solo lectura: la función ${funcion} no edita ${que}.`
    : `Solo lectura: tu usuario no tiene una función asignada en Red Campus (pídesela al líder del área) para editar ${que}.`;
}
