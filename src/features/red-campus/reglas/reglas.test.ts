// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FUNCIONES_RED_CAMPUS, FUNCIONES_ESCRITURA_RED_CAMPUS, FUNCIONES_LECTURA_RED_CAMPUS, leeSoloLoSuyo, puedeEliminarRedCampus, puedeEscribirRedCampus, puedeLeerRedCampus,
  puedeReasignarRedCampus, visiblePara,
} from './permisos';
import {
  CIERRES_INACTIVOS, ESTADOS_CIERRE_RED_CAMPUS, ETAPAS_RED_CAMPUS, esRetroceso, motivoValido, MOTIVO_MINIMO_CARACTERES, requisitosOportunidad,
  REQUISITO_APROBACIONES, REQUISITO_ENVIO_PROPUESTA, REQUISITO_INTERACCION, REQUISITO_INTERACCION_FORMAL,
} from './etapas';
import { CAMPOS_CON_MOTIVO_EXIGIDO, idEventoDeCambio, idEventoDeEliminacion } from '../data/auditoriaRedCampus';
import { ESTADOS_COMPROMISO, ORIGENES_COMPROMISO } from './compromisos';
import { ESTADOS_ACTIVIDAD } from './actividades';
import { ESTADOS_VALIDACION, MONTO_MAXIMO, TIPOS_MOVIMIENTO } from './finanzas';
import { ESTADOS_PROYECTO, TIPOS_PROYECTO } from './proyectos';
import { ESTADOS_APROBATORIOS_DOCUMENTO, ESTADOS_BLOQUEADOS_DOCUMENTO, ESTADOS_DOCUMENTO_RED_CAMPUS, FUNCION_APROBADORA_POR_TIPO, TIPO_FINANCIERO, TIPOS_DOCUMENTO_RED_CAMPUS } from './documentos';

