// @vitest-environment node
// Vigila que las reglas de Tech Leap sigan siendo UNA sola en los tres lugares donde se aplican:
//  1) la web (importa src/features/tech-leap/reglas directamente),
//  2) las Cloud Functions (functions/reglasTechLeap.generado.js, empaquetado de lo mismo), y
//  3) firestore.rules (otro lenguaje: aquí se comparan sus listas de funciones con la matriz).
// Si alguien edita una regla en un solo lado, esta prueba falla y dice dónde.
import { readFileSync, readdirSync } from 'node:fs';
import { ESTADOS_APROBATORIOS, ESTADOS_DOCUMENTO_BLOQUEADOS, ESTADOS_DOCUMENTO_FORMALIZACION } from '../data/documentosFormalizacionData';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { empaquetar, SALIDA } from '../../../../scripts/generar-reglas-funciones.mjs';
import {
  AREA_APROBADORA_POR_TIPO, FUNCIONES_ESCRITURA_TECH_LEAP, FUNCIONES_TECH_LEAP, puedeVerDatosPersonalesCandidatoTechLeap,
  puedeVerDocumentosFormalizacionTechLeap, puedeVerSalarioVacanteTechLeap, puedeVerValoresComercialesTechLeap,
  puedeVerValoresVinculacionTechLeap, type FuncionTechLeap,
} from './permisos';
import { CAMPOS_DATOS_PERSONALES_CANDIDATO } from './candidatos';
import * as alertas from './alertas';
import {
  CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS, CAMPOS_DATOS_CANDIDATO, CAMPOS_SALARIO_VACANTE, CAMPOS_VALORES_OPORTUNIDAD,
  CAMPOS_VALORES_VINCULACION, COLECCION_CEDULAS_CANDIDATO, COLECCION_DATOS_CANDIDATO, COLECCION_SALARIO_VACANTE,
  COLECCION_VALORES_OPORTUNIDAD, COLECCION_VALORES_VINCULACION,
} from '../data/coleccionesSensibles';
import { ETAPAS_OPORTUNIDAD_ACTIVAS, DIAS_SIN_MOVIMIENTO_TECH_LEAP } from '../data/oportunidadesData';
import { ESTADOS_VACANTE_ACTIVOS } from '../data/vacantesData';
import { ESTADOS_POSTULACION_CON_AGENDA } from '../data/postulacionesData';
import { AREA_APROBADORA_POR_TIPO as AREA_APROBADORA_DATA } from '../data/documentosFormalizacionData';

const RAIZ = process.cwd();
const reglasFirestore = readFileSync(resolve(RAIZ, 'firestore.rules'), 'utf8');

/** Listas de `puedeEscribirTechLeapEn([...])` de cada operación dentro de un `match /coleccion/{docId}`. */
/** Bloque `match /coleccion/{docId} { ... }` completo. */
function bloqueDe(coleccion: string): string {
  const inicio = reglasFirestore.indexOf(`match /${coleccion}/{docId}`);
  expect(inicio, `firestore.rules no tiene match para ${coleccion}`).toBeGreaterThan(-1);
  return reglasFirestore.slice(inicio, reglasFirestore.indexOf('\n    }', inicio));
}

