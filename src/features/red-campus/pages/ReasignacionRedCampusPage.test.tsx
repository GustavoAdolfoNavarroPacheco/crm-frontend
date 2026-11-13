import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { ActividadRedCampus, AliadoRedCampus, CompromisoRedCampus, OportunidadRedCampus, ProyectoRedCampus } from '../data/redCampusData';

const mocks = vi.hoisted(() => ({
  permisos: {} as Record<string, unknown>,
  datos: {} as Record<string, unknown[]>,
  orden: [] as string[],
  actividad: vi.fn(),
  proyecto: vi.fn(),
  compromiso: vi.fn(),
  oportunidad: vi.fn(),
  aliado: vi.fn(),
  toastError: vi.fn(),
  toastOk: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: mocks.toastOk } }));
vi.mock('../hooks/usePermisosRedCampus', () => ({ usePermisosRedCampus: () => mocks.permisos }));
vi.mock('../hooks/useUsuariosRedCampus', () => ({
  useUsuariosRedCampus: () => [
    { email: 'ana@campuslands.com', nombre: 'Ana Gestora' }, { email: 'luis@campuslands.com', nombre: 'Luis Líder' }, { email: 'rosa@campuslands.com', nombre: 'Rosa Nueva' },
  ],
  nombrePersona: (personas: { email: string; nombre: string }[], correo?: string) => personas.find((p) => p.email === correo)?.nombre ?? correo ?? 'Sin asignar',
}));
vi.mock('../hooks/useDatosRedCampus', () => ({
  useAliados: () => ({ datos: mocks.datos.aliados, cargando: false }),
  useOportunidades: () => ({ datos: mocks.datos.oportunidades, cargando: false }),
  useCompromisos: () => ({ datos: mocks.datos.compromisos, cargando: false }),
  useProyectos: () => ({ datos: mocks.datos.proyectos, cargando: false }),
  useActividades: () => ({ datos: mocks.datos.actividades, cargando: false }),
}));
vi.mock('../data/actividadesStore', () => ({ actualizarActividad: (...a: unknown[]) => { mocks.orden.push('Actividad'); return mocks.actividad(...a); } }));
vi.mock('../data/proyectosStore', () => ({ actualizarProyecto: (...a: unknown[]) => { mocks.orden.push('Proyecto'); return mocks.proyecto(...a); } }));
vi.mock('../data/compromisosStore', () => ({ actualizarCompromiso: (...a: unknown[]) => { mocks.orden.push('Compromiso'); return mocks.compromiso(...a); } }));
vi.mock('../data/oportunidadesStore', () => ({ actualizarOportunidad: (...a: unknown[]) => { mocks.orden.push('Oportunidad'); return mocks.oportunidad(...a); } }));
vi.mock('../data/aliadosStore', () => ({ actualizarAliado: (...a: unknown[]) => { mocks.orden.push('Aliado'); return mocks.aliado(...a); } }));

import ReasignacionRedCampusPage from './ReasignacionRedCampusPage';

const ANA = 'ana@campuslands.com';
const aliado = (): AliadoRedCampus => ({ id: 'a1', nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Entidad pública', estadoGestion: 'Activo', responsable: ANA, equipo: [], visiblePara: [ANA] });
const oportunidad = (): OportunidadRedCampus => ({ id: 'o1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', etapa: 'Contactado', estadoCierre: 'Activa', responsable: ANA, equipo: [], visiblePara: [ANA] });
const compromiso = (): CompromisoRedCampus => ({ id: 'k1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', descripcion: 'Enviar la propuesta', origen: 'Reunión', responsable: ANA, fechaLimite: '2026-12-01', estado: 'Pendiente', visiblePara: [ANA] });
const proyecto = (): ProyectoRedCampus => ({ id: 'p1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Convenio marco', tipo: 'Convenio', estado: 'En ejecución', avance: 10, responsable: ANA, equipo: [], visiblePara: [ANA] });
const actividad = (): ActividadRedCampus => ({ id: 't1', proyectoId: 'p1', proyectoNombre: 'Convenio marco', aliadoId: 'a1', nombre: 'Taller de arranque', responsable: ANA, fechaFin: '2026-12-01', estado: 'Pendiente', visiblePara: [ANA] });

const PERMISOS_LIDER = { email: 'lider@campuslands.com', puedeReasignar: true };
const PERMISOS_GESTOR = { email: 'gestor@campuslands.com', puedeReasignar: false };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.orden.length = 0;
  for (const f of [mocks.actividad, mocks.proyecto, mocks.compromiso, mocks.oportunidad, mocks.aliado]) f.mockReset().mockResolvedValue(undefined);
  mocks.permisos = PERMISOS_LIDER;
  mocks.datos = { aliados: [aliado()], oportunidades: [oportunidad()], compromisos: [compromiso()], proyectos: [proyecto()], actividades: [actividad()] };
});

