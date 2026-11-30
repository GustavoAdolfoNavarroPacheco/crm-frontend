import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { FinancieroProyectoRedCampus, MovimientoFinancieroRedCampus, ProyectoRedCampus } from '../data/redCampusData';

const mocks = vi.hoisted(() => ({
  permisos: {} as Record<string, unknown>,
  proyectos: [] as unknown[],
  financieros: [] as unknown[],
  movimientos: [] as unknown[],
  guardar: vi.fn(),
  validar: vi.fn(),
  eliminarPresupuesto: vi.fn(),
  registrar: vi.fn(),
  actualizarMov: vi.fn(),
  eliminarMov: vi.fn(),
  toastError: vi.fn(),
  toastOk: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: mocks.toastOk } }));
vi.mock('../hooks/usePermisosRedCampus', () => ({
  usePermisosRedCampus: () => mocks.permisos,
  textoSoloLecturaRedCampus: (que: string) => `Solo lectura: ${que}`,
}));
vi.mock('../hooks/useDatosRedCampus', () => ({
  useProyectos: () => ({ datos: mocks.proyectos, cargando: false }),
  useFinancieros: () => ({ datos: mocks.financieros, cargando: false }),
  useMovimientos: () => ({ datos: mocks.movimientos, cargando: false }),
}));
vi.mock('../data/finanzasStore', () => ({
  guardarPresupuesto: mocks.guardar,
  cambiarValidacionPresupuesto: mocks.validar,
  eliminarPresupuesto: mocks.eliminarPresupuesto,
  registrarMovimiento: mocks.registrar,
  actualizarMovimiento: mocks.actualizarMov,
  eliminarMovimiento: mocks.eliminarMov,
}));

import FinanzasRedCampusPage from '../pages/FinanzasRedCampusPage';
import { MovimientoDialog } from './MovimientoDialog';
import { MovimientosDialog } from './MovimientosDialog';
import { PresupuestoDialog } from './PresupuestoDialog';

const proyecto = (extra: Partial<ProyectoRedCampus> = {}): ProyectoRedCampus => ({
  id: 'p1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', tipo: 'Convenio', estado: 'En ejecución', avance: 20,
  responsable: 'lider@campuslands.com', equipo: [], visiblePara: ['lider@campuslands.com'], ...extra,
});

const financiero = (extra: Partial<FinancieroProyectoRedCampus> = {}): FinancieroProyectoRedCampus => ({
  id: 'p1', proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', presupuestoTotal: 100_000_000,
  aporteCampuslands: 40_000_000, aporteAliado: 30_000_000, aporteTerceros: 10_000_000, estadoValidacion: 'En elaboración', ...extra,
});

const movimiento = (extra: Partial<MovimientoFinancieroRedCampus> = {}): MovimientoFinancieroRedCampus => ({
  id: 'm1', proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', tipo: 'Desembolso', monto: 5_000_000, fecha: '2026-11-05', concepto: 'Primer desembolso', ...extra,
});

const PERMISOS_FIN = { email: 'fin@campuslands.com', funcion: 'Dirección Financiera', lee: { financiero: true, movimientos: true, proyectos: true }, escribe: { financiero: true, movimientos: true } };
const PERMISOS_LIDER = { email: 'lider@campuslands.com', funcion: 'Líder', lee: { financiero: true, movimientos: true, proyectos: true }, escribe: { financiero: false, movimientos: false } };
const PERMISOS_GESTOR = { email: 'gestor@campuslands.com', funcion: 'Gestor de proyectos', lee: { financiero: false, movimientos: false, proyectos: true }, escribe: { financiero: false, movimientos: false } };

/** Los pesos tal como los muestra `formatCurrency` (el espacio entre el signo y la cifra es un espacio duro), para buscar texto sin depender de él. */
const sinEspaciosDuros = (texto: string) => texto.split(String.fromCharCode(160)).join(' ');

beforeEach(() => {
  vi.clearAllMocks();
  for (const f of [mocks.guardar, mocks.validar, mocks.eliminarPresupuesto, mocks.registrar, mocks.actualizarMov, mocks.eliminarMov]) f.mockResolvedValue(undefined);
  mocks.permisos = PERMISOS_FIN;
  mocks.proyectos = [proyecto()];
  mocks.financieros = [];
  mocks.movimientos = [];
});

