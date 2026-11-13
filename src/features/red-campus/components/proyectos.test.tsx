import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { AliadoRedCampus, ProyectoRedCampus } from '../data/redCampusData';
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
vi.mock('../hooks/useDatosRedCampus', () => ({ useActividades: () => ({ datos: [], cargando: false }) }));
vi.mock('../data/proyectosStore', () => ({
  cambiarEstadoProyecto: mocks.cambiarEstado,
  crearProyecto: mocks.crear,
  actualizarProyecto: mocks.actualizar,
  eliminarProyecto: mocks.eliminar,
}));

import { ProyectoDialog } from './ProyectoDialog';
import { ProyectosLista } from './ProyectosLista';

/** Una fecha aaaa-mm-dd a `dias` días de hoy (negativo = pasada). */
const enDias = (dias: number) => hoyISO(new Date(Date.now() + dias * 24 * 60 * 60 * 1000));

const aliado = (): AliadoRedCampus => ({
  id: 'a1', nombre: 'Alcaldía de Prueba', tipoOrganizacion: 'Entidad pública', estadoGestion: 'Activo', responsable: 'lider@campuslands.com',
  equipo: ['gestor@campuslands.com'], visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'],
});

const proyecto = (extra: Partial<ProyectoRedCampus> = {}): ProyectoRedCampus => ({
  id: 'p1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', tipo: 'Convenio', estado: 'En ejecución', avance: 35,
  vigenciaInicio: enDias(-100), vigenciaFin: enDias(200), ciudad: 'Bucaramanga', region: 'Santander', pais: 'Colombia', fuenteFinanciacion: 'Mixta',
  responsable: 'gestor@campuslands.com', equipo: [], visiblePara: ['gestor@campuslands.com'], ...extra,
});

const PERMISOS_LIDER = { email: 'lider@campuslands.com', funcion: 'Líder', puedeLeer: true, soloLoSuyo: false, puedeReasignar: true, puedeCerrar: true, puedeEliminar: true, escribe: { proyectos: true } };
const PERMISOS_GESTOR = { email: 'gestor@campuslands.com', funcion: 'Gestor de proyectos', puedeLeer: true, soloLoSuyo: true, puedeReasignar: false, puedeCerrar: false, puedeEliminar: false, escribe: { proyectos: true } };
const PERMISOS_LECTURA = { email: 'fin@campuslands.com', funcion: 'Dirección Financiera', puedeLeer: false, soloLoSuyo: false, puedeReasignar: false, puedeCerrar: false, puedeEliminar: false, escribe: { proyectos: false } };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cambiarEstado.mockResolvedValue(undefined);
  mocks.crear.mockResolvedValue('nuevo');
  mocks.actualizar.mockResolvedValue(undefined);
  mocks.eliminar.mockResolvedValue(undefined);
  mocks.permisos = PERMISOS_LIDER;
});

const dibujarLista = (proyectos: ProyectoRedCampus[], extra: { mostrarAliado?: boolean } = {}) =>
  render(<MemoryRouter><ProyectosLista proyectos={proyectos} aliados={[aliado()]} {...extra} /></MemoryRouter>);

