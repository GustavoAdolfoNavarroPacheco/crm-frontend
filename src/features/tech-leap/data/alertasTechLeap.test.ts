import { describe, expect, it } from 'vitest';
import {
  alertasEscalamientoTareasTechLeap, DIAS_ESCALAMIENTO_TAREA_VENCIDA, alertasDocumentosTechLeap, alertasEntrevistasTechLeap, alertasSinMovimientoTechLeap, alertasFacturasTechLeap,
  alertasFinVinculacionTechLeap, alertasInicioVinculacionTechLeap, horaLegible,
} from './alertasTechLeapData';
import { OportunidadTechLeap } from './oportunidadesData';
import { FacturaTechLeap } from './facturasTechLeapData';
import { Postulacion } from './postulacionesData';
import { Vacante } from './vacantesData';
import { Vinculacion } from './vinculacionesData';
import { DocumentoFormalizacion } from './documentosFormalizacionData';

const HOY = new Date(2026, 8, 24, 9, 0);

const postulacion = (over: Partial<Postulacion>): Postulacion => ({
  id: 'p1',
  candidatoId: 'c1',
  candidatoNombre: 'Ana Ruiz',
  vacanteId: 'v1',
  vacanteTitulo: 'Desarrolladora React',
  empresaNombre: 'Acme',
  estado: 'En entrevista',
  fechaPostulacion: '2026-09-01T00:00:00.000Z',
  historialEstados: [],
  createdAt: '2026-09-01T00:00:00.000Z',
  ...over,
});

const vacantes = [{ id: 'v1', responsable: 'Karolain@Campuslands.com' }] as Vacante[];

describe('alertasEntrevistasTechLeap', () => {
  it('avisa la entrevista de mañana al responsable de la vacante, con la hora', () => {
    const [alerta, ...resto] = alertasEntrevistasTechLeap([postulacion({ fechaEntrevista: '2026-09-25', horaEntrevista: '14:30' })], vacantes, HOY);
    expect(resto).toHaveLength(0);
    expect(alerta.id).toBe('tl_entrevista_p1_2026-09-25_entrevista');
    expect(alerta.visibilidad).toBe('karolain@campuslands.com');
    expect(alerta.mensaje).toBe('Entrevista mañana a las 2:30 p. m.: Ana Ruiz · "Desarrolladora React" (Acme)');
  });

  it('distingue la prueba técnica de hoy', () => {
    const [alerta] = alertasEntrevistasTechLeap([postulacion({ estado: 'En prueba técnica', fechaEntrevista: '2026-09-24' })], vacantes, HOY);
    expect(alerta.id).toBe('tl_entrevista_p1_2026-09-24_prueba');
    expect(alerta.mensaje.startsWith('Prueba técnica hoy:')).toBe(true);
  });

  it('no avisa entrevistas pasadas, lejanas, sin fecha o de postulaciones en otro estado', () => {
    const alertas = alertasEntrevistasTechLeap(
      [
        postulacion({ id: 'a', fechaEntrevista: '2026-09-23' }),
        postulacion({ id: 'b', fechaEntrevista: '2026-09-27' }),
        postulacion({ id: 'c' }),
        postulacion({ id: 'd', estado: 'Seleccionado', fechaEntrevista: '2026-09-24' }),
      ],
      vacantes,
      HOY,
    );
    expect(alertas).toHaveLength(0);
  });

  it('sin responsable conocido la ve todo el equipo', () => {
    const [alerta] = alertasEntrevistasTechLeap([postulacion({ vacanteId: 'otra', fechaEntrevista: '2026-09-24' })], vacantes, HOY);
    expect(alerta.visibilidad).toBe('todos');
  });
});

const documento = (over: Partial<DocumentoFormalizacion>): DocumentoFormalizacion => ({
  id: 'd1',
  entidadTipo: 'Vinculacion',
  entidadId: 'vin1',
  entidadNombre: 'Ana Ruiz · Acme',
  tipo: 'Contrato',
  nombre: 'Contrato Staffing',
  estado: 'En revisión',
  versiones: [],
  createdAt: new Date(2026, 8, 1),
  ...over,
});