const dibujarPagina = () => render(<MemoryRouter><FinanzasRedCampusPage /></MemoryRouter>);

describe('FinanzasRedCampusPage', () => {
  it('un proyecto sin presupuesto lo dice y ofrece registrarlo a Dirección Financiera', () => {
    dibujarPagina();
    expect(screen.getByText('Réplica regional')).toBeInTheDocument();
    expect(screen.getByText('Sin presupuesto')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Registrar el presupuesto de Réplica regional/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Validar el presupuesto/ })).toBeNull();
  });

  /** Las cifras de la tarjeta de un proyecto, en el orden en que se muestran: presupuesto, ejecutado, saldo y, si hay, lo que falta o sobra de aportes. */
  const cifrasDe = (nombre: string) => within(screen.getByText(nombre).closest('li') as HTMLElement).getAllByRole('definition').map((d) => sinEspaciosDuros(d.textContent ?? ''));

  it('con presupuesto y movimientos muestra el presupuesto, lo ejecutado, el saldo, el porcentaje y lo que falta por financiar', () => {
    mocks.financieros = [financiero()];
    mocks.movimientos = [movimiento({ monto: 20_000_000 }), movimiento({ id: 'm2', tipo: 'Inversión', monto: 10_000_000 }), movimiento({ id: 'm3', tipo: 'Aporte recibido', monto: 50_000_000 })];
    dibujarPagina();
    expect(screen.getByRole('progressbar', { name: 'Ejecutado 30 %' })).toBeInTheDocument();
    expect(cifrasDe('Réplica regional')).toEqual(['$ 100.000.000', '$ 30.000.000', '$ 70.000.000', '$ 20.000.000']);
    const fila = screen.getByText('Réplica regional').closest('li') as HTMLElement;
    expect(within(fila).getByText('En elaboración')).toBeInTheDocument();
    expect(within(fila).getByText('Por financiar')).toBeInTheDocument();
  });

  it('lo ejecutado por encima del presupuesto se marca en rojo', () => {
    mocks.financieros = [financiero({ presupuestoTotal: 10_000_000 })];
    mocks.movimientos = [movimiento({ monto: 15_000_000 })];
    dibujarPagina();
    expect(screen.getByRole('progressbar', { name: 'Ejecutado 150 %' })).toBeInTheDocument();
    const [, , saldo] = within(screen.getByText('Réplica regional').closest('li') as HTMLElement).getAllByRole('definition');
    expect(sinEspaciosDuros(saldo.textContent ?? '')).toBe('-$ 5.000.000');
    expect(saldo.className).toContain('text-destructive');
  });

  it('la franja de arriba suma los presupuestos, lo ejecutado y los aportes recibidos', () => {
    mocks.proyectos = [proyecto(), proyecto({ id: 'p2', nombre: 'Segundo convenio' })];
    mocks.financieros = [financiero(), financiero({ id: 'p2', proyectoId: 'p2', proyectoNombre: 'Segundo convenio', presupuestoTotal: 50_000_000, estadoValidacion: 'Validado' })];
    mocks.movimientos = [movimiento({ monto: 10_000_000 }), movimiento({ id: 'm2', proyectoId: 'p2', monto: 5_000_000 }), movimiento({ id: 'm3', tipo: 'Aporte recibido', monto: 20_000_000 })];
    dibujarPagina();
    const cifra = (etiqueta: string) => sinEspaciosDuros(screen.getByLabelText(new RegExp(`^${etiqueta}:`)).getAttribute('aria-label') ?? '');
    expect(cifra('Presupuesto total')).toBe('Presupuesto total: $ 150.000.000');
    expect(cifra('Ejecutado')).toBe('Ejecutado: $ 15.000.000');
    expect(cifra('Aportes recibidos')).toBe('Aportes recibidos: $ 20.000.000');
  });

  it('Dirección Financiera tiene editar, validar y eliminar en «⋯»; el Líder solo ve los movimientos', async () => {
    const user = userEvent.setup();
    mocks.financieros = [financiero()];
    const { unmount } = dibujarPagina();
    expect(screen.getByRole('button', { name: /Movimientos de/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    for (const nombre of [/Editar el presupuesto de/, /Validar el presupuesto de/, /Eliminar el presupuesto de/]) expect(await screen.findByRole('menuitem', { name: nombre })).toBeInTheDocument();
    unmount();

    mocks.permisos = PERMISOS_LIDER;
    dibujarPagina();
    expect(screen.getByRole('button', { name: /Movimientos de/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Más acciones de/ })).toBeNull();
    for (const nombre of [/Editar el presupuesto/, /Registrar el presupuesto/, /Validar/, /Eliminar el presupuesto/]) expect(screen.queryByRole('button', { name: nombre })).toBeNull();
    expect(screen.getByText(/Solo lectura: el presupuesto ni los movimientos/)).toBeInTheDocument();
  });

  it('el Gestor ve que no tiene acceso a lo financiero y no se le muestra ninguna cifra', () => {
    mocks.permisos = PERMISOS_GESTOR;
    mocks.financieros = [financiero()];
    dibujarPagina();
    expect(screen.getByText('Sin acceso a lo financiero')).toBeInTheDocument();
    expect(screen.queryByText('Réplica regional')).toBeNull();
    expect(screen.queryByText(/100\.000\.000/)).toBeNull();
  });

  it('validar pide el motivo y cambia la validación una sola vez; uno validado se devuelve a elaboración', async () => {
    const user = userEvent.setup();
    const f = financiero();
    mocks.financieros = [f];
    const { unmount } = dibujarPagina();
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Validar el presupuesto de/ }));
    expect(await screen.findByText('Qué se verificó')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Qué se verificó/), 'ok');
    await user.click(screen.getByRole('button', { name: 'Validar presupuesto' }));
    expect(mocks.validar).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText(/Qué se verificó/));
    await user.type(screen.getByLabelText(/Qué se verificó/), 'Cuadra con el convenio firmado');
    await user.click(screen.getByRole('button', { name: 'Validar presupuesto' }));
    await waitFor(() => expect(mocks.validar).toHaveBeenCalledWith(f, 'Validado', 'fin@campuslands.com', 'Cuadra con el convenio firmado'));
    unmount();

    const validado = financiero({ estadoValidacion: 'Validado' });
    mocks.financieros = [validado];
    dibujarPagina();
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Devolver a elaboración el presupuesto de/ }));
    await user.type(await screen.findByLabelText(/Por qué se devuelve/), 'Hay que corregir un aporte');
    await user.click(screen.getByRole('button', { name: 'Devolver a elaboración' }));
    await waitFor(() => expect(mocks.validar).toHaveBeenCalledWith(validado, 'En elaboración', 'fin@campuslands.com', 'Hay que corregir un aporte'));
  });

  it('filtra por presupuesto: los que no tienen, los que están en elaboración y los validados', async () => {
    const user = userEvent.setup();
    mocks.proyectos = [proyecto(), proyecto({ id: 'p2', nombre: 'Segundo convenio' }), proyecto({ id: 'p3', nombre: 'Tercer proyecto' })];
    mocks.financieros = [financiero(), financiero({ id: 'p2', proyectoId: 'p2', proyectoNombre: 'Segundo convenio', estadoValidacion: 'Validado' })];
    dibujarPagina();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    await user.click(await screen.findByRole('combobox', { name: /Filtrar por presupuesto/ }));
    await user.click(await screen.findByRole('option', { name: 'Sin presupuesto' }));
    await waitFor(() => expect(screen.queryByText('Réplica regional')).toBeNull());
    expect(screen.getByText('Tercer proyecto')).toBeInTheDocument();
  });
});