describe('ProyectosLista', () => {
  it('muestra lo esencial del proyecto: nombre, estado, avance, vigencia y responsable; nada más', () => {
    dibujarLista([proyecto()]);
    expect(screen.getByText('Réplica regional')).toBeInTheDocument();
    expect(screen.getByText('En ejecución')).toBeInTheDocument();
    expect(screen.getByText('35 %')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance 35 %' })).toHaveAttribute('aria-valuenow', '35');
    expect(screen.getByText('Vigencia')).toBeInTheDocument();
    expect(screen.getByText('Gabriela G.')).toBeInTheDocument();
    // Lo que se descartó por repetido o accesorio: el territorio, la financiación y el plazo en texto (la etiqueta de riesgo ya lo dice).
    expect(screen.queryByText(/Bucaramanga/)).toBeNull();
    expect(screen.queryByText(/Mixta/)).toBeNull();
    expect(screen.queryByText(/Faltan/)).toBeNull();
  });

  it('una vigencia que ya terminó se marca vencida y una próxima a terminar, por vencer; un proyecto cerrado no avisa', () => {
    const { unmount } = dibujarLista([proyecto({ vigenciaFin: enDias(-4) })]);
    expect(screen.getByText('Vigencia vencida')).toBeInTheDocument();
    unmount();

    const porVencer = dibujarLista([proyecto({ vigenciaFin: enDias(10) })]);
    expect(screen.getByText('Por vencer')).toBeInTheDocument();
    porVencer.unmount();

    dibujarLista([proyecto({ estado: 'Finalizado', vigenciaFin: enDias(-30), avance: 100 })]);
    expect(screen.queryByText('Vigencia vencida')).toBeNull();
    expect(screen.queryByText('Por vencer')).toBeNull();
  });

  it('sin vigencia lo dice, y muestra el aliado con enlace solo si se pide', () => {
    const { unmount } = dibujarLista([proyecto({ vigenciaInicio: undefined, vigenciaFin: undefined })], { mostrarAliado: true });
    expect(screen.getByText(/Sin vigencia/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Alcaldía de Prueba' })).toHaveAttribute('href', '/red-campus/aliados/a1');
    unmount();
    dibujarLista([proyecto()]);
    expect(screen.queryByRole('link', { name: 'Alcaldía de Prueba' })).toBeNull();
  });

  it('el Líder ve editar, cambiar el estado y eliminar en «⋯»; el Gestor solo editar; quien no escribe, nada', async () => {
    const user = userEvent.setup();
    const { unmount } = dibujarLista([proyecto()]);
    expect(screen.getByRole('button', { name: /Cronograma de/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Eliminar/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    for (const nombre of [/Editar/, /Cambiar el estado/, /Eliminar/]) expect(await screen.findByRole('menuitem', { name: nombre })).toBeInTheDocument();
    unmount();

    mocks.permisos = PERMISOS_GESTOR;
    const gestor = dibujarLista([proyecto()]);
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    expect(await screen.findByRole('menuitem', { name: /Editar/ })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Cambiar el estado/ })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: /Eliminar/ })).toBeNull();
    gestor.unmount();

    mocks.permisos = PERMISOS_LECTURA;
    dibujarLista([proyecto()]);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('cambiar el estado pide el nuevo estado y el motivo: no confirma sin los dos; con ellos cambia una sola vez', async () => {
    const user = userEvent.setup();
    const p = proyecto();
    dibujarLista([p]);
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Cambiar el estado/ }));
    expect(await screen.findByText('Nuevo estado')).toBeInTheDocument();

    // Sin estado elegido el botón no confirma.
    await user.type(screen.getByLabelText(/Motivo del cambio/), 'Sin presupuesto este trimestre');
    await user.click(screen.getByRole('button', { name: 'Cambiar estado' }));
    expect(mocks.cambiarEstado).not.toHaveBeenCalled();

    await user.click(screen.getByRole('combobox', { name: /Nuevo estado/ }));
    // El estado actual no se ofrece como destino.
    expect(screen.queryByRole('option', { name: 'En ejecución' })).toBeNull();
    await user.click(await screen.findByRole('option', { name: 'Suspendido' }));
    await user.click(screen.getByRole('button', { name: 'Cambiar estado' }));
    await waitFor(() => expect(mocks.cambiarEstado).toHaveBeenCalledTimes(1));
    expect(mocks.cambiarEstado).toHaveBeenCalledWith(p, 'Suspendido', 'lider@campuslands.com', 'Sin presupuesto este trimestre');
  });

  it('eliminar exige motivo y lo manda al store', async () => {
    const user = userEvent.setup();
    const p = proyecto();
    dibujarLista([p]);
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Eliminar/ }));
    await user.type(await screen.findByLabelText(/Motivo/), 'Registrado dos veces');
    await user.click(screen.getByRole('button', { name: 'Eliminar', hidden: false }));
    await waitFor(() => expect(mocks.eliminar).toHaveBeenCalledWith(p, 'Registrado dos veces', 'lider@campuslands.com'));
  });

  it('sin proyectos dice que no hay', () => {
    render(<MemoryRouter><ProyectosLista proyectos={[]} aliados={[aliado()]} vacio="Este aliado aún no tiene proyectos ni convenios." /></MemoryRouter>);
    expect(screen.getByText('Este aliado aún no tiene proyectos ni convenios.')).toBeInTheDocument();
  });
});

