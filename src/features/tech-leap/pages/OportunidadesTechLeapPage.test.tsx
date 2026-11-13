import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

const mocks = vi.hoisted(() => ({
  oportunidades: [] as unknown[],
  cargando: false,
  funcion: undefined as string | undefined,
  puedeEscribir: true,
  verValores: true,
  eliminar: vi.fn(),
  cambiarEtapa: vi.fn(),
  exportar: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { email: 'ana@campuslands.com' }, roles: ['tech-leap'] }) }));
vi.mock('@/contexts/DataContext', () => ({
  useData: () => ({ allowedUsers: [{ id: 'ana', email: 'ana@campuslands.com', nombre: 'Ana Pérez', roles: ['tech-leap'], funcionTechLeap: mocks.funcion },
    { id: 'luis', email: 'luis@campuslands.com', nombre: 'Luis Gómez', roles: ['tech-leap'] }] }),
}));
vi.mock('../data/oportunidadesStore', () => ({
  useOportunidadesTechLeapConEstado: () => ({ datos: mocks.oportunidades, cargando: mocks.cargando }),
  eliminarOportunidadTechLeap: mocks.eliminar,
  exportarOportunidadesTechLeapCSV: mocks.exportar,
  cambiarEtapaOportunidadTechLeap: mocks.cambiarEtapa,
}));
vi.mock('../hooks/usePermisosEscrituraTechLeap', () => ({
  usePermisosEscrituraTechLeap: () => ({ oportunidades: mocks.puedeEscribir, funcion: mocks.funcion }),
  textoSoloLectura: () => 'Solo lectura',
}));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => ({ valoresComerciales: mocks.verValores }) }));
vi.mock('../hooks/useRequisitosPendientes', () => ({ useRequisitosPendientes: () => ({ pendientes: () => [], requisitosDe: () => [] }) }));
// Los diálogos tienen sus propias pruebas: aquí solo importa que la página los abra con lo correcto.
vi.mock('../components/CrearOportunidadTechLeapDialog', () => ({ CrearOportunidadTechLeapDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog">Nueva oportunidad</div> : null) }));
vi.mock('../components/DetalleOportunidadTechLeapDialog', () => ({
  DetalleOportunidadTechLeapDialog: ({ open, oportunidad }: { open: boolean; oportunidad?: { nombre: string } | null }) => (open ? <div role="dialog">Detalle de {oportunidad?.nombre}</div> : null),
}));
vi.mock('../components/MotivoCambioEstadoDialog', () => ({ MotivoCambioEstadoDialog: () => null }));

import OportunidadesTechLeapPage from './OportunidadesTechLeapPage';

const oportunidad = (extra: Record<string, unknown> = {}) => ({
  id: 'o1', nombre: 'Staffing de datos', empresaId: 'e1', empresaNombre: 'Acme S.A.S.', contactoNombre: 'Marta Gómez', contactoEmail: 'marta@acme.co', responsable: 'ana@campuslands.com',
  modalidad: 'Staffing', valorEstimado: 30_000_000, etapa: 'Identificada', fechaEstimadaCierre: '2026-12-31', checklist: [], bitacora: [], createdAt: '2026-10-01T00:00:00.000Z', ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.oportunidades = [];
  mocks.cargando = false;
  mocks.funcion = undefined;
  mocks.puedeEscribir = true;
  mocks.verValores = true;
});

// En la app, el proveedor de tooltips lo da el layout (MainLayout).
const dibujar = () => render(<MemoryRouter><TooltipProvider><OportunidadesTechLeapPage /></TooltipProvider></MemoryRouter>);

describe('OportunidadesTechLeapPage', () => {
  it('mientras llegan los datos muestra el esqueleto y no el estado vacío', () => {
    mocks.cargando = true;
    const { container } = dibujar();
    expect(screen.queryByText('Staffing de datos')).toBeNull();
    expect(container.querySelectorAll('.esqueleto').length).toBeGreaterThan(0);
  });

  it('sin oportunidades no se rompe y deja crear la primera', async () => {
    const user = userEvent.setup();
    dibujar();
    await user.click(screen.getByRole('button', { name: /Nueva Oportunidad/ }));
    expect(await screen.findByText('Nueva oportunidad')).toBeInTheDocument();
  });

  it('muestra la oportunidad en el tablero con su empresa, y al abrirla muestra su detalle', async () => {
    const user = userEvent.setup();
    mocks.oportunidades = [oportunidad(), oportunidad({ id: 'o2', nombre: 'Talent Pool QA', empresaNombre: 'Globex', etapa: 'En gestión' })];
    dibujar();
    expect(screen.getByText('Staffing de datos')).toBeInTheDocument();
    expect(screen.getByText('Talent Pool QA')).toBeInTheDocument();
    await user.click(screen.getByText('Staffing de datos'));
    expect(await screen.findByText('Detalle de Staffing de datos')).toBeInTheDocument();
  });

  it('la búsqueda filtra por nombre, empresa o contacto', async () => {
    const user = userEvent.setup();
    mocks.oportunidades = [oportunidad(), oportunidad({ id: 'o2', nombre: 'Talent Pool QA', empresaNombre: 'Globex', contactoNombre: 'Pedro Ruiz', etapa: 'En gestión' })];
    dibujar();
    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    await user.type(await screen.findByPlaceholderText('Oportunidad, empresa o contacto…'), 'globex');
    expect(screen.queryByText('Staffing de datos')).toBeNull();
    expect(screen.getByText('Talent Pool QA')).toBeInTheDocument();
  });

  it('se puede cambiar a la vista de tabla y la oportunidad sigue ahí', async () => {
    const user = userEvent.setup();
    mocks.oportunidades = [oportunidad()];
    dibujar();
    await user.click(screen.getByRole('tab', { name: 'Lista' }));
    const tabla = await screen.findByRole('table');
    expect(within(tabla).getByText('Staffing de datos')).toBeInTheDocument();
    expect(within(tabla).getByText('Acme S.A.S.')).toBeInTheDocument();
  });

  it('quien no puede escribir ve las oportunidades pero el botón de crear está deshabilitado y explica por qué', () => {
    mocks.puedeEscribir = false;
    mocks.oportunidades = [oportunidad()];
    dibujar();
    const boton = screen.getByRole('button', { name: /Nueva Oportunidad/ });
    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute('title', 'Solo lectura');
    expect(screen.getByText('Staffing de datos')).toBeInTheDocument();
  });

  it('«Vista comercial» deja solo las oportunidades de quien mira, y al apagarla vuelven todas', async () => {
    const user = userEvent.setup();
    mocks.oportunidades = [
      oportunidad(),
      oportunidad({ id: 'o2', nombre: 'Talent Pool QA', empresaNombre: 'Globex', responsable: 'otra@campuslands.com' }),
      oportunidad({ id: 'o3', nombre: 'Sin dueño', empresaNombre: 'Initech', responsable: '' }),
    ];
    dibujar();
    expect(screen.getByText('Talent Pool QA')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Todas' })).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('tab', { name: 'Mías' }));
    expect(screen.getByRole('tab', { name: 'Mías' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Staffing de datos')).toBeInTheDocument();
    expect(screen.queryByText('Talent Pool QA')).toBeNull();
    expect(screen.queryByText('Sin dueño')).toBeNull();

    await user.click(screen.getByRole('tab', { name: 'Todas' }));
    expect(screen.getByText('Talent Pool QA')).toBeInTheDocument();
    expect(screen.getByText('Sin dueño')).toBeInTheDocument();
  });

  it('«Vista comercial» también aplica en la lista y compara el correo sin distinguir mayúsculas', async () => {
    const user = userEvent.setup();
    mocks.oportunidades = [oportunidad({ responsable: 'ANA@campuslands.com' }), oportunidad({ id: 'o2', nombre: 'Talent Pool QA', responsable: 'otra@campuslands.com' })];
    dibujar();
    await user.click(screen.getByRole('tab', { name: 'Lista' }));
    await user.click(screen.getByRole('tab', { name: 'Mías' }));
    const tabla = await screen.findByRole('table');
    expect(within(tabla).getByText('Staffing de datos')).toBeInTheDocument();
    expect(within(tabla).queryByText('Talent Pool QA')).toBeNull();
  });

  it('el filtro «Comercial» (dentro de Filtros) deja las oportunidades de la persona elegida, y se combina con la vista', async () => {
    const user = userEvent.setup();
    mocks.oportunidades = [
      oportunidad(),
      oportunidad({ id: 'o2', nombre: 'Talent Pool QA', empresaNombre: 'Globex', responsable: 'luis@campuslands.com' }),
    ];
    dibujar();
    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    await user.click(await screen.findByRole('combobox', { name: 'Filtrar por comercial' }));
    await user.click(await screen.findByRole('option', { name: 'Luis Gómez' }));
    expect(screen.getByText('Talent Pool QA')).toBeInTheDocument();
    expect(screen.queryByText('Staffing de datos')).toBeNull();

    // La vista «Mías» manda primero: ninguna de Luis es mía.
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('tab', { name: 'Mías' }));
    expect(screen.queryByText('Talent Pool QA')).toBeNull();
  });

  it('una oportunidad con una etapa que ya no existe no rompe la página', () => {
    mocks.oportunidades = [oportunidad({ etapa: 'Etapa inventada' })];
    expect(() => dibujar()).not.toThrow();
    expect(screen.getByText('Pipeline activo')).toBeInTheDocument();
  });
});
