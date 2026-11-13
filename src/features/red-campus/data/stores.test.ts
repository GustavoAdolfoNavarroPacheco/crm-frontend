import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  escribirLote: vi.fn(),
  leerPorAliado: vi.fn(),
  leerPorProyecto: vi.fn(),
}));

vi.mock('@/services/firebaseService', () => ({
  escribirLote: mocks.escribirLote,
  nuevoIdDocumento: (coleccion: string) => `${coleccion}-nuevo`,
}));
vi.mock('./consultasRedCampus', () => ({ leerPorAliado: mocks.leerPorAliado, leerPorProyecto: mocks.leerPorProyecto }));

import { actualizarAliado, crearAliado, eliminarAliado } from './aliadosStore';
import { actualizarActividad, cambiarEstadoActividad, crearActividad, eliminarActividad } from './actividadesStore';
import { actualizarCompromiso, cambiarEstadoCompromiso, crearCompromiso, eliminarCompromiso } from './compromisosStore';
import { actualizarContacto, crearContacto, eliminarContacto } from './contactosStore';
import { actualizarMovimiento, cambiarValidacionPresupuesto, eliminarMovimiento, eliminarPresupuesto, guardarPresupuesto, registrarMovimiento } from './finanzasStore';
import { actualizarProyecto, cambiarEstadoProyecto, crearProyecto, eliminarProyecto } from './proyectosStore';
import { actualizarInteraccion, eliminarInteraccion, registrarInteraccion } from './interaccionesStore';
import { actualizarOportunidad, cambiarEstadoCierreOportunidad, cambiarEtapaOportunidad, contextoRequisitos, crearOportunidad, eliminarOportunidad } from './oportunidadesStore';
import { MotivoRequeridoError, RequisitosPendientesError } from './erroresRedCampus';
import { diferenciasAuditadas, idEventoDeCambio, VALOR_RESTRINGIDO } from './auditoriaRedCampus';
import { hoyISO, type ActividadRedCampus, type AliadoRedCampus, type CompromisoRedCampus, type ContactoRedCampus, type FinancieroProyectoRedCampus, type MovimientoFinancieroRedCampus, type InteraccionRedCampus, type OportunidadRedCampus, type ProyectoRedCampus } from './redCampusData';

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
  mocks.leerPorProyecto.mockReset().mockResolvedValue([]);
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
    mocks.leerPorAliado.mockImplementation(async (coleccion: string) => {
      if (coleccion === 'red_campus_contactos') return [{ id: 'c1' }];
      if (coleccion === 'red_campus_compromisos') return [{ id: 'k1', responsable: 'gestor@campuslands.com' }];
      // Documentos: los del aliado se reasignan; los de un proyecto siguen a su proyecto y los presupuestos no los ve el Gestor ni los escribe el Líder.
      if (coleccion === 'red_campus_documentos') return [{ id: 'd1', tipo: 'Convenio' }, { id: 'd2', tipo: 'Convenio', proyectoId: 'p1' }, { id: 'd3', tipo: 'Presupuesto' }];
      return [{ id: 'i1' }, { id: 'i2' }];
    });
    await actualizarAliado(aliado(), { responsable: 'Nuevo@Campuslands.com' }, 'lider@campuslands.com', 'Cambio de cargo');
    const ev = eventos().find((e) => e.campo === 'responsable');
    expect(ev).toMatchObject({ valorAnterior: 'lider@campuslands.com', valorNuevo: 'nuevo@campuslands.com', motivo: 'Cambio de cargo' });
    const hijos = lote().filter((o) => o.tipo === 'actualizar' && o.coleccion !== 'red_campus_aliados');
    expect(hijos.map((o) => o.id).sort()).toEqual(['c1', 'd1', 'i1', 'i2', 'k1']);
    for (const h of hijos.filter((x) => x.id !== 'k1')) expect(h.data).toEqual({ visiblePara: ['nuevo@campuslands.com', 'gestor@campuslands.com'] });
    // Un compromiso lo ve además su propio responsable: aquí es otra persona del equipo, y se conserva.
    expect(hijos.find((o) => o.id === 'k1')?.data).toEqual({ visiblePara: ['gestor@campuslands.com', 'nuevo@campuslands.com'] });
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