const dibujar = () => render(<MemoryRouter><ReasignacionRedCampusPage /></MemoryRouter>);

async function elegir(user: ReturnType<typeof userEvent.setup>, etiqueta: RegExp, opcion: string | RegExp) {
  await user.click(screen.getByRole('combobox', { name: etiqueta }));
  await user.click(await screen.findByRole('option', { name: opcion }));
}

describe('ReasignacionRedCampusPage', () => {
  it('quien no puede reasignar (el Gestor) solo ve que es del Líder, y no se le ofrece nada', () => {
    mocks.permisos = PERMISOS_GESTOR;
    dibujar();
    expect(screen.getByText('Solo el Líder reasigna')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('el «de» ofrece a quien tiene algo en marcha, con cuántos elementos, incluso quien ya no está en la lista del área', async () => {
    const user = userEvent.setup();
    mocks.datos.compromisos = [compromiso(), { ...compromiso(), id: 'k2', responsable: 'Ex@Campuslands.com' }];
    dibujar();
    await user.click(screen.getByRole('combobox', { name: 'De' }));
    expect(await screen.findByRole('option', { name: 'Ana Gestora (5)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'ex@campuslands.com (1)' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Rosa Nueva/ })).toBeNull();
  });

  it('al elegir a la persona se muestra todo lo suyo, agrupado y marcado, y no se puede reasignar sin elegir a quién', async () => {
    const user = userEvent.setup();
    dibujar();
    expect(screen.getByRole('combobox', { name: 'A' })).toBeDisabled();
    await elegir(user, /^De$/, 'Ana Gestora (5)');
    for (const grupo of ['Aliados', 'Oportunidades en marcha', 'Compromisos pendientes', 'Proyectos y convenios abiertos', 'Actividades abiertas']) {
      expect(screen.getByText(grupo)).toBeInTheDocument();
    }
    expect(screen.getByText('5 elementos seleccionados.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reasignar' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Taller de arranque' })).toBeChecked();
  });

  it('el «a» no ofrece a la misma persona; con todo elegido el botón se habilita', async () => {
    const user = userEvent.setup();
    dibujar();
    await elegir(user, /^De$/, 'Ana Gestora (5)');
    await user.click(screen.getByRole('combobox', { name: 'A' }));
    expect(screen.queryByRole('option', { name: 'Ana Gestora' })).toBeNull();
    await user.click(await screen.findByRole('option', { name: 'Rosa Nueva' }));
    expect(screen.getByText('5 elementos seleccionados para pasar a Rosa Nueva.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reasignar' })).toBeEnabled();
  });

  it('se puede desmarcar un elemento o un grupo entero, y el resumen lo refleja', async () => {
    const user = userEvent.setup();
    dibujar();
    await elegir(user, /^De$/, 'Ana Gestora (5)');
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar todos: Aliados' }));
    expect(screen.getByRole('checkbox', { name: 'Seleccionar todos: Aliados' })).not.toBeChecked();
    expect(screen.getByText('4 elementos seleccionados.')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Réplica regional' }));
    expect(screen.getByText('3 elementos seleccionados.')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar todos: Aliados' }));
    expect(screen.getByText('4 elementos seleccionados.')).toBeInTheDocument();
  });

  it('reasignar pide el motivo: sin uno válido no escribe nada; con él reasigna todo en el orden de los hijos a los padres y lo resume', async () => {
    const user = userEvent.setup();
    dibujar();
    await elegir(user, /^De$/, 'Ana Gestora (5)');
    await elegir(user, /^A$/, 'Rosa Nueva');
    await user.click(screen.getByRole('button', { name: 'Reasignar' }));
    expect(await screen.findByText('Reasignar 5 elementos')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Motivo de la reasignación/), 'ok');
    await user.click(screen.getByRole('button', { name: 'Reasignar', hidden: false }));
    expect(mocks.orden).toEqual([]);

    await user.clear(screen.getByLabelText(/Motivo de la reasignación/));
    await user.type(screen.getByLabelText(/Motivo de la reasignación/), 'Salió del área');
    const dialogo = screen.getByRole('dialog');
    await user.click(within(dialogo).getByRole('button', { name: 'Reasignar' }));
    await waitFor(() => expect(mocks.orden).toEqual(['Actividad', 'Proyecto', 'Compromiso', 'Oportunidad', 'Aliado']));
    expect(mocks.aliado).toHaveBeenCalledWith(expect.objectContaining({ id: 'a1' }), { responsable: 'rosa@campuslands.com' }, 'lider@campuslands.com', 'Salió del área');
    expect(await screen.findByText('Se reasignaron 5 de 5.')).toBeInTheDocument();
    expect(mocks.toastOk).toHaveBeenCalledWith('Reasignación completa', { description: '5 elementos pasaron a Rosa Nueva.' });
  });

  it('solo reasigna lo que sigue marcado', async () => {
    const user = userEvent.setup();
    dibujar();
    await elegir(user, /^De$/, 'Ana Gestora (5)');
    await elegir(user, /^A$/, 'Luis Líder');
    for (const grupo of ['Aliados', 'Oportunidades en marcha', 'Proyectos y convenios abiertos', 'Actividades abiertas']) await user.click(screen.getByRole('checkbox', { name: `Seleccionar todos: ${grupo}` }));
    await user.click(screen.getByRole('button', { name: 'Reasignar' }));
    await user.type(await screen.findByLabelText(/Motivo de la reasignación/), 'Cambio de cargo');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reasignar' }));
    await waitFor(() => expect(mocks.orden).toEqual(['Compromiso']));
  });

  it('si algo falla lo dice con el nombre y la causa, y avisa que ese elemento sigue a nombre de la persona anterior', async () => {
    const user = userEvent.setup();
    mocks.proyecto.mockRejectedValue(new Error('Missing or insufficient permissions.'));
    dibujar();
    await elegir(user, /^De$/, 'Ana Gestora (5)');
    await elegir(user, /^A$/, 'Rosa Nueva');
    await user.click(screen.getByRole('button', { name: 'Reasignar' }));
    await user.type(await screen.findByLabelText(/Motivo de la reasignación/), 'Salió del área');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reasignar' }));

    expect(await screen.findByText('Se reasignaron 4 de 5.')).toBeInTheDocument();
    const alerta = screen.getByRole('alert');
    expect(alerta).toHaveTextContent('1 elemento no se pudieron reasignar');
    expect(alerta).toHaveTextContent('proyecto o convenio «Convenio marco»: Missing or insufficient permissions.');
    expect(alerta).toHaveTextContent('Siguen a nombre de la persona anterior');
    expect(mocks.toastError).toHaveBeenCalledWith('Reasignación incompleta', { description: '1 de 5 no se pudieron reasignar.' });
  });

  it('el resumen se puede cerrar', async () => {
    const user = userEvent.setup();
    dibujar();
    await elegir(user, /^De$/, 'Ana Gestora (5)');
    await elegir(user, /^A$/, 'Rosa Nueva');
    await user.click(screen.getByRole('button', { name: 'Reasignar' }));
    await user.type(await screen.findByLabelText(/Motivo de la reasignación/), 'Salió del área');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reasignar' }));
    await user.click(await screen.findByRole('button', { name: 'Cerrar el resumen' }));
    expect(screen.queryByText(/Se reasignaron/)).toBeNull();
  });
});
