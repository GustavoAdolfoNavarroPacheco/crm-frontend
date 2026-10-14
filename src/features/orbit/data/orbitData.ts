// Orbit: el ChatBot de cada área (Orbit Tech Leap, Orbit Hubux, Orbit FullService y Orbit IA Academy). Tipos y textos que comparten el store y las
// pantallas. La lógica real (quién puede usarlo, el número de WhatsApp, cómo responde) vive en las Cloud Functions: functions/asistenteAreas/.
import type { AreaAsistente } from '@/features/asistente-areas/data/asistenteAreasData';

export type AreaOrbit = 'tech-leap' | AreaAsistente;

/** Nombre de cada área tal como aparece en «Orbit <área>». */
export const NOMBRE_AREA_ORBIT: Record<AreaOrbit, string> = {
  'tech-leap': 'Tech Leap',
  fullservice: 'FullService',
  'ia-academy': 'IA Academy',
  hubux: 'Hubux',
};

/** El nombre del agente mientras la persona no lo cambie: «Orbit Hubux», «Orbit Tech Leap»… */
export const nombreAgentePorDefecto = (area: AreaOrbit): string => `Orbit ${NOMBRE_AREA_ORBIT[area]}`;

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

/** Preferencias de una persona en un área. Un texto vacío significa «el valor original». */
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
