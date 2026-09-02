// Banco de talento de Tech Leap — un Candidato existe una sola vez en el sistema (identificado
// por documento, igual que Estudiante en IA Academy con la cédula normalizada, ver
// candidatosStore.ts) y puede postularse a varias Vacantes a lo largo del tiempo. El estado del
// proceso de selección NO vive aquí: vive en Postulacion (postulacionesData.ts), porque el mismo
// candidato puede estar en etapas distintas en dos vacantes distintas al mismo tiempo — ver
// especificación funcional del módulo Tech Leap, sección 5.5.

export interface Candidato {
  id: string;
  nombreCompleto: string;
  documento: string;
  email?: string;
  telefono?: string;
  experiencia: string;
  habilidadesTecnicas: string;
  disponibilidad: string;
  hojaVidaUrl?: string;
  hojaVidaNombre?: string;
  resultadosEvaluacion?: string;
  observaciones?: string;
  createdAt: string;
  updatedAt?: string;
}
