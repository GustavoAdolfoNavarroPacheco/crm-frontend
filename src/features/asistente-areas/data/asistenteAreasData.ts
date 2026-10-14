// Asistente por áreas (FullService, IA Academy y Hubux) — tipos y textos que comparten el store y la pantalla. El motor real vive en la
// Cloud Function (functions/asistenteAreas/): aquí no hay lógica de consulta, solo lo que la interfaz necesita.

export type AreaAsistente = 'fullservice' | 'ia-academy' | 'hubux';
export type RolMensajeAsistente = 'usuario' | 'asistente';

export interface MensajeAsistenteArea {
  id: string;
  sesionId: string;
  area: AreaAsistente;
  usuarioEmail: string;
  rol: RolMensajeAsistente;
  texto: string;
  createdAt: Date;
}

export interface ConfigAsistenteArea {
  /** Nombre del área como se muestra a la persona. */
  nombre: string;
  /** Qué consulta el asistente de esta área (se dice en el estado vacío). */
  alcance: string;
  placeholder: string;
  /** Atajos reales sobre los datos del área, no genéricos. */
  sugeridas: string[];
}

export const CONFIG_ASISTENTE_AREAS: Record<AreaAsistente, ConfigAsistenteArea> = {
  fullservice: {
    nombre: 'FullService',
    alcance: 'tus proyectos, facturas, recaudos y empresas',
    placeholder: 'Pregunta por un proyecto, una factura, un recaudo o una empresa…',
    sugeridas: [
      '¿Cómo vamos? Dame un resumen general',
      '¿Qué proyectos están activos?',
      '¿Cuánto se ha facturado y cuánto se ha recaudado?',
      '¿Qué facturas se emitieron este mes?',
    ],
  },
  'ia-academy': {
    nombre: 'IA Academy',
    alcance: 'tus formaciones, sesiones y estudiantes',
    placeholder: 'Pregunta por una formación, una sesión o un estudiante…',
    sugeridas: [
      '¿Cómo vamos? Dame un resumen general',
      '¿Qué formaciones están en curso?',
      '¿Qué sesiones están programadas?',
      '¿Cuántos estudiantes hay inscritos?',
    ],
  },
  hubux: {
    nombre: 'Hubux',
    alcance: 'tus espacios, agendamientos y oportunidades',
    placeholder: 'Pregunta por un espacio, un agendamiento o una oportunidad…',
    sugeridas: [
      '¿Cómo vamos? Dame un resumen general',
      '¿Qué espacios están libres mañana?',
      '¿Qué agendamientos hay esta semana?',
      '¿Qué oportunidades están en etapa de cotización?',
    ],
  },
};
