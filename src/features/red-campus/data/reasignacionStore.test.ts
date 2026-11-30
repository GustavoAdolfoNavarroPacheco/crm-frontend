import { fechaCorta } from '../components/comunes/formatoRedCampus';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  actividad: vi.fn(),
  proyecto: vi.fn(),
  compromiso: vi.fn(),
  oportunidad: vi.fn(),
  aliado: vi.fn(),
  orden: [] as string[],
}));

vi.mock('./actividadesStore', () => ({ actualizarActividad: (...a: unknown[]) => { mocks.orden.push('Actividad'); return mocks.actividad(...a); } }));
vi.mock('./proyectosStore', () => ({ actualizarProyecto: (...a: unknown[]) => { mocks.orden.push('Proyecto'); return mocks.proyecto(...a); } }));
vi.mock('./compromisosStore', () => ({ actualizarCompromiso: (...a: unknown[]) => { mocks.orden.push('Compromiso'); return mocks.compromiso(...a); } }));
vi.mock('./oportunidadesStore', () => ({ actualizarOportunidad: (...a: unknown[]) => { mocks.orden.push('Oportunidad'); return mocks.oportunidad(...a); } }));
vi.mock('./aliadosStore', () => ({ actualizarAliado: (...a: unknown[]) => { mocks.orden.push('Aliado'); return mocks.aliado(...a); } }));

import { elementosAsignadosA, ORDEN_REASIGNACION, reasignarElementos, responsablesConElementos, type DatosReasignables } from './reasignacionStore';
import { MotivoRequeridoError } from './erroresRedCampus';
import type { ActividadRedCampus, AliadoRedCampus, CompromisoRedCampus, OportunidadRedCampus, ProyectoRedCampus } from './redCampusData';

const ANA = 'ana@campuslands.com';
const LUIS = 'luis@campuslands.com';

const aliado = (extra: Partial<AliadoRedCampus> = {}): AliadoRedCampus => ({
  id: 'a1', nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Entidad pública', estadoGestion: 'Activo', responsable: ANA, equipo: [], visiblePara: [ANA], ...extra,
});
const oportunidad = (extra: Partial<OportunidadRedCampus> = {}): OportunidadRedCampus => ({
  id: 'o1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', etapa: 'Contactado', estadoCierre: 'Activa', responsable: ANA, equipo: [], visiblePara: [ANA], ...extra,
});
const compromiso = (extra: Partial<CompromisoRedCampus> = {}): CompromisoRedCampus => ({
  id: 'k1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', descripcion: 'Enviar la propuesta', origen: 'Reunión', responsable: ANA, fechaLimite: '2026-12-01', estado: 'Pendiente', visiblePara: [ANA], ...extra,
});
const proyecto = (extra: Partial<ProyectoRedCampus> = {}): ProyectoRedCampus => ({
  id: 'p1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Convenio marco', tipo: 'Convenio', estado: 'En ejecución', avance: 10, responsable: ANA, equipo: [], visiblePara: [ANA, 'otro@campuslands.com'], ...extra,
});
const actividad = (extra: Partial<ActividadRedCampus> = {}): ActividadRedCampus => ({
  id: 't1', proyectoId: 'p1', proyectoNombre: 'Convenio marco', aliadoId: 'a1', nombre: 'Taller de arranque', responsable: ANA, fechaFin: '2026-12-01', estado: 'Pendiente', visiblePara: [ANA], ...extra,
});

const datos = (extra: Partial<DatosReasignables> = {}): DatosReasignables => ({
  aliados: [aliado()], oportunidades: [oportunidad()], compromisos: [compromiso()], proyectos: [proyecto()], actividades: [actividad()], ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.orden.length = 0;
  for (const f of [mocks.actividad, mocks.proyecto, mocks.compromiso, mocks.oportunidad, mocks.aliado]) f.mockReset().mockResolvedValue(undefined);
});

