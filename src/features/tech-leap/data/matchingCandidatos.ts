// Motor de matching candidato ↔ vacante. Funciones PURAS (sin Firestore ni React): reciben los
// datos y devuelven el puntaje, el desglose y el orden — así se prueban a fondo y la pantalla solo
// pinta el resultado.
//
// CÓMO SE CALCULA (0–100):
//   puntaje = Σ (peso del criterio × cumplimiento 0..1) ÷ Σ pesos de los criterios que la vacante exige.
//   Si la vacante no pide algo (p. ej. no fija experiencia mínima) ese criterio no suma ni resta:
//   los pesos se reparten entre los que sí aplican.
//
//   • Tecnologías  (35): las requeridas pesan el doble que las deseables.
//   • Habilidades  (25): áreas técnicas de la vacante que el candidato cubre.
//   • Disponibilidad (20): modalidad de trabajo, jornada y movilidad/ciudad.
//   • Experiencia  (20): años del candidato frente al mínimo; cada año por debajo resta ~⅓.
//
// DESEMPATE: si dos candidatos tienen exactamente el mismo puntaje, va primero quien lleva más
// tiempo esperando (días desde que entró a la etapa electiva). El tiempo de espera NUNCA sube a un
// candidato por encima de otro con mejor puntaje: solo ordena a los iguales.

import {
  AREAS_POR_CATEGORIA, EXPERIENCIA_MAXIMA, TECNOLOGIAS, TECNOLOGIA_POR_ID, normalizarTexto,
  type Jornada, type ModalidadDisponible, type MovilidadId,
} from './matchingCatalogos';
import type { Candidato } from './candidatosData';
import type { Vacante } from './vacantesData';

// ─────────────────────────────── Configuración ───────────────────────────────

/** Peso de cada criterio en el puntaje final. Un solo lugar para ajustar el criterio del negocio. */
export const PESOS_MATCH = { tecnologias: 35, habilidades: 25, disponibilidad: 20, experiencia: 20 } as const;
export type CriterioMatch = keyof typeof PESOS_MATCH;

/** Cumplimiento que se asigna cuando el candidato no tiene registrado el dato que la vacante exige. */
export const VALOR_SIN_DATO = 0.3;
/** Cuánto vale una tecnología requerida frente a una deseable. */
export const PESO_REQUERIDA = 2;
export const PESO_DESEABLE = 1;
/** Cumplimiento perdido por cada año de experiencia que falta. */
export const PENALIZACION_POR_ANIO = 0.34;
/** Modalidad parcialmente compatible (p. ej. la vacante es híbrida y la persona solo acepta presencial). */
export const CUMPLIMIENTO_MODALIDAD_PARCIAL = 0.6;
/** Cumplimiento según lo que la persona dice poder desplazarse cuando vive en otra ciudad. */
export const CUMPLIMIENTO_MOVILIDAD: Record<MovilidadId, number> = {
  'solo-ciudad': 0,
  'viaja-ocasional': 0.6,
  'viaja-frecuente': 0.85,
  reubicacion: 0.9,
};

export type NivelMatch = 'Excelente' | 'Alto' | 'Medio' | 'Bajo';

export function nivelDePuntaje(puntaje: number): NivelMatch {
  if (puntaje >= 85) return 'Excelente';
  if (puntaje >= 70) return 'Alto';
  if (puntaje >= 50) return 'Medio';
  return 'Bajo';
}

// ─────────────────────────────── Lectura de textos libres antiguos ───────────────────────────────

