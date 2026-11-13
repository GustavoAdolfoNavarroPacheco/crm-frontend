import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  oportunidades: [] as unknown[],
  vacantes: [] as unknown[],
  candidatos: [] as unknown[],
  postulaciones: [] as unknown[],
  vinculaciones: [] as unknown[],
  documentos: [] as unknown[],
  tareas: [] as unknown[],
  historial: [] as unknown[],
  completar: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { email: 'Ana@Campuslands.com' }, roles: ['tech-leap'] }) }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => ({ allowedUsers: [{ id: 'ana', email: 'ana@campuslands.com', nombre: 'Ana Pérez', roles: ['tech-leap'] }] }) }));
vi.mock('../data/oportunidadesStore', () => ({ useOportunidadesTechLeap: () => mocks.oportunidades }));
vi.mock('../data/vacantesStore', () => ({ useVacantesTechLeap: () => mocks.vacantes }));
vi.mock('../data/candidatosStore', () => ({ useCandidatosTechLeap: () => mocks.candidatos }));
vi.mock('../data/postulacionesStore', () => ({ usePostulacionesTechLeap: () => mocks.postulaciones }));
vi.mock('../data/vinculacionesStore', () => ({ useVinculacionesTechLeap: () => mocks.vinculaciones }));
vi.mock('../data/documentosFormalizacionStore', () => ({ useDocumentosFormalizacionPendientes: () => mocks.documentos }));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => ({ documentosFormalizacion: true }) }));
vi.mock('../data/tareasTechLeapStore', () => ({ useTareasTechLeap: () => mocks.tareas, cambiarEstadoTareaTechLeap: mocks.completar }));
vi.mock('../data/historialStore', () => ({ useHistorialReciente: () => mocks.historial }));
// Los diálogos de creación tienen sus propias pruebas: aquí solo importa que los accesos rápidos los abran.
vi.mock('../components/CrearOportunidadTechLeapDialog', () => ({ CrearOportunidadTechLeapDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog">Diálogo de oportunidad</div> : null) }));
vi.mock('../components/VacanteDialog', () => ({ VacanteDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog">Diálogo de vacante</div> : null) }));
vi.mock('../components/CandidatoDialog', () => ({ CandidatoDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog">Diálogo de candidato</div> : null) }));
vi.mock('../components/TareaDialog', () => ({ TareaDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog">Diálogo de tarea</div> : null) }));

import TechLeapDashboardPage from './TechLeapDashboardPage';

/** Una fecha aaaa-mm-dd a `dias` días de hoy (negativo = pasada). */
const enDias = (dias: number) => {
  const f = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
};

const tarea = (extra: Record<string, unknown> = {}) => ({
  id: 't1', titulo: 'Llamar a Acme', entidadTipo: 'General', prioridad: 'Alta', estado: 'Pendiente', responsable: 'ana@campuslands.com', creadoPor: 'ana@campuslands.com',
  fechaVencimiento: enDias(0), createdAt: new Date(), ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of ['oportunidades', 'vacantes', 'candidatos', 'postulaciones', 'vinculaciones', 'documentos', 'tareas', 'historial'] as const) mocks[k] = [];
  mocks.completar.mockResolvedValue(undefined);
});

const dibujar = () => render(<MemoryRouter><TechLeapDashboardPage /></MemoryRouter>);

describe('TechLeapDashboardPage', () => {
  it('sin datos no se rompe: muestra los tres paneles en su estado vacío', () => {
    dibujar();
    expect(screen.getByText('Requiere tu atención')).toBeInTheDocument();
    expect(screen.getByText('Todo al día')).toBeInTheDocument();
    expect(screen.getByText('No tienes tareas pendientes')).toBeInTheDocument();
    expect(screen.getByText('Todavía no hay actividad')).toBeInTheDocument();
  });

  it('ofrece los cuatro accesos rápidos y cada uno abre su diálogo', async () => {
    const user = userEvent.setup();
    dibujar();
    for (const [etiqueta, dialogo] of [['Nueva Oportunidad', 'Diálogo de oportunidad'], ['Nueva Vacante', 'Diálogo de vacante'], ['Nuevo Candidato', 'Diálogo de candidato'], ['Nueva Tarea', 'Diálogo de tarea']]) {
      await user.click(screen.getByRole('button', { name: new RegExp(etiqueta) }));
      expect(await screen.findByText(dialogo)).toBeInTheDocument();
    }
  });

  it('«Mis tareas» agrupa las de quien entró (sin distinguir mayúsculas del correo) y no muestra las de otros ni las completadas', () => {
    mocks.tareas = [
      tarea({ id: 'v', titulo: 'Tarea vencida', fechaVencimiento: enDias(-2) }),
      tarea({ id: 'h', titulo: 'Tarea de hoy' }),
      tarea({ id: 'p', titulo: 'Tarea próxima', fechaVencimiento: enDias(4) }),
      tarea({ id: 'o', titulo: 'Tarea de otra persona', responsable: 'otra@campuslands.com' }),
      tarea({ id: 'c', titulo: 'Tarea completada', estado: 'Completada' }),
    ];
    dibujar();
    for (const grupo of ['Vencidas', 'Hoy', 'Próximas']) expect(screen.getAllByText(grupo).length).toBeGreaterThan(0);
    expect(screen.getByText('Tarea vencida')).toBeInTheDocument();
    expect(screen.getByText('Tarea de hoy')).toBeInTheDocument();
    expect(screen.getByText('Tarea próxima')).toBeInTheDocument();
    expect(screen.queryByText('Tarea de otra persona')).toBeNull();
    expect(screen.queryByText('Tarea completada')).toBeNull();
  });

  it('una tarea con una prioridad que ya no existe se muestra igual, en vez de romper el Dashboard', () => {
    mocks.tareas = [tarea({ prioridad: 'Prioridad inventada' })];
    expect(() => dibujar()).not.toThrow();
    expect(screen.getByText('Llamar a Acme')).toBeInTheDocument();
  });

  it('marcar una tarea como completada la completa una sola vez', async () => {
    const user = userEvent.setup();
    mocks.tareas = [tarea()];
    dibujar();
    await user.click(screen.getByRole('button', { name: 'Marcar "Llamar a Acme" como completada' }));
    await waitFor(() => expect(mocks.completar).toHaveBeenCalledWith('t1', 'Completada'));
    expect(mocks.completar).toHaveBeenCalledTimes(1);
  });

  it('si completar falla, avisa y la tarea sigue en la lista', async () => {
    const user = userEvent.setup();
    mocks.completar.mockRejectedValue(new Error('Missing or insufficient permissions.'));
    mocks.tareas = [tarea()];
    dibujar();
    await user.click(screen.getByRole('button', { name: 'Marcar "Llamar a Acme" como completada' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo completar la tarea', { description: 'Missing or insufficient permissions.' }));
    expect(screen.getByRole('button', { name: 'Marcar "Llamar a Acme" como completada' })).toBeInTheDocument();
  });

  it('la actividad reciente se agrupa por día y resuelve el nombre del candidato desde las listas ya cargadas', () => {
    mocks.candidatos = [{ id: 'c1', nombreCompleto: 'Marta Gómez' }];
    mocks.historial = [
      { id: 'e1', entidadTipo: 'Candidato', entidadId: 'c1', accion: 'Creación', responsable: 'ana@campuslands.com', createdAt: new Date() },
      { id: 'e2', entidadTipo: 'Candidato', entidadId: 'c1', accion: 'Edición de datos', campo: 'estado', valorAnterior: 'Disponible', valorNuevo: 'Contratado', responsable: 'ana@campuslands.com', createdAt: new Date() },
    ];
    dibujar();
    expect(screen.queryByText('Todavía no hay actividad')).toBeNull();
    const panel = screen.getByText('Actividad reciente').closest('section, div') as HTMLElement;
    expect(within(panel.parentElement as HTMLElement).getAllByText(/Marta Gómez/).length).toBeGreaterThan(0);
  });
});