describe('elementosAsignadosA', () => {
  it('reúne lo que la persona tiene a su cargo, en el orden en que se reasigna', () => {
    const e = elementosAsignadosA(ANA, datos());
    expect(e.map((x) => x.tipo)).toEqual(['Actividad', 'Proyecto', 'Compromiso', 'Oportunidad', 'Aliado']);
    expect(e.map((x) => x.tipo)).toEqual([...ORDEN_REASIGNACION]);
    expect(e.map((x) => x.clave)).toEqual(['Actividad:t1', 'Proyecto:p1', 'Compromiso:k1', 'Oportunidad:o1', 'Aliado:a1']);
  });

  it('ignora mayúsculas y espacios del correo, y a quien no tiene nada', () => {
    expect(elementosAsignadosA('  ANA@Campuslands.com ', datos())).toHaveLength(5);
    expect(elementosAsignadosA(LUIS, datos())).toEqual([]);
    expect(elementosAsignadosA('  ', datos())).toEqual([]);
  });

  it('deja fuera lo que ya es historia: cerrado, cumplido, completado o cancelado', () => {
    const e = elementosAsignadosA(ANA, datos({
      actividades: [actividad(), actividad({ id: 't2', estado: 'Completada' }), actividad({ id: 't3', estado: 'Cancelada' }), actividad({ id: 't4', estado: 'En curso' })],
      proyectos: [proyecto(), proyecto({ id: 'p2', estado: 'Finalizado' }), proyecto({ id: 'p3', estado: 'Cancelado' }), proyecto({ id: 'p4', estado: 'Suspendido' })],
      compromisos: [compromiso(), compromiso({ id: 'k2', estado: 'Cumplido' }), compromiso({ id: 'k3', estado: 'Cancelado' })],
      oportunidades: [oportunidad(), oportunidad({ id: 'o2', estadoCierre: 'Pausada' }), oportunidad({ id: 'o3', estadoCierre: 'Rechazada' }), oportunidad({ id: 'o4', estadoCierre: 'Cancelada' }), oportunidad({ id: 'o5', etapa: 'Finalizado' })],
    }));
    expect(e.filter((x) => x.tipo === 'Actividad').map((x) => x.registro.id)).toEqual(['t1', 't4']);
    expect(e.filter((x) => x.tipo === 'Proyecto').map((x) => x.registro.id)).toEqual(['p1', 'p4']);
    expect(e.filter((x) => x.tipo === 'Compromiso').map((x) => x.registro.id)).toEqual(['k1']);
    expect(e.filter((x) => x.tipo === 'Oportunidad').map((x) => x.registro.id)).toEqual(['o1']);
  });

  it('los aliados se incluyen todos, también los inactivos', () => {
    const e = elementosAsignadosA(ANA, datos({ aliados: [aliado(), aliado({ id: 'a2', estadoGestion: 'Inactivo' }), aliado({ id: 'a3', responsable: LUIS })] }));
    expect(e.filter((x) => x.tipo === 'Aliado').map((x) => x.registro.id)).toEqual(['a1', 'a2']);
  });

  it('cada elemento trae su nombre y un detalle para reconocerlo', () => {
    const e = elementosAsignadosA(ANA, datos());
    expect(e.find((x) => x.tipo === 'Compromiso')).toMatchObject({ nombre: 'Enviar la propuesta', detalle: `Alcaldía de Prueba · vence ${fechaCorta('2026-12-01')}` });
    expect(e.find((x) => x.tipo === 'Actividad')?.detalle).toBe(`Convenio marco · termina ${fechaCorta('2026-12-01')}`);
    expect(e.find((x) => x.tipo === 'Proyecto')?.detalle).toBe('Convenio · Alcaldía de Prueba · En ejecución');
  });
});

describe('responsablesConElementos', () => {
  it('cuenta, por persona, lo que tiene en marcha (incluida quien ya no tiene el rol)', () => {
    const cuenta = responsablesConElementos(datos({ aliados: [aliado(), aliado({ id: 'a2', responsable: 'Ex@Campuslands.com' })], compromisos: [compromiso({ responsable: LUIS }), compromiso({ id: 'k2', estado: 'Cumplido', responsable: LUIS })] }));
    expect(cuenta.get(ANA)).toBe(4);
    expect(cuenta.get(LUIS)).toBe(1);
    expect(cuenta.get('ex@campuslands.com')).toBe(1);
  });
});