describe('motivo comprobado por el servidor: marca e id de cada evento', () => {
  const operacionesDeEventos = () => lote().filter((o) => o.coleccion === 'red_campus_historial');
  const idsDe = () => operacionesDeEventos().map((o) => o.id);
  const marcaDelCambio = (coleccion: string) => (lote().find((o) => o.coleccion === coleccion && o.tipo === 'actualizar')?.data as Record<string, unknown>).updatedAt as string;

  it('cambiar de etapa: el evento lleva el id `<oportunidad>__etapa__<updatedAt>` y el documento escribe ese mismo updatedAt', async () => {
    await cambiarEtapaOportunidad(oportunidad(), 'En relacionamiento', 'lider@campuslands.com', 'Hubo reunión de presentación', { interacciones: 0, interaccionesFormales: 0 });
    expect(typeof marcaDelCambio('red_campus_oportunidades')).toBe('string');
    expect(idsDe()).toEqual([idEventoDeCambio('o1', 'etapa', marcaDelCambio('red_campus_oportunidades'))]);
  });

  it('pausar, rechazar, cancelar o reabrir: el id es el del campo estadoCierre', async () => {
    await cambiarEstadoCierreOportunidad(oportunidad(), 'Rechazada', 'lider@campuslands.com', 'No hay interés del aliado');
    expect(idsDe()).toEqual([idEventoDeCambio('o1', 'estadoCierre', marcaDelCambio('red_campus_oportunidades'))]);
  });

  it('reasignar una oportunidad: un evento con id por cada campo que cambia (responsable y equipo), los dos con motivo', async () => {
    await actualizarOportunidad(oportunidad({ equipo: [] }), { responsable: 'otro@campuslands.com', equipo: ['gestor@campuslands.com'] }, 'lider@campuslands.com', 'Cambio de cargo');
    const marca = marcaDelCambio('red_campus_oportunidades');
    expect(idsDe().sort()).toEqual([idEventoDeCambio('o1', 'equipo', marca), idEventoDeCambio('o1', 'responsable', marca)].sort());
    for (const e of eventos()) expect(e.motivo).toBe('Cambio de cargo');
  });

  it('editar otros campos no pide id: los eventos quedan con id automático', async () => {
    await actualizarOportunidad(oportunidad(), { nombre: 'Otro nombre', descripcion: 'Nueva' }, 'lider@campuslands.com');
    expect(operacionesDeEventos()).toHaveLength(2);
    expect(idsDe()).toEqual([undefined, undefined]);
  });

  it('reasignar un aliado: responsable y equipo llevan su id, con la marca del documento', async () => {
    await actualizarAliado(aliado(), { responsable: 'otro@campuslands.com', equipo: [] }, 'lider@campuslands.com', 'Cambio de cargo');
    const marca = marcaDelCambio('red_campus_aliados');
    expect(idsDe().sort()).toEqual([idEventoDeCambio('a1', 'equipo', marca), idEventoDeCambio('a1', 'responsable', marca)].sort());
  });

  it('un cambio de aliado que no reasigna no usa ids (las reglas no piden motivo)', async () => {
    await actualizarAliado(aliado(), { sector: 'Educación' }, 'lider@campuslands.com');
    expect(idsDe()).toEqual([undefined]);
  });

  it('eliminar aliado, contacto, oportunidad e interacción: el evento lleva el id `<id>__eliminacion` en el mismo lote', async () => {
    await eliminarAliado(aliado(), 'Registro duplicado', 'u');
    await eliminarContacto({ id: 'c1', aliadoId: 'a1', nombre: 'Ana', visiblePara: [] } as ContactoRedCampus, 'Registro duplicado', 'u');
    await eliminarOportunidad(oportunidad(), 'Creada por error', 'u');
    await eliminarInteraccion(interaccion(), 'Registrada dos veces', 'u');
    const ids = [0, 1, 2, 3].map((n) => lote(n).filter((o) => o.coleccion === 'red_campus_historial').map((o) => o.id));
    expect(ids).toEqual([['a1__eliminacion'], ['c1__eliminacion'], ['o1__eliminacion'], ['i1__eliminacion']]);
    for (let n = 0; n < 4; n++) expect(lote(n)[0].tipo).toBe('eliminar');
  });
});