const aprobadores = [
  { email: 'Juridica@Campuslands.com', funcionTechLeap: 'Administrativa/Jurídica' as const },
  { email: 'comercial@campuslands.com', funcionTechLeap: 'Comercial' as const },
];

describe('alertasDocumentosTechLeap', () => {
  it('un documento en revisión avisa solo a quien tiene la función que lo aprueba', () => {
    const alertas = alertasDocumentosTechLeap([documento({ versiones: [{}, {}] as DocumentoFormalizacion['versiones'] })], [], aprobadores, HOY);
    expect(alertas).toHaveLength(1);
    expect(alertas[0].id).toBe('tl_doc_revision_d1_v2_juridica@campuslands.com');
    expect(alertas[0].visibilidad).toBe('juridica@campuslands.com');
    expect(alertas[0].mensaje).toBe('Documento por aprobar (Administrativa/Jurídica): Contrato "Contrato Staffing" — Vinculación · Ana Ruiz · Acme');
    expect(alertas[0].accion?.ruta).toBe('/tech-leap/vinculaciones');
  });

  it('si nadie tiene la función aprobadora, avisa a todos', () => {
    const [alerta] = alertasDocumentosTechLeap([documento({ tipo: 'Otro' })], [], aprobadores, HOY);
    expect(alerta.visibilidad).toBe('todos');
  });

  it('pendiente de firma: avisa desde el día 3', () => {
    const firma = (updatedAt: string) => documento({ estado: 'Pendiente de firma', updatedAt });
    expect(alertasDocumentosTechLeap([firma('2026-09-22T15:00:00.000Z')], [], aprobadores, HOY)).toHaveLength(0);
    const [alerta] = alertasDocumentosTechLeap([firma('2026-09-21T15:00:00.000Z')], [], aprobadores, HOY);
    expect(alerta.id).toBe('tl_doc_firma_d1_2026-09-21T150000000Z');
    expect(alerta.mensaje).toContain('lleva 3 días pendiente de firma');
  });

  it('vinculación esperando documentos o contrato por 3+ días', () => {
    const vinculacion = (estado: Vinculacion['estado'], fecha: string) =>
      ({
        id: `vin_${estado}`,
        candidatoNombre: 'Ana Ruiz',
        empresaNombre: 'Acme',
        estado,
        createdAt: '2026-09-01T00:00:00.000Z',
        historialEstados: [{ id: 'evt_1', estado, fecha, responsable: 'x' }],
      }) as Vinculacion;
    const alertas = alertasDocumentosTechLeap(
      [],
      [
        vinculacion('Pendiente de documentos', '2026-09-20T12:00:00.000Z'),
        vinculacion('Pendiente de acuerdo o contrato', '2026-09-23T12:00:00.000Z'),
        vinculacion('Vinculado', '2026-09-01T12:00:00.000Z'),
      ],
      aprobadores,
      HOY,
    );
    expect(alertas).toHaveLength(1);
    expect(alertas[0].id).toBe('tl_vinc_docs_vin_Pendiente de documentos_evt_1');
    expect(alertas[0].mensaje).toBe('La vinculación de Ana Ruiz con Acme lleva 4 días esperando documentos');
  });
});

describe('horaLegible', () => {
  it('formatea en 12 horas', () => {
    expect(horaLegible('08:05')).toBe('8:05 a. m.');
    expect(horaLegible('12:00')).toBe('12:00 p. m.');
    expect(horaLegible('00:30')).toBe('12:30 a. m.');
  });
});

const usuarios = [
  { email: 'Lider@Campuslands.com', funcionTechLeap: 'Líderes' as const },
  { email: 'fin@campuslands.com', funcionTechLeap: 'Financiera' as const },
  { email: 'jur@campuslands.com', funcionTechLeap: 'Administrativa/Jurídica' as const },
];

const oportunidad = (over: Partial<OportunidadTechLeap>): OportunidadTechLeap => ({
  id: 'o1', nombre: 'Portal', empresaNombre: 'Acme', responsable: 'Comercial@campuslands.com', etapa: 'En gestión',
  createdAt: '2026-09-01T10:00:00.000Z', updatedAt: '2026-09-10T10:00:00.000Z', ...over,
} as OportunidadTechLeap);

