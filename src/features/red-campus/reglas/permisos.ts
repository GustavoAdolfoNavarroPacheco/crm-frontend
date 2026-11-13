// Permisos por función de Red Campus (Fase 1). Fuente única para la web; firestore.rules no puede importar código, así que una prueba
// automática (reglasConsistencia.test.ts) comprueba que sus listas de funciones coinciden con esta matriz.
//
// Origen de la matriz: respuestas 16 a 19 del levantamiento (Luis Felipe Orostegui, Líder Red Campus) y los supuestos por defecto del
// documento `entregas/Red_Campus_Guia_y_Matriz_Permisos_BORRADOR_2026-11-03.md`, que el área debe confirmar. Dirección Financiera,
// Dirección Académica y Junta Directiva todavía no tienen acceso a las colecciones de la Fase 1: entran con presupuestos (Fase 2) y con
// los tableros ejecutivos (Fase 3).

import { ROLES_ACCESO_TOTAL, tieneAccesoTotal } from '../../tech-leap/reglas/permisos';

export { ROLES_ACCESO_TOTAL, tieneAccesoTotal };

export type FuncionRedCampus = 'Líder' | 'Gestor de proyectos' | 'Dirección Financiera' | 'Dirección Académica' | 'Junta Directiva';

export const FUNCIONES_RED_CAMPUS: FuncionRedCampus[] = ['Líder', 'Gestor de proyectos', 'Dirección Financiera', 'Dirección Académica', 'Junta Directiva'];

/** Datos de la Fase 1 sobre los que se controla quién lee y quién escribe. */
export type RecursoRedCampus = 'aliados' | 'contactos' | 'oportunidades' | 'interacciones' | 'compromisos' | 'proyectos' | 'actividades' | 'financiero' | 'movimientos';

type Roles = readonly string[] | undefined | null;
type Funcion = FuncionRedCampus | string | undefined | null;

/** Quién escribe (crear y editar). Quien no tiene función asignada solo lee, y solo si el acceso total se lo da. */
export const FUNCIONES_ESCRITURA_RED_CAMPUS: Record<RecursoRedCampus, FuncionRedCampus[]> = {
  aliados: ['Líder'],
  contactos: ['Líder'],
  oportunidades: ['Líder'],
  // El Gestor registra sus reuniones y avances (preg. 17); el Líder las de todos.
  interacciones: ['Líder', 'Gestor de proyectos'],
  // El Gestor crea los compromisos de lo que ve y los cumple, cancela o pospone con motivo; reasignar y eliminar son del Líder (matriz, preg. 17 y 19).
  compromisos: ['Líder', 'Gestor de proyectos'],
  // El Gestor crea y actualiza los proyectos y convenios que ve (preg. 17: cronogramas, avances, convenios); cambiar su estado, reasignar y eliminar son del Líder.
  proyectos: ['Líder', 'Gestor de proyectos'],
  // El Gestor crea las actividades del cronograma de lo que ve y cambia su estado y sus fechas con motivo (matriz: «cerrar actividades de sus proyectos»).
  actividades: ['Líder', 'Gestor de proyectos'],
  // El presupuesto y los movimientos de plata los escribe solo Dirección Financiera (el Líder los ve, pero no los toca): matriz, preg. 17, 18 y 19.
  financiero: ['Dirección Financiera'],
  movimientos: ['Dirección Financiera'],
};

/** Quién lee. El Gestor lee solo lo que le toca (ver `leeSoloLoSuyo`); el Líder y el acceso total leen todo. */
export const FUNCIONES_LECTURA_RED_CAMPUS: Record<RecursoRedCampus | 'historial', FuncionRedCampus[]> = {
  aliados: ['Líder', 'Gestor de proyectos'],
  contactos: ['Líder', 'Gestor de proyectos'],
  oportunidades: ['Líder', 'Gestor de proyectos'],
  interacciones: ['Líder', 'Gestor de proyectos'],
  compromisos: ['Líder', 'Gestor de proyectos'],
  // Dirección Financiera ve los proyectos (matriz: «V»); el Gestor, solo los suyos. Las cifras no están en el proyecto sino en `financiero`.
  proyectos: ['Líder', 'Gestor de proyectos', 'Dirección Financiera'],
  actividades: ['Líder', 'Gestor de proyectos'],
  // Lo financiero lo leen el Líder (supuesto por defecto 4 de la reunión) y Dirección Financiera; el Gestor, no.
  financiero: ['Líder', 'Dirección Financiera'],
  movimientos: ['Líder', 'Dirección Financiera'],
  historial: ['Líder', 'Gestor de proyectos'],
};

export function puedeLeerRedCampus(recurso: RecursoRedCampus | 'historial', roles: Roles, funcion: Funcion): boolean {
  if (tieneAccesoTotal(roles)) return true;
  return !!funcion && (FUNCIONES_LECTURA_RED_CAMPUS[recurso] as string[]).includes(funcion);
}

export function puedeEscribirRedCampus(recurso: RecursoRedCampus, roles: Roles, funcion: Funcion): boolean {
  if (tieneAccesoTotal(roles)) return true;
  return !!funcion && (FUNCIONES_ESCRITURA_RED_CAMPUS[recurso] as string[]).includes(funcion);
}

/**
 * El Gestor de proyectos solo ve aliados, contactos, oportunidades, interacciones e historial de los que es responsable o integra el
 * equipo (campo `visiblePara`): preg. 18 «acceso a los proyectos asignados». El Líder y el acceso total ven todo.
 */
export function leeSoloLoSuyo(roles: Roles, funcion: Funcion): boolean {
  return !tieneAccesoTotal(roles) && funcion === 'Gestor de proyectos';
}

/** Reasignar responsables y cerrar, pausar, rechazar o cancelar: el Líder (preg. 19) o el acceso total. */
export function puedeReasignarRedCampus(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Líder';
}

export function puedeCerrarRedCampus(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Líder';
}

/** Eliminar aliados, contactos y oportunidades: solo el Líder o el acceso total, con motivo y registro (supuesto por defecto 2). */
export function puedeEliminarRedCampus(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Líder';
}

/** Saltarse los requisitos de una etapa: solo el Líder o el acceso total, y queda en el historial. */
export function puedeOmitirRequisitosRedCampus(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Líder';
}

/** Quién ve a un registro: su responsable y su equipo, en minúsculas y sin repetir. Es el campo `visiblePara` que leen las reglas. */
export function visiblePara(responsable: string | undefined, equipo: readonly string[] | undefined): string[] {
  const lista = [responsable, ...(equipo ?? [])]
    .map((c) => (c ?? '').trim().toLowerCase())
    .filter((c) => c.length > 0);
  return [...new Set(lista)];
}
