// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FUNCIONES_RED_CAMPUS, FUNCIONES_ESCRITURA_RED_CAMPUS, leeSoloLoSuyo, puedeEliminarRedCampus, puedeEscribirRedCampus, puedeLeerRedCampus,
  puedeReasignarRedCampus, visiblePara,
} from './permisos';
import {
  CIERRES_INACTIVOS, ESTADOS_CIERRE_RED_CAMPUS, ETAPAS_RED_CAMPUS, esRetroceso, motivoValido, requisitosOportunidad,
  REQUISITO_APROBACIONES, REQUISITO_ENVIO_PROPUESTA, REQUISITO_INTERACCION, REQUISITO_INTERACCION_FORMAL,
} from './etapas';

const reglasFirestore = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');

/** Lista entre comillas de `patron([...])` en el texto de `firestore.rules` que sigue a `ancla`. */
function lista(ancla: string, patron: string): string[] {
  const desde = reglasFirestore.indexOf(ancla);
  expect(desde, `firestore.rules no tiene «${ancla}»`).toBeGreaterThan(-1);
  const m = reglasFirestore.slice(desde).match(new RegExp(`${patron}\\s*\\(?\\[([^\\]]*)\\]`));
  if (!m) throw new Error(`No hay ${patron} [...] tras «${ancla}»`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

describe('permisos de Red Campus', () => {
  it('hay cinco funciones, las del levantamiento (preg. 16-17)', () => {
    expect(FUNCIONES_RED_CAMPUS).toEqual(['Líder', 'Gestor de proyectos', 'Dirección Financiera', 'Dirección Académica', 'Junta Directiva']);
  });

  it('el acceso total lee, escribe, reasigna y elimina todo, con o sin función', () => {
    for (const rol of ['dev', 'ceo', 'coordinador-operaciones']) {
      expect(puedeLeerRedCampus('aliados', [rol], undefined)).toBe(true);
      expect(puedeEscribirRedCampus('oportunidades', [rol], null)).toBe(true);
      expect(puedeReasignarRedCampus([rol], undefined)).toBe(true);
      expect(puedeEliminarRedCampus([rol], undefined)).toBe(true);
      expect(leeSoloLoSuyo([rol], 'Gestor de proyectos')).toBe(false);
    }
  });

  it('el Líder escribe todo y el Gestor solo sus interacciones; ambos leen, pero el Gestor solo lo suyo', () => {
    for (const recurso of ['aliados', 'contactos', 'oportunidades', 'interacciones'] as const) {
      expect(puedeEscribirRedCampus(recurso, ['red-campus'], 'Líder')).toBe(true);
      expect(puedeEscribirRedCampus(recurso, ['red-campus'], 'Gestor de proyectos')).toBe(recurso === 'interacciones');
      expect(puedeLeerRedCampus(recurso, ['red-campus'], 'Gestor de proyectos')).toBe(true);
    }
    expect(leeSoloLoSuyo(['red-campus'], 'Gestor de proyectos')).toBe(true);
    expect(leeSoloLoSuyo(['red-campus'], 'Líder')).toBe(false);
  });

  it('las direcciones, la Junta y quien no tiene función no leen ni escriben estas colecciones (entran en fases posteriores)', () => {
    for (const funcion of ['Dirección Financiera', 'Dirección Académica', 'Junta Directiva', undefined, null]) {
      for (const recurso of ['aliados', 'contactos', 'oportunidades', 'interacciones'] as const) {
        expect(puedeLeerRedCampus(recurso, ['red-campus'], funcion)).toBe(false);
        expect(puedeEscribirRedCampus(recurso, ['red-campus'], funcion)).toBe(false);
      }
      expect(puedeReasignarRedCampus(['red-campus'], funcion)).toBe(false);
      expect(puedeEliminarRedCampus(['red-campus'], funcion)).toBe(false);
    }
  });

  it('reasignar y eliminar: solo el Líder (el Gestor no)', () => {
    expect(puedeReasignarRedCampus(['red-campus'], 'Líder')).toBe(true);
    expect(puedeEliminarRedCampus(['red-campus'], 'Líder')).toBe(true);
    expect(puedeReasignarRedCampus(['red-campus'], 'Gestor de proyectos')).toBe(false);
    expect(puedeEliminarRedCampus(['red-campus'], 'Gestor de proyectos')).toBe(false);
  });

  it('visiblePara: responsable y equipo, en minúsculas, sin vacíos ni repetidos', () => {
    expect(visiblePara('Ana@Campuslands.com', ['luis@campuslands.com', ' ANA@campuslands.com ', ''])).toEqual(['ana@campuslands.com', 'luis@campuslands.com']);
    expect(visiblePara(undefined, undefined)).toEqual([]);
  });
});

describe('etapas y requisitos de Red Campus', () => {
  const contexto = (interacciones = 0, interaccionesFormales = 0) => ({ interacciones, interaccionesFormales });

  it('son las 12 etapas de la respuesta 20, en orden', () => {
    expect(ETAPAS_RED_CAMPUS).toHaveLength(12);
    expect(ETAPAS_RED_CAMPUS[0]).toBe('Identificado');
    expect(ETAPAS_RED_CAMPUS[8]).toBe('Formalizado');
    expect(ETAPAS_RED_CAMPUS[11]).toBe('Finalizado');
  });

  it('los cierres alternativos son estado aparte de la etapa: activa, pausada, rechazada y cancelada', () => {
    expect([...ESTADOS_CIERRE_RED_CAMPUS]).toEqual(['Activa', 'Pausada', 'Rechazada', 'Cancelada']);
    expect(CIERRES_INACTIVOS).not.toContain('Activa');
  });

  it('el motivo exige al menos 3 caracteres útiles', () => {
    expect(motivoValido('ok')).toBe(false);
    expect(motivoValido('   ')).toBe(false);
    expect(motivoValido(undefined)).toBe(false);
    expect(motivoValido('Ajuste de alcance')).toBe(true);
  });

  it('retroceder es pasar a una etapa anterior', () => {
    expect(esRetroceso('Propuesta presentada', 'Propuesta en estructuración')).toBe(true);
    expect(esRetroceso('Propuesta presentada', 'En negociación')).toBe(false);
    expect(esRetroceso('Formalizado', 'Formalizado')).toBe(false);
  });

  it('Contactado exige una interacción registrada', () => {
    expect(requisitosOportunidad({}, 'Identificado', 'Contactado', contexto(0))).toEqual([REQUISITO_INTERACCION]);
    expect(requisitosOportunidad({}, 'Identificado', 'Contactado', contexto(1))).toEqual([]);
  });

  it('Propuesta presentada exige la fecha de envío (preg. 21: «se adjunta y registra su envío»)', () => {
    expect(requisitosOportunidad({}, 'Propuesta en estructuración', 'Propuesta presentada', contexto())).toEqual([REQUISITO_ENVIO_PROPUESTA]);
    expect(requisitosOportunidad({ fechaEnvioPropuesta: '  ' }, 'Propuesta en estructuración', 'Propuesta presentada', contexto())).toEqual([REQUISITO_ENVIO_PROPUESTA]);
    expect(requisitosOportunidad({ fechaEnvioPropuesta: '2026-11-03' }, 'Propuesta en estructuración', 'Propuesta presentada', contexto())).toEqual([]);
  });

  it('En negociación exige una respuesta o interacción formal; una interacción cualquiera no basta', () => {
    expect(requisitosOportunidad({}, 'Propuesta presentada', 'En negociación', contexto(3, 0))).toEqual([REQUISITO_INTERACCION_FORMAL]);
    expect(requisitosOportunidad({}, 'Propuesta presentada', 'En negociación', contexto(3, 1))).toEqual([]);
  });

  it('Formalizado exige las aprobaciones y la documentación verificadas', () => {
    expect(requisitosOportunidad({}, 'Pendiente de aprobación', 'Formalizado', contexto())).toEqual([REQUISITO_APROBACIONES]);
    expect(requisitosOportunidad({ aprobacionesVerificadas: true }, 'Pendiente de aprobación', 'Formalizado', contexto())).toEqual([]);
  });

  it('solo se exige al ENTRAR a una etapa: retroceder o quedarse no pide requisitos', () => {
    expect(requisitosOportunidad({}, 'Formalizado', 'Propuesta presentada', contexto())).toEqual([]);
    expect(requisitosOportunidad({}, 'En negociación', 'En negociación', contexto())).toEqual([]);
  });

  it('las demás etapas no tienen requisitos todavía (el área no los definió)', () => {
    for (const etapa of ['En relacionamiento', 'Oportunidad identificada', 'Propuesta en estructuración', 'Pendiente de aprobación', 'En ejecución', 'En seguimiento', 'Finalizado'] as const) {
      expect(requisitosOportunidad({}, 'Identificado', etapa, contexto())).toEqual([]);
    }
  });
});

describe('coherencia con firestore.rules', () => {
  it('las funciones asignables de las reglas son las de la matriz', () => {
    const enReglas = lista('function funcionRedCampusAsignable', 'funcion in').sort();
    expect(enReglas).toEqual([...FUNCIONES_RED_CAMPUS].sort());
  });

  it('las etapas válidas de las reglas son las 12 de las reglas puras', () => {
    const enReglas = lista('function etapaRedCampusValida', 'etapa in').sort();
    expect(enReglas).toEqual([...ETAPAS_RED_CAMPUS].sort());
  });

  it('los estados de cierre válidos de las reglas son los de las reglas puras', () => {
    const enReglas = lista("match /red_campus_oportunidades/{docId}", "get\\('estadoCierre', 'Activa'\\) in").sort();
    expect(enReglas).toEqual([...ESTADOS_CIERRE_RED_CAMPUS].sort());
  });

  it('quién escribe cada colección coincide con la matriz (Líder; interacciones, también el Gestor a su nombre)', () => {
    const bloque = (c: string) => {
      const i = reglasFirestore.indexOf(`match /${c}/{docId}`);
      expect(i, c).toBeGreaterThan(-1);
      return reglasFirestore.slice(i, reglasFirestore.indexOf('\n    }', i));
    };
    for (const [recurso, coleccion] of [['aliados', 'red_campus_aliados'], ['contactos', 'red_campus_contactos'], ['oportunidades', 'red_campus_oportunidades']] as const) {
      expect(FUNCIONES_ESCRITURA_RED_CAMPUS[recurso]).toEqual(['Líder']);
      expect(bloque(coleccion)).toContain("puedeEscribirRedCampusEn(['Líder'])");
    }
    expect(FUNCIONES_ESCRITURA_RED_CAMPUS.interacciones).toEqual(['Líder', 'Gestor de proyectos']);
    expect(bloque('red_campus_interacciones')).toContain('gestorRegistraSuya()');
  });

  it('el historial solo se agrega: update y delete denegados', () => {
    const i = reglasFirestore.indexOf('match /red_campus_historial/{docId}');
    expect(reglasFirestore.slice(i, reglasFirestore.indexOf('\n    }', i))).toMatch(/allow update, delete: if false;/);
  });
});
