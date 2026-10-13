import { describe, expect, it } from 'vitest';
import {
  nombreArchivo, tablaPostulaciones, tablaActividades, tablaCandidatos, tablaEmpresas, tablaFacturacion, tablaOportunidades, tablaVacantes, tablaVinculaciones,
} from './exportacionesTechLeap';
import type { OportunidadTechLeap } from './oportunidadesData';
import type { Vacante } from './vacantesData';
import type { Postulacion } from './postulacionesData';
import type { Vinculacion } from './vinculacionesData';
import type { Candidato } from './candidatosData';
import type { ActividadTechLeap } from './actividadesData';
import type { FacturaTechLeap } from './facturasTechLeapData';
import type { RecaudoTechLeap } from './recaudosTechLeapData';
import type { Empresa } from '@/types';

describe('valores solo con permiso', () => {
  const op = { nombre: 'Portal', empresaNombre: 'Acme', valorEstimado: 5_000_000, etapa: 'Ganada', createdAt: '2026-09-01' } as OportunidadTechLeap;
  const vac = { titulo: 'Dev', empresaNombre: 'Acme', salarioPresupuesto: 4_000_000, createdAt: '2026-09-01' } as Vacante;
  const vinc = { candidatoNombre: 'Ana', valorAcordado: 3_000_000, createdAt: '2026-09-01' } as Vinculacion;

  it.each([
    ['oportunidades', (v: boolean) => tablaOportunidades([op], v), 'Valor (COP)', 5_000_000],
    ['vacantes', (v: boolean) => tablaVacantes([vac], v), 'Salario / presupuesto (COP)', 4_000_000],
    ['vinculaciones', (v: boolean) => tablaVinculaciones([vinc], v), 'Valor Acordado (COP)', 3_000_000],
  ])('%s: la columna de dinero existe solo si se permite', (_n, armar, columna, valor) => {
    const con = armar(true);
    const sin = armar(false);
    expect(con.encabezados).toContain(columna);
    expect(con.filas[0]).toContain(valor);
    expect(sin.encabezados).not.toContain(columna);
    expect(sin.filas[0]).not.toContain(valor);
    // Toda fila tiene una celda por encabezado, con o sin la columna.
    expect(con.filas[0]).toHaveLength(con.encabezados.length);
    expect(sin.filas[0]).toHaveLength(sin.encabezados.length);
  });
});

describe('condiciones de vinculación solo con permiso', () => {
  const vinc = {
    candidatoNombre: 'Ana', empresaNombre: 'Acme', vacanteTitulo: 'Dev', modalidad: 'Staffing', estado: 'Vinculado',
    valorAcordado: 3_000_000, periodicidadFacturacion: 'Mensual', fechaInicioFacturacion: '2026-10-01', fechaFin: '2027-10-01', createdAt: '2026-09-01',
  } as Vinculacion;

  it('sin permiso no sale periodicidad ni fecha de inicio de facturación, y nunca el documento', () => {
    const sin = tablaVinculaciones([vinc], false);
    expect(sin.encabezados).not.toContain('Periodicidad de facturación');
    expect(sin.encabezados).not.toContain('Fecha Inicio Facturación');
    expect(sin.encabezados).not.toContain('Documento');
    expect(sin.filas[0]).not.toContain('Mensual');
    expect(sin.filas[0]).not.toContain('2026-10-01');
    expect(sin.filas[0]).toHaveLength(sin.encabezados.length);
  });

  it('con permiso salen las tres condiciones económicas, sin documento', () => {
    const con = tablaVinculaciones([vinc], true);
    expect(con.encabezados).toEqual(expect.arrayContaining(['Valor Acordado (COP)', 'Periodicidad de facturación', 'Fecha Inicio Facturación']));
    expect(con.encabezados).not.toContain('Documento');
    expect(con.filas[0]).toEqual(expect.arrayContaining([3_000_000, 'Mensual', '2026-10-01']));
    expect(con.filas[0]).toHaveLength(con.encabezados.length);
  });
});

describe('datos personales de candidatos solo con permiso', () => {
  const c = {
    id: 'c1', nombreCompleto: 'Ana', documento: '1020304050', email: 'ana@ejemplo.com', telefono: '3001112233',
    habilidadesTecnicas: 'React', experiencia: '2 años', disponibilidad: 'Inmediata', resultadosEvaluacion: 'Aprobó la prueba',
    observaciones: 'Muy buena entrevista', createdAt: '2026-09-01',
  } as Candidato;

  it('sin permiso no sale ningún dato personal ni su columna', () => {
    const sin = tablaCandidatos([c], new Map(), false);
    for (const columna of ['Documento', 'Correo', 'Teléfono', 'Resultados de evaluación', 'Observaciones']) {
      expect(sin.encabezados).not.toContain(columna);
    }
    expect(sin.encabezados).toContain('Nombre');
    expect(JSON.stringify(sin)).not.toContain('1020304050');
    expect(JSON.stringify(sin)).not.toContain('ana@ejemplo.com');
    expect(JSON.stringify(sin)).not.toContain('3001112233');
    expect(JSON.stringify(sin)).not.toContain('Aprobó la prueba');
    expect(JSON.stringify(sin)).not.toContain('Muy buena entrevista');
    expect(sin.filas[0]).toHaveLength(sin.encabezados.length);
  });

  it('con permiso sale cada dato personal en su columna', () => {
    const con = tablaCandidatos([c], new Map(), true);
    expect(con.filas[0]).toEqual(expect.arrayContaining(['1020304050', 'ana@ejemplo.com', '3001112233', 'Aprobó la prueba', 'Muy buena entrevista']));
    expect(con.filas[0]).toHaveLength(con.encabezados.length);
  });
});

