import { describe, expect, it } from 'vitest';
import { alertasDocumentosTechLeap, alertasEntrevistasTechLeap, horaLegible } from './alertasTechLeapData';
import { Postulacion } from './postulacionesData';
import { Vacante } from './vacantesData';
import { Vinculacion } from './vinculacionesData';
import { DocumentoFormalizacion } from './documentosFormalizacionData';

const HOY = new Date(2026, 8, 24, 9, 0);

const postulacion = (over: Partial<Postulacion>): Postulacion => ({
  id: 'p1',
  candidatoId: 'c1',
  candidatoNombre: 'Ana Ruiz',
  candidatoDocumento: '123',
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
    expect(alertas[0].accion.ruta).toBe('/tech-leap/vinculaciones');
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
