// Colecciones y campos sensibles de Tech Leap (G-01). Único lugar donde se escriben estos nombres: stores, hooks,
// reglas (firestore.rules, con los mismos nombres literales), Cloud Functions y migración.
//
// Modelo: un dato sensible no vive en el documento principal (que todo el área puede leer) sino en un documento
// hermano con el MISMO id, leído solo por quien tiene el permiso (ver reglas/permisos.ts). Los documentos de
// candidato usan un id generado (no la cédula), así el id no revela el documento de identidad.

/** Valor estimado de cada oportunidad. Lo leen Comercial y Líderes. */
export const COLECCION_VALORES_OPORTUNIDAD = 'tech_leap_oportunidades_valores';
export const CAMPOS_VALORES_OPORTUNIDAD = ['valorEstimado'] as const;

/** Salario o presupuesto de cada vacante. Lo leen Comercial, Líderes, Financiera y Administrativa/Jurídica. */
export const COLECCION_SALARIO_VACANTE = 'tech_leap_vacantes_salario';
export const CAMPOS_SALARIO_VACANTE = ['salarioPresupuesto'] as const;

/** Condiciones económicas de cada vinculación. Las leen quienes ven valores de vinculación. */
export const COLECCION_VALORES_VINCULACION = 'tech_leap_vinculaciones_valores';
export const CAMPOS_VALORES_VINCULACION = ['valorAcordado', 'periodicidadFacturacion', 'fechaInicioFacturacion'] as const;

/** Datos personales de cada candidato (mismo id que el candidato). Los leen Operativo y Líderes. */
export const COLECCION_DATOS_CANDIDATO = 'tech_leap_candidatos_datos';
export const CAMPOS_DATOS_CANDIDATO = [
  'documento', 'email', 'telefono', 'hojaVidaUrl', 'hojaVidaNombre', 'soportes', 'resultadosEvaluacion', 'observaciones',
] as const;

/** Índice «documento normalizado → id del candidato». Su id ES el documento: por eso solo lo leen quienes leen datos
 * personales, y se crea con una escritura de tipo `create`, así un documento repetido falla de forma atómica. */
export const COLECCION_CEDULAS_CANDIDATO = 'tech_leap_candidatos_cedulas';

/** Campo que duplicaba el documento en postulaciones y vinculaciones. Ya no se escribe; la migración lo borra. */
export const CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS = 'candidatoDocumento';
