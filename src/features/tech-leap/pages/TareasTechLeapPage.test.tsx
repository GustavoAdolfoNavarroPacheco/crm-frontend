import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

const mocks = vi.hoisted(() => ({
  tareas: [] as unknown[],
  cargando: false,
  cambiarEstado: vi.fn(),
  eliminar: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { email: 'ana@campuslands.com' }, roles: ['tech-leap'] }) }));
vi.mock('@/contexts/DataContext', () => ({
  useData: () => ({ allowedUsers: [{ id: 'ana', email: 'ana@campuslands.com', nombre: 'Ana Pérez', roles: ['tech-leap'] }, { id: 'luis', email: 'luis@campuslands.com', nombre: 'Luis Ruiz', roles: ['tech-leap'] }] }),
}));
vi.mock('../data/tareasTechLeapStore', () => ({
  useTareasTechLeapConEstado: () => ({ datos: mocks.tareas, cargando: mocks.cargando }),
  cambiarEstadoTareaTechLeap: mocks.cambiarEstado,
  eliminarTareaTechLeap: mocks.eliminar,
}));
// Los diálogos tienen sus propias pruebas: aquí solo importa que la página los abra con lo correcto.
vi.mock('../components/TareaDialog', () => ({ TareaDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog">Nueva tarea</div> : null) }));
vi.mock('../components/TareaDetalleDialog', () => ({
  TareaDetalleDialog: ({ open, tarea }: { open: boolean; tarea?: { titulo: string } | null }) => (open ? <div role="dialog">Detalle de {tarea?.titulo}</div> : null),
}));

import TareasTechLeapPage from './TareasTechLeapPage';

/** Una fecha aaaa-mm-dd a `dias` días de hoy (negativo = pasada). */
const enDias = (dias: number) => {
  const f = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
};

const tarea = (extra: Record<string, unknown> = {}) => ({
  id: 't1', titulo: 'Llamar a Acme', entidadTipo: 'General', prioridad: 'Alta', estado: 'Pendiente', responsable: 'ana@campuslands.com', creadoPor: 'ana@campuslands.com',
  fechaVencimiento: enDias(3), createdAt: new Date(), ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.tareas = [];
  mocks.cargando = false;
  mocks.cambiarEstado.mockResolvedValue(undefined);
  mocks.eliminar.mockResolvedValue(undefined);
});

// En la app, el proveedor de tooltips lo da el layout (MainLayout).
const dibujar = () => render(<MemoryRouter><TooltipProvider><TareasTechLeapPage /></TooltipProvider></MemoryRouter>);

describe('TareasTechLeapPage', () => {
  it('mientras llegan los datos muestra el esqueleto y no las tareas', () => {
    mocks.cargando = true;
    mocks.tareas = [tarea()];
    const { container } = dibujar();
    expect(screen.queryByText('Llamar a Acme')).toBeNull();
    expect(container.querySelectorAll('.esqueleto').length).toBeGreaterThan(0);
  });

  it('sin tareas no se rompe y deja crear la primera', async () => {
    const user = userEvent.setup();
    dibujar();
    await user.click(screen.getByRole('button', { name: /Nueva Tarea/ }));
    expect(await screen.findByText('Nueva tarea')).toBeInTheDocument();
  });

  it('muestra las tareas en el tablero por estado y al abrir una muestra su detalle', async () => {
    const user = userEvent.setup();
    mocks.tareas = [tarea(), tarea({ id: 't2', titulo: 'Enviar propuesta', estado: 'En progreso', responsable: 'luis@campuslands.com' })];
    dibujar();
    expect(screen.getByText('Llamar a Acme')).toBeInTheDocument();
    expect(screen.getByText('Enviar propuesta')).toBeInTheDocument();
    await user.click(screen.getByText('Llamar a Acme'));
    expect(await screen.findByText('Detalle de Llamar a Acme')).toBeInTheDocument();
  });

  it('una tarea vencida se reconoce y «solo vencidas» deja únicamente las vencidas', async () => {
    const user = userEvent.setup();
    mocks.tareas = [tarea({ id: 'v', titulo: 'Tarea vencida', fechaVencimiento: enDias(-3) }), tarea({ id: 'f', titulo: 'Tarea futura', fechaVencimiento: enDias(10) })];
    dibujar();
    expect(screen.getByText('Tarea vencida')).toBeInTheDocument();
    expect(screen.getByText('Tarea futura')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    await user.click(await screen.findByRole('switch', { name: 'Mostrar solo las tareas vencidas' }));
    expect(screen.getByText('Tarea vencida')).toBeInTheDocument();
    expect(screen.queryByText('Tarea futura')).toBeNull();
  });

  it('el tablero tiene la columna «Pausada» y una tarea pausada vencida no cuenta como vencida', async () => {
    const user = userEvent.setup();
    mocks.tareas = [
      tarea({ id: 'p', titulo: 'Tarea en pausa', estado: 'Pausada', fechaVencimiento: enDias(-8) }),
      tarea({ id: 'v', titulo: 'Tarea vencida', fechaVencimiento: enDias(-3) }),
    ];
    dibujar();
    for (const estado of ['Pendiente', 'En progreso', 'Pausada', 'Completada']) expect(screen.getAllByText(estado).length).toBeGreaterThan(0);
    expect(screen.getByText('Tarea en pausa')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    await user.click(await screen.findByRole('switch', { name: 'Mostrar solo las tareas vencidas' }));
    expect(screen.getByText('Tarea vencida')).toBeInTheDocument();
    expect(screen.queryByText('Tarea en pausa')).toBeNull();
  });

  it('se puede cambiar a la lista y la tarea sigue ahí', async () => {
    const user = userEvent.setup();
    mocks.tareas = [tarea()];
    dibujar();
    await user.click(screen.getByRole('tab', { name: 'Lista' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Llamar a Acme')).toBeInTheDocument();
  });

  it('una tarea con un estado o una prioridad que ya no existen no rompe la página', () => {
    mocks.tareas = [tarea({ estado: 'Estado inventado', prioridad: 'Prioridad inventada' })];
    expect(() => dibujar()).not.toThrow();
    expect(screen.getByRole('button', { name: /Nueva Tarea/ })).toBeInTheDocument();
  });
});
