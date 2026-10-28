import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Proyecto } from '@/types';
import { PARAMETROS_COTIZACION_POR_DEFECTO as DEFECTO, valorHoraRol } from '../../data/parametrosCotizacionData';

const mocks = vi.hoisted(() => ({
  updateProyecto: vi.fn(),
  porDefecto: null as unknown,
}));

vi.mock('@/lib/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => ({ updateProyecto: mocks.updateProyecto, empresas: [] }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ isCotizador: false, canModify: true, currentUser: { email: 'ana@campuslands.com' } }) }));
vi.mock('../../data/parametrosCotizacionStore', () => ({
  useParametrosCotizacion: () => ({ parametros: mocks.porDefecto, guardados: true }),
  guardarParametrosCotizacion: vi.fn(),
}));

import { FaseCotizacion } from './FaseCotizacion';
import { formatCurrency } from './cotizacionFormato';

const proyecto = (extra: Partial<Proyecto> = {}) =>
  ({
    id: 'p1',
    nombre: 'Proyecto',
    cotizacion: [{ id: 'm1', nombre: 'Módulo', fase: '1', isOpen: true, dias: { DB: 5 }, children: [] }],
    ...extra,
  }) as unknown as Proyecto;


/** Elementos que muestran este importe (el formato de moneda lleva espacio no separable: se compara sin espacios). */
const sinEspacios = (t: string | null) => (t ?? '').replace(/\s/g, '');
const mostrados = (importe: number) => screen.getAllByText((_, el) => !!el && el.children.length === 0 && sinEspacios(el.textContent) === sinEspacios(formatCurrency(importe)));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updateProyecto.mockResolvedValue(undefined);
  mocks.porDefecto = { ...DEFECTO, aiu: 0.4 };
});

describe('FaseCotizacion: parámetros por proyecto', () => {
  it('sin parámetros propios usa los valores por defecto vigentes y lo dice', () => {
    render(<FaseCotizacion proyecto={proyecto()} />);
    expect(screen.getByText('Este proyecto usa los valores por defecto.')).toBeInTheDocument();
    const costo = 5 * DEFECTO.jornada * valorHoraRol('DB', { ...DEFECTO, aiu: 0.4 });
    expect(mostrados(costo).length).toBeGreaterThan(0);
  });

  it('con parámetros propios (AIU 10 %) calcula con ellos, solo en ese proyecto, y lo dice', () => {
    render(<FaseCotizacion proyecto={proyecto({ parametrosCotizacion: { aiu: 0.1 } })} />);
    expect(screen.getByText('Este proyecto usa parámetros propios.')).toBeInTheDocument();
    const costo = 5 * DEFECTO.jornada * valorHoraRol('DB', { ...DEFECTO, aiu: 0.1 });
    expect(mostrados(costo).length).toBeGreaterThan(0);
  });

  it('editar «Parámetros» guarda en el proyecto solo lo que difiere de los valores por defecto', async () => {
    const user = userEvent.setup();
    render(<FaseCotizacion proyecto={proyecto()} />);
    await user.click(screen.getByRole('button', { name: /^Parámetros$/ }));
    const dialogo = await screen.findByRole('dialog');
    const aiu = within(dialogo).getByLabelText(/AIU/);
    await user.clear(aiu);
    await user.type(aiu, '10');
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar parámetros' }));

    await waitFor(() => expect(mocks.updateProyecto).toHaveBeenCalledTimes(1));
    const [id, datos] = mocks.updateProyecto.mock.calls[0];
    expect(id).toBe('p1');
    expect(datos.parametrosCotizacion).toMatchObject({ aiu: 0.1, cargaLaboral: null, salarioMinimo: null });
    expect(datos.parametrosCotizacion.roles).toBeUndefined();
  });

  it('volver a los valores por defecto deja el proyecto sin parámetros propios (null)', async () => {
    const user = userEvent.setup();
    render(<FaseCotizacion proyecto={proyecto({ parametrosCotizacion: { aiu: 0.1 } })} />);
    await user.click(screen.getByRole('button', { name: /^Parámetros$/ }));
    const dialogo = await screen.findByRole('dialog');
    await user.click(within(dialogo).getByRole('button', { name: /Usar los por defecto/ }));
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar parámetros' }));

    await waitFor(() => expect(mocks.updateProyecto).toHaveBeenCalledTimes(1));
    expect(mocks.updateProyecto.mock.calls[0][1]).toEqual({ parametrosCotizacion: null });
  });

  it('los valores por defecto de todos los proyectos se editan aparte (botón propio) y no tocan el proyecto', async () => {
    const user = userEvent.setup();
    render(<FaseCotizacion proyecto={proyecto()} />);
    await user.click(screen.getByRole('button', { name: 'Valores por defecto' }));
    expect(await screen.findByText('Valores por defecto de la cotización')).toBeInTheDocument();
    expect(mocks.updateProyecto).not.toHaveBeenCalled();
  });
});