describe('compromisos', () => {
  const compromiso = (extra: Partial<CompromisoRedCampus> = {}): CompromisoRedCampus => ({
    id: 'k1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', descripcion: 'Enviar la propuesta ajustada', origen: 'Reunión', responsable: 'gestor@campuslands.com',
    fechaLimite: '2026-12-01', estado: 'Pendiente', visiblePara: ['gestor@campuslands.com', 'lider@campuslands.com'], ...extra,
  });
  const aliadoMin = { id: 'a1', nombre: 'Alcaldía de Prueba', responsable: 'lider@campuslands.com', visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'] };
  const ops = () => lote();
  const eventosOp = () => ops().filter((o) => o.coleccion === 'red_campus_historial');
  const datosOp = (n = 0) => ops()[n].data as Record<string, unknown>;

  it('crear: nace Pendiente, con su responsable y el equipo del aliado como visibles, y su evento «Creación» en el mismo lote', async () => {
    const id = await crearCompromiso(aliadoMin, { descripcion: ' Enviar la propuesta ', fechaLimite: '2026-12-01', responsable: 'Gestor@Campuslands.com' }, 'Lider@Campuslands.com');
    expect(id).toBe('red_campus_compromisos-nuevo');
    const [creacion, evento] = ops();
    expect(creacion.data).toMatchObject({
      aliadoId: 'a1', descripcion: 'Enviar la propuesta', origen: 'Reunión', responsable: 'gestor@campuslands.com', fechaLimite: '2026-12-01', estado: 'Pendiente',
      visiblePara: ['gestor@campuslands.com', 'lider@campuslands.com'], creadoPor: 'lider@campuslands.com',
    });
    expect(evento.data).toMatchObject({ entidadTipo: 'Compromiso', accion: 'Creación', valorNuevo: 'Enviar la propuesta' });
  });

  it('crear: sin responsable usa el del aliado; sin descripción, con una fecha que no existe o con un origen inválido no escribe nada', async () => {
    await crearCompromiso(aliadoMin, { descripcion: 'X', fechaLimite: '2026-12-01' }, 'u');
    expect(datosOp()).toMatchObject({ responsable: 'lider@campuslands.com' });
    mocks.escribirLote.mockClear();
    await expect(crearCompromiso(aliadoMin, { descripcion: '  ', fechaLimite: '2026-12-01' }, 'u')).rejects.toThrow('Describe');
    await expect(crearCompromiso(aliadoMin, { descripcion: 'X', fechaLimite: '2026-02-30' }, 'u')).rejects.toThrow('fecha límite');
    await expect(crearCompromiso(aliadoMin, { descripcion: 'X', fechaLimite: '2026-12-01', origen: 'Inventado' as never }, 'u')).rejects.toThrow('origen');
    await expect(crearCompromiso(aliadoMin, { descripcion: 'x'.repeat(501), fechaLimite: '2026-12-01' }, 'u')).rejects.toThrow('500');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('cumplir, cancelar y reabrir exigen motivo; cumplir guarda la fecha de cumplimiento y reabrir la borra', async () => {
    await expect(cambiarEstadoCompromiso(compromiso(), 'Cumplido', 'u', ' ')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    await cambiarEstadoCompromiso(compromiso(), 'Cumplido', 'lider@campuslands.com', 'Se envió por correo el 3 de noviembre');
    expect(datosOp()).toMatchObject({ estado: 'Cumplido', motivoCierre: 'Se envió por correo el 3 de noviembre', fechaCumplimiento: hoyISO() });
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Cumplimiento', campo: 'estado', valorAnterior: 'Pendiente', valorNuevo: 'Cumplido' });

    mocks.escribirLote.mockClear();
    await cambiarEstadoCompromiso(compromiso(), 'Cancelado', 'lider@campuslands.com', 'El aliado desistió');
    expect(datosOp()).toMatchObject({ estado: 'Cancelado', motivoCierre: 'El aliado desistió', fechaCumplimiento: '' });
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Cancelación' });

    mocks.escribirLote.mockClear();
    await cambiarEstadoCompromiso(compromiso({ estado: 'Cumplido', fechaCumplimiento: '2026-11-03' }), 'Pendiente', 'lider@campuslands.com', 'Faltaba un anexo');
    expect(datosOp()).toMatchObject({ estado: 'Pendiente', motivoCierre: '', fechaCumplimiento: '' });
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Reapertura' });
  });

  it('el evento de un cambio de estado lleva el id que piden las reglas, con el mismo updatedAt del documento', async () => {
    await cambiarEstadoCompromiso(compromiso(), 'Cumplido', 'u', 'Hecho y entregado');
    expect(eventosOp()[0].id).toBe(idEventoDeCambio('k1', 'estado', datosOp().updatedAt as string));
  });

  it('cambiar al mismo estado no escribe nada', async () => {
    await cambiarEstadoCompromiso(compromiso(), 'Pendiente', 'u', 'Sin cambio');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('posponer la fecha o cambiar el responsable exigen motivo; editar el texto no', async () => {
    await expect(actualizarCompromiso(compromiso(), { fechaLimite: '2026-12-15' }, 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await expect(actualizarCompromiso(compromiso(), { responsable: 'otro@campuslands.com' }, 'u', { motivo: 'ok', visibleAliado: aliadoMin.visiblePara })).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    await actualizarCompromiso(compromiso(), { descripcion: 'Enviar la propuesta final', origen: 'Convenio' }, 'lider@campuslands.com');
    expect(eventosOp().map((e) => (e.data as Record<string, unknown>).campo).sort()).toEqual(['descripcion', 'origen']);
    expect(eventosOp().map((e) => e.id)).toEqual([undefined, undefined]);
    for (const e of eventosOp()) expect(e.data).not.toHaveProperty('motivo');
  });

  it('posponer con motivo: el evento de fechaLimite lleva id y motivo', async () => {
    await actualizarCompromiso(compromiso(), { fechaLimite: '2026-12-15' }, 'lider@campuslands.com', { motivo: 'El aliado pidió más tiempo' });
    expect(eventosOp()).toHaveLength(1);
    expect(eventosOp()[0].id).toBe(idEventoDeCambio('k1', 'fechaLimite', datosOp().updatedAt as string));
    expect(eventosOp()[0].data).toMatchObject({ campo: 'fechaLimite', valorAnterior: '2026-12-01', valorNuevo: '2026-12-15', motivo: 'El aliado pidió más tiempo' });
  });

  it('reasignar recalcula quién lo ve (el nuevo responsable más el equipo del aliado) y exige conocer al equipo', async () => {
    await expect(actualizarCompromiso(compromiso(), { responsable: 'otro@campuslands.com' }, 'u', { motivo: 'Cambio de cargo' })).rejects.toThrow('equipo del aliado');
    await actualizarCompromiso(compromiso(), { responsable: 'Otro@Campuslands.com' }, 'lider@campuslands.com', { motivo: 'Cambio de cargo', visibleAliado: aliadoMin.visiblePara });
    expect(datosOp()).toMatchObject({ responsable: 'otro@campuslands.com', visiblePara: ['otro@campuslands.com', 'lider@campuslands.com', 'gestor@campuslands.com'] });
    const evento = eventosOp().find((e) => (e.data as Record<string, unknown>).campo === 'responsable');
    expect(evento?.data).toMatchObject({ valorAnterior: 'gestor@campuslands.com', valorNuevo: 'otro@campuslands.com', motivo: 'Cambio de cargo' });
    expect(evento?.id).toBe(idEventoDeCambio('k1', 'responsable', datosOp().updatedAt as string));
  });

  it('eliminar: exige motivo y deja el evento con el id de eliminación', async () => {
    await expect(eliminarCompromiso(compromiso(), '', 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await eliminarCompromiso(compromiso(), 'Registrado dos veces', 'lider@campuslands.com');
    expect(ops()[0]).toMatchObject({ tipo: 'eliminar', coleccion: 'red_campus_compromisos', id: 'k1' });
    expect(eventosOp()[0]).toMatchObject({ id: 'k1__eliminacion', data: expect.objectContaining({ accion: 'Eliminación', motivo: 'Registrado dos veces' }) });
  });

  it('eliminar un aliado con compromisos no se puede', async () => {
    mocks.leerPorAliado.mockImplementation(async (coleccion: string) => (coleccion === 'red_campus_compromisos' ? [{ id: 'k1' }] : []));
    await expect(eliminarAliado(aliado(), 'Duplicado', 'u')).rejects.toThrow('1 compromiso');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });
});

describe('proyectos y convenios', () => {
  const proyecto = (extra: Partial<ProyectoRedCampus> = {}): ProyectoRedCampus => ({
    id: 'p1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', tipo: 'Convenio', estado: 'En ejecución', avance: 20,
    vigenciaInicio: '2026-01-01', vigenciaFin: '2026-12-31', responsable: 'lider@campuslands.com', equipo: ['gestor@campuslands.com'],
    visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'], ...extra,
  });
  const aliadoMin = { id: 'a1', nombre: 'Alcaldía de Prueba', responsable: 'lider@campuslands.com', equipo: ['gestor@campuslands.com'] };
  const ops = () => lote();
  const eventosOp = () => ops().filter((o) => o.coleccion === 'red_campus_historial');
  const datosOp = (n = 0) => ops()[n].data as Record<string, unknown>;

  it('crear: hereda responsable y equipo del aliado, nace en revisión con avance 0 y deja su evento «Creación»', async () => {
    const id = await crearProyecto(aliadoMin, { nombre: ' Réplica regional ', tipo: 'Convenio', vigenciaInicio: '2026-01-01', vigenciaFin: '2026-12-31', fuenteFinanciacion: 'Mixta' }, 'Lider@Campuslands.com');
    expect(id).toBe('red_campus_proyectos-nuevo');
    expect(datosOp()).toMatchObject({
      aliadoId: 'a1', nombre: 'Réplica regional', tipo: 'Convenio', estado: 'En revisión', avance: 0, vigenciaFin: '2026-12-31', fuenteFinanciacion: 'Mixta',
      responsable: 'lider@campuslands.com', equipo: ['gestor@campuslands.com'], visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'], creadoPor: 'lider@campuslands.com',
    });
    expect(eventosOp()[0].data).toMatchObject({ entidadTipo: 'Proyecto', accion: 'Creación', valorNuevo: 'Convenio: Réplica regional' });
  });

  it('crear: puede nacer ya en ejecución; no suspendido, finalizado ni cancelado', async () => {
    await crearProyecto(aliadoMin, { nombre: 'X', estado: 'En ejecución' }, 'u');
    expect(datosOp()).toMatchObject({ estado: 'En ejecución', tipo: 'Proyecto' });
    mocks.escribirLote.mockClear();
    for (const estado of ['Suspendido', 'Finalizado', 'Cancelado'] as const) await expect(crearProyecto(aliadoMin, { nombre: 'X', estado }, 'u')).rejects.toThrow('revisión o en ejecución');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('crear: sin nombre, con avance o vigencia inválidos, o con un tipo inventado no escribe nada', async () => {
    await expect(crearProyecto(aliadoMin, { nombre: '  ' }, 'u')).rejects.toThrow('nombre');
    await expect(crearProyecto(aliadoMin, { nombre: 'x'.repeat(201) }, 'u')).rejects.toThrow('200');
    await expect(crearProyecto(aliadoMin, { nombre: 'X', avance: 120 }, 'u')).rejects.toThrow('avance');
    await expect(crearProyecto(aliadoMin, { nombre: 'X', avance: 50.5 }, 'u')).rejects.toThrow('avance');
    await expect(crearProyecto(aliadoMin, { nombre: 'X', vigenciaInicio: '2026-06-01', vigenciaFin: '2026-05-01' }, 'u')).rejects.toThrow('vigencia');
    await expect(crearProyecto(aliadoMin, { nombre: 'X', vigenciaFin: '2026-02-30' }, 'u')).rejects.toThrow('vigencia');
    await expect(crearProyecto(aliadoMin, { nombre: 'X', tipo: 'Otro' as never }, 'u')).rejects.toThrow('proyecto o un convenio');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('actualizar el avance o el texto no pide motivo ni usa ids; no toca a quién lo ve', async () => {
    await actualizarProyecto(proyecto(), { avance: 45, region: 'Santander', nombre: 'Réplica regional II' }, 'gestor@campuslands.com');
    expect(datosOp()).toMatchObject({ avance: 45, region: 'Santander', nombre: 'Réplica regional II' });
    expect(datosOp()).not.toHaveProperty('visiblePara');
    expect(datosOp()).not.toHaveProperty('responsable');
    expect(eventosOp().map((e) => (e.data as Record<string, unknown>).campo).sort()).toEqual(['avance', 'nombre', 'region']);
    expect(eventosOp().map((e) => e.id)).toEqual([undefined, undefined, undefined]);
  });

  it('cambiar la vigencia exige motivo y su evento lleva id; las dos fechas llevan cada una el suyo', async () => {
    await expect(actualizarProyecto(proyecto(), { vigenciaFin: '2027-06-30' }, 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await expect(actualizarProyecto(proyecto(), { vigenciaFin: '2027-06-30' }, 'u', 'ok')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    await actualizarProyecto(proyecto(), { vigenciaInicio: '2026-02-01', vigenciaFin: '2027-06-30' }, 'lider@campuslands.com', 'Se amplió el convenio');
    const marca = datosOp().updatedAt as string;
    expect(eventosOp().map((e) => e.id).sort()).toEqual([idEventoDeCambio('p1', 'vigenciaFin', marca), idEventoDeCambio('p1', 'vigenciaInicio', marca)].sort());
    for (const e of eventosOp()) expect(e.data).toMatchObject({ motivo: 'Se amplió el convenio' });
  });

  it('una vigencia ya puesta no se borra: vaciar el campo se ignora y se conserva', async () => {
    await actualizarProyecto(proyecto(), { vigenciaFin: '', avance: 30 }, 'u');
    expect(datosOp()).not.toHaveProperty('vigenciaFin');
    expect(datosOp()).toMatchObject({ avance: 30 });
  });

  it('la fecha de fin se compara con el inicio que ya tenía', async () => {
    await expect(actualizarProyecto(proyecto({ vigenciaInicio: '2026-06-01' }), { vigenciaFin: '2026-05-01' }, 'u', 'Corrección de fecha')).rejects.toThrow('vigencia');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('reasignar (responsable o equipo) exige motivo, recalcula quién lo ve y usa ids', async () => {
    await expect(actualizarProyecto(proyecto(), { responsable: 'otro@campuslands.com' }, 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    // El nuevo responsable se quita del equipo si venía repetido; el equipo cambia porque se suma otra persona.
    await actualizarProyecto(proyecto(), { responsable: 'Otro@Campuslands.com', equipo: ['gestor@campuslands.com', 'OTRO@campuslands.com', 'tercero@campuslands.com'] }, 'lider@campuslands.com', 'Cambio de cargo');
    expect(datosOp()).toMatchObject({
      responsable: 'otro@campuslands.com', equipo: ['gestor@campuslands.com', 'tercero@campuslands.com'], visiblePara: ['otro@campuslands.com', 'gestor@campuslands.com', 'tercero@campuslands.com'],
    });
    const marca = datosOp().updatedAt as string;
    expect(eventosOp().map((e) => e.id).sort()).toEqual([idEventoDeCambio('p1', 'equipo', marca), idEventoDeCambio('p1', 'responsable', marca)].sort());
  });

  it('cambiar el estado: siempre con motivo, con id, y finalizar lo deja al 100 %', async () => {
    await expect(cambiarEstadoProyecto(proyecto(), 'Suspendido', 'u', ' ')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    await cambiarEstadoProyecto(proyecto(), 'Suspendido', 'lider@campuslands.com', 'Sin presupuesto este trimestre');
    expect(datosOp()).toMatchObject({ estado: 'Suspendido', motivoEstado: 'Sin presupuesto este trimestre' });
    expect(datosOp()).not.toHaveProperty('avance');
    expect(eventosOp()[0].id).toBe(idEventoDeCambio('p1', 'estado', datosOp().updatedAt as string));
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Cambio de estado', campo: 'estado', valorAnterior: 'En ejecución', valorNuevo: 'Suspendido' });

    mocks.escribirLote.mockClear();
    await cambiarEstadoProyecto(proyecto({ avance: 80 }), 'Finalizado', 'lider@campuslands.com', 'Se entregaron todos los productos');
    expect(datosOp()).toMatchObject({ estado: 'Finalizado', avance: 100 });
    expect(eventosOp().map((e) => (e.data as Record<string, unknown>).campo).sort()).toEqual(['avance', 'estado']);
    expect(eventosOp().find((e) => (e.data as Record<string, unknown>).campo === 'avance')?.data).toMatchObject({ valorAnterior: '80', valorNuevo: '100' });
  });

  it('cambiar al mismo estado no escribe nada; un estado inventado se rechaza', async () => {
    await cambiarEstadoProyecto(proyecto(), 'En ejecución', 'u', 'Sin cambio');
    await expect(cambiarEstadoProyecto(proyecto(), 'Inventado' as never, 'u', 'Motivo válido')).rejects.toThrow('estado');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('eliminar: exige motivo y deja el evento con el id de eliminación', async () => {
    await expect(eliminarProyecto(proyecto(), '', 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await eliminarProyecto(proyecto(), 'Registrado dos veces', 'lider@campuslands.com');
    expect(ops()[0]).toMatchObject({ tipo: 'eliminar', coleccion: 'red_campus_proyectos', id: 'p1' });
    expect(eventosOp()[0]).toMatchObject({ id: 'p1__eliminacion', data: expect.objectContaining({ accion: 'Eliminación', motivo: 'Registrado dos veces' }) });
  });

  it('eliminar un aliado con proyectos o convenios no se puede', async () => {
    mocks.leerPorAliado.mockImplementation(async (coleccion: string) => (coleccion === 'red_campus_proyectos' ? [{ id: 'p1' }] : []));
    await expect(eliminarAliado(aliado(), 'Duplicado', 'u')).rejects.toThrow('1 proyecto');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });
});

describe('actividades del cronograma', () => {
  const actividad = (extra: Partial<ActividadRedCampus> = {}): ActividadRedCampus => ({
    id: 't1', proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', nombre: 'Taller de arranque', responsable: 'gestor@campuslands.com',
    fechaInicio: '2026-11-01', fechaFin: '2026-12-01', estado: 'Pendiente', visiblePara: ['gestor@campuslands.com', 'lider@campuslands.com'], ...extra,
  });
  const proyectoMin = { id: 'p1', nombre: 'Réplica regional', aliadoId: 'a1', responsable: 'lider@campuslands.com', visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'] };
  const ops = () => lote();
  const eventosOp = () => ops().filter((o) => o.coleccion === 'red_campus_historial');
  const datosOp = (n = 0) => ops()[n].data as Record<string, unknown>;

  it('crear: nace Pendiente, con su responsable y quienes ven el proyecto como visibles, y su evento «Creación» en el mismo lote', async () => {
    const id = await crearActividad(proyectoMin, { nombre: ' Taller de arranque ', fechaInicio: '2026-11-01', fechaFin: '2026-12-01', responsable: 'Gestor@Campuslands.com' }, 'Lider@Campuslands.com');
    expect(id).toBe('red_campus_actividades-nuevo');
    expect(datosOp()).toMatchObject({
      proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', nombre: 'Taller de arranque', responsable: 'gestor@campuslands.com', fechaFin: '2026-12-01',
      estado: 'Pendiente', visiblePara: ['gestor@campuslands.com', 'lider@campuslands.com'], creadoPor: 'lider@campuslands.com',
    });
    expect(eventosOp()[0].data).toMatchObject({ entidadTipo: 'Actividad', accion: 'Creación', valorNuevo: 'Taller de arranque · Réplica regional' });
  });

  it('crear: sin responsable usa el del proyecto; sin nombre, sin fin, con fechas incoherentes o demasiado largo no escribe nada', async () => {
    await crearActividad(proyectoMin, { nombre: 'X', fechaFin: '2026-12-01' }, 'u');
    expect(datosOp()).toMatchObject({ responsable: 'lider@campuslands.com' });
    mocks.escribirLote.mockClear();
    await expect(crearActividad(proyectoMin, { nombre: '  ', fechaFin: '2026-12-01' }, 'u')).rejects.toThrow('nombre');
    await expect(crearActividad(proyectoMin, { nombre: 'X', fechaFin: '' }, 'u')).rejects.toThrow('fechas');
    await expect(crearActividad(proyectoMin, { nombre: 'X', fechaFin: '2026-02-30' }, 'u')).rejects.toThrow('fechas');
    await expect(crearActividad(proyectoMin, { nombre: 'X', fechaInicio: '2026-12-02', fechaFin: '2026-12-01' }, 'u')).rejects.toThrow('fechas');
    await expect(crearActividad(proyectoMin, { nombre: 'x'.repeat(201), fechaFin: '2026-12-01' }, 'u')).rejects.toThrow('200');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('cambiar el estado: siempre con motivo y con id; completar guarda la fecha de cumplimiento y reabrir la borra', async () => {
    await expect(cambiarEstadoActividad(actividad(), 'En curso', 'u', ' ')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    await cambiarEstadoActividad(actividad(), 'En curso', 'lider@campuslands.com', 'Arrancó el taller');
    expect(datosOp()).toMatchObject({ estado: 'En curso', motivoCierre: '', fechaCompletada: '' });
    expect(eventosOp()[0].id).toBe(idEventoDeCambio('t1', 'estado', datosOp().updatedAt as string));
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Inicio', campo: 'estado', valorAnterior: 'Pendiente', valorNuevo: 'En curso' });

    mocks.escribirLote.mockClear();
    await cambiarEstadoActividad(actividad({ estado: 'En curso' }), 'Completada', 'lider@campuslands.com', 'Se entregó el acta');
    expect(datosOp()).toMatchObject({ estado: 'Completada', motivoCierre: 'Se entregó el acta', fechaCompletada: hoyISO() });
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Cumplimiento' });

    mocks.escribirLote.mockClear();
    await cambiarEstadoActividad(actividad(), 'Cancelada', 'lider@campuslands.com', 'Ya no aplica');
    expect(datosOp()).toMatchObject({ estado: 'Cancelada', motivoCierre: 'Ya no aplica', fechaCompletada: '' });
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Cancelación' });

    mocks.escribirLote.mockClear();
    await cambiarEstadoActividad(actividad({ estado: 'Completada', fechaCompletada: '2026-11-03', motivoCierre: 'Hecha' }), 'Pendiente', 'lider@campuslands.com', 'Faltaba un anexo');
    expect(datosOp()).toMatchObject({ estado: 'Pendiente', motivoCierre: '', fechaCompletada: '' });
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Reapertura' });
  });

  it('cambiar al mismo estado no escribe nada; un estado inventado se rechaza', async () => {
    await cambiarEstadoActividad(actividad(), 'Pendiente', 'u', 'Sin cambio');
    await expect(cambiarEstadoActividad(actividad(), 'Inventado' as never, 'u', 'Motivo válido')).rejects.toThrow('estado');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('reprogramar la fecha de fin o reasignar exigen motivo; editar el texto o el inicio no', async () => {
    await expect(actualizarActividad(actividad(), { fechaFin: '2026-12-15' }, 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await expect(actualizarActividad(actividad(), { responsable: 'otro@campuslands.com' }, 'u', { motivo: 'ok', visibleProyecto: proyectoMin.visiblePara })).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    await actualizarActividad(actividad(), { nombre: 'Taller de arranque I', fechaInicio: '2026-11-05' }, 'lider@campuslands.com');
    expect(eventosOp().map((e) => (e.data as Record<string, unknown>).campo).sort()).toEqual(['fechaInicio', 'nombre']);
    expect(eventosOp().map((e) => e.id)).toEqual([undefined, undefined]);
    for (const e of eventosOp()) expect(e.data).not.toHaveProperty('motivo');
  });

  it('reprogramar con motivo: el evento de fechaFin lleva id y motivo', async () => {
    await actualizarActividad(actividad(), { fechaFin: '2026-12-15' }, 'lider@campuslands.com', { motivo: 'El proveedor pidió más tiempo' });
    expect(eventosOp()).toHaveLength(1);
    expect(eventosOp()[0].id).toBe(idEventoDeCambio('t1', 'fechaFin', datosOp().updatedAt as string));
    expect(eventosOp()[0].data).toMatchObject({ campo: 'fechaFin', valorAnterior: '2026-12-01', valorNuevo: '2026-12-15', motivo: 'El proveedor pidió más tiempo' });
  });

  it('la fecha de fin no se borra y se compara con el inicio que ya tenía', async () => {
    await actualizarActividad(actividad(), { fechaFin: '', nombre: 'Nuevo nombre' }, 'u');
    expect(datosOp()).not.toHaveProperty('fechaFin');
    mocks.escribirLote.mockClear();
    await expect(actualizarActividad(actividad({ fechaInicio: '2026-11-20' }), { fechaFin: '2026-11-10' }, 'u', { motivo: 'Corrección' })).rejects.toThrow('fechas');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('reasignar recalcula quién la ve (el nuevo responsable más quienes ven el proyecto) y exige conocerlos', async () => {
    await expect(actualizarActividad(actividad(), { responsable: 'otro@campuslands.com' }, 'u', { motivo: 'Cambio de cargo' })).rejects.toThrow('quién ve el proyecto');
    await actualizarActividad(actividad(), { responsable: 'Otro@Campuslands.com' }, 'lider@campuslands.com', { motivo: 'Cambio de cargo', visibleProyecto: proyectoMin.visiblePara });
    expect(datosOp()).toMatchObject({ responsable: 'otro@campuslands.com', visiblePara: ['otro@campuslands.com', 'lider@campuslands.com', 'gestor@campuslands.com'] });
    const evento = eventosOp().find((e) => (e.data as Record<string, unknown>).campo === 'responsable');
    expect(evento?.data).toMatchObject({ valorAnterior: 'gestor@campuslands.com', valorNuevo: 'otro@campuslands.com', motivo: 'Cambio de cargo' });
    expect(evento?.id).toBe(idEventoDeCambio('t1', 'responsable', datosOp().updatedAt as string));
  });

  it('eliminar: exige motivo y deja el evento con el id de eliminación', async () => {
    await expect(eliminarActividad(actividad(), '', 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await eliminarActividad(actividad(), 'Registrada dos veces', 'lider@campuslands.com');
    expect(ops()[0]).toMatchObject({ tipo: 'eliminar', coleccion: 'red_campus_actividades', id: 't1' });
    expect(eventosOp()[0]).toMatchObject({ id: 't1__eliminacion', data: expect.objectContaining({ accion: 'Eliminación', motivo: 'Registrada dos veces' }) });
  });

  it('reasignar un proyecto actualiza quién ve cada una de sus actividades, con el responsable propio de cada una', async () => {
    mocks.leerPorProyecto.mockResolvedValue([{ id: 't1', responsable: 'gestor@campuslands.com' }, { id: 't2', responsable: 'otro@campuslands.com' }]);
    const proyecto = { id: 'p1', aliadoId: 'a1', aliadoNombre: 'X', nombre: 'Réplica', tipo: 'Proyecto', estado: 'En ejecución', avance: 0, responsable: 'lider@campuslands.com', equipo: [], visiblePara: ['lider@campuslands.com'] } as ProyectoRedCampus;
    await actualizarProyecto(proyecto, { responsable: 'nuevo@campuslands.com' }, 'lider@campuslands.com', 'Cambio de cargo');
    const hijas = lote().filter((o) => o.coleccion === 'red_campus_actividades');
    expect(hijas.map((o) => o.id)).toEqual(['t1', 't2']);
    expect(hijas[0].data).toEqual({ visiblePara: ['gestor@campuslands.com', 'nuevo@campuslands.com'] });
    expect(hijas[1].data).toEqual({ visiblePara: ['otro@campuslands.com', 'nuevo@campuslands.com'] });
  });

  it('un proyecto con actividades no se elimina', async () => {
    mocks.leerPorProyecto.mockResolvedValue([{ id: 't1' }, { id: 't2' }]);
    const proyecto = { id: 'p1', aliadoId: 'a1', aliadoNombre: 'X', nombre: 'Réplica', tipo: 'Proyecto', estado: 'En ejecución', avance: 0, responsable: 'lider@campuslands.com', equipo: [], visiblePara: [] } as ProyectoRedCampus;
    await expect(eliminarProyecto(proyecto, 'Registrado dos veces', 'u')).rejects.toThrow('2 actividad');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });
});

describe('datos financieros', () => {
  const proyectoMin = { id: 'p1', nombre: 'Réplica regional', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba' };
  const presupuesto = (extra: Partial<FinancieroProyectoRedCampus> = {}): FinancieroProyectoRedCampus => ({
    id: 'p1', proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', presupuestoTotal: 100_000_000,
    aporteCampuslands: 40_000_000, aporteAliado: 30_000_000, aporteTerceros: 10_000_000, estadoValidacion: 'En elaboración', ...extra,
  });
  const datosPresupuesto = { presupuestoTotal: 100_000_000, aporteCampuslands: 40_000_000, aporteAliado: 30_000_000, aporteTerceros: 10_000_000 };
  const movimiento = (extra: Partial<MovimientoFinancieroRedCampus> = {}): MovimientoFinancieroRedCampus => ({
    id: 'm1', proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', tipo: 'Desembolso', monto: 5_000_000, fecha: '2026-11-05', concepto: 'Primer desembolso', ...extra,
  });
  const ops = () => lote();
  const eventosOp = () => ops().filter((o) => o.coleccion === 'red_campus_historial');
  const datosOp = (n = 0) => ops()[n].data as Record<string, unknown>;

  it('el primer presupuesto de un proyecto se crea con el id del proyecto, en elaboración, y su evento no trae ninguna cifra ni nombra a nadie', async () => {
    await guardarPresupuesto(proyectoMin, null, { ...datosPresupuesto, notas: ' Con el aporte del municipio ' }, 'Fin@Campuslands.com');
    expect(ops()[0]).toMatchObject({ tipo: 'crear', coleccion: 'red_campus_proyectos_financiero', id: 'p1' });
    expect(datosOp()).toMatchObject({ proyectoId: 'p1', proyectoNombre: 'Réplica regional', ...datosPresupuesto, estadoValidacion: 'En elaboración', notas: 'Con el aporte del municipio', creadoPor: 'fin@campuslands.com' });
    expect(eventosOp()).toHaveLength(1);
    const evento = eventosOp()[0].data as Record<string, unknown>;
    expect(evento).toMatchObject({ entidadTipo: 'Financiero', entidadId: 'p1', accion: 'Creación del presupuesto', visiblePara: [] });
    expect(JSON.stringify(evento)).not.toMatch(/100000000|40000000/);
  });

  it('los montos deben ser enteros de pesos, de 0 al tope: de lo contrario no escribe nada', async () => {
    for (const malo of [-1, 1.5, 10_000_000_000_001, Number.NaN]) {
      await expect(guardarPresupuesto(proyectoMin, null, { ...datosPresupuesto, aporteAliado: malo }, 'u')).rejects.toThrow('aporte del aliado');
    }
    await expect(guardarPresupuesto(proyectoMin, null, { ...datosPresupuesto, presupuestoTotal: -5 }, 'u')).rejects.toThrow('presupuesto total');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
    await guardarPresupuesto(proyectoMin, null, { presupuestoTotal: 0, aporteCampuslands: 0, aporteAliado: 0, aporteTerceros: 0 }, 'u');
    expect(mocks.escribirLote).toHaveBeenCalledTimes(1);
  });

  it('en elaboración las cifras se cambian sin motivo, con un evento por cifra que cambió, con id y sin visibles', async () => {
    await guardarPresupuesto(proyectoMin, presupuesto(), { ...datosPresupuesto, presupuestoTotal: 120_000_000, aporteAliado: 50_000_000 }, 'fin@campuslands.com');
    const marca = datosOp().updatedAt as string;
    expect(eventosOp().map((e) => e.id).sort()).toEqual([idEventoDeCambio('p1', 'aporteAliado', marca), idEventoDeCambio('p1', 'presupuestoTotal', marca)].sort());
    for (const e of eventosOp()) expect((e.data as Record<string, unknown>).visiblePara).toEqual([]);
    expect(eventosOp().find((e) => (e.data as Record<string, unknown>).campo === 'presupuestoTotal')?.data).toMatchObject({ valorAnterior: '100000000', valorNuevo: '120000000' });
  });

  it('validado, cambiar una cifra exige motivo; las notas no', async () => {
    const validado = presupuesto({ estadoValidacion: 'Validado' });
    await expect(guardarPresupuesto(proyectoMin, validado, { ...datosPresupuesto, presupuestoTotal: 150_000_000 }, 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await expect(guardarPresupuesto(proyectoMin, validado, { ...datosPresupuesto, presupuestoTotal: 150_000_000 }, 'u', 'ok')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    await guardarPresupuesto(proyectoMin, validado, { ...datosPresupuesto, presupuestoTotal: 150_000_000 }, 'fin@campuslands.com', 'Se amplió el alcance');
    expect(eventosOp()[0].data).toMatchObject({ campo: 'presupuestoTotal', motivo: 'Se amplió el alcance' });

    mocks.escribirLote.mockClear();
    await guardarPresupuesto(proyectoMin, validado, { ...datosPresupuesto, notas: 'Revisado con el aliado' }, 'fin@campuslands.com');
    expect(eventosOp().map((e) => (e.data as Record<string, unknown>).campo)).toEqual(['notas']);
    expect(eventosOp()[0].id).toBeUndefined();
  });

  it('validar y devolver a elaboración: siempre con motivo, con id, y al validar se anota quién', async () => {
    await expect(cambiarValidacionPresupuesto(presupuesto(), 'Validado', 'u', ' ')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    await cambiarValidacionPresupuesto(presupuesto(), 'Validado', 'Fin@Campuslands.com', 'Cuadra con el convenio');
    expect(datosOp()).toMatchObject({ estadoValidacion: 'Validado', validadoPor: 'fin@campuslands.com' });
    expect(eventosOp()[0].id).toBe(idEventoDeCambio('p1', 'estadoValidacion', datosOp().updatedAt as string));
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Validación del presupuesto', campo: 'estadoValidacion', valorAnterior: 'En elaboración', valorNuevo: 'Validado', visiblePara: [] });

    mocks.escribirLote.mockClear();
    await cambiarValidacionPresupuesto(presupuesto({ estadoValidacion: 'Validado' }), 'En elaboración', 'fin@campuslands.com', 'Hay que corregir un aporte');
    expect(datosOp()).toMatchObject({ estadoValidacion: 'En elaboración', validadoPor: '' });
    expect(eventosOp()[0].data).toMatchObject({ accion: 'Presupuesto devuelto a elaboración' });
  });

  it('cambiar a la misma validación no escribe; una inventada se rechaza', async () => {
    await cambiarValidacionPresupuesto(presupuesto(), 'En elaboración', 'u', 'Sin cambio');
    await expect(cambiarValidacionPresupuesto(presupuesto(), 'Inventado' as never, 'u', 'Motivo válido')).rejects.toThrow('estado');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('eliminar el presupuesto exige motivo, no se puede con movimientos y deja un evento sin visibles', async () => {
    await expect(eliminarPresupuesto(presupuesto(), '', 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    mocks.leerPorProyecto.mockResolvedValue([{ id: 'm1' }, { id: 'm2' }]);
    await expect(eliminarPresupuesto(presupuesto(), 'Registrado dos veces', 'u')).rejects.toThrow('2 movimiento');
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    mocks.leerPorProyecto.mockResolvedValue([]);
    await eliminarPresupuesto(presupuesto(), 'Registrado dos veces', 'fin@campuslands.com');
    expect(ops()[0]).toMatchObject({ tipo: 'eliminar', coleccion: 'red_campus_proyectos_financiero', id: 'p1' });
    expect(eventosOp()[0]).toMatchObject({ id: 'p1__eliminacion', data: expect.objectContaining({ entidadTipo: 'Financiero', accion: 'Eliminación', visiblePara: [] }) });
  });

  it('registrar un movimiento: con su evento en el mismo lote, sin visibles y sin la cifra en el detalle', async () => {
    const id = await registrarMovimiento(proyectoMin, { tipo: 'Desembolso', monto: 5_000_000, fecha: '2026-11-05', concepto: ' Primer desembolso ' }, 'Fin@Campuslands.com');
    expect(id).toBe('red_campus_movimientos_financieros-nuevo');
    expect(datosOp()).toMatchObject({ proyectoId: 'p1', aliadoId: 'a1', tipo: 'Desembolso', monto: 5_000_000, fecha: '2026-11-05', concepto: 'Primer desembolso', registradoPor: 'fin@campuslands.com' });
    expect(eventosOp()[0].data).toMatchObject({ entidadTipo: 'Movimiento', accion: 'Registro de movimiento', valorNuevo: 'Desembolso · Réplica regional', visiblePara: [] });
  });

  it('un movimiento inválido no escribe nada: tipo, monto (entero mayor que 0), fecha o concepto', async () => {
    const bueno = { tipo: 'Inversión' as const, monto: 1_000, fecha: '2026-11-05', concepto: 'Equipos' };
    await expect(registrarMovimiento(proyectoMin, { ...bueno, tipo: 'Regalo' as never }, 'u')).rejects.toThrow('tipo');
    for (const monto of [0, -5, 1.5]) await expect(registrarMovimiento(proyectoMin, { ...bueno, monto }, 'u')).rejects.toThrow('mayor que 0');
    await expect(registrarMovimiento(proyectoMin, { ...bueno, fecha: '2026-02-30' }, 'u')).rejects.toThrow('fecha');
    await expect(registrarMovimiento(proyectoMin, { ...bueno, concepto: '  ' }, 'u')).rejects.toThrow('concepto');
    await expect(registrarMovimiento(proyectoMin, { ...bueno, concepto: 'x'.repeat(301) }, 'u')).rejects.toThrow('300');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });

  it('cambiar el monto de un movimiento exige motivo y su evento lleva id; la fecha y el concepto no', async () => {
    await expect(actualizarMovimiento(movimiento(), { monto: 6_000_000 }, 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await expect(actualizarMovimiento(movimiento(), { monto: 6_000_000 }, 'u', 'ok')).rejects.toBeInstanceOf(MotivoRequeridoError);
    expect(mocks.escribirLote).not.toHaveBeenCalled();

    await actualizarMovimiento(movimiento(), { monto: 6_000_000 }, 'fin@campuslands.com', 'Corrección de la factura');
    expect(eventosOp()[0].id).toBe(idEventoDeCambio('m1', 'monto', datosOp().updatedAt as string));
    expect(eventosOp()[0].data).toMatchObject({ campo: 'monto', valorAnterior: '5000000', valorNuevo: '6000000', motivo: 'Corrección de la factura', visiblePara: [] });

    mocks.escribirLote.mockClear();
    await actualizarMovimiento(movimiento(), { concepto: ' Primer desembolso (ajustado) ', fecha: '2026-11-06' }, 'fin@campuslands.com');
    expect(eventosOp().map((e) => (e.data as Record<string, unknown>).campo).sort()).toEqual(['concepto', 'fecha']);
    expect(eventosOp().map((e) => e.id)).toEqual([undefined, undefined]);
  });

  it('eliminar un movimiento: exige motivo y deja el evento con el id de eliminación', async () => {
    await expect(eliminarMovimiento(movimiento(), '', 'u')).rejects.toBeInstanceOf(MotivoRequeridoError);
    await eliminarMovimiento(movimiento(), 'Registrado dos veces', 'fin@campuslands.com');
    expect(ops()[0]).toMatchObject({ tipo: 'eliminar', coleccion: 'red_campus_movimientos_financieros', id: 'm1' });
    expect(eventosOp()[0]).toMatchObject({ id: 'm1__eliminacion', data: expect.objectContaining({ entidadTipo: 'Movimiento', accion: 'Eliminación', visiblePara: [] }) });
  });

  it('un proyecto con presupuesto o movimientos no se elimina', async () => {
    const proyecto = { id: 'p1', aliadoId: 'a1', aliadoNombre: 'X', nombre: 'Réplica', tipo: 'Proyecto', estado: 'En ejecución', avance: 0, responsable: 'lider@campuslands.com', equipo: [], visiblePara: [] } as ProyectoRedCampus;
    mocks.leerPorProyecto.mockImplementation(async (coleccion: string) => (coleccion === 'red_campus_proyectos_financiero' ? [{ id: 'p1' }] : coleccion === 'red_campus_movimientos_financieros' ? [{ id: 'm1' }, { id: 'm2' }] : []));
    await expect(eliminarProyecto(proyecto, 'Registrado dos veces', 'u')).rejects.toThrow('su presupuesto, 2 movimiento(s) financiero(s)');
    expect(mocks.escribirLote).not.toHaveBeenCalled();
  });
});