/** Textos entre comillas de la lista que sigue a `patron` (p. ej. `affectedKeys().hasAny([...])`) dentro de `bloque`. */
function listaTras(bloque: string, patron: string): string[] {
  const m = bloque.match(new RegExp(`${patron}\\(\\[([^\\]]*)\\]\\)`));
  if (!m) throw new Error(`No hay ${patron}([...]) en el bloque`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort();
}

/** Funciones de `esFuncionTechLeapEn([...])` dentro de un helper de firestore.rules (`function nombre() { ... }`). */
function funcionesDeHelper(nombre: string): string[] {
  const m = reglasFirestore.match(new RegExp(`function ${nombre}\\(\\) \\{([\\s\\S]*?)\\n    \\}`));
  if (!m) throw new Error(`No se encontró la función ${nombre}() en firestore.rules`);
  const lista = m[1].match(/esFuncionTechLeapEn\(\[([^\]]*)\]\)/);
  if (!lista) throw new Error(`${nombre}() no usa esFuncionTechLeapEn([...])`);
  return [...lista[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort();
}

function funcionesEnReglas(coleccion: string): Record<string, string[]> {
  const bloque = bloqueDe(coleccion);
  const resultado: Record<string, string[]> = {};
  for (const m of bloque.matchAll(/allow ([a-z, ]+): if puedeEscribirTechLeapEn\(\[([^\]]*)\]\)/g)) {
    const funciones = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort();
    m[1].split(',').map((op) => op.trim()).forEach((op) => { resultado[op] = funciones; });
  }
  return resultado;
}

const ordenar = (lista: FuncionTechLeap[]) => [...lista].sort();

describe('Reglas de Tech Leap: una sola fuente de verdad', () => {
  it('functions/reglasTechLeap.generado.js está al día con src/features/tech-leap/reglas (si falla: npm run reglas:generar)', () => {
    // En Windows, Git (core.autocrlf) puede dejar el archivo con CRLF; el contenido es el mismo, así que solo se compara el texto.
    expect(readFileSync(SALIDA, 'utf8').replace(/\r\n/g, '\n')).toBe(empaquetar());
  });

  it('las Cloud Functions no redefinen reglas por su cuenta (solo usan el archivo generado)', () => {
    const dir = resolve(RAIZ, 'functions');
    const prohibidos = [/FUNCIONES_ESCRITURA\s*=/, /function faltantes\w*\(/, /function alertas\w*\(/, /AREA_APROBADORA_POR_TIPO\s*=/, /FULL_ACCESS_ROLES\s*=/, /function puedeVerValores\w*\(/];
    readdirSync(dir).filter((f) => f.endsWith('.js') && !f.endsWith('.generado.js')).forEach((archivo) => {
      const codigo = readFileSync(resolve(dir, archivo), 'utf8');
      prohibidos.forEach((rx) => expect(rx.test(codigo), `${archivo} redefine ${rx}`).toBe(false));
    });
  });

  it('firestore.rules aplica la misma matriz de escritura por función', () => {
    const w = FUNCIONES_ESCRITURA_TECH_LEAP;
    expect(funcionesEnReglas('tech_leap_oportunidades')).toMatchObject({ create: ordenar(w.oportunidades), update: ordenar(w.oportunidades) });
    expect(funcionesEnReglas('tech_leap_vacantes')).toMatchObject({ create: ordenar(w.vacantes), update: ordenar(w.vacantes) });
    expect(funcionesEnReglas('tech_leap_candidatos')).toMatchObject({ create: ordenar(w.candidatos), update: ordenar(w.candidatos) });
    expect(funcionesEnReglas('tech_leap_postulaciones')).toMatchObject({ create: ordenar(w.postulaciones), update: ordenar(w.postulaciones), delete: ordenar(w.postulaciones) });
    expect(funcionesEnReglas('tech_leap_vinculaciones')).toMatchObject({ create: ordenar(w.vinculaciones), update: ordenar(w.vinculaciones) });
    expect(funcionesEnReglas('tech_leap_recaudos')).toMatchObject({ create: ordenar(w.facturacion), update: ordenar(w.facturacion), delete: ordenar(w.facturacion) });
    // La factura nace sola al pasar una vinculación a «Vinculado»: puede crearla quien escribe
    // vinculaciones; editarla o borrarla, solo facturación.
    expect(funcionesEnReglas('tech_leap_facturas')).toMatchObject({
      create: [...new Set([...w.facturacion, ...w.vinculaciones])].sort(),
      update: ordenar(w.facturacion),
      delete: ordenar(w.facturacion),
    });
  });

  it('firestore.rules: eliminar es solo Líderes y la aprobación de documentos usa el mismo mapa', () => {
    expect(reglasFirestore).toMatch(/function puedeEliminarTechLeap\(\) \{\s*return hasFullAccess\(\) \|\| requesterFuncionTechLeap\(\) == 'Líderes';/);
    Object.entries(AREA_APROBADORA_POR_TIPO).filter(([tipo]) => tipo !== 'Otro').forEach(([tipo, funcion]) => {
      expect(reglasFirestore, `aprobación de «${tipo}»`).toContain(`tipo == '${tipo}' ? '${funcion}'`);
    });
    expect(reglasFirestore).toContain(`: '${AREA_APROBADORA_POR_TIPO.Otro}'; // 'Otro'`);
  });

  it('las constantes de la web coinciden con las de las reglas', () => {
    expect([...ETAPAS_OPORTUNIDAD_ACTIVAS].sort()).toEqual([...alertas.ETAPAS_OPORTUNIDAD_ACTIVAS].sort());
    expect([...ESTADOS_VACANTE_ACTIVOS].sort()).toEqual([...alertas.ESTADOS_VACANTE_ACTIVOS].sort());
    expect([...ESTADOS_POSTULACION_CON_AGENDA].sort()).toEqual([...alertas.ESTADOS_POSTULACION_CON_AGENDA].sort());
    expect(DIAS_SIN_MOVIMIENTO_TECH_LEAP).toBe(alertas.DIAS_SIN_MOVIMIENTO_TECH_LEAP);
    expect(AREA_APROBADORA_DATA).toEqual(AREA_APROBADORA_POR_TIPO);
  });
});

describe('Alertas: mismo id con fechas del navegador (Date) o del servidor (Timestamp)', () => {
  const hoy = new Date(2026, 9, 20, 9);
  const instante = new Date('2026-10-01T15:00:00Z');
  const comoTimestamp = { toDate: () => new Date(instante) };
  const op = { id: 'o1', nombre: 'Op', empresaNombre: 'E', etapa: 'En gestión', responsable: 'Ana@X.com' };
  const usuarios = [{ email: 'lider@x.com', funcionTechLeap: 'Líderes' }];

  it('procesos sin movimiento', () => {
    const web = alertas.alertasSinMovimientoTechLeap([{ ...op, createdAt: instante }], [], [], usuarios, hoy);
    const servidor = alertas.alertasSinMovimientoTechLeap([{ ...op, createdAt: comoTimestamp }], [], [], usuarios, hoy);
    expect(web.map((a) => a.id)).toEqual(servidor.map((a) => a.id));
    expect(web.map((a) => a.visibilidad).sort()).toEqual(['ana@x.com', 'lider@x.com']);
  });

  it('una fecha inválida no genera alertas con «NaN días»', () => {
    expect(alertas.alertasSinMovimientoTechLeap([{ ...op, createdAt: 'no-es-fecha' }], [], [], usuarios, hoy)).toEqual([]);
  });

  it('una tarea pausada no genera alertas, ni de vencida ni de próxima; la misma tarea pendiente sí', () => {
    const tarea = (estado: string) => ({ id: 't', titulo: 'T', estado, responsable: 'ana@x.com', fechaVencimiento: '2026-09-01' });
    expect(alertas.alertasTareasTechLeap([tarea('Pausada')], hoy)).toEqual([]);
    expect(alertas.alertasTareasTechLeap([tarea('Pendiente')], hoy).length).toBe(1);
    expect(alertas.esTareaSinVencimiento('Pausada')).toBe(true);
    expect(alertas.esTareaSinVencimiento('Completada')).toBe(true);
    expect(alertas.esTareaSinVencimiento('En progreso')).toBe(false);
  });

  it('tareas sin responsable se ignoran en lugar de fallar', () => {
    expect(alertas.alertasTareasTechLeap([{ id: 't', titulo: 'T', estado: 'Pendiente', fechaVencimiento: '2026-10-01' }], hoy)).toEqual([]);
  });
});

describe('Datos sensibles de Tech Leap (G-01): reglas, constantes y permisos coinciden', () => {
  it('el principal del candidato bloquea exactamente los campos de CAMPOS_DATOS_PERSONALES_CANDIDATO', () => {
    const esperado = [...CAMPOS_DATOS_PERSONALES_CANDIDATO].sort();
    const principal = bloqueDe('tech_leap_candidatos');
    expect(listaTras(principal, 'keys\\(\\)\\.hasAny')).toEqual(esperado);
    expect(listaTras(principal, 'affectedKeys\\(\\)\\.hasAny')).toEqual(esperado);
    expect([...CAMPOS_DATOS_CANDIDATO].sort()).toEqual(esperado);
  });

  it('cada valor sensible sale del principal y su documento hermano es el único que lo escribe', () => {
    expect(listaTras(bloqueDe('tech_leap_oportunidades'), 'affectedKeys\\(\\)\\.hasAny')).toEqual([...CAMPOS_VALORES_OPORTUNIDAD].sort());
    expect(listaTras(bloqueDe('tech_leap_oportunidades_valores'), 'affectedKeys\\(\\)\\.hasAny')).toEqual([...CAMPOS_VALORES_OPORTUNIDAD].sort());
    expect(listaTras(bloqueDe('tech_leap_vacantes'), 'affectedKeys\\(\\)\\.hasAny')).toEqual([...CAMPOS_SALARIO_VACANTE].sort());
    const vinculaciones = [...CAMPOS_VALORES_VINCULACION, CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS].sort();
    expect(listaTras(bloqueDe('tech_leap_vinculaciones'), 'keys\\(\\)\\.hasAny')).toEqual(vinculaciones);
    expect(listaTras(bloqueDe('tech_leap_vinculaciones'), 'affectedKeys\\(\\)\\.hasAny')).toEqual(vinculaciones);
    expect(listaTras(bloqueDe('tech_leap_vinculaciones_valores'), 'affectedKeys\\(\\)\\.hasAny')).toEqual([...CAMPOS_VALORES_VINCULACION].sort());
  });

  it('las colecciones sensibles tienen su propio match, con el nombre de coleccionesSensibles.ts', () => {
    for (const coleccion of [
      COLECCION_VALORES_OPORTUNIDAD, COLECCION_SALARIO_VACANTE, COLECCION_VALORES_VINCULACION,
      COLECCION_DATOS_CANDIDATO, COLECCION_CEDULAS_CANDIDATO,
    ]) {
      expect(reglasFirestore).toContain(`match /${coleccion}/{docId}`);
    }
  });

  it('la postulación no escribe el documento del candidato (campo legado)', () => {
    const postulaciones = bloqueDe('tech_leap_postulaciones');
    expect(listaTras(postulaciones, 'affectedKeys\\(\\)\\.hasAny')).toEqual([CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS]);
    expect(postulaciones).toContain(`'${CAMPO_LEGADO_DOCUMENTO_EN_REFERENCIAS}' in request.resource.data`);
  });

  it('quien administra Tech Leap solo asigna funciones de FUNCIONES_TECH_LEAP (o quita la función)', () => {
    const m = reglasFirestore.match(/function funcionTechLeapAsignable\(funcion\) \{\s*return funcion == null \|\| funcion in \[([^\]]*)\];/);
    if (!m) throw new Error('No se encontró funcionTechLeapAsignable en firestore.rules');
    expect([...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort()).toEqual([...FUNCIONES_TECH_LEAP].sort());
  });

  it('cada helper de lectura sensible de las reglas da acceso a las mismas funciones que puedeVer*TechLeap', () => {
    const casos: [string, (funcion: string) => boolean][] = [
      ['puedeVerValoresComercialesRules', (f) => puedeVerValoresComercialesTechLeap([], f)],
      ['puedeVerSalarioVacanteRules', (f) => puedeVerSalarioVacanteTechLeap([], f)],
      ['puedeVerValoresVinculacionRules', (f) => puedeVerValoresVinculacionTechLeap([], f)],
      ['puedeVerDatosPersonalesCandidatoRules', (f) => puedeVerDatosPersonalesCandidatoTechLeap([], f)],
      ['puedeVerDocumentosFormalizacionRules', (f) => puedeVerDocumentosFormalizacionTechLeap([], f)],
    ];
    for (const [nombre, puede] of casos) {
      expect(FUNCIONES_TECH_LEAP.filter((f) => puede(f)).sort(), nombre).toEqual(funcionesDeHelper(nombre));
    }
  });
});

describe('Documentos de formalización (G-03): los estados bloqueados y aprobatorios coinciden con las reglas', () => {
  /** Textos entre comillas de un helper de firestore.rules (`function nombre(...) { ... }`). */
  const listaDe = (nombre: string) => {
    const cuerpo = reglasFirestore.match(new RegExp(`function ${nombre}\\([^)]*\\) \\{([\\s\\S]*?)\\n    \\}`))?.[1] ?? '';
    return [...cuerpo.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  };

  it('estadoBloqueadoDocumentoTechLeap en firestore.rules usa ESTADOS_DOCUMENTO_BLOQUEADOS', () => {
    expect(listaDe('estadoBloqueadoDocumentoTechLeap')).toEqual(ESTADOS_DOCUMENTO_BLOQUEADOS);
  });

  it('esCambioAprobatorioDocumentoTechLeap en firestore.rules usa ESTADOS_APROBATORIOS', () => {
    expect(listaDe('esCambioAprobatorioDocumentoTechLeap')).toEqual(ESTADOS_APROBATORIOS);
  });

  it('la regla de actualización solo acepta los seis estados del enum', () => {
    const lista = ESTADOS_DOCUMENTO_FORMALIZACION.map((e) => `'${e}'`).join(', ');
    expect(reglasFirestore).toContain(`request.resource.data.estado in [${lista}]`);
  });
});