describe('alertasSinMovimientoTechLeap', () => {
  it('avisa al responsable Y a los líderes, un aviso por persona, sin repetirla si es ambos', () => {
    const alertas = alertasSinMovimientoTechLeap([oportunidad({})], [], [], usuarios, HOY);
    expect(alertas.map((a) => a.visibilidad).sort()).toEqual(['comercial@campuslands.com', 'lider@campuslands.com']);
    expect(new Set(alertas.map((a) => a.id)).size).toBe(2);
    const lider = alertasSinMovimientoTechLeap([oportunidad({ responsable: 'lider@campuslands.com' })], [], [], usuarios, HOY);
    expect(lider).toHaveLength(1);
  });

  it('no avisa antes de 7 días ni en etapas cerradas', () => {
    expect(alertasSinMovimientoTechLeap([oportunidad({ updatedAt: '2026-09-22T10:00:00.000Z' })], [], [], usuarios, HOY)).toHaveLength(0);
    expect(alertasSinMovimientoTechLeap([oportunidad({ etapa: 'Ganada' })], [], [], usuarios, HOY)).toHaveLength(0);
  });

  it('empresa que no responde: candidato presentado sin cambios, al responsable de la vacante y líderes', () => {
    const alertas = alertasSinMovimientoTechLeap([], vacantes, [postulacion({ estado: 'Presentado a empresa', updatedAt: '2026-09-10T10:00:00.000Z' })], usuarios, HOY);
    expect(alertas.map((a) => a.visibilidad).sort()).toEqual(['karolain@campuslands.com', 'lider@campuslands.com']);
    expect(alertas[0].mensaje).toContain('sin responder');
  });

  it('cae en "todos" si no hay responsable ni líderes', () => {
    const alertas = alertasSinMovimientoTechLeap([oportunidad({ responsable: '' })], [], [], [], HOY);
    expect(alertas.map((a) => a.visibilidad)).toEqual(['todos']);
  });
});

const factura = (over: Partial<FacturaTechLeap>): FacturaTechLeap => ({
  id: 'f1', vinculacionId: 'vc1', empresaNombre: 'Acme', candidatoNombre: 'Ana Ruiz', estado: 'Facturado', fechaVencimiento: '2026-09-26', ...over,
} as FacturaTechLeap);
const vinculacionBase = { id: 'vc1', oportunidadId: 'o1', candidatoNombre: 'Ana Ruiz', empresaNombre: 'Acme', estado: 'Vinculado' } as Vinculacion;

describe('alertasFacturasTechLeap', () => {
  it('avisa a Financiera y al responsable Comercial cuando vence en 3 días o menos', () => {
    const alertas = alertasFacturasTechLeap([factura({})], [vinculacionBase], [oportunidad({})], usuarios, HOY);
    expect(alertas.map((a) => a.visibilidad).sort()).toEqual(['comercial@campuslands.com', 'fin@campuslands.com']);
    expect(alertas[0].mensaje).toContain('vence en 2 días');
  });

  it('avisa una vez cuando ya venció, y no avisa si está pagada, sin fecha o lejos', () => {
    const vencida = alertasFacturasTechLeap([factura({ fechaVencimiento: '2026-09-20' })], [vinculacionBase], [oportunidad({})], usuarios, HOY);
    expect(vencida[0].id).toContain('tl_factura_vencida_');
    expect(vencida[0].mensaje).toContain('vencida');
    expect(alertasFacturasTechLeap([factura({ estado: 'Pagado' })], [vinculacionBase], [], usuarios, HOY)).toHaveLength(0);
    expect(alertasFacturasTechLeap([factura({ fechaVencimiento: undefined })], [vinculacionBase], [], usuarios, HOY)).toHaveLength(0);
    expect(alertasFacturasTechLeap([factura({ fechaVencimiento: '2026-10-30' })], [vinculacionBase], [], usuarios, HOY)).toHaveLength(0);
  });
});

