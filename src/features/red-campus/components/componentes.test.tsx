import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { AliadoRedCampus, OportunidadRedCampus } from '../data/redCampusData';

const mocks = vi.hoisted(() => ({
  permisos: {} as Record<string, unknown>,
  aliados: [] as unknown[],
  interacciones: [] as unknown[],
  toastError: vi.fn(),
  toastOk: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: mocks.toastOk } }));
vi.mock('../hooks/usePermisosRedCampus', () => ({
  usePermisosRedCampus: () => mocks.permisos,
  textoSoloLecturaRedCampus: (que: string) => `Solo lectura: ${que}`,
}));
vi.mock('../hooks/useUsuariosRedCampus', () => ({
  useUsuariosRedCampus: () => [],
  nombrePersona: (_: unknown, correo?: string) => correo ?? 'Sin asignar',
}));
vi.mock('../hooks/useDatosRedCampus', () => ({
  useAliados: () => ({ datos: mocks.aliados, cargando: false }),
  useInteracciones: () => ({ datos: mocks.interacciones, cargando: false }),
  useOportunidades: () => ({ datos: [], cargando: false }),
  useCompromisos: () => ({ datos: [], cargando: false }),
  useProyectos: () => ({ datos: [], cargando: false }),
}));
vi.mock('../data/aliadosStore', () => ({ crearAliado: vi.fn(), actualizarAliado: vi.fn() }));

import { CambioEtapaDialog } from './CambioEtapaDialog';
import { MotivoDialog } from './MotivoDialog';
import AliadosRedCampusPage from '../pages/AliadosRedCampusPage';

const oportunidad = (extra: Partial<OportunidadRedCampus> = {}): OportunidadRedCampus => ({
  id: 'o1', aliadoId: 'a1', aliadoNombre: 'Alcaldía', nombre: 'Réplica regional', etapa: 'Propuesta en estructuración', estadoCierre: 'Activa',
  responsable: 'lider@campuslands.com', equipo: [], visiblePara: ['lider@campuslands.com'], ...extra,
});

const aliado = (): AliadoRedCampus => ({
  id: 'a1', nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Entidad pública', estadoGestion: 'Activo', responsable: 'lider@campuslands.com', equipo: [], visiblePara: ['lider@campuslands.com'], createdAt: new Date(2026, 9, 1),
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.aliados = [aliado()];
  mocks.interacciones = [];
  mocks.permisos = { email: 'lider@campuslands.com', funcion: 'Líder', puedeLeer: true, soloLoSuyo: false, escribe: { aliados: true } };
});

