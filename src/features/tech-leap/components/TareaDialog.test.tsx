import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { crear, actualizar, toastError, usuario } = vi.hoisted(() => ({
  // Referencia estable: el diálogo reinicia su estado cuando cambia `currentUser`.
  usuario: { currentUser: { email: 'ana@fullservices.co' } },
  crear: vi.fn().mockResolvedValue(undefined),
  actualizar: vi.fn().mockResolvedValue(undefined),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => usuario }));
const datos = { allowedUsers: [{ id: 'u1', email: 'ana@fullservices.co', nombre: 'Ana', roles: ['tech-leap'] }] };
vi.mock('@/contexts/DataContext', () => ({
  useData: () => datos,
}));
vi.mock('@/lib/toast', () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock('../data/tareasTechLeapStore', () => ({
  crearTareaTechLeap: crear, actualizarTareaTechLeap: actualizar, eliminarTareaTechLeap: vi.fn(),
}));
vi.mock('../data/oportunidadesStore', () => ({ useOportunidadesTechLeap: () => [] }));
vi.mock('../data/vacantesStore', () => ({ useVacantesTechLeap: () => [{ id: 'v1', titulo: 'Dev React' }] }));
vi.mock('../data/candidatosStore', () => ({ useCandidatosTechLeap: () => [] }));
vi.mock('../data/vinculacionesStore', () => ({ useVinculacionesTechLeap: () => [] }));

import { TareaDialog } from './TareaDialog';

describe('TareaDialog', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('no guarda una tarea vacía: avisa qué falta y marca los campos tras el intento', async () => {
    const user = userEvent.setup();
    render(<TareaDialog open onOpenChange={() => {}} />);
    expect(screen.queryByText('Este campo es obligatorio.')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Crear tarea' }));

    expect(crear).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Revisa: Título, Fecha de vencimiento.');
    expect((await screen.findAllByText('Este campo es obligatorio.')).length).toBeGreaterThan(0);
  });

  it('crea la tarea con título y fecha (el responsable es quien la crea)', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    render(<TareaDialog open onOpenChange={alCerrar} />);

    await user.type(screen.getByLabelText(/Título/), '  Enviar cotización  ');
    await user.click(screen.getByRole('button', { name: 'Hoy' }));
    await user.click(screen.getByRole('button', { name: 'Crear tarea' }));

    await waitFor(() => expect(crear).toHaveBeenCalledTimes(1));
    expect(crear.mock.calls[0][0]).toMatchObject({
      titulo: 'Enviar cotización', responsable: 'ana@fullservices.co', entidadTipo: 'General', creadoPor: 'ana@fullservices.co',
    });
    await waitFor(() => expect(alCerrar).toHaveBeenCalledWith(false));
  });

  it('una tarea ligada a un tipo de registro exige elegir el registro', async () => {
    const user = userEvent.setup();
    render(<TareaDialog open onOpenChange={() => {}} />);

    await user.type(screen.getByLabelText(/Título/), 'Revisar perfil');
    await user.click(screen.getByRole('button', { name: 'Hoy' }));
    await user.click(screen.getByLabelText('Tipo de registro'));
    await user.click(await screen.findByRole('option', { name: 'Vacante' }));
    await user.click(screen.getByRole('button', { name: 'Crear tarea' }));

    expect(crear).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Revisa: Registro.');
  });
});
