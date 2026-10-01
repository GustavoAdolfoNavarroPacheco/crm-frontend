import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { crear, toastError, usuario, datos, permisos, oportunidades } = vi.hoisted(() => ({
  // Referencias estables: el diálogo reinicia su estado cuando cambia `currentUser` u `oportunidadFija`.
  usuario: { currentUser: { email: 'ana@fullservices.co' } },
  datos: { allowedUsers: [{ id: 'u1', email: 'ana@fullservices.co', nombre: 'Ana', roles: ['tech-leap'] }] },
  permisos: { vacantes: true, funcion: undefined },
  oportunidades: [] as unknown[],
  crear: vi.fn().mockResolvedValue('v-nueva'),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => usuario }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => datos }));
vi.mock('@/lib/toast', () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock('../data/vacantesStore', () => ({ crearVacanteTechLeap: crear, actualizarVacanteTechLeap: vi.fn() }));
vi.mock('../data/oportunidadesStore', () => ({ useOportunidadesTechLeap: () => oportunidades }));
vi.mock('../hooks/usePermisosEscrituraTechLeap', () => ({
  usePermisosEscrituraTechLeap: () => permisos,
  textoSoloLectura: () => 'Solo lectura',
}));

import { VacanteDialog } from './VacanteDialog';
import type { OportunidadTechLeap } from '../data/oportunidadesData';

const oportunidadFija = { id: 'o1', nombre: 'Staffing Q4', empresaId: 'e1', empresaNombre: 'Acme', modalidad: 'Staffing', etapa: 'Ganada' } as OportunidadTechLeap;

describe('VacanteDialog (nueva vacante desde una oportunidad)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('muestra la oportunidad de origen fija y no deja guardar sin título', async () => {
    const user = userEvent.setup();
    render(<VacanteDialog open onOpenChange={() => {}} oportunidadFija={oportunidadFija} />);

    expect(screen.getByText('Staffing Q4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Crear vacante|Guardar/ }));

    expect(crear).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Revisa: Título.');
  });

  it('una fecha de inicio con formato inválido se marca y bloquea el guardado', async () => {
    const user = userEvent.setup();
    render(<VacanteDialog open onOpenChange={() => {}} oportunidadFija={oportunidadFija} />);

    await user.type(screen.getByLabelText(/Título de la vacante/), 'Dev React');
    await user.type(screen.getByLabelText(/Inicio esperado/), '2026-10-01');

    expect(await screen.findByText('Usa el formato DD/MM/AAAA.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Crear vacante|Guardar/ })).toBeDisabled();
  });

  it('crea la vacante heredando empresa y oportunidad de origen', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    render(<VacanteDialog open onOpenChange={alCerrar} oportunidadFija={oportunidadFija} />);

    await user.type(screen.getByLabelText(/Título de la vacante/), '  Dev React  ');
    await user.click(screen.getByRole('button', { name: /Crear vacante|Guardar/ }));

    await waitFor(() => expect(crear).toHaveBeenCalledTimes(1));
    expect(crear.mock.calls[0][0]).toMatchObject({ oportunidadId: 'o1', empresaId: 'e1', empresaNombre: 'Acme', titulo: 'Dev React', responsable: 'ana@fullservices.co' });
    expect(crear.mock.calls[0][1]).toBe('ana@fullservices.co');
    await waitFor(() => expect(alCerrar).toHaveBeenCalledWith(false));
  });
});