describe('MotivoDialog', () => {
  it('no confirma sin un motivo válido y lo explica; con motivo, confirma una vez y se cierra', async () => {
    const user = userEvent.setup();
    const confirmar = vi.fn().mockResolvedValue(undefined);
    const cerrar = vi.fn();
    render(<MotivoDialog open onOpenChange={cerrar} titulo="Eliminar" textoConfirmar="Eliminar" onConfirmar={confirmar} />);

    await user.type(screen.getByLabelText(/Motivo/), 'ok');
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    expect(await screen.findByText(/mínimo 3 caracteres/)).toBeInTheDocument();
    expect(confirmar).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/Motivo/));
    await user.type(screen.getByLabelText(/Motivo/), '  Registro duplicado ');
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(confirmar).toHaveBeenCalledTimes(1));
    expect(confirmar).toHaveBeenCalledWith('Registro duplicado');
    expect(cerrar).toHaveBeenCalledWith(false);
  });

  it('si el cambio falla, avisa y el diálogo se queda abierto', async () => {
    const user = userEvent.setup();
    const cerrar = vi.fn();
    render(<MotivoDialog open onOpenChange={cerrar} titulo="X" textoConfirmar="Hacer" onConfirmar={() => Promise.reject(new Error('Antes de eliminar…'))} />);
    await user.type(screen.getByLabelText(/Motivo/), 'Un motivo válido');
    await user.click(screen.getByRole('button', { name: 'Hacer' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo completar el cambio', { description: 'Antes de eliminar…' }));
    expect(cerrar).not.toHaveBeenCalledWith(false);
  });
});

describe('CambioEtapaDialog', () => {
  const sinContexto = { interacciones: 0, interaccionesFormales: 0 };

  it('si faltan requisitos y no se puede omitir, los lista y no deja confirmar', async () => {
    const user = userEvent.setup();
    const confirmar = vi.fn();
    render(<CambioEtapaDialog open onOpenChange={vi.fn()} oportunidad={oportunidad()} nuevaEtapa="Propuesta presentada" contexto={sinContexto} puedeOmitir={false} onConfirmar={confirmar} />);
    expect(screen.getByRole('alert')).toHaveTextContent('registrar la fecha de envío de la propuesta');
    expect(screen.getByText(/Solo el Líder puede avanzar sin él/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Motivo/), 'Se envió por correo');
    await user.click(screen.getByRole('button', { name: 'Cambiar de etapa' }));
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('el Líder puede avanzar de todos modos: marca la excepción y confirma con ella', async () => {
    const user = userEvent.setup();
    const confirmar = vi.fn().mockResolvedValue(undefined);
    render(<CambioEtapaDialog open onOpenChange={vi.fn()} oportunidad={oportunidad()} nuevaEtapa="Propuesta presentada" contexto={sinContexto} puedeOmitir onConfirmar={confirmar} />);
    await user.type(screen.getByLabelText(/Motivo/), 'Se envió por correo');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Cambiar de etapa' }));
    await waitFor(() => expect(confirmar).toHaveBeenCalledWith('Se envió por correo', true));
  });

  it('sin requisitos pendientes no muestra avisos y confirma sin omitir', async () => {
    const user = userEvent.setup();
    const confirmar = vi.fn().mockResolvedValue(undefined);
    render(<CambioEtapaDialog open onOpenChange={vi.fn()} oportunidad={oportunidad({ etapa: 'Identificado' })} nuevaEtapa="En relacionamiento" contexto={sinContexto} puedeOmitir={false} onConfirmar={confirmar} />);
    expect(screen.queryByRole('alert')).toBeNull();
    await user.type(screen.getByLabelText(/Motivo/), 'Hubo una reunión');
    await user.click(screen.getByRole('button', { name: 'Cambiar de etapa' }));
    await waitFor(() => expect(confirmar).toHaveBeenCalledWith('Hubo una reunión', false));
  });

  it('retroceder lo dice y no pide requisitos', () => {
    render(<CambioEtapaDialog open onOpenChange={vi.fn()} oportunidad={oportunidad({ etapa: 'Propuesta presentada' })} nuevaEtapa="Propuesta en estructuración" contexto={sinContexto} puedeOmitir={false} onConfirmar={vi.fn()} />);
    expect(screen.getByText('Retroceder de etapa')).toBeInTheDocument();
    expect(screen.getByText('Motivo del retroceso')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('AliadosRedCampusPage', () => {
  const dibujar = () => render(<MemoryRouter><AliadosRedCampusPage /></MemoryRouter>);

  it('el Líder ve el botón «Nuevo aliado» y la tabla con sus datos', () => {
    dibujar();
    expect(screen.getByRole('button', { name: /Nuevo aliado/ })).toBeInTheDocument();
    expect(screen.getByText('Alcaldía de Prueba')).toBeInTheDocument();
    expect(screen.getByText('Sin contacto')).toBeInTheDocument();
  });

  it('el Gestor no ve «Nuevo aliado», se le avisa que es de solo lectura y que ve solo lo suyo', () => {
    mocks.permisos = { email: 'gestor@campuslands.com', funcion: 'Gestor de proyectos', puedeLeer: true, soloLoSuyo: true, escribe: { aliados: false } };
    dibujar();
    expect(screen.queryByRole('button', { name: /Nuevo aliado/ })).toBeNull();
    expect(screen.getByText(/Solo lectura: los aliados/)).toBeInTheDocument();
    expect(screen.getByText(/donde eres responsable o integras el equipo/)).toBeInTheDocument();
  });

  it('sin función en Red Campus no se ve nada y se explica cómo obtener acceso', () => {
    mocks.permisos = { email: 'x@campuslands.com', funcion: undefined, puedeLeer: false, soloLoSuyo: false, escribe: { aliados: false } };
    mocks.aliados = [];
    dibujar();
    expect(screen.getByText('Sin acceso a los aliados')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nuevo aliado/ })).toBeNull();
  });

  it('un aliado con contacto reciente muestra los días y su próximo seguimiento', () => {
    // Fechas relativas a hoy: el seguimiento tiene que estar en el futuro para que diga «en N días» sin importar cuándo se corra la prueba.
    const aISO = (dias: number) => { const d = new Date(); d.setDate(d.getDate() + dias); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    mocks.interacciones = [{ id: 'i1', aliadoId: 'a1', tipo: 'Reunión', fecha: aISO(-5), formal: false, autor: 'x', visiblePara: [], proximaInteraccion: aISO(10) }];
    dibujar();
    expect(screen.getByText('Hace 5 días')).toBeInTheDocument();
    expect(screen.getByText('Seguimiento: en 10 días')).toBeInTheDocument();
  });
});
