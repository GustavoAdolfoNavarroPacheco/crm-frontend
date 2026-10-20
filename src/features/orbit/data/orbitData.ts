// Orbit: el asistente de IA general de Campuslands. Tipos y textos que comparten el store y las pantallas. La lógica real (quién puede usarlo,
// el número de WhatsApp, cómo responde) vive en las Cloud Functions: functions/asistenteAreas/orbit.js.
import { USER_MANAGER_ROLES, type RoleSlug } from '@/lib/permissions';

/** Id con el que se guardan las preferencias de Orbit: son de la persona, no de un área. */
export const ID_PREFERENCIAS_ORBIT = 'orbit';

/** El nombre del agente mientras la persona no lo cambie. */
export const NOMBRE_AGENTE_ORBIT = 'Orbit';

export type AreaOrbit = 'fullservice' | 'ia-academy' | 'tech-leap' | 'hubux';

export interface AreaConsultaOrbit {
  id: AreaOrbit;
  nombre: string;
  /** Qué consulta Orbit en esta área. Es el mismo texto que usa el servidor (functions/asistenteAreas/registro.js). */
  alcance: string;
  /** Rol que da acceso a esta área (quien supervisa todas la tiene sin ese rol). */
  rol: RoleSlug;
  /** Texto del cuadro de mensaje cuando es la única área de la persona. */
  placeholder: string;
  /** Atajos reales sobre los datos del área, no genéricos. */
  sugeridas: string[];
}

/** Las cuatro áreas de Orbit, en el orden en que se le presentan a la persona. */
export const AREAS_CONSULTA_ORBIT: AreaConsultaOrbit[] = [
  {
    id: 'fullservice',
    nombre: 'FullService',
    alcance: 'proyectos, facturación, recaudos y empresas',
    rol: 'fullservice',
    placeholder: 'Pregunta por un proyecto, una factura, un recaudo o una empresa…',
    sugeridas: [
      '¿Cómo vamos en FullService? Dame un resumen general',
      '¿Qué proyectos están activos?',
      '¿Cuánto se ha facturado y cuánto se ha recaudado?',
      '¿Qué facturas se emitieron este mes?',
    ],
  },
  {
    id: 'ia-academy',
    nombre: 'IA Academy',
    alcance: 'formaciones, sesiones y estudiantes',
    rol: 'ia-academy',
    placeholder: 'Pregunta por una formación, una sesión o un estudiante…',
    sugeridas: [
      '¿Cómo vamos en IA Academy? Dame un resumen general',
      '¿Qué formaciones están en curso?',
      '¿Qué sesiones están programadas?',
      '¿Cuántos estudiantes hay inscritos?',
    ],
  },
  {
    id: 'tech-leap',
    nombre: 'Tech Leap',
    alcance: 'empresas, oportunidades, vacantes, candidatos, postulaciones, vinculaciones y tareas',
    rol: 'tech-leap',
    placeholder: 'Pregunta por una empresa, vacante, candidato o tarea…',
    sugeridas: [
      '¿Cómo vamos este mes en Tech Leap? Dame un resumen general',
      '¿Qué vacantes siguen abiertas?',
      '¿Hay entrevistas o pruebas agendadas próximamente?',
      '¿Qué tareas tengo pendientes?',
    ],
  },
  {
    id: 'hubux',
    nombre: 'Hubux',
    alcance: 'espacios, agendamientos, disponibilidad y oportunidades comerciales',
    rol: 'hubux',
    placeholder: 'Pregunta por un espacio, un agendamiento o una oportunidad…',
    sugeridas: [
      '¿Cómo vamos en Hubux? Dame un resumen general',
      '¿Qué espacios están libres mañana?',
      '¿Qué agendamientos hay esta semana?',
      '¿Qué oportunidades están en etapa de cotización?',
    ],
  },
];

/** Las áreas que Orbit puede consultar para esta persona: las de sus roles, o las cuatro si supervisa todas. */
export function areasDeOrbit(roles: readonly RoleSlug[]): AreaConsultaOrbit[] {
  if (roles.some((r) => USER_MANAGER_ROLES.includes(r))) return AREAS_CONSULTA_ORBIT;
  return AREAS_CONSULTA_ORBIT.filter((a) => roles.includes(a.rol));
}