const reglasFirestore = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
const reglasStorage = readFileSync(resolve(process.cwd(), 'storage.rules'), 'utf8');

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

  it('el Líder escribe todo y el Gestor solo sus interacciones, compromisos, proyectos y actividades; ambos leen, pero el Gestor solo lo suyo', () => {
    for (const recurso of ['aliados', 'contactos', 'oportunidades', 'interacciones', 'compromisos', 'proyectos', 'actividades'] as const) {
      expect(puedeEscribirRedCampus(recurso, ['red-campus'], 'Líder')).toBe(true);
      expect(puedeEscribirRedCampus(recurso, ['red-campus'], 'Gestor de proyectos')).toBe(recurso !== 'aliados' && recurso !== 'contactos' && recurso !== 'oportunidades');
      expect(puedeLeerRedCampus(recurso, ['red-campus'], 'Gestor de proyectos')).toBe(true);
    }
    expect(leeSoloLoSuyo(['red-campus'], 'Gestor de proyectos')).toBe(true);
    expect(leeSoloLoSuyo(['red-campus'], 'Líder')).toBe(false);
  });

  it('la Dirección Académica, la Junta y quien no tiene función no leen ni escriben estas colecciones (entran en fases posteriores)', () => {
    for (const funcion of ['Dirección Académica', 'Junta Directiva', undefined, null]) {
      for (const recurso of ['aliados', 'contactos', 'oportunidades', 'interacciones', 'compromisos', 'proyectos', 'actividades', 'financiero', 'movimientos'] as const) {
        expect(puedeLeerRedCampus(recurso, ['red-campus'], funcion)).toBe(false);
        expect(puedeEscribirRedCampus(recurso, ['red-campus'], funcion)).toBe(false);
      }
      expect(puedeReasignarRedCampus(['red-campus'], funcion)).toBe(false);
      expect(puedeEliminarRedCampus(['red-campus'], funcion)).toBe(false);
    }
  });

  it('Dirección Financiera lee los proyectos y lo financiero y escribe solo lo financiero; no lee los aliados ni nada más, ni reasigna ni elimina', () => {
    for (const recurso of ['proyectos', 'financiero', 'movimientos'] as const) expect(puedeLeerRedCampus(recurso, ['red-campus'], 'Dirección Financiera'), recurso).toBe(true);
    for (const recurso of ['aliados', 'contactos', 'oportunidades', 'interacciones', 'compromisos', 'actividades'] as const) {
      expect(puedeLeerRedCampus(recurso, ['red-campus'], 'Dirección Financiera'), recurso).toBe(false);
      expect(puedeEscribirRedCampus(recurso, ['red-campus'], 'Dirección Financiera'), recurso).toBe(false);
    }
    for (const recurso of ['financiero', 'movimientos'] as const) expect(puedeEscribirRedCampus(recurso, ['red-campus'], 'Dirección Financiera'), recurso).toBe(true);
    expect(puedeEscribirRedCampus('proyectos', ['red-campus'], 'Dirección Financiera')).toBe(false);
    expect(leeSoloLoSuyo(['red-campus'], 'Dirección Financiera')).toBe(false);
    expect(puedeReasignarRedCampus(['red-campus'], 'Dirección Financiera')).toBe(false);
    expect(puedeEliminarRedCampus(['red-campus'], 'Dirección Financiera')).toBe(false);
  });

  it('lo financiero lo lee el Líder pero no lo escribe; el Gestor no lo lee; el acceso total lee y escribe todo', () => {
    for (const recurso of ['financiero', 'movimientos'] as const) {
      expect(puedeLeerRedCampus(recurso, ['red-campus'], 'Líder'), recurso).toBe(true);
      expect(puedeEscribirRedCampus(recurso, ['red-campus'], 'Líder'), recurso).toBe(false);
      expect(puedeLeerRedCampus(recurso, ['red-campus'], 'Gestor de proyectos'), recurso).toBe(false);
      expect(puedeEscribirRedCampus(recurso, ['red-campus'], 'Gestor de proyectos'), recurso).toBe(false);
      expect(puedeLeerRedCampus(recurso, ['ceo'], undefined), recurso).toBe(true);
      expect(puedeEscribirRedCampus(recurso, ['ceo'], undefined), recurso).toBe(true);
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
    const enReglas = lista('function oportunidadRedCampusValida', "get\\('estadoCierre', 'Activa'\\) in").sort();
    expect(enReglas).toEqual([...ESTADOS_CIERRE_RED_CAMPUS].sort());
  });

  it('los estados y orígenes de los compromisos en las reglas son los de las reglas puras', () => {
    expect(lista('function compromisoRedCampusValido', 'estado in').sort()).toEqual([...ESTADOS_COMPROMISO].sort());
    expect(lista('function compromisoRedCampusValido', 'origen in').sort()).toEqual([...ORIGENES_COMPROMISO].sort());
  });

  it('los estados de validación y los tipos de movimiento en las reglas son los de las reglas puras', () => {
    expect(lista('function financieroRedCampusValido', 'estadoValidacion in').sort()).toEqual([...ESTADOS_VALIDACION].sort());
    expect(lista('function movimientoRedCampusValido', 'tipo in').sort()).toEqual([...TIPOS_MOVIMIENTO].sort());
    expect(reglasFirestore).toContain(`monto <= ${MONTO_MAXIMO};`);
  });

  it('los estados de las actividades en las reglas son los de las reglas puras', () => {
    expect(lista('function actividadRedCampusValida', 'estado in').sort()).toEqual([...ESTADOS_ACTIVIDAD].sort());
  });

  it('los estados y tipos de los proyectos en las reglas son los de las reglas puras', () => {
    expect(lista('function proyectoRedCampusValido', 'estado in').sort()).toEqual([...ESTADOS_PROYECTO].sort());
    expect(lista('function proyectoRedCampusValido', 'tipo in').sort()).toEqual([...TIPOS_PROYECTO].sort());
  });

  it('quién escribe cada colección coincide con la matriz (Líder; interacciones, compromisos y proyectos, también el Gestor)', () => {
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
    expect(FUNCIONES_ESCRITURA_RED_CAMPUS.compromisos).toEqual(['Líder', 'Gestor de proyectos']);
    expect(bloque('red_campus_compromisos')).toContain("puedeEscribirRedCampusEn(['Líder'])");
    expect(bloque('red_campus_compromisos')).toContain('gestorCreaCompromiso()');
    expect(bloque('red_campus_compromisos')).toContain('gestorEditaCompromiso()');
    expect(FUNCIONES_ESCRITURA_RED_CAMPUS.proyectos).toEqual(['Líder', 'Gestor de proyectos']);
    expect(bloque('red_campus_proyectos')).toContain("puedeEscribirRedCampusEn(['Líder'])");
    expect(bloque('red_campus_proyectos')).toContain('gestorCreaProyecto()');
    expect(bloque('red_campus_proyectos')).toContain('gestorEditaProyecto()');
    expect(FUNCIONES_ESCRITURA_RED_CAMPUS.actividades).toEqual(['Líder', 'Gestor de proyectos']);
    expect(bloque('red_campus_actividades')).toContain("puedeEscribirRedCampusEn(['Líder'])");
    expect(bloque('red_campus_actividades')).toContain('gestorCreaActividad()');
    expect(bloque('red_campus_actividades')).toContain('gestorEditaActividad()');
    // Lo financiero: lo escribe solo Dirección Financiera (o el acceso total) y lo leen ella, el Líder y el acceso total; el Gestor no.
    for (const [recurso, coleccion] of [['financiero', 'red_campus_proyectos_financiero'], ['movimientos', 'red_campus_movimientos_financieros']] as const) {
      expect(FUNCIONES_ESCRITURA_RED_CAMPUS[recurso]).toEqual(['Dirección Financiera']);
      expect(FUNCIONES_LECTURA_RED_CAMPUS[recurso]).toEqual(['Líder', 'Dirección Financiera']);
      expect(bloque(coleccion)).toContain('allow read: if puedeLeerFinancieroRedCampus();');
      expect(bloque(coleccion)).toContain('puedeEscribirFinancieroRedCampus()');
      expect(bloque(coleccion)).not.toContain('Gestor');
    }
    const trozo = (nombre: string) => { const i = reglasFirestore.indexOf(`function ${nombre}()`); return reglasFirestore.slice(i, i + 300); };
    expect(trozo('puedeLeerFinancieroRedCampus')).toContain("esFuncionRedCampusEn(['Líder', 'Dirección Financiera'])");
    expect(trozo('puedeEscribirFinancieroRedCampus')).toContain("esFuncionRedCampusEn(['Dirección Financiera'])");
    // Dirección Financiera lee los proyectos (matriz: «V»); las cifras no están en el proyecto.
    expect(FUNCIONES_LECTURA_RED_CAMPUS.proyectos).toEqual(['Líder', 'Gestor de proyectos', 'Dirección Financiera']);
    expect(bloque('red_campus_proyectos')).toContain('allow read: if puedeLeerRedCampus() || puedeLeerFinancieroRedCampus();');
  });

  describe('motivo obligatorio comprobado en el servidor', () => {
    const cuerpo = (nombre: string) => {
      const m = reglasFirestore.match(new RegExp(`function ${nombre}\\([^)]*\\) \\{([\\s\\S]*?)\\n    \\}`));
      if (!m) throw new Error(`No se encontró ${nombre}() en firestore.rules`);
      return m[1];
    };
    const camposExigidos = (funcion: string, tipo: string) =>
      [...cuerpo(funcion).matchAll(new RegExp(`cambioConMotivo\\(docId, '${tipo}', '(\\w+)'`, 'g'))].map((m) => m[1]);
    const bloque = (coleccion: string) => {
      const i = reglasFirestore.indexOf(`match /${coleccion}/{docId}`);
      return reglasFirestore.slice(i, reglasFirestore.indexOf('\n    }', i));
    };

    it('el motivo mínimo de las reglas es el del CRM', () => {
      const minimos = [...reglasFirestore.matchAll(/trim\(\)\.size\(\) >= (\d+)/g)].map((m) => Number(m[1]));
      expect(minimos).toHaveLength(2);
      for (const minimo of minimos) expect(minimo).toBe(MOTIVO_MINIMO_CARACTERES);
    });

    it('los campos que exigen motivo en las reglas son los mismos que marca el CRM', () => {
      const enReglas = [
        ...camposExigidos('motivosDeOportunidad', 'Oportunidad'), ...camposExigidos('motivosDeAliado', 'Aliado'), ...camposExigidos('motivosDeCompromiso', 'Compromiso'),
        ...camposExigidos('motivosDeProyecto', 'Proyecto'), ...camposExigidos('motivosDeActividad', 'Actividad'),
        ...camposExigidos('motivosDeFinanciero', 'Financiero'), ...camposExigidos('motivosDeMovimiento', 'Movimiento'),
      ];
      expect([...new Set(enReglas)].sort()).toEqual([...CAMPOS_CON_MOTIVO_EXIGIDO].sort());
      expect(camposExigidos('motivosDeAliado', 'Aliado').sort()).toEqual(['equipo', 'responsable']);
      expect(camposExigidos('motivosDeCompromiso', 'Compromiso').sort()).toEqual(['estado', 'fechaLimite', 'responsable']);
      expect(camposExigidos('motivosDeProyecto', 'Proyecto').sort()).toEqual(['equipo', 'estado', 'responsable', 'vigenciaFin', 'vigenciaInicio']);
      expect(camposExigidos('motivosDeActividad', 'Actividad').sort()).toEqual(['estado', 'fechaFin', 'responsable']);
      expect(camposExigidos('motivosDeFinanciero', 'Financiero').sort()).toEqual(['aporteAliado', 'aporteCampuslands', 'aporteTerceros', 'estadoValidacion', 'presupuestoTotal']);
      expect(camposExigidos('motivosDeMovimiento', 'Movimiento')).toEqual(['monto']);
    });

    it('el id del evento se calcula igual en las reglas y en el CRM', () => {
      expect(cuerpo('cambioConMotivo')).toContain("docId + '__' + campo + '__' + request.resource.data.updatedAt");
      expect(cuerpo('eliminacionConMotivo')).toContain("docId + '__eliminacion'");
      expect(idEventoDeCambio('o1', 'etapa', '2026-11-10T10:00:00.000Z')).toBe('o1__etapa__2026-11-10T10:00:00.000Z');
      expect(idEventoDeEliminacion('o1')).toBe('o1__eliminacion');
    });

    it('el evento debe nacer en el mismo lote: no existía antes y existe después', () => {
      for (const funcion of ['cambioConMotivo', 'eliminacionConMotivo']) {
        expect(cuerpo(funcion)).toContain('!exists(ruta) && existsAfter(ruta)');
      }
    });

    it('actualizar aliados y oportunidades, y borrar los cuatro registros, pasan por esas comprobaciones', () => {
      expect(bloque('red_campus_aliados')).toContain("&& aliadoRedCampusValido() && motivosDeAliado(docId);");
      expect(bloque('red_campus_oportunidades')).toContain("&& oportunidadRedCampusValida() && motivosDeOportunidad(docId);");
      expect(bloque('red_campus_compromisos')).toContain('&& compromisoRedCampusValido() && motivosDeCompromiso(docId);');
      expect(bloque('red_campus_proyectos')).toContain('&& proyectoRedCampusValido() && motivosDeProyecto(docId);');
      expect(bloque('red_campus_actividades')).toContain('&& actividadRedCampusValida() && motivosDeActividad(docId);');
      expect(bloque('red_campus_proyectos_financiero')).toContain('&& motivosDeFinanciero(docId);');
      expect(bloque('red_campus_movimientos_financieros')).toContain('&& motivosDeMovimiento(docId);');
      for (const [coleccion, tipo] of [['red_campus_proyectos_financiero', 'Financiero'], ['red_campus_movimientos_financieros', 'Movimiento']]) {
        expect(bloque(coleccion), coleccion).toContain(`allow delete: if puedeEscribirFinancieroRedCampus() && eliminacionConMotivo(docId, '${tipo}');`);
      }
      for (const [coleccion, tipo] of [['red_campus_aliados', 'Aliado'], ['red_campus_contactos', 'Contacto'], ['red_campus_oportunidades', 'Oportunidad'], ['red_campus_interacciones', 'Interaccion'], ['red_campus_compromisos', 'Compromiso'], ['red_campus_proyectos', 'Proyecto'], ['red_campus_actividades', 'Actividad']]) {
        expect(bloque(coleccion), coleccion).toContain(`allow delete: if puedeEscribirRedCampusEn(['Líder']) && eliminacionConMotivo(docId, '${tipo}');`);
      }
    });
  });

  describe('documentos', () => {
    const noFinancieros = TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => t !== TIPO_FINANCIERO);
    /** Lista entre comillas de `patron([...])` en storage.rules, a partir de `ancla`. */
    const listaStorage = (ancla: string, patron: string): string[] => {
      const desde = reglasStorage.indexOf(ancla);
      expect(desde, `storage.rules no tiene «${ancla}»`).toBeGreaterThan(-1);
      const m = reglasStorage.slice(desde).match(new RegExp(`${patron}\\s*\\(?\\[([^\\]]*)\\]`));
      if (!m) throw new Error(`No hay ${patron} [...] tras «${ancla}» en storage.rules`);
      return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
    };

    it('los tipos y los estados válidos de las reglas son los de las reglas puras', () => {
      expect(lista('function documentoRedCampusValido', 'd\\.tipo in').sort()).toEqual([...TIPOS_DOCUMENTO_RED_CAMPUS].sort());
      expect(lista('function documentoRedCampusValido', 'd\\.estado in').sort()).toEqual([...ESTADOS_DOCUMENTO_RED_CAMPUS].sort());
    });

    it('los estados bloqueados y los aprobatorios de las reglas son los de las reglas puras', () => {
      expect(lista('function cambioDeEstadoDocumentoRC', 'r\\.estado in').sort()).toEqual([...ESTADOS_BLOQUEADOS_DOCUMENTO].sort());
      expect(lista('function cambioDeEstadoDocumentoRC', 'd\\.estado in').sort()).toEqual([...ESTADOS_APROBATORIOS_DOCUMENTO].sort());
      expect(listaStorage('match /red-campus/documentos', 'estado in').sort()).toEqual([...ESTADOS_BLOQUEADOS_DOCUMENTO].sort());
    });

    it('quién aprueba cada tipo en las reglas es lo que dice FUNCION_APROBADORA_POR_TIPO: presupuesto, Dirección Financiera; propuesta e informe, Dirección Académica; el resto, el Líder', () => {
      const tiposAcademicos = lista('function funcionesQueApruebanDocumentoRC', 'tipo in').sort();
      expect(TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => FUNCION_APROBADORA_POR_TIPO[t] === 'Dirección Académica').sort()).toEqual(tiposAcademicos);
      expect(reglasFirestore).toContain("tipo == 'Presupuesto' ? ['Dirección Financiera']");
      expect(reglasFirestore).toContain(": ['Líder'];");
      expect(TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => FUNCION_APROBADORA_POR_TIPO[t] === 'Dirección Financiera')).toEqual(['Presupuesto']);
      for (const t of TIPOS_DOCUMENTO_RED_CAMPUS.filter((x) => x !== 'Presupuesto' && !tiposAcademicos.includes(x))) expect(FUNCION_APROBADORA_POR_TIPO[t], t).toBe('Líder');
    });

    it('cada dirección lee en las reglas (y en Storage) los tipos que aprueba, y el Gestor, ninguno financiero', () => {
      const lee = lista('function puedeLeerDocumentoRC', "esFuncionRedCampusEn\\(\\['Dirección Académica'\\]\\) && resource\\.data\\.tipo in");
      expect(lee.sort()).toEqual(TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => FUNCION_APROBADORA_POR_TIPO[t] === 'Dirección Académica').sort());
      expect(reglasFirestore).toContain("esFuncionRedCampusEn(['Dirección Financiera']) && resource.data.tipo in ['Presupuesto']");
      expect(listaStorage('match /red-campus/documentos', "documentoRC\\(\\)\\.tipo in").sort()).toEqual([...noFinancieros].sort());
      // El Gestor lee por `visiblePara` y un presupuesto nunca la lleva: las reglas lo exigen al crearlo y al editarlo.
      expect(reglasFirestore).toContain("(d.tipo != 'Presupuesto' || d.get('visiblePara', []).size() == 0)");
    });

    it('quién redacta: el presupuesto, Dirección Financiera; el resto, el Líder y el Gestor', () => {
      expect(reglasFirestore).toMatch(/function redactaDocumentoRC\(tipo\) \{\s*return tipo == 'Presupuesto'\s*\? puedeEscribirRedCampusEn\(\['Dirección Financiera'\]\)\s*: \(puedeEscribirRedCampusEn\(\['Líder'\]\) \|\| gestorEditaDocumentoRC\(\)\);/);
      expect(TIPO_FINANCIERO).toBe('Presupuesto');
    });

    it('rechazar y reabrir exigen el evento con motivo, y eliminar también; el campo es `estado`, de los que exigen motivo', () => {
      const bloque = reglasFirestore.slice(reglasFirestore.indexOf('function cambioDeEstadoDocumentoRC'), reglasFirestore.indexOf('function edicionDeContenidoDocumentoRC'));
      expect(bloque).toContain("cambioConMotivo(docId, 'Documento', 'estado', d.estado)");
      expect(CAMPOS_CON_MOTIVO_EXIGIDO).toContain('estado');
      const i = reglasFirestore.indexOf('match /red_campus_documentos/{docId}');
      expect(reglasFirestore.slice(i, reglasFirestore.indexOf('\n    }', i))).toContain("eliminacionConMotivo(docId, 'Documento')");
    });

    it('las versiones solo se agregan: una más, la nueva primero con el número siguiente, y en la carpeta del propio documento', () => {
      const bloque = reglasFirestore.slice(reglasFirestore.indexOf('function edicionDeContenidoDocumentoRC'), reglasFirestore.indexOf('match /red_campus_documentos/{docId}'));
      expect(bloque).toContain('d.versiones.size() == r.versiones.size() + 1');
      expect(bloque).toContain('d.versiones.hasAll(r.versiones)');
      expect(bloque).toContain('d.versiones[0].version == r.versiones.size() + 1');
      expect(bloque).toContain("'^red-campus/documentos/' + docId + '/.+$'");
    });

    it('el tipo y el aliado de un documento no cambian, y quien edita no puede cambiar quién lo ve salvo el Líder', () => {
      const i = reglasFirestore.indexOf('match /red_campus_documentos/{docId}');
      const bloque = reglasFirestore.slice(i, reglasFirestore.indexOf('\n    }', i));
      expect(bloque).toContain('request.resource.data.tipo == resource.data.tipo');
      expect(bloque).toContain('request.resource.data.aliadoId == resource.data.aliadoId');
      expect(reglasFirestore).toContain("(!cambia.hasAny(['visiblePara', 'proyectoId', 'proyectoNombre']) || puedeEscribirRedCampusEn(['Líder']))");
    });

    it('Storage: sube solo quien redacta y con el documento sin bloquear; los archivos de un documento que existe no se borran', () => {
      const i = reglasStorage.indexOf('match /red-campus/documentos');
      const bloque = reglasStorage.slice(i, reglasStorage.indexOf('// Todo lo demás, denegado.'));
      expect(bloque).toContain("!(documentoRC().estado in ['Aprobado', 'Pendiente de firma', 'Firmado'])");
      expect(bloque).toContain('allow delete: if conRol(\'red-campus\') && !existeDocumentoRC()');
      expect(bloque).toContain('pesoValido()');
    });

    it('el historial acepta eventos de documentos y los escriben las direcciones que los aprueban', () => {
      const bloque = reglasFirestore.slice(reglasFirestore.indexOf('match /red_campus_historial/{docId}'));
      expect(bloque).toContain("'Financiero', 'Movimiento', 'Documento']");
      expect(bloque).toContain("esFuncionRedCampusEn(['Dirección Académica']) && request.resource.data.entidadTipo == 'Documento'");
      expect(lista('match /red_campus_historial/{docId}', 'entidadTipo in').pop()).toBe('Documento');
    });
  });

  it('el historial solo se agrega: update y delete denegados', () => {
    const i = reglasFirestore.indexOf('match /red_campus_historial/{docId}');
    expect(reglasFirestore.slice(i, reglasFirestore.indexOf('\n    }', i))).toMatch(/allow update, delete: if false;/);
  });
});
