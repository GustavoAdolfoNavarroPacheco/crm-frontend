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
vi.mock('@/lib/toast', () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock('../data/candidatosStore', () => ({
  crearCandidatoTechLeap: crear,
  actualizarCandidatoTechLeap: actualizar,
  useCandidatoTechLeapPorId: () => null,
  uploadHojaVidaCandidato: vi.fn(),
  deleteHojaVidaCandidato: vi.fn(),
  normalizeDocumento: (d: string) => d,
}));
vi.mock('./ActividadesTareasPanel', () => ({ ActividadesTareasPanel: () => <p>Panel de actividades</p> }));
vi.mock('./HistorialTimeline', () => ({ HistorialTimeline: () => <p>Línea de historial</p> }));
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

describe('CandidatoDialog (editar candidato: lectura y botón Editar)', () => {
  beforeEach(() => { vi.clearAllMocks(); permisos.candidatos = true; });

  it('abre en lectura, sin campos editables, con la persona en el encabezado y todo reunido en «Detalles»', () => {
    render(<CandidatoDialog open onOpenChange={() => {}} candidato={candidatoExistente} />);

    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Detalles', 'Soportes', 'Actividades', 'Historial']);
    expect(screen.getByRole('heading', { name: 'Ana Ruiz' })).toBeInTheDocument();
    expect(screen.getByText('Editar candidato')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Nombre completo/)).toBeNull();
    // Datos personales, perfil, disponibilidad y evaluación se leen sin cambiar de pestaña.
    expect(screen.getByText('3001234567')).toBeInTheDocument();
    expect(screen.getByText('ana@correo.com')).toBeInTheDocument();
    expect(screen.getAllByText('3 años').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Inmediata')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Editar/ })).toBeInTheDocument();
  });

  it('«Editar» habilita los campos y «Guardar» envía los cambios sin cerrar el diálogo', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    render(<CandidatoDialog open onOpenChange={alCerrar} candidato={candidatoExistente} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    const nombre = screen.getByLabelText(/Nombre completo/);
    expect(screen.getByLabelText(/Detalle de la experiencia/)).toHaveValue('3 años');
    expect(screen.getByLabelText(/Disponibilidad para iniciar/)).toHaveValue('Inmediata');
    await user.clear(nombre);
    await user.type(nombre, '  Ana María Ruiz  ');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(actualizar).toHaveBeenCalledTimes(1));
    expect(actualizar.mock.calls[0][0]).toBe('c1');
    expect(actualizar.mock.calls[0][1]).toMatchObject({ nombreCompleto: 'Ana María Ruiz', disponibilidad: 'Inmediata', experiencia: '3 años' });
    expect(alCerrar).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByLabelText(/Nombre completo/)).toBeNull());
    expect(screen.getByRole('button', { name: /Editar/ })).toBeInTheDocument();
  });

  it('«Cancelar» descarta lo escrito y vuelve a la lectura', async () => {
    const user = userEvent.setup();
    render(<CandidatoDialog open onOpenChange={() => {}} candidato={candidatoExistente} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.type(screen.getByLabelText(/Nombre completo/), ' extra');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(actualizar).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/Nombre completo/)).toBeNull();
    await user.click(screen.getByRole('button', { name: /Editar/ }));
    expect(screen.getByLabelText(/Nombre completo/)).toHaveValue('Ana Ruiz');
  });

  it('al cambiar de pestaña con cambios sin guardar pide confirmación', async () => {
    const user = userEvent.setup();
    render(<CandidatoDialog open onOpenChange={() => {}} candidato={candidatoExistente} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.type(screen.getByLabelText(/Nombre completo/), ' extra');
    await user.click(screen.getByRole('tab', { name: 'Actividades' }));

    expect(await screen.findByText('Hay cambios sin guardar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByLabelText(/Nombre completo/)).toHaveValue('Ana Ruiz extra');
  });

  it('no guarda con el nombre vacío: nombra el campo, lo marca y sigue en edición', async () => {
    const user = userEvent.setup();
    render(<CandidatoDialog open onOpenChange={() => {}} candidato={candidatoExistente} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.clear(screen.getByLabelText(/Nombre completo/));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(actualizar).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Revisa: Nombre completo.');
    expect((await screen.findAllByText('Este campo es obligatorio.')).length).toBe(1);
  });

  it('sin permiso de escritura no ofrece «Editar»', () => {
    permisos.candidatos = false;
    render(<CandidatoDialog open onOpenChange={() => {}} candidato={candidatoExistente} />);
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull();
  });
});