describe('ProyectoDialog', () => {
  const abrir = (extra: Partial<React.ComponentProps<typeof ProyectoDialog>> = {}) =>
    render(<ProyectoDialog open onOpenChange={vi.fn()} aliados={[aliado()]} aliadoInicialId="a1" {...extra} />);

  it('crear: pide el nombre y no escribe nada si falta', async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    expect(await screen.findByText('Este campo es obligatorio.')).toBeInTheDocument();
    expect(mocks.crear).not.toHaveBeenCalled();
  });

  it('crear: rechaza un fin de vigencia anterior al inicio y un avance fuera de 0 a 100', async () => {
    const user = userEvent.setup();
    abrir();
    await user.type(screen.getByLabelText(/Nombre/), 'Réplica regional');
    fireEvent.change(screen.getByLabelText(/Inicio de la vigencia/), { target: { value: '2026-06-01' } });
    fireEvent.change(screen.getByLabelText(/Fin de la vigencia/), { target: { value: '2026-05-01' } });
    fireEvent.change(screen.getByLabelText(/Avance/), { target: { value: '150' } });
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    expect(await screen.findByText('El fin de la vigencia no puede ser anterior al inicio.')).toBeInTheDocument();
    expect(screen.getByText('Un número entero de 0 a 100.')).toBeInTheDocument();
    expect(mocks.crear).not.toHaveBeenCalled();
  });

  it('crear: registra el proyecto del aliado con su vigencia y a nombre de quien lo escribe', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    abrir({ onOpenChange: alCerrar });
    await user.type(screen.getByLabelText(/Nombre/), 'Réplica regional');
    fireEvent.change(screen.getByLabelText(/Inicio de la vigencia/), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText(/Fin de la vigencia/), { target: { value: '2026-12-31' } });
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(mocks.crear).toHaveBeenCalledTimes(1));
    expect(mocks.crear).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a1' }),
      expect.objectContaining({ nombre: 'Réplica regional', tipo: 'Proyecto', estado: 'En revisión', vigenciaInicio: '2026-01-01', vigenciaFin: '2026-12-31', avance: 0 }),
      'lider@campuslands.com',
    );
    expect(alCerrar).toHaveBeenCalledWith(false);
  });

  it('editar: cambiar solo el avance no pide motivo', async () => {
    const user = userEvent.setup();
    abrir({ proyecto: proyecto() });
    expect(screen.queryByLabelText(/Motivo/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/Avance/), { target: { value: '60' } });
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledTimes(1));
    expect(mocks.actualizar.mock.calls[0][1]).toMatchObject({ avance: 60 });
    expect(mocks.actualizar.mock.calls[0][3]).toBeUndefined();
  });

  it('editar: cambiar la vigencia pide el motivo y no guarda sin él', async () => {
    const user = userEvent.setup();
    abrir({ proyecto: proyecto({ vigenciaInicio: '2026-01-01', vigenciaFin: '2026-12-31' }) });
    fireEvent.change(screen.getByLabelText(/Fin de la vigencia/), { target: { value: '2027-06-30' } });
    expect(await screen.findByLabelText(/Motivo del cambio de vigencia/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(mocks.actualizar).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Motivo del cambio de vigencia/), 'Se amplió el convenio');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledTimes(1));
    expect(mocks.actualizar.mock.calls[0][1]).toMatchObject({ vigenciaFin: '2027-06-30' });
    expect(mocks.actualizar.mock.calls[0][3]).toBe('Se amplió el convenio');
  });

  it('el Gestor no ve el selector de responsable ni el de estado al editar: reasignar y cambiar el estado son del Líder', () => {
    mocks.permisos = PERMISOS_GESTOR;
    const { unmount } = abrir({ proyecto: proyecto() });
    expect(screen.queryByText('Responsable')).toBeNull();
    expect(screen.queryByText('Estado inicial')).toBeNull();
    unmount();
    mocks.permisos = PERMISOS_LIDER;
    abrir({ proyecto: proyecto() });
    expect(screen.getByText('Responsable')).toBeInTheDocument();
  });

  it('si el store falla, avisa y el diálogo se queda abierto', async () => {
    const user = userEvent.setup();
    mocks.crear.mockRejectedValue(new Error('No hay permiso'));
    const alCerrar = vi.fn();
    abrir({ onOpenChange: alCerrar });
    await user.type(screen.getByLabelText(/Nombre/), 'Réplica regional');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo guardar el proyecto', { description: 'No hay permiso' }));
    expect(alCerrar).not.toHaveBeenCalledWith(false);
  });
});
