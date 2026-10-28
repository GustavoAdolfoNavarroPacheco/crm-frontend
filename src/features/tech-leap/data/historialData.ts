// Historial y Auditoría (§5.11 de la especificación funcional): un registro cronológico,
// poblado automáticamente por las funciones de escritura de cada store — nunca por el usuario
// a mano, para que sea imposible de omitir. Colección única `tech_leap_historial` con
// referencia a la entidad (en vez de una subcolección por documento, ver alternativa que
// permite la propia especificación) para poder tener un solo store/componente reutilizable
// entre Oportunidad, Vacante y Candidato. Empresa (apartado general, no exclusivo de Tech
// Leap) nunca escribe aquí — su relación con Tech Leap vive en la Oportunidad, no en la
// ficha de Empresa.
//
// Postulación y Vinculación conservan su `historialEstados` embebido para los cambios de ESTADO (modelado antes de que
// este mecanismo existiera; no se migra para no arriesgar los datos de producción). Todo lo demás —campos que cambian,
// reprogramaciones de entrevistas, estados de documentos y borrados— se registra aquí (G-05), por campo y en el mismo lote
// que el cambio (ver auditoriaTechLeap.ts).

export type EntidadHistorialTechLeap = 'Oportunidad' | 'Vacante' | 'Candidato' | 'Postulacion' | 'Vinculacion' | 'Documento';

export interface EventoHistorialTechLeap {
  id: string;
  entidadTipo: EntidadHistorialTechLeap;
  entidadId: string;
  accion: string;
  /** Nombre del campo que cambió (p. ej. "estado", "etapa") — se omite en eventos que no son
   * un cambio de valor puntual (p. ej. "Creación"). */
  campo?: string;
  valorAnterior?: string;
  valorNuevo?: string;
  responsable: string;
  motivo?: string;
  createdAt: Date;
}
