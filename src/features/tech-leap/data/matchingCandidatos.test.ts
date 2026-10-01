import { describe, expect, it } from 'vitest';
import {
  AREAS_TECNICAS, CATEGORIAS_TECNOLOGIA, JORNADAS, MODALIDADES_DISPONIBLES, MOVILIDADES, TECNOLOGIAS, normalizarTexto,
} from './matchingCatalogos';
import {
  PESOS_MATCH, VALOR_SIN_DATO, calcularMatch, clasificarCandidatos, diasDeEspera, inferirAnios, inferirTecnologias,
  nivelDePuntaje, perfilDeCandidato, requisitosDeVacante, resumenRequisitos,
} from './matchingCandidatos';
import type { Candidato } from './candidatosData';
import type { Vacante } from './vacantesData';

const AHORA = new Date('2026-10-01T12:00:00');

const candidato = (p: Partial<Candidato> = {}): Candidato => ({
  id: 'c', nombreCompleto: 'Candidato', documento: '1', experiencia: '', habilidadesTecnicas: '', disponibilidad: '', createdAt: '2026-09-01T00:00:00', ...p,
});
const vacante = (p: Partial<Vacante> = {}): Vacante => ({
  id: 'v', oportunidadId: 'o', empresaId: 'e', empresaNombre: 'Acme', titulo: 'Dev', perfilRequerido: '', modalidadTrabajo: 'Remoto',
  tipoVinculacion: 'Staffing', fechaEsperadaInicio: '', cantidadVacantes: 1, estado: 'Abierta', responsable: 'a@x.com', createdAt: '2026-09-01T00:00:00', ...p,
});

