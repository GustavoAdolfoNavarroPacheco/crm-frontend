import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { vacantes, permisos, auth, datos } = vi.hoisted(() => ({
  vacantes: [
    { id: 'v1', titulo: 'Dev React', empresaNombre: 'Acme', modalidadTrabajo: 'Remoto', tipoVinculacion: 'Staffing', responsable: 'ana@x.com', cantidadVacantes: 2, estado: 'Abierta', fechaEsperadaInicio: '', createdAt: '2026-09-01T00:00:00Z' },
    { id: 'v2', titulo: 'Analista QA', empresaNombre: 'Globex', modalidadTrabajo: 'Presencial', tipoVinculacion: 'Talent Pool', responsable: 'ana@x.com', cantidadVacantes: 1, estado: 'Cubierta', fechaEsperadaInicio: '', createdAt: '2026-09-02T00:00:00Z' },
  ],
  permisos: { vacantes: true, funcion: undefined },
  auth: { currentUser: { email: 'ana@x.com' }, roles: ['tech-leap'] },
  datos: { allowedUsers: [{ id: 'u1', email: 'ana@x.com', nombre: 'Ana', roles: ['tech-leap'] }] },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => datos }));
vi.mock('../data/vacantesStore', () => ({ useVacantesTechLeap: () => vacantes, eliminarVacanteTechLeap: vi.fn() }));
vi.mock('../data/postulacionesStore', () => ({ usePostulacionesTechLeap: () => [] }));
vi.mock('../hooks/usePermisosEscrituraTechLeap', () => ({
  usePermisosEscrituraTechLeap: () => permisos,
  textoSoloLectura: () => 'Solo lectura',
}));
// Los diálogos tienen sus propias pruebas; aquí solo importa que la página los abra.
vi.mock('../components/VacanteDialog', () => ({
  VacanteDialog: ({ open, vacante }: { open: boolean; vacante?: { titulo: string } | null }) =>
    open ? <div role="dialog">{vacante ? `Editando ${vacante.titulo}` : 'Nueva vacante'}</div> : null,
}));
vi.mock('../components/PostulacionesVacanteDialog', () => ({ PostulacionesVacanteDialog: () => null }));

import VacantesTechLeapPage from './VacantesTechLeapPage';

describe('VacantesTechLeapPage', () => {
  it('lista las vacantes de la colección', () => {
    render(<VacantesTechLeapPage />);
    expect(screen.getByText('Dev React')).toBeInTheDocument();
    expect(screen.getByText('Analista QA')).toBeInTheDocument();
  });

  it('la búsqueda filtra por título o empresa', async () => {
    const user = userEvent.setup();
    render(<VacantesTechLeapPage />);

    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    await user.type(screen.getByPlaceholderText('Vacante o empresa…'), 'globex');

    expect(screen.queryByText('Dev React')).toBeNull();
    expect(screen.getByText('Analista QA')).toBeInTheDocument();
  });

  it('«Nueva Vacante» abre el diálogo de creación', async () => {
    const user = userEvent.setup();
    render(<VacantesTechLeapPage />);

    await user.click(screen.getByRole('button', { name: /Nueva Vacante/ }));
    expect(within(screen.getByRole('dialog')).getByText('Nueva vacante')).toBeInTheDocument();
  });

  it('el botón de crear se deshabilita sin permiso de escritura', () => {
    permisos.vacantes = false;
    render(<VacantesTechLeapPage />);
    expect(screen.getByRole('button', { name: /Nueva Vacante/ })).toBeDisabled();
    permisos.vacantes = true;
  });
});