describe('reasignarElementos', () => {
  const todos = () => elementosAsignadosA(ANA, datos());

  it('sin motivo válido o sin persona nueva no toca nada', async () => {
    await expect(reasignarElementos(todos(), LUIS, 'u', ' ', datos())).rejects.toBeInstanceOf(MotivoRequeridoError);
    await expect(reasignarElementos(todos(), LUIS, 'u', 'ok', datos())).rejects.toBeInstanceOf(MotivoRequeridoError);
    await expect(reasignarElementos(todos(), '  ', 'u', 'Salió del área', datos())).rejects.toThrow('a quién');
    expect(mocks.orden).toEqual([]);
  });

  it('reasigna cada elemento con la función de su tipo, el mismo motivo, en el orden de los hijos a los padres', async () => {
    const baraja = [...todos()].reverse();
    const r = await reasignarElementos(baraja, 'Luis@Campuslands.com', 'lider@campuslands.com', 'Salió del área', datos());
    expect(mocks.orden).toEqual(['Actividad', 'Proyecto', 'Compromiso', 'Oportunidad', 'Aliado']);
    expect(r).toMatchObject({ intentados: 5, fallos: [] });
    expect(r.reasignados).toHaveLength(5);

    expect(mocks.actividad).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }), { responsable: LUIS }, 'lider@campuslands.com', { motivo: 'Salió del área', visibleProyecto: [ANA, 'otro@campuslands.com'] });
    expect(mocks.proyecto).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }), { responsable: LUIS }, 'lider@campuslands.com', 'Salió del área');
    expect(mocks.compromiso).toHaveBeenCalledWith(expect.objectContaining({ id: 'k1' }), { responsable: LUIS }, 'lider@campuslands.com', { motivo: 'Salió del área', visibleAliado: [ANA] });
    expect(mocks.oportunidad).toHaveBeenCalledWith(expect.objectContaining({ id: 'o1' }), { responsable: LUIS }, 'lider@campuslands.com', 'Salió del área');
    expect(mocks.aliado).toHaveBeenCalledWith(expect.objectContaining({ id: 'a1' }), { responsable: LUIS }, 'lider@campuslands.com', 'Salió del área');
  });

  it('un elemento que ya es de la persona nueva no se toca ni cuenta', async () => {
    const e = elementosAsignadosA(ANA, datos());
    const r = await reasignarElementos(e, ANA, 'u', 'Sin cambio real', datos());
    expect(r).toEqual({ intentados: 0, reasignados: [], fallos: [] });
    expect(mocks.orden).toEqual([]);
  });

  it('solo reasigna los elementos que se le pasan', async () => {
    const e = todos().filter((x) => x.tipo === 'Compromiso' || x.tipo === 'Aliado');
    await reasignarElementos(e, LUIS, 'u', 'Salió del área', datos());
    expect(mocks.orden).toEqual(['Compromiso', 'Aliado']);
  });

  it('si uno falla sigue con los demás y dice cuál falló y por qué, sin lanzar', async () => {
    mocks.proyecto.mockRejectedValue(new Error('Missing or insufficient permissions.'));
    const r = await reasignarElementos(todos(), LUIS, 'u', 'Salió del área', datos());
    expect(r.intentados).toBe(5);
    expect(r.reasignados.map((e) => e.tipo)).toEqual(['Actividad', 'Compromiso', 'Oportunidad', 'Aliado']);
    expect(r.fallos).toHaveLength(1);
    expect(r.fallos[0]).toMatchObject({ error: 'Missing or insufficient permissions.', elemento: { tipo: 'Proyecto', clave: 'Proyecto:p1' } });
    expect(mocks.aliado).toHaveBeenCalledTimes(1);
  });

  it('una actividad sin su proyecto o un compromiso sin su aliado en la lista fallan con su explicación y no se escriben', async () => {
    const r = await reasignarElementos(todos(), LUIS, 'u', 'Salió del área', { aliados: [], proyectos: [] });
    expect(r.fallos.map((f) => `${f.elemento.tipo}: ${f.error}`)).toEqual(['Actividad: No se encontró su proyecto.', 'Compromiso: No se encontró su aliado.']);
    expect(mocks.actividad).not.toHaveBeenCalled();
    expect(mocks.compromiso).not.toHaveBeenCalled();
    expect(r.reasignados.map((e) => e.tipo)).toEqual(['Proyecto', 'Oportunidad', 'Aliado']);
  });

  it('un error que no trae mensaje se informa como desconocido', async () => {
    mocks.oportunidad.mockRejectedValue(undefined);
    const r = await reasignarElementos(todos().filter((x) => x.tipo === 'Oportunidad'), LUIS, 'u', 'Salió del área', datos());
    expect(r.fallos[0].error).toBe('Error desconocido');
  });
});