describe('alertasFinVinculacionTechLeap', () => {
  it('avisa a Comercial, líderes y Jurídica cuando termina en 5 días o menos', () => {
    const alertas = alertasFinVinculacionTechLeap([{ ...vinculacionBase, fechaFin: '2026-09-28' }], [oportunidad({})], usuarios, HOY);
    expect(alertas.map((a) => a.visibilidad).sort()).toEqual(['comercial@campuslands.com', 'jur@campuslands.com', 'lider@campuslands.com']);
    expect(alertas[0].mensaje).toContain('termina en 4 días');
  });

  it('solo para vinculaciones en curso y con fecha cercana', () => {
    expect(alertasFinVinculacionTechLeap([{ ...vinculacionBase, fechaFin: '2026-09-28', estado: 'Finalizado' }], [], usuarios, HOY)).toHaveLength(0);
    expect(alertasFinVinculacionTechLeap([{ ...vinculacionBase, fechaFin: '2026-12-31' }], [], usuarios, HOY)).toHaveLength(0);
    expect(alertasFinVinculacionTechLeap([{ ...vinculacionBase, fechaFin: '2026-09-20' }], [], usuarios, HOY)).toHaveLength(0);
  });
});

describe('alertasInicioVinculacionTechLeap', () => {
  const conInicio = (fechaInicioFacturacion: string) => ({ ...vinculacionBase, fechaInicioFacturacion }) as Vinculacion;

  it('avisa a todo el equipo cuando falta poco, sin revelar la fecha de inicio ni en el mensaje ni en el id', () => {
    const [alerta] = alertasInicioVinculacionTechLeap([conInicio('2026-09-28')], HOY);
    expect(alerta.visibilidad).toBe('todos');
    expect(alerta.mensaje).toBe('Inicia en 4 días la vinculación de Ana Ruiz con Acme');
    expect(alerta.id).toBe('tl_vinc_inicio_vc1');
    expect(alerta.id).not.toContain('2026-09-28');
  });

  it('dispara por días: fuera de los 5 días o ya iniciada no avisa', () => {
    expect(alertasInicioVinculacionTechLeap([conInicio('2026-10-30')], HOY)).toHaveLength(0);
    expect(alertasInicioVinculacionTechLeap([conInicio('2026-09-20')], HOY)).toHaveLength(0);
    expect(alertasInicioVinculacionTechLeap([vinculacionBase as Vinculacion], HOY)).toHaveLength(0);
  });

  it('el id es estable y no cambia con la fecha: se avisa una sola vez por vinculación', () => {
    const [primero] = alertasInicioVinculacionTechLeap([conInicio('2026-09-28')], HOY);
    const [repetido] = alertasInicioVinculacionTechLeap([conInicio('2026-09-28')], HOY);
    const [movido] = alertasInicioVinculacionTechLeap([conInicio('2026-09-29')], HOY);
    expect(repetido.id).toBe(primero.id);
    expect(movido.id).toBe(primero.id);
  });
});

describe('ids de alertas sin fechas (son visibles a todos)', () => {
  it('el aviso de fin de vinculación no lleva la fecha de fin en el id', () => {
    const alertas = alertasFinVinculacionTechLeap([{ ...vinculacionBase, fechaFin: '2026-09-28' }], [oportunidad({})], usuarios, HOY);
    expect(alertas.length).toBeGreaterThan(0);
    alertas.forEach((a) => {
      expect(a.id.startsWith('tl_vinc_fin_vc1_')).toBe(true);
      expect(a.id).not.toContain('2026-09-28');
    });
  });

  it('el aviso de factura no lleva la fecha de vencimiento en el id, ni vencida ni próxima', () => {
    const proxima = alertasFacturasTechLeap([factura({ fechaVencimiento: '2026-09-26' })], [vinculacionBase], [oportunidad({})], usuarios, HOY);
    const vencida = alertasFacturasTechLeap([factura({ fechaVencimiento: '2026-09-20' })], [vinculacionBase], [oportunidad({})], usuarios, HOY);
    expect(proxima[0].id.startsWith('tl_factura_proxima_f1_')).toBe(true);
    expect(vencida[0].id.startsWith('tl_factura_vencida_f1_')).toBe(true);
    [...proxima, ...vencida].forEach((a) => {
      expect(a.id).not.toContain('2026-09-26');
      expect(a.id).not.toContain('2026-09-20');
    });
  });
});

