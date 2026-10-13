import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { vacantes, permisos, sensibles, auth, datos, carga } = vi.hoisted(() => ({
  vacantes: [
    { id: 'v1', titulo: 'Dev React', empresaNombre: 'Acme', modalidadTrabajo: 'Remoto', tipoVinculacion: 'Staffing', responsable: 'ana@x.com', cantidadVacantes: 2, estado: 'Abierta', fechaEsperadaInicio: '', createdAt: '2026-09-01T00:00:00Z', salarioPresupuesto: 4000000 },
    { id: 'v2', titulo: 'Analista QA', empresaNombre: 'Globex', modalidadTrabajo: 'Presencial', tipoVinculacion: 'Talent Pool', responsable: 'ana@x.com', cantidadVacantes: 1, estado: 'Cubierta', fechaEsperadaInicio: '', createdAt: '2026-09-02T00:00:00Z' },
  ],
  permisos: { vacantes: true, funcion: undefined },
  sensibles: { valoresComerciales: false, valoresVinculacion: false, salarioVacante: true, datosPersonalesCandidato: false, documentosFormalizacion: false },
  auth: { currentUser: { email: 'ana@x.com' }, roles: ['tech-leap'] },
  datos: { allowedUsers: [{ id: 'u1', email: 'ana@x.com', nombre: 'Ana', roles: ['tech-leap'] }] },
  // Mientras `cargando` es true, la página muestra el esqueleto (no el estado vacío).
  carga: { vacantes: false, postulaciones: false },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => datos }));
vi.mock('../data/vacantesStore', () => ({
  useVacantesTechLeapConEstado: () => ({ datos: vacantes, cargando: carga.vacantes }),
  eliminarVacanteTechLeap: vi.fn(),
}));
vi.mock('../data/postulacionesStore', () => ({
  usePostulacionesTechLeapConEstado: () => ({ datos: [], cargando: carga.postulaciones }),
}));
vi.mock('../hooks/usePermisosEscrituraTechLeap', () => ({
  usePermisosEscrituraTechLeap: () => permisos,
  textoSoloLectura: () => 'Solo lectura',
}));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({
  usePermisosSensiblesTechLeap: () => sensibles,
}));
// Los diálogos tienen sus propias pruebas; aquí solo importa que la página los abra.
vi.mock('../components/VacanteDialog', () => ({
  VacanteDialog: ({ open, vacante }: { open: boolean; vacante?: { titulo: string } | null }) =>
    open ? <div role="dialog">{vacante ? `Editando ${vacante.titulo}` : 'Nueva vacante'}</div> : null,
}));
vi.mock('../components/PostulacionesVacanteDialog', () => ({ PostulacionesVacanteDialog: () => null }));

import VacantesTechLeapPage from './VacantesTechLeapPage';

describe('VacantesTechLeapPage', () => {
  it('mientras llegan los datos muestra el esqueleto y no el estado vacío', () => {
    carga.vacantes = true;
    const { container } = render(<VacantesTechLeapPage />);
    expect(screen.queryByText('No hay datos disponibles')).toBeNull();
    expect(screen.queryByText('Dev React')).toBeNull();
    expect(container.querySelectorAll('.esqueleto').length).toBeGreaterThan(0);
    carga.vacantes = false;
  });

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

  it('muestra la columna de presupuesto solo con permiso de salario', () => {
    sensibles.salarioVacante = true;
    const { unmount } = render(<VacantesTechLeapPage />);
    expect(screen.getByText('Presupuesto')).toBeInTheDocument();
    unmount();

    sensibles.salarioVacante = false;
    render(<VacantesTechLeapPage />);
    expect(screen.queryByText('Presupuesto')).toBeNull();
    expect(screen.getByText('Dev React')).toBeInTheDocument();
    sensibles.salarioVacante = true;
  });
});
