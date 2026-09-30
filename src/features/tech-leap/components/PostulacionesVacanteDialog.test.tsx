import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Postulacion } from '../data/postulacionesData';
import type { Vacante } from '../data/vacantesData';

const actualizarAgenda = vi.fn().mockResolvedValue(undefined);
const cambiarEstado = vi.fn().mockResolvedValue(undefined);
let postulaciones: Postulacion[] = [];

vi.mock('../data/postulacionesStore', () => ({
  usePostulacionesTechLeap: () => postulaciones,
  crearPostulacionTechLeap: vi.fn(),
  cambiarEstadoPostulacionTechLeap: (...args: unknown[]) => cambiarEstado(...args),
  eliminarPostulacionTechLeap: vi.fn(),
  actualizarAgendaPostulacionTechLeap: (...args: unknown[]) => actualizarAgenda(...args),
}));
vi.mock('../data/candidatosStore', () => ({ useCandidatosTechLeap: () => [] }));
vi.mock('../data/vinculacionesStore', () => ({ useVinculacionesTechLeap: () => [], crearVinculacionTechLeap: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { email: 'karolain@campuslands.com' }, roles: ['dev'] }) }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => ({ allowedUsers: [] }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { PostulacionesVacanteDialog } = await import('./PostulacionesVacanteDialog');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const vacante = { id: 'v1', titulo: 'Desarrolladora React', empresaNombre: 'Acme' } as Vacante;
const postulacion = (over: Partial<Postulacion>): Postulacion => ({
  id: 'p1',
  candidatoId: 'c1',
  candidatoNombre: 'Ana Ruiz',
  candidatoDocumento: '123',
  vacanteId: 'v1',
  vacanteTitulo: 'Desarrolladora React',
  empresaNombre: 'Acme',
  estado: 'En entrevista',
  fechaPostulacion: '2026-09-01T00:00:00.000Z',
  historialEstados: [],
  createdAt: '2026-09-01T00:00:00.000Z',
  ...over,
});

let root: Root;
let contenedor: HTMLDivElement;

async function renderizar() {
  await act(async () => {
    root.render(<PostulacionesVacanteDialog open onOpenChange={() => {}} vacante={vacante} />);
  });
}

async function click(el: Element | null) {
  expect(el).not.toBeNull();
  await act(async () => {
    (el as HTMLElement).click();
  });
}

const boton = (texto: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto) ?? null;

beforeEach(() => {
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  root = createRoot(contenedor);
  actualizarAgenda.mockClear();
  cambiarEstado.mockClear();
});

afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
});

describe('PostulacionesVacanteDialog — agenda de entrevista', () => {
  it('muestra la entrevista agendada en la tarjeta del candidato', async () => {
    postulaciones = [postulacion({ fechaEntrevista: '2026-09-25', horaEntrevista: '14:30' })];
    await renderizar();
    expect(document.body.textContent).toContain('Entrevista: viernes, 25 de septiembre · 2:30 p. m.');
  });

  it('exige la fecha antes de guardar una entrevista', async () => {
    postulaciones = [postulacion({})];
    await renderizar();
    await click(document.querySelector('button[title="Cambiar estado"]'));
    expect(document.querySelector('#fecha-entrevista-p1')).not.toBeNull();
    await click(boton('Guardar estado'));
    expect(document.body.textContent).toContain('Indica la fecha para poder recordarla.');
    expect(document.querySelector('#fecha-entrevista-p1')?.getAttribute('aria-invalid')).toBe('true');
    expect(actualizarAgenda).not.toHaveBeenCalled();
    expect(cambiarEstado).not.toHaveBeenCalled();
  });

  it('con el mismo estado solo reagenda (sin nuevo evento de estado)', async () => {
    postulaciones = [postulacion({ fechaEntrevista: '2026-09-25', horaEntrevista: '09:00' })];
    await renderizar();
    await click(document.querySelector('button[title="Cambiar estado"]'));
    expect((document.querySelector('#fecha-entrevista-p1') as HTMLInputElement).value).toBe('2026-09-25');
    await click(boton('Guardar estado'));
    expect(actualizarAgenda).toHaveBeenCalledWith(postulaciones[0], { fecha: '2026-09-25', hora: '09:00' });
    expect(cambiarEstado).not.toHaveBeenCalled();
  });

  it('en estados sin cita no pide fecha', async () => {
    postulaciones = [postulacion({ estado: 'Presentado a empresa' })];
    await renderizar();
    await click(document.querySelector('button[title="Cambiar estado"]'));
    expect(document.querySelector('#fecha-entrevista-p1')).toBeNull();
  });
});
