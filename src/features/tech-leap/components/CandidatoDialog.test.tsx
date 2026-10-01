import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { crear, toastError, usuario } = vi.hoisted(() => ({
  // Referencia estable: el diálogo reinicia su estado cuando cambia `currentUser`.
  usuario: { currentUser: { email: 'ana@fullservices.co' } },
  crear: vi.fn().mockResolvedValue(undefined),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => usuario }));
vi.mock('@/lib/toast', () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock('../data/candidatosStore', () => ({
  crearCandidatoTechLeap: crear,
  actualizarCandidatoTechLeap: vi.fn(),
  uploadHojaVidaCandidato: vi.fn(),
  deleteHojaVidaCandidato: vi.fn(),
  normalizeDocumento: (d: string) => d,
}));
const permisos = { candidatos: true, funcion: undefined };
vi.mock('../hooks/usePermisosEscrituraTechLeap', () => ({
  usePermisosEscrituraTechLeap: () => permisos,
  textoSoloLectura: () => 'Solo lectura',
}));

import { CandidatoDialog } from './CandidatoDialog';
import type { Candidato } from '../data/candidatosData';

const candidatoExistente = { id: 'c1', nombreCompleto: 'Ana Ruiz', documento: '123', email: 'ana@correo.com', telefono: '3001234567', experiencia: '3 años', habilidadesTecnicas: 'React', disponibilidad: 'Inmediata' } as Candidato;

describe('CandidatoDialog (nuevo candidato)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('no guarda sin nombre ni documento y nombra los campos pendientes', async () => {
    const user = userEvent.setup();
    render(<CandidatoDialog open onOpenChange={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Agregar candidato' }));

    expect(crear).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Revisa: Nombre completo, Documento.');
    expect((await screen.findAllByText('Este campo es obligatorio.')).length).toBe(2);
  });

  it('un correo mal escrito se marca al instante y bloquea el guardado', async () => {
    const user = userEvent.setup();
    render(<CandidatoDialog open onOpenChange={() => {}} />);

    await user.type(screen.getByLabelText(/Nombre completo/), 'Ana Ruiz');
    await user.type(screen.getByLabelText(/Documento/), '1020304050');
    await user.type(screen.getByLabelText(/Correo/), 'ana-sin-arroba');

    expect(await screen.findByText('Revisa el formato: nombre@dominio.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agregar candidato' })).toBeDisabled();
    expect(crear).not.toHaveBeenCalled();
  });

  it('crea el candidato con los datos recortados y quien lo registra', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    render(<CandidatoDialog open onOpenChange={alCerrar} />);

    await user.type(screen.getByLabelText(/Nombre completo/), '  Ana Ruiz  ');
    await user.type(screen.getByLabelText(/Documento/), '1020304050');
    await user.type(screen.getByLabelText(/Correo/), 'ana@correo.com');
    await user.click(screen.getByRole('button', { name: 'Agregar candidato' }));

    await waitFor(() => expect(crear).toHaveBeenCalledTimes(1));
    expect(crear.mock.calls[0][0]).toMatchObject({ nombreCompleto: 'Ana Ruiz', documento: '1020304050', email: 'ana@correo.com' });
    expect(crear.mock.calls[0][1]).toBe('ana@fullservices.co');
    await waitFor(() => expect(alCerrar).toHaveBeenCalledWith(false));
  });
});

describe('CandidatoDialog (editar candidato con pestañas)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('reparte el contenido en pestañas y conserva lo escrito al cambiar de una a otra', async () => {
    const user = userEvent.setup();
    render(<CandidatoDialog open onOpenChange={() => {}} candidato={candidatoExistente} />);

    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Información', 'Perfil', 'Disponibilidad', 'Evaluación', 'Soportes', 'Actividades', 'Historial']);
    expect(screen.queryByLabelText(/Detalle de la experiencia/)).toBeNull();

    await user.clear(screen.getByLabelText(/Nombre completo/));
    await user.type(screen.getByLabelText(/Nombre completo/), 'Ana María Ruiz');
    await user.click(screen.getByRole('tab', { name: 'Perfil' }));
    expect(screen.getByLabelText(/Detalle de la experiencia/)).toHaveValue('3 años');
    expect(screen.queryByLabelText(/Nombre completo/)).toBeNull();

    await user.click(screen.getByRole('tab', { name: 'Información' }));
    expect(screen.getByLabelText(/Nombre completo/)).toHaveValue('Ana María Ruiz');
  });

  it('si el guardado falla por un dato de «Información», vuelve a esa pestaña y muestra el error', async () => {
    const user = userEvent.setup();
    render(<CandidatoDialog open onOpenChange={() => {}} candidato={candidatoExistente} />);

    await user.clear(screen.getByLabelText(/Nombre completo/));
    await user.click(screen.getByRole('tab', { name: 'Evaluación' }));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(toastError).toHaveBeenCalledWith('Revisa: Nombre completo.');
    expect(screen.getByRole('tab', { name: 'Información' })).toHaveAttribute('aria-selected', 'true');
    expect((await screen.findAllByText('Este campo es obligatorio.')).length).toBe(1);
  });
});
