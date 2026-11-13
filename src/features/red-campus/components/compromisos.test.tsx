import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { AliadoRedCampus, CompromisoRedCampus } from '../data/redCampusData';
import { hoyISO } from '../data/redCampusData';

const mocks = vi.hoisted(() => ({
  permisos: {} as Record<string, unknown>,
  cambiarEstado: vi.fn(),
  crear: vi.fn(),
  actualizar: vi.fn(),
  eliminar: vi.fn(),
  toastError: vi.fn(),
  toastOk: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: mocks.toastOk } }));
vi.mock('../hooks/usePermisosRedCampus', () => ({
  usePermisosRedCampus: () => mocks.permisos,
  textoSoloLecturaRedCampus: (que: string) => `Solo lectura: ${que}`,
}));
vi.mock('../hooks/useUsuariosRedCampus', () => ({
  useUsuariosRedCampus: () => [{ email: 'gestor@campuslands.com', nombre: 'Gabriela Gestora' }, { email: 'lider@campuslands.com', nombre: 'Luis Líder' }],
  nombrePersona: (personas: { email: string; nombre: string }[], correo?: string) => personas.find((p) => p.email === correo)?.nombre ?? correo ?? 'Sin asignar',
}));
vi.mock('../data/compromisosStore', () => ({
  cambiarEstadoCompromiso: mocks.cambiarEstado,
  crearCompromiso: mocks.crear,
  actualizarCompromiso: mocks.actualizar,
  eliminarCompromiso: mocks.eliminar,
}));

import { CompromisoDialog } from './CompromisoDialog';
import { CompromisosLista } from './CompromisosLista';

/** Una fecha aaaa-mm-dd a `dias` días de hoy (negativo = pasada). */
const enDias = (dias: number) => hoyISO(new Date(Date.now() + dias * 24 * 60 * 60 * 1000));

const aliado = (): AliadoRedCampus => ({
  id: 'a1', nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Entidad pública', estadoGestion: 'Activo', responsable: 'lider@campuslands.com',
  equipo: ['gestor@campuslands.com'], visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'],
});

const compromiso = (extra: Partial<CompromisoRedCampus> = {}): CompromisoRedCampus => ({
  id: 'k1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', descripcion: 'Enviar la propuesta ajustada', origen: 'Reunión', responsable: 'gestor@campuslands.com',
  fechaLimite: enDias(10), estado: 'Pendiente', visiblePara: ['gestor@campuslands.com', 'lider@campuslands.com'], ...extra,
});

const PERMISOS_LIDER = { email: 'lider@campuslands.com', funcion: 'Líder', puedeLeer: true, soloLoSuyo: false, puedeReasignar: true, puedeEliminar: true, escribe: { compromisos: true } };
const PERMISOS_GESTOR = { email: 'gestor@campuslands.com', funcion: 'Gestor de proyectos', puedeLeer: true, soloLoSuyo: true, puedeReasignar: false, puedeEliminar: false, escribe: { compromisos: true } };
const PERMISOS_LECTURA = { email: 'fin@campuslands.com', funcion: 'Dirección Financiera', puedeLeer: false, soloLoSuyo: false, puedeReasignar: false, puedeEliminar: false, escribe: { compromisos: false } };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cambiarEstado.mockResolvedValue(undefined);
  mocks.crear.mockResolvedValue('nuevo');
  mocks.actualizar.mockResolvedValue(undefined);
  mocks.eliminar.mockResolvedValue(undefined);
  mocks.permisos = PERMISOS_LIDER;
});

const dibujarLista = (compromisos: CompromisoRedCampus[], extra: { mostrarAliado?: boolean } = {}) =>
  render(<MemoryRouter><CompromisosLista compromisos={compromisos} aliados={[aliado()]} {...extra} /></MemoryRouter>);