describe('PresupuestoDialog', () => {
  const abrir = (extra: Partial<React.ComponentProps<typeof PresupuestoDialog>> = {}) =>
    render(<PresupuestoDialog open onOpenChange={vi.fn()} proyecto={proyecto()} {...extra} />);

  it('registrar: guarda las cifras tecleadas, nace sin presupuesto anterior y muestra cuánto falta por financiar', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    abrir({ onOpenChange: alCerrar });
    await user.type(screen.getByLabelText('Presupuesto total'), '100000000');
    await user.type(screen.getByLabelText('Aporte de Campuslands'), '40000000');
    await user.type(screen.getByLabelText('Aporte del aliado'), '30000000');
    expect(sinEspaciosDuros(screen.getByText(/Aportes comprometidos/).textContent ?? '')).toContain('faltan por financiar $ 30.000.000');
    await user.click(screen.getByRole('button', { name: 'Registrar presupuesto' }));
    await waitFor(() => expect(mocks.guardar).toHaveBeenCalledTimes(1));
    expect(mocks.guardar).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'p1' }), null,
      expect.objectContaining({ presupuestoTotal: 100_000_000, aporteCampuslands: 40_000_000, aporteAliado: 30_000_000, aporteTerceros: 0 }),
      'fin@campuslands.com', undefined,
    );
    expect(alCerrar).toHaveBeenCalledWith(false);
  });

  it('en elaboración, cambiar una cifra no pide motivo', async () => {
    const user = userEvent.setup();
    abrir({ financiero: financiero() });
    expect(screen.queryByLabelText(/Motivo del cambio/)).toBeNull();
    await user.type(screen.getByLabelText('Aporte de terceros'), '0');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.guardar).toHaveBeenCalledTimes(1));
    expect(mocks.guardar.mock.calls[0][4]).toBeUndefined();
  });

  it('validado, cambiar una cifra pide el motivo y no guarda sin él; las notas no lo piden', async () => {
    const user = userEvent.setup();
    abrir({ financiero: financiero({ estadoValidacion: 'Validado' }) });
    expect(screen.getByText(/Este presupuesto está validado/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Motivo del cambio/)).toBeNull();

    await user.clear(screen.getByLabelText('Presupuesto total'));
    await user.type(screen.getByLabelText('Presupuesto total'), '150000000');
    expect(await screen.findByLabelText(/Motivo del cambio/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(mocks.guardar).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Motivo del cambio/), 'Se amplió el alcance');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.guardar).toHaveBeenCalledTimes(1));
    expect(mocks.guardar.mock.calls[0][2]).toMatchObject({ presupuestoTotal: 150_000_000 });
    expect(mocks.guardar.mock.calls[0][4]).toBe('Se amplió el alcance');
  });

  it('si el store falla, avisa y el diálogo se queda abierto', async () => {
    const user = userEvent.setup();
    mocks.guardar.mockRejectedValue(new Error('No hay permiso'));
    const alCerrar = vi.fn();
    abrir({ onOpenChange: alCerrar });
    await user.click(screen.getByRole('button', { name: 'Registrar presupuesto' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo guardar el presupuesto', { description: 'No hay permiso' }));
    expect(alCerrar).not.toHaveBeenCalledWith(false);
  });
});

describe('MovimientoDialog', () => {
  const abrir = (extra: Partial<React.ComponentProps<typeof MovimientoDialog>> = {}) =>
    render(<MovimientoDialog open onOpenChange={vi.fn()} proyecto={proyecto()} {...extra} />);

  it('registrar: pide monto mayor que 0 y concepto, y no escribe nada si faltan', async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(screen.getByRole('button', { name: 'Registrar movimiento' }));
    expect(await screen.findByText('El monto debe ser mayor que 0.')).toBeInTheDocument();
    expect(screen.getByText('Describe el concepto.')).toBeInTheDocument();
    expect(mocks.registrar).not.toHaveBeenCalled();
  });

  it('registrar: guarda el movimiento del proyecto, por defecto un desembolso de hoy', async () => {
    const user = userEvent.setup();
    abrir();
    await user.type(screen.getByLabelText(/Monto/), '5000000');
    await user.type(screen.getByLabelText(/Concepto/), 'Primer desembolso');
    await user.click(screen.getByRole('button', { name: 'Registrar movimiento' }));
    await waitFor(() => expect(mocks.registrar).toHaveBeenCalledTimes(1));
    expect(mocks.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'p1' }),
      expect.objectContaining({ tipo: 'Desembolso', monto: 5_000_000, concepto: 'Primer desembolso' }),
      'fin@campuslands.com',
    );
  });

  it('editar: cambiar solo el concepto no pide motivo; cambiar el monto sí y no guarda sin él', async () => {
    const user = userEvent.setup();
    const m = movimiento();
    abrir({ movimiento: m });
    expect(screen.queryByLabelText(/Motivo del cambio de monto/)).toBeNull();
    await user.type(screen.getByLabelText(/Concepto/), ' (ajustado)');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizarMov).toHaveBeenCalledTimes(1));
    expect(mocks.actualizarMov.mock.calls[0][3]).toBeUndefined();

    mocks.actualizarMov.mockClear();
    await user.clear(screen.getByLabelText(/Monto/));
    await user.type(screen.getByLabelText(/Monto/), '6000000');
    expect(await screen.findByLabelText(/Motivo del cambio de monto/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(mocks.actualizarMov).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/Motivo del cambio de monto/), 'Corrección de la factura');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizarMov).toHaveBeenCalledTimes(1));
    expect(mocks.actualizarMov.mock.calls[0][1]).toMatchObject({ monto: 6_000_000 });
    expect(mocks.actualizarMov.mock.calls[0][3]).toBe('Corrección de la factura');
  });

  it('al editar no se ofrece cambiar el tipo', () => {
    abrir({ movimiento: movimiento() });
    expect(screen.queryByText('Tipo')).toBeNull();
  });
});

