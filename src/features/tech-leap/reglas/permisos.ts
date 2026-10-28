// Permisos por función de Tech Leap: FUENTE ÚNICA para la web (lib/permissions.ts los reexporta) y
// para las Cloud Functions (se empaquetan en functions/reglasTechLeap.generado.js). firestore.rules
// no puede importar código: una prueba automática (reglasConsistencia.test.ts) comprueba que sus
// listas de funciones coinciden con esta matriz.

export type FuncionTechLeap = 'Comercial' | 'Operativo' | 'Líderes' | 'Administrativa/Jurídica' | 'Financiera';

export const FUNCIONES_TECH_LEAP: FuncionTechLeap[] = ['Comercial', 'Operativo', 'Líderes', 'Administrativa/Jurídica', 'Financiera'];

/** Roles con acceso total a todo el CRM. */
export const ROLES_ACCESO_TOTAL = ['dev', 'ceo', 'coordinador-operaciones'] as const;

/** Áreas de datos de Tech Leap sobre las que se controla quién puede ESCRIBIR (crear/editar/mover). */
export type AreaEscrituraTechLeap = 'oportunidades' | 'vacantes' | 'candidatos' | 'postulaciones' | 'vinculaciones' | 'facturacion';

/** Matriz de escritura (levantamiento §4.2, confirmada con el área). Leer siempre está permitido a
 * todo el área; quien no tiene función asignada solo puede leer. */
export const FUNCIONES_ESCRITURA_TECH_LEAP: Record<AreaEscrituraTechLeap, FuncionTechLeap[]> = {
  oportunidades: ['Comercial', 'Líderes'],
  vacantes: ['Comercial', 'Líderes'],
  candidatos: ['Operativo', 'Líderes'],
  postulaciones: ['Operativo', 'Líderes'],
  vinculaciones: ['Comercial', 'Líderes', 'Administrativa/Jurídica'],
  facturacion: ['Financiera', 'Líderes'],
};

/** Quién aprueba cada tipo de documento de formalización. */
export const AREA_APROBADORA_POR_TIPO: Record<string, FuncionTechLeap> = {
  Cotización: 'Comercial',
  'Propuesta comercial': 'Comercial',
  'Acuerdo comercial': 'Administrativa/Jurídica',
  Contrato: 'Administrativa/Jurídica',
  'Contrato de aprendizaje': 'Administrativa/Jurídica',
  'Formato de vinculación': 'Administrativa/Jurídica',
  Otro: 'Líderes',
};

type Roles = readonly string[] | undefined | null;
type Funcion = FuncionTechLeap | string | undefined | null;

export function tieneAccesoTotal(roles: Roles): boolean {
  return Array.isArray(roles) && roles.some((r) => (ROLES_ACCESO_TOTAL as readonly string[]).includes(r));
}

export function puedeEscribirTechLeap(area: AreaEscrituraTechLeap, roles: Roles, funcion: Funcion): boolean {
  if (tieneAccesoTotal(roles)) return true;
  return !!funcion && (FUNCIONES_ESCRITURA_TECH_LEAP[area] as string[]).includes(funcion);
}

/** Saltarse los requisitos de una etapa: solo Líderes o acceso total (queda en el historial). */
export function puedeOmitirRequisitosTechLeap(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Líderes';
}

/** Eliminar oportunidades, vacantes, candidatos y vinculaciones: solo Líderes o acceso total. */
export function puedeEliminarTechLeap(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Líderes';
}

/** Aprobar/rechazar un documento cuyo tipo exige `funcionRequerida`. */
export function puedeAprobarDocumentoTechLeap(roles: Roles, funcion: Funcion, funcionRequerida: FuncionTechLeap): boolean {
  return tieneAccesoTotal(roles) || funcion === funcionRequerida;
}

/** Valores comerciales (valor estimado de una oportunidad): Comercial y Líderes. */
export function puedeVerValoresComercialesTechLeap(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Comercial' || funcion === 'Líderes';
}

/** Valores de vinculación y facturación: además Financiera y Administrativa/Jurídica. */
export function puedeVerValoresVinculacionTechLeap(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Comercial' || funcion === 'Líderes' || funcion === 'Financiera' || funcion === 'Administrativa/Jurídica';
}

/** Salario o presupuesto de una vacante: los mismos que ven los valores de vinculación. */
export function puedeVerSalarioVacanteTechLeap(roles: Roles, funcion: Funcion): boolean {
  return puedeVerValoresVinculacionTechLeap(roles, funcion);
}

/** Datos personales de un candidato (documento, correo, teléfono, hoja de vida, soportes, resultados, observaciones):
 * Operativo y Líderes. Comercial ve nombre y perfil profesional, nada más. */
export function puedeVerDatosPersonalesCandidatoTechLeap(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Operativo' || funcion === 'Líderes';
}

/** Documentos de formalización (metadatos, archivos y versiones): quien los redacta o aprueba. */
export function puedeVerDocumentosFormalizacionTechLeap(roles: Roles, funcion: Funcion): boolean {
  return tieneAccesoTotal(roles) || funcion === 'Comercial' || funcion === 'Administrativa/Jurídica' || funcion === 'Líderes';
}