describe('CompromisosLista', () => {
  it('muestra cada compromiso con su responsable y cuánto falta; uno pendiente que ya pasó va en «Vencidos»', () => {
    dibujarLista([compromiso(), compromiso({ id: 'k2', descripcion: 'Entregar el informe', fechaLimite: enDias(-3) })]);
    expect(screen.getByText('Enviar la propuesta ajustada')).toBeInTheDocument();
    expect(screen.getByText('En 10 días')).toBeInTheDocument();
    expect(screen.getAllByText('Gabriela G.')).toHaveLength(2);
    expect(screen.getByText('Venció hace 3 días')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Vencidos/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Pendientes/ })).toBeInTheDocument();
  });

  it('ordena por urgencia: vencidos primero, luego pendientes por fecha y al final los cerrados', () => {
    dibujarLista([
      compromiso({ id: 'c', descripcion: 'Cerrado', estado: 'Cumplido', fechaLimite: enDias(-9), fechaCumplimiento: enDias(-9), motivoCierre: 'Hecho' }),
      compromiso({ id: 'p2', descripcion: 'Pendiente lejano', fechaLimite: enDias(30) }),
      compromiso({ id: 'p1', descripcion: 'Pendiente cercano', fechaLimite: enDias(2) }),
      compromiso({ id: 'v', descripcion: 'Vencido uno', fechaLimite: enDias(-1) }),
    ]);
    const orden = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    const posicion = (texto: string) => orden.findIndex((x) => x.includes(texto));
    expect(posicion('Vencido uno')).toBeLessThan(posicion('Pendiente cercano'));
    expect(posicion('Pendiente cercano')).toBeLessThan(posicion('Pendiente lejano'));
    expect(posicion('Pendiente lejano')).toBeLessThan(posicion('Cerrado'));
  });

  it('un compromiso cumplido nunca figura como vencido y muestra cómo se cumplió', () => {
    dibujarLista([compromiso({ estado: 'Cumplido', fechaLimite: enDias(-3), fechaCumplimiento: enDias(-5), motivoCierre: 'Se envió por correo' })]);
    expect(screen.getByText('Cumplido')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Vencidos/ })).toBeNull();
    expect(screen.getByText(/Se envió por correo/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reabrir compromiso' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Marcar como cumplido' })).toBeNull();
  });

  it('muestra el aliado con enlace a su ficha solo si se pide', () => {
    const { unmount } = dibujarLista([compromiso()], { mostrarAliado: true });
    expect(screen.getByRole('link', { name: 'Alcaldía de Prueba' })).toHaveAttribute('href', '/red-campus/aliados/a1');
    unmount();
    dibujarLista([compromiso()]);
    expect(screen.queryByRole('link', { name: 'Alcaldía de Prueba' })).toBeNull();
  });

  it('el Líder ve cumplir a la vista y el resto en «⋯»; el Gestor no ve «Eliminar»; quien no escribe no ve ninguna', async () => {
    const user = userEvent.setup();
    const { unmount } = dibujarLista([compromiso()]);
    expect(screen.getByRole('button', { name: 'Marcar como cumplido' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Eliminar compromiso' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Más acciones del compromiso' }));
    for (const nombre of ['Cancelar compromiso', 'Editar compromiso', 'Eliminar compromiso']) expect(await screen.findByRole('menuitem', { name: nombre })).toBeInTheDocument();
    unmount();

    mocks.permisos = PERMISOS_GESTOR;
    const gestor = dibujarLista([compromiso()]);
    expect(screen.getByRole('button', { name: 'Marcar como cumplido' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Más acciones del compromiso' }));
    expect(await screen.findByRole('menuitem', { name: 'Editar compromiso' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Eliminar compromiso' })).toBeNull();
    gestor.unmount();

    mocks.permisos = PERMISOS_LECTURA;
    dibujarLista([compromiso()]);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('marcar como cumplido pide el motivo: sin él no cambia nada; con él cambia el estado una sola vez', async () => {
    const user = userEvent.setup();
    const c = compromiso();
    dibujarLista([c]);
    await user.click(screen.getByRole('button', { name: 'Marcar como cumplido' }));
    expect(await screen.findByText('Cómo se cumplió')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Cómo se cumplió/), 'ok');
    await user.click(screen.getByRole('button', { name: 'Marcar como cumplido', hidden: false }));
    expect(mocks.cambiarEstado).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/Cómo se cumplió/));
    await user.type(screen.getByLabelText(/Cómo se cumplió/), 'Se envió por correo');
    await user.click(screen.getByRole('button', { name: 'Marcar como cumplido' }));
    await waitFor(() => expect(mocks.cambiarEstado).toHaveBeenCalledTimes(1));
    expect(mocks.cambiarEstado).toHaveBeenCalledWith(c, 'Cumplido', 'lider@campuslands.com', 'Se envió por correo');
    expect(mocks.toastOk).toHaveBeenCalledWith('Compromiso cumplido');
  });

  it('cancelar y reabrir piden su propio motivo', async () => {
    const user = userEvent.setup();
    const c = compromiso();
    const { unmount } = dibujarLista([c]);
    await user.click(screen.getByRole('button', { name: 'Más acciones del compromiso' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Cancelar compromiso' }));
    expect(await screen.findByText('Por qué se cancela')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Por qué se cancela/), 'El aliado desistió');
    await user.click(screen.getByRole('button', { name: 'Cancelar compromiso', hidden: false }));
    await waitFor(() => expect(mocks.cambiarEstado).toHaveBeenCalledWith(c, 'Cancelado', 'lider@campuslands.com', 'El aliado desistió'));
    unmount();

    const cerrado = compromiso({ estado: 'Cancelado', motivoCierre: 'El aliado desistió' });
    dibujarLista([cerrado]);
    await user.click(screen.getByRole('button', { name: 'Reabrir compromiso' }));
    expect(await screen.findByText('Por qué se reabre')).toBeInTheDocument();
  });

  it('eliminar exige motivo y lo manda al store', async () => {
    const user = userEvent.setup();
    const c = compromiso();
    dibujarLista([c]);
    await user.click(screen.getByRole('button', { name: 'Más acciones del compromiso' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Eliminar compromiso' }));
    await user.type(await screen.findByLabelText(/Motivo/), 'Registrado dos veces');
    await user.click(screen.getByRole('button', { name: 'Eliminar compromiso', hidden: false }));
    await waitFor(() => expect(mocks.eliminar).toHaveBeenCalledWith(c, 'Registrado dos veces', 'lider@campuslands.com'));
  });

  it('sin compromisos dice que no hay y no dibuja acciones', () => {
    render(<MemoryRouter><CompromisosLista compromisos={[]} aliados={[aliado()]} vacio="Este aliado aún no tiene compromisos." /></MemoryRouter>);
    expect(screen.getByText('Este aliado aún no tiene compromisos.')).toBeInTheDocument();
  });
});

describe('CompromisoDialog', () => {
  const abrir = (extra: Partial<React.ComponentProps<typeof CompromisoDialog>> = {}) =>
    render(<CompromisoDialog open onOpenChange={vi.fn()} aliados={[aliado()]} aliadoInicialId="a1" {...extra} />);

  it('crear: pide la descripción y la fecha, y no escribe nada si faltan', async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(screen.getByRole('button', { name: 'Registrar compromiso' }));
    expect(await screen.findByText('Describe el compromiso.')).toBeInTheDocument();
    expect(screen.getByText('Indica la fecha límite.')).toBeInTheDocument();
    expect(mocks.crear).not.toHaveBeenCalled();
  });

  it('crear: con descripción y fecha registra el compromiso del aliado a nombre de quien lo escribe', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    abrir({ onOpenChange: alCerrar });
    await user.type(screen.getByLabelText(/Compromiso/), 'Enviar la propuesta');
    fireEvent.change(screen.getByLabelText(/Fecha límite/), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Registrar compromiso' }));
    await waitFor(() => expect(mocks.crear).toHaveBeenCalledTimes(1));
    expect(mocks.crear).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a1' }),
      expect.objectContaining({ descripcion: 'Enviar la propuesta', fechaLimite: '2026-12-01', origen: 'Reunión' }),
      'lider@campuslands.com',
    );
    expect(alCerrar).toHaveBeenCalledWith(false);
  });

  it('editar: cambiar solo el texto no pide motivo', async () => {
    const user = userEvent.setup();
    abrir({ compromiso: compromiso() });
    expect(screen.queryByLabelText(/Motivo/)).toBeNull();
    await user.type(screen.getByLabelText(/Compromiso/), ' final');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledTimes(1));
    expect(mocks.actualizar.mock.calls[0][3]).toEqual({ motivo: undefined, visibleAliado: ['lider@campuslands.com', 'gestor@campuslands.com'] });
  });

  it('editar: cambiar la fecha pide el motivo y no guarda sin él', async () => {
    const user = userEvent.setup();
    abrir({ compromiso: compromiso({ fechaLimite: '2026-12-01' }) });
    fireEvent.change(screen.getByLabelText(/Fecha límite/), { target: { value: '2026-12-15' } });
    expect(await screen.findByLabelText(/Motivo del cambio de fecha/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(mocks.actualizar).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Motivo del cambio de fecha/), 'El aliado pidió más tiempo');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledTimes(1));
    expect(mocks.actualizar.mock.calls[0][1]).toMatchObject({ fechaLimite: '2026-12-15' });
    expect(mocks.actualizar.mock.calls[0][3]).toMatchObject({ motivo: 'El aliado pidió más tiempo' });
  });

  it('el Gestor no ve el selector de responsable al editar: reasignar es del Líder', () => {
    mocks.permisos = PERMISOS_GESTOR;
    const { unmount } = abrir({ compromiso: compromiso() });
    expect(screen.queryByLabelText(/Responsable/)).toBeNull();
    unmount();
    mocks.permisos = PERMISOS_LIDER;
    abrir({ compromiso: compromiso() });
    expect(screen.getByText('Responsable')).toBeInTheDocument();
  });

  it('si el store falla, avisa y el diálogo se queda abierto', async () => {
    const user = userEvent.setup();
    mocks.crear.mockRejectedValue(new Error('No hay permiso'));
    const alCerrar = vi.fn();
    abrir({ onOpenChange: alCerrar });
    await user.type(screen.getByLabelText(/Compromiso/), 'Enviar la propuesta');
    fireEvent.change(screen.getByLabelText(/Fecha límite/), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Registrar compromiso' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo guardar el compromiso', { description: 'No hay permiso' }));
    expect(alCerrar).not.toHaveBeenCalledWith(false);
  });
});