describe('MovimientosDialog', () => {
  const abrir = (financieroDelProyecto: FinancieroProyectoRedCampus | null = financiero()) => render(<MovimientosDialog open onOpenChange={vi.fn()} proyecto={proyecto()} financiero={financieroDelProyecto} />);

  it('sin movimientos lo dice y, sin presupuesto, no calcula un saldo', () => {
    abrir(null);
    expect(screen.getByText('Este proyecto aún no tiene movimientos.')).toBeInTheDocument();
    expect(screen.getByText('Sin presupuesto')).toBeInTheDocument();
  });

  it('resume lo recibido, lo ejecutado y el saldo, y lista cada movimiento con su tipo y su monto', () => {
    mocks.movimientos = [
      movimiento({ monto: 20_000_000 }), movimiento({ id: 'm2', tipo: 'Inversión', monto: 10_000_000, concepto: 'Equipos' }),
      movimiento({ id: 'm3', tipo: 'Aporte recibido', monto: 50_000_000, concepto: 'Aporte del municipio' }), movimiento({ id: 'm4', proyectoId: 'otro', concepto: 'De otro proyecto' }),
    ];
    abrir();
    const valores = screen.getAllByRole('definition').map((d) => sinEspaciosDuros(d.textContent ?? ''));
    expect(valores).toEqual(['$ 50.000.000', '$ 30.000.000', '$ 70.000.000']);
    expect(screen.getByText('Equipos')).toBeInTheDocument();
    expect(screen.getByText('Aporte recibido')).toBeInTheDocument();
    expect(screen.queryByText('De otro proyecto')).toBeNull();
  });

  it('avisa si lo ejecutado supera el presupuesto', () => {
    mocks.movimientos = [movimiento({ monto: 150_000_000 })];
    abrir();
    expect(screen.getByRole('alert')).toHaveTextContent('Lo ejecutado supera el presupuesto del proyecto.');
  });

  it('Dirección Financiera ve nuevo, editar y eliminar; el Líder solo mira', () => {
    mocks.movimientos = [movimiento()];
    const { unmount } = abrir();
    for (const nombre of [/Nuevo movimiento/, /Editar Primer desembolso/, /Eliminar Primer desembolso/]) expect(screen.getByRole('button', { name: nombre })).toBeInTheDocument();
    unmount();

    mocks.permisos = PERMISOS_LIDER;
    abrir();
    expect(screen.getByText('Primer desembolso')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nuevo movimiento|Editar|Eliminar/ })).toBeNull();
  });

  it('eliminar un movimiento exige motivo y lo manda al store', async () => {
    const user = userEvent.setup();
    const m = movimiento();
    mocks.movimientos = [m];
    abrir();
    await user.click(screen.getByRole('button', { name: /Eliminar Primer desembolso/ }));
    await user.type(await screen.findByLabelText(/Motivo/), 'Registrado dos veces');
    await user.click(screen.getByRole('button', { name: 'Eliminar movimiento' }));
    await waitFor(() => expect(mocks.eliminarMov).toHaveBeenCalledWith(m, 'Registrado dos veces', 'fin@campuslands.com'));
  });
});
