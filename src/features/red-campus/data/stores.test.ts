import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  escribirLote: vi.fn(),
  leerPorAliado: vi.fn(),
}));

vi.mock('@/services/firebaseService', () => ({
  escribirLote: mocks.escribirLote,
  nuevoIdDocumento: (coleccion: string) => `${coleccion}-nuevo`,
}));
vi.mock('./consultasRedCampus', () => ({ leerPorAliado: mocks.leerPorAliado }));

import { actualizarAliado, crearAliado, eliminarAliado } from './aliadosStore';
import { actualizarContacto, crearContacto, eliminarContacto } from './contactosStore';
import { actualizarInteraccion, registrarInteraccion } from './interaccionesStore';
import { cambiarEstadoCierreOportunidad, cambiarEtapaOportunidad, contextoRequisitos, crearOportunidad, eliminarOportunidad } from './oportunidadesStore';
import { MotivoRequeridoError, RequisitosPendientesError } from './erroresRedCampus';
import { diferenciasAuditadas, VALOR_RESTRINGIDO } from './auditoriaRedCampus';
import type { AliadoRedCampus, ContactoRedCampus, InteraccionRedCampus, OportunidadRedCampus } from './redCampusData';

type Operacion = { tipo: string; coleccion: string; id?: string; data?: Record<string, unknown> };
const lote = (n = 0): Operacion[] => mocks.escribirLote.mock.calls[n][0] as Operacion[];
const eventos = (n = 0) => lote(n).filter((o) => o.coleccion === 'red_campus_historial').map((o) => o.data as Record<string, unknown>);

const aliado = (extra: Partial<AliadoRedCampus> = {}): AliadoRedCampus => ({
  id: 'a1', nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Entidad pública', estadoGestion: 'Activo',
  responsable: 'lider@campuslands.com', equipo: ['gestor@campuslands.com'], visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'], ...extra,
});

const oportunidad = (extra: Partial<OportunidadRedCampus> = {}): OportunidadRedCampus => ({
  id: 'o1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', etapa: 'Identificado', estadoCierre: 'Activa',
  responsable: 'lider@campuslands.com', equipo: [], visiblePara: ['lider@campuslands.com'], ...extra,
});

const interaccion = (extra: Partial<InteraccionRedCampus> = {}): InteraccionRedCampus => ({
  id: 'i1', aliadoId: 'a1', tipo: 'Reunión', fecha: '2026-11-01', formal: false, autor: 'lider@campuslands.com', visiblePara: ['lider@campuslands.com'], ...extra,
});

beforeEach(() => {
  mocks.escribirLote.mockReset().mockResolvedValue([]);
  mocks.leerPorAliado.mockReset().mockResolvedValue([]);
});