describe('alertasEscalamientoTareasTechLeap (G-11)', () => {
  const tarea = (vence: string, over: Record<string, unknown> = {}) => ({
    id: 't1', titulo: 'Llamar a Acme', estado: 'Pendiente', responsable: 'Comercial@campuslands.com', fechaVencimiento: vence,
    entidadTipo: 'Oportunidad', entidadNombre: 'Portal', ...over,
  });

  it('el umbral inicial es de 3 días', () => {
    expect(DIAS_ESCALAMIENTO_TAREA_VENCIDA).toBe(3);
  });

  it('una tarea vencida hace MÁS de 3 días avisa a los Líderes, con la tarea, el origen y el responsable', () => {
    const alertas = alertasEscalamientoTareasTechLeap([tarea('2026-09-20')], usuarios, HOY);
    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toMatchObject({ tipo: 'tech_leap_tarea_escalada', visibilidad: 'lider@campuslands.com' });
    expect(alertas[0].mensaje).toContain('vencida hace 4 días');
    expect(alertas[0].mensaje).toContain('Llamar a Acme (Oportunidad · Portal)');
    expect(alertas[0].mensaje).toContain('Responsable: Comercial@campuslands.com');
  });

  it('con exactamente 3 días de vencida o menos, todavía no escala', () => {
    expect(alertasEscalamientoTareasTechLeap([tarea('2026-09-21')], usuarios, HOY)).toEqual([]);
    expect(alertasEscalamientoTareasTechLeap([tarea('2026-09-23')], usuarios, HOY)).toEqual([]);
    expect(alertasEscalamientoTareasTechLeap([tarea('2026-10-01')], usuarios, HOY)).toEqual([]);
  });

  it('el id es determinista por tarea y por Líder, y no lleva fecha: pasan los días y no se repite', () => {
    const hoy = alertasEscalamientoTareasTechLeap([tarea('2026-09-20')], usuarios, HOY);
    const manana = alertasEscalamientoTareasTechLeap([tarea('2026-09-20')], usuarios, new Date(2026, 8, 25, 9, 0));
    expect(hoy[0].id).toBe(manana[0].id);
    expect(hoy[0].id).not.toMatch(/2026|\d{4}-\d{2}/);
  });

  it('un aviso por cada Líder (cada uno lo ve solo para sí)', () => {
    const dos = [...usuarios, { email: 'otro.lider@campuslands.com', funcionTechLeap: 'Líderes' as const }];
    const alertas = alertasEscalamientoTareasTechLeap([tarea('2026-09-20')], dos, HOY);
    expect(alertas.map((a) => a.visibilidad).sort()).toEqual(['lider@campuslands.com', 'otro.lider@campuslands.com']);
    expect(new Set(alertas.map((a) => a.id)).size).toBe(2);
  });

  it('si el responsable es Líder, no recibe un segundo aviso de su propia tarea', () => {
    expect(alertasEscalamientoTareasTechLeap([tarea('2026-09-20', { responsable: 'LIDER@campuslands.com' })], usuarios, HOY)).toEqual([]);
  });

  it('una tarea pausada no escala aunque lleve semanas vencida', () => {
    expect(alertasEscalamientoTareasTechLeap([tarea('2026-09-01', { estado: 'Pausada' })], usuarios, HOY)).toEqual([]);
  });

  it('una tarea completada, sin fecha o sin responsable no escala', () => {
    expect(alertasEscalamientoTareasTechLeap([tarea('2026-09-20', { estado: 'Completada' })], usuarios, HOY)).toEqual([]);
    expect(alertasEscalamientoTareasTechLeap([tarea('2026-09-20', { fechaVencimiento: undefined })], usuarios, HOY)).toEqual([]);
    expect(alertasEscalamientoTareasTechLeap([tarea('2026-09-20', { responsable: undefined })], usuarios, HOY)).toEqual([]);
  });

  it('sin Líderes registrados no se avisa a todo el equipo: no hay a quién escalar', () => {
    expect(alertasEscalamientoTareasTechLeap([tarea('2026-09-20')], [{ email: 'fin@campuslands.com', funcionTechLeap: 'Financiera' as const }], HOY)).toEqual([]);
  });
});