describe('catálogos', () => {
  it('los ids son únicos y no hay nombres vacíos', () => {
    const ids = TECNOLOGIAS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(TECNOLOGIAS.every((t) => t.nombre.trim() && CATEGORIAS_TECNOLOGIA.includes(t.categoria))).toBe(true);
    expect(new Set(AREAS_TECNICAS.map((a) => a.id)).size).toBe(AREAS_TECNICAS.length);
  });

  it('cubre las tecnologías más pedidas del sector', () => {
    const ids = new Set(TECNOLOGIAS.map((t) => t.id));
    ['react', 'typescript', 'python', 'java', 'nodejs', 'postgresql', 'docker', 'aws', 'kubernetes', 'power-bi', 'selenium', 'figma', 'flutter'].forEach((id) => expect(ids.has(id), id).toBe(true));
  });

  it('expone las opciones fijas de disponibilidad', () => {
    expect(MODALIDADES_DISPONIBLES).toEqual(['Presencial', 'Híbrido', 'Remoto']);
    expect(JORNADAS).toContain('Nocturna');
    expect(MOVILIDADES.map((m) => m.id)).toEqual(['solo-ciudad', 'viaja-ocasional', 'viaja-frecuente', 'reubicacion']);
  });

  it('los pesos suman 100', () => {
    expect(Object.values(PESOS_MATCH).reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe('lectura de textos libres antiguos', () => {
  it('reconoce tecnologías por nombre y alias, sin tildes ni mayúsculas', () => {
    expect(inferirTecnologias('Python + SQL + Power BI, 4+ años')).toEqual(expect.arrayContaining(['python', 'sql', 'power-bi']));
    expect(inferirTecnologias('REDES, ISO 27001, Linux, SIEM, Pentesting')).toEqual(expect.arrayContaining(['iso-27001', 'linux', 'siem-soc', 'pentesting']));
  });

  it('no confunde Java con JavaScript ni encuentra lenguajes de una letra', () => {
    expect(inferirTecnologias('JavaScript y React')).not.toContain('java');
    expect(inferirTecnologias('Java y Spring')).toEqual(expect.arrayContaining(['java', 'spring-boot']));
    expect(inferirTecnologias('Trabajo en equipo, c, r y go')).toEqual([]);
  });

  it('reconoce tecnologías con símbolos y al final de una frase', () => {
    expect(inferirTecnologias('Experiencia con C# y .NET.')).toEqual(expect.arrayContaining(['csharp', 'dotnet']));
    expect(inferirTecnologias('Sabe Node.js y APIs REST.')).toEqual(expect.arrayContaining(['nodejs', 'apis-rest']));
    expect(inferirTecnologias('Dominio de React.')).toContain('react');
  });

  it('lee los años de experiencia', () => {
    expect(inferirAnios('3 años en soporte')).toBe(3);
    expect(inferirAnios('4+ años de experiencia')).toBe(4);
    expect(inferirAnios('8 años')).toBe(5); // tope de la escala
    expect(inferirAnios('Sin experiencia')).toBe(0);
    expect(inferirAnios('Menos de 1 año')).toBe(0);
    expect(inferirAnios('Experto en cloud')).toBeUndefined();
    expect(inferirAnios('')).toBeUndefined();
  });

  it('normalizarTexto quita tildes y signos', () => {
    expect(normalizarTexto('  Análisis, de Datos! ')).toBe('analisis de datos');
  });
});

describe('perfiles normalizados', () => {
  it('usa lo registrado y solo interpreta el texto cuando no hay dato', () => {
    const registrado = perfilDeCandidato(candidato({ tecnologias: ['react'], experienciaAnios: 2, habilidadesTecnicas: 'Python', experiencia: '5 años' }));
    expect(registrado.tecnologias).toEqual(['react']);
    expect(registrado.anios).toBe(2);
    expect(registrado.inferido.tecnologias).toBe(false);

    const antiguo = perfilDeCandidato(candidato({ habilidadesTecnicas: 'Python, SQL', experiencia: '3 años en datos' }));
    expect(antiguo.tecnologias).toEqual(expect.arrayContaining(['python', 'sql']));
    expect(antiguo.anios).toBe(3);
    expect(antiguo.inferido).toMatchObject({ tecnologias: true, anios: true });
  });

  it('completa el área técnica a partir de las tecnologías', () => {
    expect(perfilDeCandidato(candidato({ tecnologias: ['react', 'docker'] })).areas).toEqual(expect.arrayContaining(['frontend', 'devops-cloud']));
  });

  it('una vacante antigua se interpreta desde su perfil en texto', () => {
    const r = requisitosDeVacante(vacante({ titulo: 'Analista de datos', perfilRequerido: 'Python + SQL + Power BI, 4+ años' }));
    expect(r.requeridas).toEqual(expect.arrayContaining(['python', 'sql', 'power-bi']));
    expect(r.anios).toBe(4);
    expect(r.inferido).toEqual({ tecnologias: true, anios: true });
  });

  it('las deseables no repiten las requeridas', () => {
    const r = requisitosDeVacante(vacante({ tecnologiasRequeridas: ['react'], tecnologiasDeseables: ['react', 'docker'] }));
    expect(r.deseables).toEqual(['docker']);
  });
});

describe('puntaje', () => {
  const vac = vacante({ tecnologiasRequeridas: ['react', 'typescript'], tecnologiasDeseables: ['docker'], areasRequeridas: ['frontend'], experienciaMinimaAnios: 2, modalidadTrabajo: 'Remoto' });
  const ideal = candidato({ tecnologias: ['react', 'typescript', 'docker'], areasTecnicas: ['frontend'], experienciaAnios: 3, modalidadesTrabajo: ['Remoto'] });

  it('un candidato que cumple todo obtiene 100 y nivel Excelente', () => {
    const m = calcularMatch(vac, ideal, AHORA);
    expect(m.puntaje).toBe(100);
    expect(m.nivel).toBe('Excelente');
    expect(m.advertencias).toEqual([]);
  });

  it('las tecnologías requeridas pesan el doble que las deseables', () => {
    const sinRequerida = calcularMatch(vac, { ...ideal, tecnologias: ['react', 'docker'] }, AHORA).tecnologias.cumplimiento!;
    const sinDeseable = calcularMatch(vac, { ...ideal, tecnologias: ['react', 'typescript'] }, AHORA).tecnologias.cumplimiento!;
    expect(sinDeseable).toBeGreaterThan(sinRequerida);
    expect(sinDeseable).toBeCloseTo(4 / 5);
    expect(sinRequerida).toBeCloseTo(3 / 5);
  });

  it('avisa qué tecnologías requeridas le faltan', () => {
    const m = calcularMatch(vac, { ...ideal, tecnologias: ['react'] }, AHORA);
    expect(m.tecnologias.faltanRequeridas).toEqual(['typescript']);
    expect(m.advertencias).toContain('Le faltan 1 tecnología requerida');
  });

  it('la experiencia baja ~⅓ por cada año que falta y no premia el exceso', () => {
    expect(calcularMatch(vac, { ...ideal, experienciaAnios: 1 }, AHORA).experiencia.cumplimiento).toBeCloseTo(0.66);
    expect(calcularMatch(vac, { ...ideal, experienciaAnios: 0 }, AHORA).experiencia.cumplimiento).toBeCloseTo(0.32);
    expect(calcularMatch(vac, { ...ideal, experienciaAnios: 5 }, AHORA).experiencia.cumplimiento).toBe(1);
  });

  it('un dato que falta cuenta poco, no cero ni todo', () => {
    const sinAnios = calcularMatch(vac, { ...ideal, experienciaAnios: undefined, experiencia: 'Varios proyectos' }, AHORA);
    expect(sinAnios.experiencia.cumplimiento).toBe(VALOR_SIN_DATO);
  });

  it('si la vacante no exige un criterio, los pesos se reparten entre los que sí', () => {
    const soloTec = vacante({ tecnologiasRequeridas: ['react'], modalidadTrabajo: 'Remoto' });
    const m = calcularMatch(soloTec, candidato({ tecnologias: ['react'], modalidadesTrabajo: ['Remoto'] }), AHORA);
    expect(m.habilidades.cumplimiento).toBeNull();
    expect(m.experiencia.cumplimiento).toBeNull();
    expect(m.puntaje).toBe(100);
  });

  it('el puntaje siempre queda entre 0 y 100', () => {
    const peor = calcularMatch(vac, candidato({ tecnologias: ['java'], areasTecnicas: ['backend'], experienciaAnios: 0, modalidadesTrabajo: ['Presencial'] }), AHORA);
    expect(peor.puntaje).toBeGreaterThanOrEqual(0);
    expect(peor.puntaje).toBeLessThanOrEqual(100);
    expect(peor.nivel).toBe('Bajo');
  });

  it('los niveles cortan en 85, 70 y 50', () => {
    expect([100, 85, 84, 70, 69, 50, 49, 0].map(nivelDePuntaje)).toEqual(['Excelente', 'Excelente', 'Alto', 'Alto', 'Medio', 'Medio', 'Bajo', 'Bajo']);
  });
});

describe('disponibilidad', () => {
  const base = { tecnologias: ['react'] };

  it('modalidad: coincidencia exacta, parcial (híbrido) y ninguna', () => {
    const hibrida = vacante({ modalidadTrabajo: 'Híbrido' });
    expect(calcularMatch(hibrida, candidato({ ...base, modalidadesTrabajo: ['Híbrido'] }), AHORA).disponibilidad.modalidad.cumplimiento).toBe(1);
    expect(calcularMatch(hibrida, candidato({ ...base, modalidadesTrabajo: ['Presencial'] }), AHORA).disponibilidad.modalidad.cumplimiento).toBeCloseTo(0.6);
    const remota = vacante({ modalidadTrabajo: 'Remoto' });
    const sinAcuerdo = calcularMatch(remota, candidato({ ...base, modalidadesTrabajo: ['Presencial'] }), AHORA);
    expect(sinAcuerdo.disponibilidad.modalidad.cumplimiento).toBe(0);
    expect(sinAcuerdo.advertencias).toContain('No acepta la modalidad remoto');
  });

  it('jornada: solo cuenta si la vacante la fija', () => {
    const nocturna = vacante({ modalidadTrabajo: 'Remoto', jornada: 'Nocturna' });
    expect(calcularMatch(nocturna, candidato({ jornadas: ['Nocturna'], modalidadesTrabajo: ['Remoto'] }), AHORA).disponibilidad.jornada?.cumplimiento).toBe(1);
    const no = calcularMatch(nocturna, candidato({ jornadas: ['Diurna'], modalidadesTrabajo: ['Remoto'] }), AHORA);
    expect(no.disponibilidad.jornada?.cumplimiento).toBe(0);
    expect(no.advertencias).toContain('No está disponible en jornada nocturna');
    expect(calcularMatch(vacante({ modalidadTrabajo: 'Remoto' }), candidato(), AHORA).disponibilidad.jornada).toBeNull();
  });

  it('ciudad: en la misma ciudad es total; en otra depende de si puede desplazarse', () => {
    const presencial = vacante({ modalidadTrabajo: 'Presencial' });
    const c = (p: Partial<Candidato>) => calcularMatch(presencial, candidato({ modalidadesTrabajo: ['Presencial'], ...p }), AHORA, '05001').disponibilidad.movilidad!;
    expect(c({ ciudad: '05001', movilidad: 'solo-ciudad' })).toMatchObject({ cumplimiento: 1, mismaCiudad: true });
    expect(c({ ciudad: '11001', movilidad: 'solo-ciudad' }).cumplimiento).toBe(0);
    expect(c({ ciudad: '11001', movilidad: 'viaja-ocasional' }).cumplimiento).toBeCloseTo(0.6);
    expect(c({ ciudad: '11001', movilidad: 'reubicacion' }).cumplimiento).toBeCloseTo(0.9);
    expect(c({}).sinDato).toBe(true);
    const bloqueado = calcularMatch(presencial, candidato({ modalidadesTrabajo: ['Presencial'], ciudad: '11001', movilidad: 'solo-ciudad' }), AHORA, '05001');
    expect(bloqueado.advertencias).toContain('Vive en otra ciudad y no puede desplazarse');
  });

  it('en una vacante remota la ciudad no importa', () => {
    expect(calcularMatch(vacante({ modalidadTrabajo: 'Remoto' }), candidato({ ciudad: '11001', movilidad: 'solo-ciudad' }), AHORA, '05001').disponibilidad.movilidad).toBeNull();
  });
});

describe('tiempo de espera y desempate', () => {
  it('cuenta días completos desde el ingreso a la etapa electiva (o desde la creación si no se registró)', () => {
    expect(diasDeEspera({ fechaIngresoEtapaElectiva: '2026-09-21', createdAt: '2026-01-01T00:00:00' }, AHORA)).toBe(10);
    expect(diasDeEspera({ createdAt: '2026-09-01T00:00:00' }, AHORA)).toBe(30);
    expect(diasDeEspera({ fechaIngresoEtapaElectiva: '2026-12-01', createdAt: '' }, AHORA)).toBe(0);
    expect(diasDeEspera({ createdAt: '' }, AHORA)).toBe(0);
  });

  const vac = vacante({ tecnologiasRequeridas: ['react'], modalidadTrabajo: 'Remoto' });
  const mismo = { tecnologias: ['react'], modalidadesTrabajo: ['Remoto' as const] };

  it('a igual puntaje va primero quien lleva más tiempo esperando', () => {
    const lista = clasificarCandidatos(vac, [
      candidato({ id: 'nuevo', nombreCompleto: 'Nuevo', ...mismo, fechaIngresoEtapaElectiva: '2026-09-28' }),
      candidato({ id: 'antiguo', nombreCompleto: 'Antiguo', ...mismo, fechaIngresoEtapaElectiva: '2026-06-01' }),
      candidato({ id: 'medio', nombreCompleto: 'Medio', ...mismo, fechaIngresoEtapaElectiva: '2026-08-15' }),
    ], AHORA);
    expect(lista.map((x) => x.candidato.id)).toEqual(['antiguo', 'medio', 'nuevo']);
    expect(lista.map((x) => x.match.desempatePorEspera)).toEqual([true, true, false]);
  });

  it('la espera NUNCA pasa por encima de un mejor puntaje', () => {
    const lista = clasificarCandidatos(vacante({ tecnologiasRequeridas: ['react', 'typescript'], modalidadTrabajo: 'Remoto' }), [
      candidato({ id: 'espera-mucho', tecnologias: ['react'], modalidadesTrabajo: ['Remoto'], fechaIngresoEtapaElectiva: '2025-01-01' }),
      candidato({ id: 'mejor', tecnologias: ['react', 'typescript'], modalidadesTrabajo: ['Remoto'], fechaIngresoEtapaElectiva: '2026-09-30' }),
    ], AHORA);
    expect(lista.map((x) => x.candidato.id)).toEqual(['mejor', 'espera-mucho']);
    expect(lista.every((x) => !x.match.desempatePorEspera)).toBe(true);
  });

  it('si también empatan en espera, ordena por nombre y el resultado es siempre el mismo', () => {
    const lista = clasificarCandidatos(vac, [
      candidato({ id: 'b', nombreCompleto: 'Beto', ...mismo, fechaIngresoEtapaElectiva: '2026-09-01' }),
      candidato({ id: 'a', nombreCompleto: 'Ana', ...mismo, fechaIngresoEtapaElectiva: '2026-09-01' }),
    ], AHORA);
    expect(lista.map((x) => x.candidato.id)).toEqual(['a', 'b']);
    expect(lista.every((x) => !x.match.desempatePorEspera)).toBe(true);
  });

  it('ordena del mejor al peor con un caso completo', () => {
    const vacanteDatos = vacante({ tecnologiasRequeridas: ['python', 'sql'], tecnologiasDeseables: ['power-bi'], experienciaMinimaAnios: 3, modalidadTrabajo: 'Híbrido' });
    const lista = clasificarCandidatos(vacanteDatos, [
      candidato({ id: 'flojo', tecnologias: ['java'], experienciaAnios: 1, modalidadesTrabajo: ['Presencial'] }),
      candidato({ id: 'bueno', tecnologias: ['python', 'sql'], experienciaAnios: 3, modalidadesTrabajo: ['Híbrido'] }),
      candidato({ id: 'perfecto', tecnologias: ['python', 'sql', 'power-bi'], experienciaAnios: 4, modalidadesTrabajo: ['Híbrido'] }),
      candidato({ id: 'medio', tecnologias: ['python'], experienciaAnios: 3, modalidadesTrabajo: ['Remoto'] }),
    ], AHORA);
    expect(lista.map((x) => x.candidato.id)).toEqual(['perfecto', 'bueno', 'medio', 'flojo']);
    const puntajes = lista.map((x) => x.match.puntaje!);
    expect([...puntajes].sort((a, b) => b - a)).toEqual(puntajes);
  });
});

describe('resumen de requisitos', () => {
  it('avisa cuando la vacante no tiene nada con qué comparar', () => {
    expect(resumenRequisitos(vacante()).hayPerfil).toBe(false);
    const r = resumenRequisitos(vacante({ tecnologiasRequeridas: ['react'], experienciaMinimaAnios: 2 }));
    expect(r).toMatchObject({ hayPerfil: true, tecnologias: true, experiencia: true, habilidades: false, inferido: false });
  });

  it('marca como interpretado lo que sale del texto libre', () => {
    expect(resumenRequisitos(vacante({ perfilRequerido: 'Python y SQL, 3 años' })).inferido).toBe(true);
  });
});