/** Cargo con el que Orbit trata a quien supervisa todas las áreas (el primero que tenga, en este orden). Los mismos textos que el servidor. */
export const CARGOS_ORBIT: [RoleSlug, string][] = [
  ['ceo', 'CEO'],
  ['dev', 'DEV (desarrollo)'],
  ['coordinador-operaciones', 'Coordinador de Operaciones (CO)'],
];

export function cargoDeOrbit(roles: readonly RoleSlug[]): string | null {
  const hallado = CARGOS_ORBIT.find(([rol]) => roles.includes(rol));
  return hallado ? hallado[1] : null;
}

/** Texto del cuadro de mensaje: el del área si es una sola, y uno general si son varias. */
export function placeholderOrbit(areas: readonly AreaConsultaOrbit[]): string {
  return areas.length === 1 ? areas[0].placeholder : 'Pregunta por cualquiera de tus áreas…';
}

/** «FullService, IA Academy, Tech Leap y Hubux». */
export function listaDeAreasOrbit(areas: readonly AreaConsultaOrbit[]): string {
  const nombres = areas.map((a) => a.nombre);
  if (nombres.length < 2) return nombres.join('');
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

/** Hasta cuatro preguntas de arranque: con una sola área, las suyas; con varias, una de cada una (y, si sobran lugares, la siguiente de cada una). */
export function sugerenciasOrbit(areas: readonly AreaConsultaOrbit[]): string[] {
  if (areas.length === 1) return areas[0].sugeridas;
  const resultado: string[] = [];
  for (const indice of [1, 2, 3, 0]) {
    for (const area of areas) {
      if (resultado.length < 4 && area.sugeridas[indice]) resultado.push(area.sugeridas[indice]);
    }
  }
  return resultado;
}

export type TonoOrbit = 'directo' | 'amigable' | 'profesional' | 'argumentativo';

/** Los tonos que se ofrecen. Los mismos ids que functions/asistenteAreas/personalidad.js (una prueba lo comprueba). */
export const TONOS_ORBIT: { id: TonoOrbit; etiqueta: string; descripcion: string }[] = [
  { id: 'directo', etiqueta: 'Directo', descripcion: 'Va al grano: respuestas cortas, sin rodeos.' },
  { id: 'amigable', etiqueta: 'Amigable', descripcion: 'Cercano y cálido, como un compañero de equipo.' },
  { id: 'profesional', etiqueta: 'Profesional', descripcion: 'Formal y preciso, con trato respetuoso.' },
  { id: 'argumentativo', etiqueta: 'Argumentativo', descripcion: 'Explica el porqué: razona cada cifra con evidencia.' },
];

/** Primer nombre con mayúscula inicial («LUIS GÓMEZ» → «Luis»): el que usa Orbit si la persona no elige un apodo. '' si no hay nombre. */
export function primerNombre(nombreCompleto: string): string {
  const primero = nombreCompleto.trim().split(/\s+/)[0] ?? '';
  return primero ? primero.charAt(0).toLocaleUpperCase('es') + primero.slice(1).toLocaleLowerCase('es') : '';
}

/** Largos máximos: los mismos que aplica el servidor al guardar. */
export const MAX_APODO_ORBIT = 40;
export const MAX_NOMBRE_AGENTE_ORBIT = 30;

/** Preferencias de una persona en Orbit. Un texto vacío significa «el valor original». */
export interface PreferenciasOrbit {
  apodo: string;
  tono: TonoOrbit | '';
  nombreAgente: string;
}

export const PREFERENCIAS_ORBIT_VACIAS: PreferenciasOrbit = { apodo: '', tono: '', nombreAgente: '' };

/** Lo que la pantalla necesita saber de la persona para Orbit. */
export interface PerfilOrbit {
  /** Todavía están llegando los datos: no se muestra el aviso de «registra tu número» para que no parpadee. */
  cargando: boolean;
  /** Nombre registrado de la persona (el que usa Orbit si no elige un apodo). */
  nombre: string;
  /** Número guardado (solo dígitos, con indicativo), o '' si no hay. */
  celular: string;
  /** El número cuenta como registrado: Orbit solo responde con él. */
  tieneCelular: boolean;
  preferencias: PreferenciasOrbit;
}
