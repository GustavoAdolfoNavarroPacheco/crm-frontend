import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import type { FuncionRedCampus } from '@/lib/permissions';
import {
  puedeCrearAlgunDocumentoRedCampus, tiposQueCreaDocumentoRedCampus, tiposQueLeeDocumentoRedCampus,
} from '../reglas/documentos';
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
  // Los documentos se leen por tipo: quien no los lee todos filtra su consulta con estos tipos (el Gestor lee por `visiblePara`).
  const tiposDocumentosLeidos = esDelArea ? tiposQueLeeDocumentoRedCampus(roles, funcion) : [];

  return {
    email,
    funcion,
    roles,
    accesoTotal,
    /** Lee las colecciones de la Fase 1 (aliados, contactos, oportunidades, interacciones e historial). */
    puedeLeer: esDelArea && puedeLeerRedCampus('aliados', roles, funcion),
    /** Qué recurso puede leer, uno por uno: Dirección Financiera lee los proyectos y lo financiero, pero no los aliados; el Gestor no lee lo financiero. */
    lee: {
      aliados: esDelArea && puedeLeerRedCampus('aliados', roles, funcion),
      contactos: esDelArea && puedeLeerRedCampus('contactos', roles, funcion),
      oportunidades: esDelArea && puedeLeerRedCampus('oportunidades', roles, funcion),
      interacciones: esDelArea && puedeLeerRedCampus('interacciones', roles, funcion),
      compromisos: esDelArea && puedeLeerRedCampus('compromisos', roles, funcion),
      proyectos: esDelArea && puedeLeerRedCampus('proyectos', roles, funcion),
      actividades: esDelArea && puedeLeerRedCampus('actividades', roles, funcion),
      financiero: esDelArea && puedeLeerRedCampus('financiero', roles, funcion),
      movimientos: esDelArea && puedeLeerRedCampus('movimientos', roles, funcion),
      historial: esDelArea && puedeLeerRedCampus('historial', roles, funcion),
      documentos: tiposDocumentosLeidos === null || tiposDocumentosLeidos.length > 0,
    },
    /** Documentos: qué tipos lee (`null` = todos) y qué tipos crea. Aprobar, reabrir o eliminar un documento concreto se decide con reglas/documentos.ts. */
    documentos: {
      tiposLeidos: tiposDocumentosLeidos,
      tiposQueCrea: esDelArea ? tiposQueCreaDocumentoRedCampus(roles, funcion) : [],
      puedeCrear: esDelArea && puedeCrearAlgunDocumentoRedCampus(roles, funcion),
    },
    /** El Gestor de proyectos solo ve lo suyo: su consulta debe filtrar por `visiblePara`. */
    soloLoSuyo: leeSoloLoSuyo(roles, funcion),
    escribe: {
      aliados: esDelArea && puedeEscribirRedCampus('aliados', roles, funcion),
      contactos: esDelArea && puedeEscribirRedCampus('contactos', roles, funcion),
      oportunidades: esDelArea && puedeEscribirRedCampus('oportunidades', roles, funcion),
      interacciones: esDelArea && puedeEscribirRedCampus('interacciones', roles, funcion),
      compromisos: esDelArea && puedeEscribirRedCampus('compromisos', roles, funcion),
      proyectos: esDelArea && puedeEscribirRedCampus('proyectos', roles, funcion),
      actividades: esDelArea && puedeEscribirRedCampus('actividades', roles, funcion),
      financiero: esDelArea && puedeEscribirRedCampus('financiero', roles, funcion),
      movimientos: esDelArea && puedeEscribirRedCampus('movimientos', roles, funcion),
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