/** Términos con los que se reconoce cada tecnología en un texto libre (nombre, partes y alias). */
const TERMINOS_TECNOLOGIA: { id: string; terminos: string[] }[] = TECNOLOGIAS.map((t) => {
  const crudos = new Set<string>([t.nombre, ...t.nombre.split('/'), t.nombre.replace(/\(.*?\)/g, ''), ...t.nombre.replace(/[()]/g, ' ').split('/'), ...t.alias]);
  const terminos = [...crudos]
    .map((c) => normalizarTexto(c))
    // Se descartan términos de 1–2 letras («C», «R», «Go»…): en un texto libre dan falsos positivos.
    .filter((c) => c.length >= 3 || /[+#]/.test(c));
  return { id: t.id, terminos: [...new Set(terminos)] };
});

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Tecnologías mencionadas en un texto libre («Python + SQL + Power BI, 4+ años»). */
export function inferirTecnologias(texto: string | undefined): string[] {
  const t = normalizarTexto(texto ?? '');
  if (!t) return [];
  const encontradas: string[] = [];
  for (const { id, terminos } of TERMINOS_TECNOLOGIA) {
    const coincide = terminos.some((term) => new RegExp(`(?<![a-z0-9+#])${escapar(term)}(?![a-z0-9+#]|\\.[a-z0-9])`).test(t));
    if (coincide) encontradas.push(id);
  }
  return encontradas;
}

/** Años de experiencia que dice un texto libre («3 años», «4+ años», «sin experiencia»); undefined si no se puede saber. */
export function inferirAnios(texto: string | undefined): number | undefined {
  const t = normalizarTexto(texto ?? '');
  if (!t) return undefined;
  if (/\b(sin experiencia|menos de (1|un) ano)\b/.test(t)) return 0;
  const m = t.match(/(\d{1,2})\s*\+?\s*anos?\b/);
  if (!m) return undefined;
  return Math.min(Number(m[1]), EXPERIENCIA_MAXIMA);
}

/** Áreas técnicas que se desprenden de una lista de tecnologías (por la categoría de cada una). */
export function areasDesdeTecnologias(tecnologias: string[]): string[] {
  const areas = new Set<string>();
  tecnologias.forEach((id) => {
    const t = TECNOLOGIA_POR_ID.get(id);
    if (t) (AREAS_POR_CATEGORIA[t.categoria] ?? []).forEach((a) => areas.add(a));
  });
  return [...areas];
}

// ─────────────────────────────── Perfiles normalizados ───────────────────────────────

export interface PerfilCandidato {
  areas: string[];
  tecnologias: string[];
  anios?: number;
  modalidades: ModalidadDisponible[];
  jornadas: Jornada[];
  movilidad?: MovilidadId;
  ciudad?: string;
  /** Qué datos no vinieron registrados sino interpretados de los textos libres. */
  inferido: { tecnologias: boolean; areas: boolean; anios: boolean };
}

export interface RequisitosVacante {
  areas: string[];
  requeridas: string[];
  deseables: string[];
  anios?: number;
  modalidad: ModalidadDisponible;
  jornada?: Jornada;
  ciudad?: string;
  inferido: { tecnologias: boolean; anios: boolean };
}

export function perfilDeCandidato(c: Candidato): PerfilCandidato {
  const tecnologiasRegistradas = c.tecnologias && c.tecnologias.length > 0;
  const tecnologias = tecnologiasRegistradas ? c.tecnologias! : inferirTecnologias(`${c.habilidadesTecnicas ?? ''} ${c.experiencia ?? ''}`);
  const areasRegistradas = c.areasTecnicas && c.areasTecnicas.length > 0;
  const anioRegistrado = c.experienciaAnios !== undefined && c.experienciaAnios !== null;
  return {
    areas: areasRegistradas ? c.areasTecnicas! : areasDesdeTecnologias(tecnologias),
    tecnologias,
    anios: anioRegistrado ? Math.min(c.experienciaAnios!, EXPERIENCIA_MAXIMA) : inferirAnios(c.experiencia),
    modalidades: c.modalidadesTrabajo ?? [],
    jornadas: c.jornadas ?? [],
    movilidad: c.movilidad ?? undefined,
    ciudad: c.ciudad || undefined,
    inferido: { tecnologias: !tecnologiasRegistradas && tecnologias.length > 0, areas: !areasRegistradas && areasDesdeTecnologias(tecnologias).length > 0, anios: !anioRegistrado && inferirAnios(c.experiencia) !== undefined },
  };
}

export function requisitosDeVacante(v: Vacante, ciudadVacante?: string): RequisitosVacante {
  const requeridasRegistradas = v.tecnologiasRequeridas && v.tecnologiasRequeridas.length > 0;
  const requeridas = requeridasRegistradas ? v.tecnologiasRequeridas! : inferirTecnologias(`${v.titulo ?? ''} ${v.perfilRequerido ?? ''}`);
  const deseables = (v.tecnologiasDeseables ?? []).filter((id) => !requeridas.includes(id));
  const anioRegistrado = v.experienciaMinimaAnios !== undefined && v.experienciaMinimaAnios !== null;
  return {
    areas: v.areasRequeridas ?? [],
    requeridas,
    deseables,
    anios: anioRegistrado ? Math.min(v.experienciaMinimaAnios!, EXPERIENCIA_MAXIMA) : inferirAnios(v.perfilRequerido),
    modalidad: v.modalidadTrabajo,
    jornada: v.jornada ?? undefined,
    ciudad: ciudadVacante || undefined,
    inferido: { tecnologias: !requeridasRegistradas && requeridas.length > 0, anios: !anioRegistrado && inferirAnios(v.perfilRequerido) !== undefined },
  };
}

// ─────────────────────────────── Cálculo por criterio ───────────────────────────────

/** Un criterio evaluado: `cumplimiento` 0..1, o null si la vacante no lo exige. */
export interface ResultadoCriterio {
  cumplimiento: number | null;
}

export interface ResultadoTecnologias extends ResultadoCriterio {
  coinciden: string[];
  faltanRequeridas: string[];
  deseablesCoinciden: string[];
  deseablesFaltan: string[];
}

export interface ResultadoHabilidades extends ResultadoCriterio {
  coinciden: string[];
  faltan: string[];
}

export interface ResultadoExperiencia extends ResultadoCriterio {
  anios?: number;
  requerida?: number;
}

export interface ResultadoDisponibilidad extends ResultadoCriterio {
  modalidad: { cumplimiento: number; sinDato: boolean };
  jornada: { cumplimiento: number; sinDato: boolean } | null;
  movilidad: { cumplimiento: number; sinDato: boolean; mismaCiudad: boolean } | null;
}

export function evaluarTecnologias(p: PerfilCandidato, r: RequisitosVacante): ResultadoTecnologias {
  const tiene = new Set(p.tecnologias);
  const coinciden = r.requeridas.filter((id) => tiene.has(id));
  const faltanRequeridas = r.requeridas.filter((id) => !tiene.has(id));
  const deseablesCoinciden = r.deseables.filter((id) => tiene.has(id));
  const deseablesFaltan = r.deseables.filter((id) => !tiene.has(id));
  const total = PESO_REQUERIDA * r.requeridas.length + PESO_DESEABLE * r.deseables.length;
  const cumplimiento = total === 0 ? null : (PESO_REQUERIDA * coinciden.length + PESO_DESEABLE * deseablesCoinciden.length) / total;
  return { cumplimiento, coinciden, faltanRequeridas, deseablesCoinciden, deseablesFaltan };
}

export function evaluarHabilidades(p: PerfilCandidato, r: RequisitosVacante): ResultadoHabilidades {
  const tiene = new Set(p.areas);
  const coinciden = r.areas.filter((id) => tiene.has(id));
  const faltan = r.areas.filter((id) => !tiene.has(id));
  return { cumplimiento: r.areas.length === 0 ? null : coinciden.length / r.areas.length, coinciden, faltan };
}

export function evaluarExperiencia(p: PerfilCandidato, r: RequisitosVacante): ResultadoExperiencia {
  if (r.anios === undefined) return { cumplimiento: null };
  if (p.anios === undefined) return { cumplimiento: VALOR_SIN_DATO, requerida: r.anios };
  const faltan = Math.max(0, r.anios - p.anios);
  return { cumplimiento: Math.max(0, 1 - faltan * PENALIZACION_POR_ANIO), anios: p.anios, requerida: r.anios };
}

function evaluarModalidad(p: PerfilCandidato, vacante: ModalidadDisponible): { cumplimiento: number; sinDato: boolean } {
  if (p.modalidades.length === 0) return { cumplimiento: VALOR_SIN_DATO, sinDato: true };
  if (p.modalidades.includes(vacante)) return { cumplimiento: 1, sinDato: false };
  // Híbrido es el punto medio entre presencial y remoto: quien acepta cualquiera de los dos encaja a medias.
  const parcial =
    (vacante === 'Híbrido' && (p.modalidades.includes('Presencial') || p.modalidades.includes('Remoto'))) ||
    (vacante !== 'Híbrido' && p.modalidades.includes('Híbrido'));
  return { cumplimiento: parcial ? CUMPLIMIENTO_MODALIDAD_PARCIAL : 0, sinDato: false };
}

export function evaluarDisponibilidad(p: PerfilCandidato, r: RequisitosVacante): ResultadoDisponibilidad {
  const modalidad = evaluarModalidad(p, r.modalidad);

  const jornada = r.jornada
    ? p.jornadas.length === 0
      ? { cumplimiento: VALOR_SIN_DATO, sinDato: true }
      : { cumplimiento: p.jornadas.includes(r.jornada) ? 1 : 0, sinDato: false }
    : null;

  // La ubicación solo importa si hay que ir a un sitio y se conoce dónde queda.
  let movilidad: ResultadoDisponibilidad['movilidad'] = null;
  if (r.modalidad !== 'Remoto' && r.ciudad) {
    if (p.ciudad && p.ciudad === r.ciudad) {
      movilidad = { cumplimiento: 1, sinDato: false, mismaCiudad: true };
    } else if (p.movilidad && p.ciudad) {
      movilidad = { cumplimiento: CUMPLIMIENTO_MOVILIDAD[p.movilidad], sinDato: false, mismaCiudad: false };
    } else if (p.movilidad && p.movilidad !== 'solo-ciudad') {
      // No sabemos dónde vive, pero dice poder desplazarse.
      movilidad = { cumplimiento: CUMPLIMIENTO_MOVILIDAD[p.movilidad], sinDato: false, mismaCiudad: false };
    } else {
      movilidad = { cumplimiento: VALOR_SIN_DATO, sinDato: true, mismaCiudad: false };
    }
  }

  const partes = [modalidad.cumplimiento, jornada?.cumplimiento, movilidad?.cumplimiento].filter((v): v is number => v !== undefined);
  return { cumplimiento: partes.reduce((a, b) => a + b, 0) / partes.length, modalidad, jornada, movilidad };
}

// ─────────────────────────────── Resultado completo ───────────────────────────────

export interface ResultadoMatch {
  candidatoId: string;
  /** 0–100, o null si la vacante no exige nada que se pueda comparar. */
  puntaje: number | null;
  nivel: NivelMatch | null;
  tecnologias: ResultadoTecnologias;
  habilidades: ResultadoHabilidades;
  disponibilidad: ResultadoDisponibilidad;
  experiencia: ResultadoExperiencia;
  /** Días desde que entró a la etapa electiva. */
  diasEspera: number;
  /** Datos del candidato que se interpretaron de textos libres (no están registrados). */
  datosInferidos: string[];
  /** Avisos que conviene leer antes de postular. */
  advertencias: string[];
  /** true si va por delante de otro candidato con el mismo puntaje solo por llevar más tiempo esperando. */
  desempatePorEspera: boolean;
}

const MS_DIA = 86_400_000;

/** Días enteros desde que el candidato entró a la etapa electiva (si no se registró, desde que se creó). */
export function diasDeEspera(c: Pick<Candidato, 'fechaIngresoEtapaElectiva' | 'createdAt'>, ahora: Date): number {
  const origen = c.fechaIngresoEtapaElectiva || c.createdAt;
  const inicio = origen ? new Date(origen.length <= 10 ? `${origen}T00:00:00` : origen) : null;
  if (!inicio || Number.isNaN(inicio.getTime())) return 0;
  return Math.max(0, Math.floor((ahora.getTime() - inicio.getTime()) / MS_DIA));
}

export function calcularMatch(vacante: Vacante, candidato: Candidato, ahora: Date, ciudadVacante?: string): ResultadoMatch {
  const r = requisitosDeVacante(vacante, ciudadVacante);
  const p = perfilDeCandidato(candidato);

  const tecnologias = evaluarTecnologias(p, r);
  const habilidades = evaluarHabilidades(p, r);
  const disponibilidad = evaluarDisponibilidad(p, r);
  const experiencia = evaluarExperiencia(p, r);

  const criterios: [CriterioMatch, number | null][] = [
    ['tecnologias', tecnologias.cumplimiento],
    ['habilidades', habilidades.cumplimiento],
    ['disponibilidad', disponibilidad.cumplimiento],
    ['experiencia', experiencia.cumplimiento],
  ];
  const aplicables = criterios.filter((c): c is [CriterioMatch, number] => c[1] !== null);
  const pesoTotal = aplicables.reduce((s, [k]) => s + PESOS_MATCH[k], 0);
  const suma = aplicables.reduce((s, [k, v]) => s + PESOS_MATCH[k] * v, 0);
  const puntaje = pesoTotal === 0 ? null : Math.round((suma / pesoTotal) * 100);

  const advertencias: string[] = [];
  if (tecnologias.faltanRequeridas.length > 0) {
    advertencias.push(`Le faltan ${tecnologias.faltanRequeridas.length} ${tecnologias.faltanRequeridas.length === 1 ? 'tecnología requerida' : 'tecnologías requeridas'}`);
  }
  if (disponibilidad.modalidad.cumplimiento === 0 && !disponibilidad.modalidad.sinDato) advertencias.push(`No acepta la modalidad ${r.modalidad.toLowerCase()}`);
  if (disponibilidad.jornada && disponibilidad.jornada.cumplimiento === 0 && !disponibilidad.jornada.sinDato) advertencias.push(`No está disponible en jornada ${r.jornada!.toLowerCase()}`);
  if (disponibilidad.movilidad && !disponibilidad.movilidad.sinDato && !disponibilidad.movilidad.mismaCiudad && disponibilidad.movilidad.cumplimiento === 0) {
    advertencias.push('Vive en otra ciudad y no puede desplazarse');
  }
  if (experiencia.requerida !== undefined && experiencia.anios !== undefined && experiencia.anios < experiencia.requerida) {
    advertencias.push(`Experiencia por debajo del mínimo (${experiencia.requerida} ${experiencia.requerida === 1 ? 'año' : 'años'})`);
  }

  const datosInferidos: string[] = [];
  if (p.inferido.tecnologias) datosInferidos.push('tecnologías');
  if (p.inferido.areas && r.areas.length > 0) datosInferidos.push('áreas técnicas');
  if (p.inferido.anios && r.anios !== undefined) datosInferidos.push('experiencia');

  return {
    candidatoId: candidato.id,
    puntaje,
    nivel: puntaje === null ? null : nivelDePuntaje(puntaje),
    tecnologias,
    habilidades,
    disponibilidad,
    experiencia,
    diasEspera: diasDeEspera(candidato, ahora),
    datosInferidos,
    advertencias,
    desempatePorEspera: false,
  };
}

export interface CandidatoClasificado {
  candidato: Candidato;
  match: ResultadoMatch;
}

/**
 * Ordena los candidatos del mejor al peor para la vacante: por puntaje y, a igual puntaje, por más
 * días de espera (luego por nombre, para que el orden sea siempre el mismo).
 */
export function clasificarCandidatos(vacante: Vacante, candidatos: Candidato[], ahora: Date, ciudadVacante?: string): CandidatoClasificado[] {
  const lista = candidatos.map((candidato) => ({ candidato, match: calcularMatch(vacante, candidato, ahora, ciudadVacante) }));
  lista.sort((a, b) => {
    const pa = a.match.puntaje ?? -1;
    const pb = b.match.puntaje ?? -1;
    if (pb !== pa) return pb - pa;
    if (b.match.diasEspera !== a.match.diasEspera) return b.match.diasEspera - a.match.diasEspera;
    return a.candidato.nombreCompleto.localeCompare(b.candidato.nombreCompleto, 'es');
  });
  // Va «por espera» quien quedó por delante de alguien con el mismo puntaje solo porque lleva más tiempo esperando.
  lista.forEach((item, i) => {
    const siguiente = lista[i + 1];
    item.match.desempatePorEspera = !!siguiente && siguiente.match.puntaje === item.match.puntaje && siguiente.match.diasEspera < item.match.diasEspera;
  });
  return lista;
}

/** Qué partes de la vacante permiten comparar candidatos (para avisar cuando no hay nada que comparar). */
export function resumenRequisitos(vacante: Vacante, ciudadVacante?: string): { tecnologias: boolean; habilidades: boolean; experiencia: boolean; hayPerfil: boolean; inferido: boolean } {
  const r = requisitosDeVacante(vacante, ciudadVacante);
  const tecnologias = r.requeridas.length + r.deseables.length > 0;
  const habilidades = r.areas.length > 0;
  const experiencia = r.anios !== undefined;
  return { tecnologias, habilidades, experiencia, hayPerfil: tecnologias || habilidades || experiencia, inferido: r.inferido.tecnologias || r.inferido.anios };
}