describe('aliados', () => {
  it('crear: el aliado y su evento «Creación» van en un solo lote, con la visibilidad en minúsculas y sin repetidos', async () => {
    const id = await crearAliado({ nombre: ' Alcaldía ', tipoOrganizacion: 'Entidad pública', responsable: 'Lider@Campuslands.com', equipo: ['GESTOR@campuslands.com', 'lider@campuslands.com', ''] }, 'Lider@Campuslands.com');
    expect(id).toBe('red_campus_aliados-nuevo');
    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
    const [creacion, evento] = lote();
    expect(creacion.data).toMatchObject({
      nombre: 'Alcaldía', estadoGestion: 'Potencial', responsable: 'lider@campuslands.com', equipo: ['gestor@campuslands.com'],
      visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'], creadoPor: 'Lider@Campuslands.com',
    });
    expect(evento.data).toMatchObject({ entidadTipo: 'Aliado', accion: 'Creación', aliadoId: 'red_campus_aliados-nuevo', responsable: 'Lider@Campuslands.com' });
  });

  it('crear: sin nombre o sin responsable no escribe nada', async () => {
    await expect(crearAliado({ nombre: '  ', tipoOrganizacion: 'Otro', responsable: 'a@b.co' }, 'x')).rejects.toThrow('nombre');
    await expect(crearAliado({ nombre: 'X', tipoOrganizacion: 'Otro', responsable: ' ' }, 'x')).rejects.toThrow('responsable');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('editar sin reasignar: un evento por campo auditado que cambió, sin leer los hijos', async () => {
    await actualizarAliado(aliado(), { sector: 'Educación', estadoGestion: 'Inactivo', nombre: 'Alcaldía de Prueba' }, 'lider@campuslands.com');
    expect(mocks.leerPorAliado).not.toHaveBeenCalled();
    expect(eventos().map((e) => e.campo).sort()).toEqual(['estadoGestion', 'sector']);
    expect(eventos().find((e) => e.campo === 'estadoGestion')).toMatchObject({ valorAnterior: 'Activo', valorNuevo: 'Inactivo' });
  });

  it('reasignar (responsable o equipo) exige motivo: sin él no escribe', async () => {
    await expect(actualizarAliado(aliado(), { responsable: 'otro@campuslands.com' }, 'lider@campuslands.com')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await expect(actualizarAliado(aliado(), { equipo: [] }, 'lider@campuslands.com', 'ok')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('reasignar con motivo: deja el motivo en los eventos y actualiza la visibilidad de contactos e interacciones', async () => {
    mocks.leerPorAliado.mockImplementation(async (coleccion: string) => (coleccion === 'red_campus_contactos' ? [{ id: 'c1' }] : [{ id: 'i1' }, { id: 'i2' }]));
    await actualizarAliado(aliado(), { responsable: 'Nuevo@Campuslands.com' }, 'lider@campuslands.com', 'Cambio de cargo');
    const ev = eventos().find((e) => e.campo === 'responsable');
    expect(ev).toMatchObject({ valorAnterior: 'lider@campuslands.com', valorNuevo: 'nuevo@campuslands.com', motivo: 'Cambio de cargo' });
    const hijos = lote().filter((o) => o.tipo === 'actualizar' && o.coleccion !== 'red_campus_aliados');
    expect(hijos.map((o) => o.id).sort()).toEqual(['c1', 'i1', 'i2']);
    for (const h of hijos) expect(h.data).toEqual({ visiblePara: ['nuevo@campuslands.com', 'gestor@campuslands.com'] });
  });

  it('eliminar: exige motivo y no se puede con oportunidades, contactos o interacciones pendientes', async () => {
    await expect(eliminarAliado(aliado(), '', 'x')).rejects.toBeInstanceOf(MotivoRequeridoError);
    mocks.leerPorAliado.mockImplementation(async (coleccion: string) => (coleccion === 'red_campus_oportunidades' ? [{ id: 'o1' }] : []));
    await expect(eliminarAliado(aliado(), 'Duplicado', 'x')).rejects.toThrow('1 oportunidad');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('eliminar sin hijos: borra y deja el evento con el motivo y los datos clave', async () => {
    await eliminarAliado(aliado(), 'Registro duplicado', 'lider@campuslands.com');
    const [borrado] = lote();
    expect(borrado).toMatchObject({ tipo: 'eliminar', coleccion: 'red_campus_aliados', id: 'a1' });
    expect(eventos()[0]).toMatchObject({ accion: 'Eliminación', motivo: 'Registro duplicado', valorAnterior: 'Alcaldía de Prueba · Entidad pública' });
  });
});

describe('contactos', () => {
  const contacto = (): ContactoRedCampus => ({ id: 'c1', aliadoId: 'a1', nombre: 'Ana Ruiz', cargo: 'Secretaria', correo: 'ana@aliado.org', visiblePara: ['lider@campuslands.com'] });

  it('crear: hereda la visibilidad del aliado', async () => {
    await crearContacto({ id: 'a1', visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'] }, { nombre: 'Ana Ruiz', correo: 'ana@aliado.org' }, 'lider@campuslands.com');
    expect(lote()[0].data).toMatchObject({ aliadoId: 'a1', visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'] });
  });

  it('editar el correo deja el evento SIN copiar el correo (dato personal)', async () => {
    await actualizarContacto(contacto(), { correo: 'nuevo@aliado.org', cargo: 'Directora' }, 'lider@campuslands.com');
    const correo = eventos().find((e) => e.campo === 'correo');
    expect(correo).toMatchObject({ valorAnterior: VALOR_RESTRINGIDO, valorNuevo: VALOR_RESTRINGIDO });
    expect(JSON.stringify(eventos())).not.toContain('aliado.org');
    expect(eventos().find((e) => e.campo === 'cargo')).toMatchObject({ valorAnterior: 'Secretaria', valorNuevo: 'Directora' });
  });

  it('eliminar: exige motivo y el evento no copia el correo', async () => {
    await expect(eliminarContacto(contacto(), 'x', 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await eliminarContacto(contacto(), 'Ya no trabaja allí', 'lider@campuslands.com');
    expect(JSON.stringify(lote())).not.toContain('ana@aliado.org');
  });
});

describe('oportunidades', () => {
  const sinContexto = { interacciones: 0, interaccionesFormales: 0 };

  it('crear: nace en Identificado y activa, y hereda responsable y equipo del aliado', async () => {
    await crearOportunidad(aliado(), { nombre: 'Réplica regional' }, 'lider@campuslands.com');
    expect(lote()[0].data).toMatchObject({
      aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', etapa: 'Identificado', estadoCierre: 'Activa', responsable: 'lider@campuslands.com',
      equipo: ['gestor@campuslands.com'], visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'],
    });
    expect(eventos()[0]).toMatchObject({ entidadTipo: 'Oportunidad', accion: 'Creación' });
  });

  it('cambiar de etapa exige motivo, también al avanzar', async () => {
    await expect(cambiarEtapaOportunidad(oportunidad(), 'En relacionamiento', 'u', '  ', sinContexto)).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('cambiar de etapa: la etapa y su evento van en el mismo lote, con motivo', async () => {
    await cambiarEtapaOportunidad(oportunidad(), 'En relacionamiento', 'lider@campuslands.com', 'Hubo reunión de presentación', sinContexto);
    expect(lote()[0]).toMatchObject({ tipo: 'actualizar', id: 'o1', data: expect.objectContaining({ etapa: 'En relacionamiento' }) });
    expect(eventos()[0]).toMatchObject({ accion: 'Cambio de etapa', campo: 'etapa', valorAnterior: 'Identificado', valorNuevo: 'En relacionamiento', motivo: 'Hubo reunión de presentación' });
  });

  it('los requisitos de la etapa se exigen en el store: Contactado sin interacción lanza', async () => {
    await expect(cambiarEtapaOportunidad(oportunidad(), 'Contactado', 'u', 'Primer contacto', sinContexto)).rejects.toBeInstanceOf(RequisitosPendientesError);
    await cambiarEtapaOportunidad(oportunidad(), 'Contactado', 'u', 'Primer contacto', { interacciones: 1, interaccionesFormales: 0 });
    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
  });

  it('el Líder puede omitir los requisitos y la excepción queda en el motivo del historial', async () => {
    await cambiarEtapaOportunidad(oportunidad({ etapa: 'Pendiente de aprobación' }), 'Formalizado', 'lider@campuslands.com', 'Firmado en notaría', sinContexto, { omitirRequisitos: true });
    expect(String(eventos()[0].motivo)).toContain('Se omitieron requisitos');
    expect(String(eventos()[0].motivo)).toContain('Firmado en notaría');
  });

  it('retroceder es una acción propia del historial y no pide requisitos', async () => {
    await cambiarEtapaOportunidad(oportunidad({ etapa: 'Propuesta presentada' }), 'Propuesta en estructuración', 'u', 'El aliado pidió ajustar el presupuesto', sinContexto);
    expect(eventos()[0]).toMatchObject({ accion: 'Retroceso de etapa', valorNuevo: 'Propuesta en estructuración' });
  });

  it('una oportunidad pausada, rechazada o cancelada no cambia de etapa hasta reabrirla', async () => {
    for (const estadoCierre of ['Pausada', 'Rechazada', 'Cancelada'] as const) {
      await expect(cambiarEtapaOportunidad(oportunidad({ estadoCierre }), 'En relacionamiento', 'u', 'Motivo válido', sinContexto)).rejects.toThrow('reábrela');
    }
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('pausar, rechazar, cancelar y reabrir: siempre con motivo, conservando la etapa', async () => {
    await expect(cambiarEstadoCierreOportunidad(oportunidad(), 'Pausada', 'u', '')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await cambiarEstadoCierreOportunidad(oportunidad({ etapa: 'En negociación' }), 'Pausada', 'lider@campuslands.com', 'Sin presupuesto este trimestre');
    expect(lote()[0].data).toMatchObject({ estadoCierre: 'Pausada', motivoCierre: 'Sin presupuesto este trimestre' });
    expect(lote()[0].data).not.toHaveProperty('etapa');
    expect(eventos()[0]).toMatchObject({ accion: 'Pausa', campo: 'estadoCierre' });

    mocks.escribirLote.mockClear();
    await cambiarEstadoCierreOportunidad(oportunidad({ estadoCierre: 'Pausada', motivoCierre: 'x' }), 'Activa', 'lider@campuslands.com', 'El aliado retomó el interés');
    expect(lote()[0].data).toMatchObject({ estadoCierre: 'Activa', motivoCierre: '' });
    expect(eventos()[0]).toMatchObject({ accion: 'Reapertura' });
  });

  it('eliminar: exige motivo y deja el evento', async () => {
    await expect(eliminarOportunidad(oportunidad(), '', 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await eliminarOportunidad(oportunidad(), 'Creada por error', 'lider@campuslands.com');
    expect(lote()[0]).toMatchObject({ tipo: 'eliminar', id: 'o1' });
    expect(eventos()[0]).toMatchObject({ accion: 'Eliminación', motivo: 'Creada por error' });
  });

  it('contextoRequisitos cuenta las interacciones de la oportunidad y las del aliado sin oportunidad, no las de otra oportunidad', () => {
    const lista = [
      interaccion({ id: '1' }),
      interaccion({ id: '2', oportunidadId: 'o1', formal: true }),
      interaccion({ id: '3', oportunidadId: 'o2', formal: true }),
      interaccion({ id: '4', aliadoId: 'otro', formal: true }),
    ];
    expect(contextoRequisitos({ id: 'o1', aliadoId: 'a1' }, lista)).toEqual({ interacciones: 2, interaccionesFormales: 1 });
  });
});

describe('interacciones', () => {
  it('registrar: la interacción y su evento en un lote; no toca el aliado (el Gestor no lo edita)', async () => {
    await registrarInteraccion({ id: 'a1', visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'] }, { tipo: 'Reunión', fecha: '2026-11-02', formal: true, proximaInteraccion: '2026-11-20' }, 'Gestor@Campuslands.com');
    expect(lote()).toHaveLength(2);
    expect(lote().every((o) => o.coleccion !== 'red_campus_aliados')).toBe(true);
    expect(lote()[0].data).toMatchObject({ aliadoId: 'a1', tipo: 'Reunión', fecha: '2026-11-02', formal: true, autor: 'gestor@campuslands.com', visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'] });
    expect(eventos()[0]).toMatchObject({ entidadTipo: 'Interaccion', accion: 'Registro de interacción', valorNuevo: 'Reunión · 2026-11-02' });
  });

  it('la próxima interacción no puede ser anterior a la fecha de esta', async () => {
    await expect(registrarInteraccion({ id: 'a1', visiblePara: [] }, { tipo: 'Llamada', fecha: '2026-11-10', proximaInteraccion: '2026-11-01' }, 'u')).rejects.toThrow('anterior');
    await expect(actualizarInteraccion(interaccion({ fecha: '2026-11-10' }), { proximaInteraccion: '2026-11-01' }, 'u')).rejects.toThrow('anterior');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('sin fecha usa hoy y por defecto no es formal', async () => {
    await registrarInteraccion({ id: 'a1', visiblePara: [] }, { tipo: 'Correo' }, 'u@campuslands.com');
    expect(String(lote()[0].data?.fecha)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(lote()[0].data?.formal).toBe(false);
  });
});

describe('auditoría por campo', () => {
  it('solo cuenta los campos auditados que cambiaron (un campo igual o no auditado no genera evento)', () => {
    expect(diferenciasAuditadas('Aliado', { sector: 'A', ciudad: 'B', visiblePara: ['x'] }, { sector: 'A', ciudad: 'C', visiblePara: ['y'], inventado: 1 }))
      .toEqual([{ campo: 'ciudad', valorAnterior: 'B', valorNuevo: 'C' }]);
  });

  it('un campo vacío se muestra como «(sin dato)» y las listas se unen con comas', () => {
    expect(diferenciasAuditadas('Aliado', { equipo: [] }, { equipo: ['a@x.co', 'b@x.co'] })).toEqual([{ campo: 'equipo', valorAnterior: '(sin dato)', valorNuevo: 'a@x.co, b@x.co' }]);
  });
});
