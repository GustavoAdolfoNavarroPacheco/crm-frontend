import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { guardar, toastError, toastOk, usuario } = vi.hoisted(() => ({
  guardar: vi.fn().mockResolvedValue(undefined),
  toastError: vi.fn(),
  toastOk: vi.fn(),
  // Referencia estable: el diálogo reinicia su estado cuando cambian sus dependencias.
  usuario: { currentUser: { email: 'ana@campuslands.com' } },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => usuario }));
vi.mock('@/lib/toast', () => ({ toast: { error: toastError, success: toastOk } }));
vi.mock('../data/parametrosCotizacionStore', () => ({ guardarParametrosCotizacion: guardar }));

import { ParametrosCotizacionDialog } from './ParametrosCotizacionDialog';
import { PARAMETROS_COTIZACION_POR_DEFECTO as DEFECTO } from '../data/parametrosCotizacionData';

const montar = (alCerrar = vi.fn(), guardados = false) =>
  render(<ParametrosCotizacionDialog open onOpenChange={alCerrar} parametros={DEFECTO} guardados={guardados} />);

describe('ParametrosCotizacionDialog', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('muestra los parámetros vigentes y los salarios de cada perfil', () => {
    montar();
    expect(screen.getByLabelText(/Carga laboral/)).toHaveValue('1.405');
    expect(screen.getByLabelText(/Horas por jornada/)).toHaveValue('8');
    expect(screen.getByText('Aún no hay valores guardados: se muestran los del código.')).toBeInTheDocument();
    expect(screen.getByLabelText('Básico de BackEnd Senior')).toBeInTheDocument();
    expect(screen.getAllByRole('row').length).toBe(DEFECTO.roles.length + 1); // + encabezado
  });

  it('indica cuando los valores ya están guardados', () => {
    montar(vi.fn(), true);
    expect(screen.getByText(/Valores guardados en el CRM/)).toBeInTheDocument();
  });

  it('guarda los cambios (decimales con coma incluidos) con el correo de quien los hizo y cierra', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    montar(alCerrar);

    const carga = screen.getByLabelText(/Carga laboral/);
    await user.clear(carga);
    await user.type(carga, '1,5');
    await user.click(screen.getByRole('button', { name: 'Guardar parámetros' }));

    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(1));
    const [parametros, quien] = guardar.mock.calls[0];
    expect(quien).toBe('ana@campuslands.com');
    expect(parametros.cargaLaboral).toBe(1.5);
    expect(parametros.horasMensuales).toBe(DEFECTO.horasMensuales);
    expect(parametros.roles).toHaveLength(DEFECTO.roles.length);
    expect(toastOk).toHaveBeenCalled();
    await waitFor(() => expect(alCerrar).toHaveBeenCalledWith(false));
  });

  it('el AIU se muestra y se edita en porcentaje (10 %), y se guarda como fracción (0,15)', async () => {
    const user = userEvent.setup();
    montar();
    const aiu = screen.getByLabelText(/AIU/);
    expect(aiu).toHaveValue('10');
    await user.clear(aiu);
    await user.type(aiu, '15');
    await user.click(screen.getByRole('button', { name: 'Guardar parámetros' }));

    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(1));
    expect(guardar.mock.calls[0][0].aiu).toBeCloseTo(0.15, 10);
  });

  it('un AIU fuera de 0 a 100 no se guarda y se explica', async () => {
    const user = userEvent.setup();
    montar();
    const aiu = screen.getByLabelText(/AIU/);
    await user.clear(aiu);
    await user.type(aiu, '150');
    await user.click(screen.getByRole('button', { name: 'Guardar parámetros' }));
    expect(await screen.findByText(/porcentaje entre 0 y 100/)).toBeInTheDocument();
    expect(guardar).not.toHaveBeenCalled();
  });

  describe('de un proyecto', () => {
    const montarProyecto = (onGuardar = vi.fn().mockResolvedValue(undefined), guardados = false) => {
      const referencia = { ...DEFECTO, aiu: 0.4 };
      render(<ParametrosCotizacionDialog open onOpenChange={vi.fn()} alcance="proyecto" parametros={referencia} referencia={referencia} guardados={guardados} onGuardar={onGuardar} />);
      return onGuardar;
    };

    it('dice que usa los valores por defecto mientras no tenga propios, y parte de ellos', () => {
      montarProyecto();
      expect(screen.getByText('Parámetros de este proyecto')).toBeInTheDocument();
      expect(screen.getByText(/usa los valores por defecto/)).toBeInTheDocument();
      expect(screen.getByLabelText(/AIU/)).toHaveValue('40');
    });

    it('guarda en el proyecto (no en los valores por defecto globales) lo que se edita', async () => {
      const user = userEvent.setup();
      const onGuardar = montarProyecto();
      const aiu = screen.getByLabelText(/AIU/);
      await user.clear(aiu);
      await user.type(aiu, '25');
      await user.click(screen.getByRole('button', { name: 'Guardar parámetros' }));

      await waitFor(() => expect(onGuardar).toHaveBeenCalledTimes(1));
      expect(onGuardar.mock.calls[0][0].aiu).toBeCloseTo(0.25, 10);
      expect(guardar).not.toHaveBeenCalled();
      expect(toastOk).toHaveBeenCalledWith('Parámetros del proyecto guardados', expect.anything());
    });

    it('«Usar los por defecto» devuelve el formulario a los valores por defecto vigentes (no a los del código)', async () => {
      const user = userEvent.setup();
      const onGuardar = montarProyecto(undefined, true);
      const aiu = screen.getByLabelText(/AIU/);
      await user.clear(aiu);
      await user.type(aiu, '5');
      await user.click(screen.getByRole('button', { name: /Usar los por defecto/ }));
      expect(screen.getByLabelText(/AIU/)).toHaveValue('40');
      await user.click(screen.getByRole('button', { name: 'Guardar parámetros' }));
      await waitFor(() => expect(onGuardar).toHaveBeenCalledTimes(1));
      expect(onGuardar.mock.calls[0][0].aiu).toBe(0.4);
    });
  });

  it('un monto editado de un perfil llega al guardado', async () => {
    const user = userEvent.setup();
    montar();
    const basico = screen.getByLabelText('Básico de BackEnd Senior');
    await user.clear(basico);
    await user.type(basico, '5000000');
    await user.click(screen.getByRole('button', { name: 'Guardar parámetros' }));

    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(1));
    expect(guardar.mock.calls[0][0].roles.find((r: { id: string }) => r.id === 'BS').basico).toBe(5000000);
  });

  it('no guarda valores inválidos: marca los campos y avisa', async () => {
    const user = userEvent.setup();
    montar();
    const carga = screen.getByLabelText(/Carga laboral/);
    await user.clear(carga);
    await user.type(carga, '0');
    const jornada = screen.getByLabelText(/Horas por jornada/);
    await user.clear(jornada);
    await user.type(jornada, '30');
    await user.click(screen.getByRole('button', { name: 'Guardar parámetros' }));

    expect(guardar).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Revisa los campos marcados.');
    expect(await screen.findByText('Un número entre 1 y 3 (p. ej. 1,405).')).toBeInTheDocument();
    expect(screen.getByText('Horas por día, entre 1 y 24.')).toBeInTheDocument();
  });

  it('«Valores por defecto» restablece lo que se hubiera cambiado', async () => {
    const user = userEvent.setup();
    montar();
    const carga = screen.getByLabelText(/Carga laboral/);
    await user.clear(carga);
    await user.type(carga, '2');
    await user.click(screen.getByRole('button', { name: /Valores por defecto/ }));
    expect(carga).toHaveValue('1.405');
  });

  it('si el guardado falla (p. ej. reglas sin desplegar) avisa con el motivo y no cierra', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    guardar.mockRejectedValueOnce(new Error('Missing or insufficient permissions.'));
    montar(alCerrar);
    await user.click(screen.getByRole('button', { name: 'Guardar parámetros' }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('No se pudieron guardar los parámetros', { description: 'Missing or insufficient permissions.' }));
    expect(alCerrar).not.toHaveBeenCalled();
    const filas = within(screen.getByRole('table', { name: 'Salarios por perfil' })).getAllByRole('row');
    expect(filas.length).toBeGreaterThan(1);
  });
});