describe('otras tablas', () => {
  it('candidatos: incluye las postulaciones resumidas', () => {
    const c = { id: 'c1', nombreCompleto: 'Ana', documento: '1', habilidadesTecnicas: 'React', experiencia: '', disponibilidad: 'Inmediata', createdAt: '2026-09-01' } as Candidato;
    const t = tablaCandidatos([c], new Map([['c1', 'Dev · Acme (En entrevista)']]), true);
    expect(t.filas[0]).toContain('Dev · Acme (En entrevista)');
    expect(t.filas[0]).toHaveLength(t.encabezados.length);
  });

  it('empresas: cuenta oportunidades y vinculaciones y usa CO por defecto', () => {
    const t = tablaEmpresas([{ empresa: { nombre: 'Acme', razonSocial: 'Acme SAS', nit: '9', sector: 'TI' } as Empresa, ciudadNombre: 'Bogotá', oportunidades: 2, vinculaciones: 1, estadoTechLeap: 'Cliente activo' }]);
    expect(t.filas[0]).toEqual(['Acme', 'Acme SAS', '9', 'TI', 'Bogotá', 'CO', 'Cliente activo', 2, 1]);
  });

  it('actividades: más recientes primero y con el nombre de la persona', () => {
    const a = (id: string, dia: number) => ({ id, entidadTipo: 'Oportunidad', entidadNombre: 'Portal', canal: 'Llamada', comentario: id, responsable: 'a@x.com', createdAt: new Date(2026, 8, dia) }) as ActividadTechLeap;
    const t = tablaActividades([a('vieja', 1), a('nueva', 20)], () => 'Ana');
    expect(t.filas.map((f) => f[4])).toEqual(['nueva', 'vieja']);
    expect(t.filas[0][5]).toBe('Ana');
  });

  it('facturación: saldo = valor − recaudado, y 0 si ya está pagada', () => {
    const f = (id: string, estado: string) => ({ id, empresaNombre: 'Acme', candidatoNombre: 'Ana', vacanteTitulo: 'Dev', estado, valor: 1_000_000, periodicidad: 'Mensual', fechaInicio: '2026-09-01' }) as FacturaTechLeap;
    const t = tablaFacturacion([f('f1', 'Facturado'), f('f2', 'Pagado')], [{ facturaId: 'f1', valor: 400_000 } as RecaudoTechLeap, { facturaId: 'f2', valor: 1_000_000 } as RecaudoTechLeap]);
    expect(t.filas[0].slice(5, 8)).toEqual([1_000_000, 400_000, 600_000]);
    expect(t.filas[1].slice(5, 8)).toEqual([1_000_000, 1_000_000, 0]);
  });
});

describe('procesos de selección', () => {
  it('una fila por postulación, con la entrevista y la última novedad, y sin documento', () => {
    const p = {
      candidatoNombre: 'Ana', candidatoDocumento: '1020304050', vacanteTitulo: 'Dev', empresaNombre: 'Acme', estado: 'En entrevista', fechaPostulacion: '2026-09-01T10:00:00.000Z',
      fechaEntrevista: '2026-09-30', horaEntrevista: '14:30', historialEstados: [{ id: 'e', estado: 'En entrevista', fecha: '2026-09-20T10:00:00.000Z', responsable: 'x', motivo: 'Pasó la validación' }],
    } as unknown as Postulacion;
    const t = tablaPostulaciones([p]);
    expect(t.encabezados).not.toContain('Documento');
    expect(JSON.stringify(t)).not.toContain('1020304050');
    expect(t.filas[0]).toHaveLength(t.encabezados.length);
    expect(t.filas[0][5]).toBe('2026-09-30 14:30');
    expect(String(t.filas[0][6])).toContain('Pasó la validación');
  });
});

describe('nombreArchivo', () => {
  it('lleva la fecha y la extensión del formato', () => {
    expect(nombreArchivo('vacantes_tech_leap', 'xlsx', new Date('2026-09-29T12:00:00Z'))).toBe('vacantes_tech_leap_2026-09-29.xlsx');
  });
});
