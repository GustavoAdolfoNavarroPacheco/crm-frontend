import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ActividadRedCampus, ProyectoRedCampus } from '../data/redCampusData';
import { hoyISO } from '../data/redCampusData';

const mocks = vi.hoisted(() => ({
  permisos: {} as Record<string, unknown>,
  actividades: [] as unknown[],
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
vi.mock('../hooks/useDatosRedCampus', () => ({ useActividades: () => ({ datos: mocks.actividades, cargando: false }) }));
vi.mock('../data/actividadesStore', () => ({
  cambiarEstadoActividad: mocks.cambiarEstado,
  crearActividad: mocks.crear,
  actualizarActividad: mocks.actualizar,
  eliminarActividad: mocks.eliminar,
}));

import { ActividadDialog } from './ActividadDialog';
import { CronogramaDialog } from './CronogramaDialog';

/** Una fecha aaaa-mm-dd a `dias` días de hoy (negativo = pasada). */
const enDias = (dias: number) => hoyISO(new Date(Date.now() + dias * 24 * 60 * 60 * 1000));

const proyecto = (): ProyectoRedCampus => ({
  id: 'p1', aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre: 'Réplica regional', tipo: 'Convenio', estado: 'En ejecución', avance: 20,
  responsable: 'lider@campuslands.com', equipo: ['gestor@campuslands.com'], visiblePara: ['lider@campuslands.com', 'gestor@campuslands.com'],
});

const actividad = (extra: Partial<ActividadRedCampus> = {}): ActividadRedCampus => ({
  id: 't1', proyectoId: 'p1', proyectoNombre: 'Réplica regional', aliadoId: 'a1', nombre: 'Taller de arranque', responsable: 'gestor@campuslands.com',
  fechaInicio: enDias(-5), fechaFin: enDias(10), estado: 'Pendiente', visiblePara: ['gestor@campuslands.com', 'lider@campuslands.com'], ...extra,
});

const PERMISOS_LIDER = { email: 'lider@campuslands.com', funcion: 'Líder', puedeLeer: true, puedeReasignar: true, puedeEliminar: true, escribe: { actividades: true } };
const PERMISOS_GESTOR = { email: 'gestor@campuslands.com', funcion: 'Gestor de proyectos', puedeLeer: true, puedeReasignar: false, puedeEliminar: false, escribe: { actividades: true } };
const PERMISOS_LECTURA = { email: 'fin@campuslands.com', funcion: 'Dirección Financiera', puedeLeer: false, puedeReasignar: false, puedeEliminar: false, escribe: { actividades: false } };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cambiarEstado.mockResolvedValue(undefined);
  mocks.crear.mockResolvedValue('nueva');
  mocks.actualizar.mockResolvedValue(undefined);
  mocks.eliminar.mockResolvedValue(undefined);
  mocks.permisos = PERMISOS_LIDER;
  mocks.actividades = [];
});

const abrirCronograma = () => render(<CronogramaDialog open onOpenChange={vi.fn()} proyecto={proyecto()} />);

describe('CronogramaDialog', () => {
  it('sin actividades lo dice; con ellas, resume cuántas se completaron y cuántas están atrasadas', () => {
    const { unmount } = abrirCronograma();
    expect(screen.getByText('Este proyecto aún no tiene actividades en su cronograma.')).toBeInTheDocument();
    unmount();

    mocks.actividades = [
      actividad({ id: 't1', estado: 'Completada', fechaCompletada: enDias(-2), fechaFin: enDias(-1) }),
      actividad({ id: 't2', nombre: 'Informe parcial', fechaFin: enDias(-3) }),
      actividad({ id: 't3', nombre: 'Cierre', estado: 'Cancelada' }),
      actividad({ id: 't4', nombre: 'Otro proyecto', proyectoId: 'p9' }),
    ];
    abrirCronograma();
    // 1 de 2 que cuentan (la cancelada no cuenta; la de otro proyecto no es de este cronograma).
    expect(screen.getByText('1 de 3 completadas (50 %) · 1 atrasada')).toBeInTheDocument();
    expect(screen.queryByText('Otro proyecto')).toBeNull();
  });

  it('cada actividad muestra su estado, su plazo y su responsable; la abierta que ya pasó se marca Atrasada', () => {
    mocks.actividades = [actividad(), actividad({ id: 't2', nombre: 'Informe parcial', fechaFin: enDias(-3), estado: 'En curso' })];
    abrirCronograma();
    expect(screen.getByText('Taller de arranque')).toBeInTheDocument();
    expect(screen.getByText(/faltan 10 d/)).toBeInTheDocument();
    expect(screen.getAllByText(/Responsable: Gabriela Gestora/)).toHaveLength(2);
    expect(screen.getByText('Pendiente')).toBeInTheDocument();
    expect(screen.getByText('Atrasada')).toBeInTheDocument();
    expect(screen.getByText(/atrasada 3 d/)).toBeInTheDocument();
  });

  it('una actividad completada nunca figura atrasada y muestra cómo se completó', () => {
    mocks.actividades = [actividad({ estado: 'Completada', fechaFin: enDias(-9), fechaCompletada: enDias(-10), motivoCierre: 'Se entregó el acta' })];
    abrirCronograma();
    expect(screen.getByText('Completada')).toBeInTheDocument();
    expect(screen.queryByText('Atrasada')).toBeNull();
    expect(screen.getByText(/Se entregó el acta/)).toBeInTheDocument();
  });

  it('el Líder ve nueva actividad, editar, cambiar estado y eliminar; el Gestor no ve eliminar; quien no escribe, ninguna acción', () => {
    mocks.actividades = [actividad()];
    const { unmount } = abrirCronograma();
    expect(screen.getByRole('button', { name: /Nueva actividad/ })).toBeInTheDocument();
    for (const nombre of [/Editar/, /Cambiar el estado/, /Eliminar/]) expect(screen.getByRole('button', { name: nombre })).toBeInTheDocument();
    unmount();

    mocks.permisos = PERMISOS_GESTOR;
    const gestor = abrirCronograma();
    expect(screen.getByRole('button', { name: /Cambiar el estado/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Eliminar/ })).toBeNull();
    gestor.unmount();

    mocks.permisos = PERMISOS_LECTURA;
    abrirCronograma();
    expect(screen.queryByRole('button', { name: /Nueva actividad/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Editar|Cambiar|Eliminar/ })).toBeNull();
  });

  it('cambiar el estado pide el estado nuevo y el motivo: no confirma sin los dos; con ellos cambia una sola vez', async () => {
    const user = userEvent.setup();
    const a = actividad();
    mocks.actividades = [a];
    abrirCronograma();
    await user.click(screen.getByRole('button', { name: /Cambiar el estado/ }));
    expect(await screen.findByText('Nuevo estado')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Motivo del cambio/), 'Arrancó el taller');
    await user.click(screen.getByRole('button', { name: 'Cambiar estado' }));
    expect(mocks.cambiarEstado).not.toHaveBeenCalled();

    await user.click(screen.getByRole('combobox', { name: /Nuevo estado/ }));
    expect(screen.queryByRole('option', { name: 'Pendiente' })).toBeNull();
    await user.click(await screen.findByRole('option', { name: 'En curso' }));
    await user.click(screen.getByRole('button', { name: 'Cambiar estado' }));
    await waitFor(() => expect(mocks.cambiarEstado).toHaveBeenCalledTimes(1));
    expect(mocks.cambiarEstado).toHaveBeenCalledWith(a, 'En curso', 'lider@campuslands.com', 'Arrancó el taller');
  });

  it('eliminar exige motivo y lo manda al store', async () => {
    const user = userEvent.setup();
    const a = actividad();
    mocks.actividades = [a];
    abrirCronograma();
    await user.click(screen.getByRole('button', { name: /Eliminar/ }));
    await user.type(await screen.findByLabelText(/Motivo/), 'Registrada dos veces');
    await user.click(screen.getByRole('button', { name: 'Eliminar actividad' }));
    await waitFor(() => expect(mocks.eliminar).toHaveBeenCalledWith(a, 'Registrada dos veces', 'lider@campuslands.com'));
  });

  it('«Nueva actividad» abre el formulario del proyecto', async () => {
    const user = userEvent.setup();
    abrirCronograma();
    await user.click(screen.getByRole('button', { name: /Nueva actividad/ }));
    expect(await screen.findByRole('heading', { name: 'Nueva actividad' })).toBeInTheDocument();
    expect(screen.getByText('Cronograma de Réplica regional.')).toBeInTheDocument();
  });
});

describe('ActividadDialog', () => {
  const abrir = (extra: Partial<React.ComponentProps<typeof ActividadDialog>> = {}) =>
    render(<ActividadDialog open onOpenChange={vi.fn()} proyecto={proyecto()} {...extra} />);

  it('crear: pide el nombre y la fecha de fin, y no escribe nada si faltan', async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(screen.getByRole('button', { name: 'Agregar actividad' }));
    expect(await screen.findByText('Este campo es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('Indica la fecha de fin.')).toBeInTheDocument();
    expect(mocks.crear).not.toHaveBeenCalled();
  });

  it('crear: rechaza un fin anterior al inicio', async () => {
    const user = userEvent.setup();
    abrir();
    await user.type(screen.getByLabelText(/Actividad/), 'Taller de arranque');
    fireEvent.change(screen.getByLabelText(/Inicio/), { target: { value: '2026-12-05' } });
    fireEvent.change(screen.getByLabelText(/Fin/), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Agregar actividad' }));
    expect(await screen.findByText('El fin no puede ser anterior al inicio.')).toBeInTheDocument();
    expect(mocks.crear).not.toHaveBeenCalled();
  });

  it('crear: agrega la actividad al proyecto a nombre de quien la escribe', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    abrir({ onOpenChange: alCerrar });
    await user.type(screen.getByLabelText(/Actividad/), 'Taller de arranque');
    fireEvent.change(screen.getByLabelText(/Fin/), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Agregar actividad' }));
    await waitFor(() => expect(mocks.crear).toHaveBeenCalledTimes(1));
    expect(mocks.crear).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'p1' }),
      expect.objectContaining({ nombre: 'Taller de arranque', fechaFin: '2026-12-01' }),
      'lider@campuslands.com',
    );
    expect(alCerrar).toHaveBeenCalledWith(false);
  });

  it('editar: cambiar solo el nombre no pide motivo', async () => {
    const user = userEvent.setup();
    abrir({ actividad: actividad() });
    expect(screen.queryByLabelText(/Motivo/)).toBeNull();
    await user.type(screen.getByLabelText(/Actividad/), ' I');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledTimes(1));
    expect(mocks.actualizar.mock.calls[0][3]).toEqual({ motivo: undefined, visibleProyecto: ['lider@campuslands.com', 'gestor@campuslands.com'] });
  });

  it('editar: cambiar la fecha de fin pide el motivo y no guarda sin él', async () => {
    const user = userEvent.setup();
    abrir({ actividad: actividad({ fechaFin: '2026-12-01' }) });
    fireEvent.change(screen.getByLabelText(/Fin/), { target: { value: '2026-12-15' } });
    expect(await screen.findByLabelText(/Motivo del cambio de fecha/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(mocks.actualizar).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Motivo del cambio de fecha/), 'El proveedor pidió más tiempo');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledTimes(1));
    expect(mocks.actualizar.mock.calls[0][1]).toMatchObject({ fechaFin: '2026-12-15' });
    expect(mocks.actualizar.mock.calls[0][3]).toMatchObject({ motivo: 'El proveedor pidió más tiempo' });
  });

  it('el Gestor no ve el selector de responsable al editar: reasignar es del Líder', () => {
    mocks.permisos = PERMISOS_GESTOR;
    const { unmount } = abrir({ actividad: actividad() });
    expect(screen.queryByText('Responsable')).toBeNull();
    unmount();
    mocks.permisos = PERMISOS_LIDER;
    abrir({ actividad: actividad() });
    expect(screen.getByText('Responsable')).toBeInTheDocument();
  });

  it('si el store falla, avisa y el diálogo se queda abierto', async () => {
    const user = userEvent.setup();
    mocks.crear.mockRejectedValue(new Error('No hay permiso'));
    const alCerrar = vi.fn();
    abrir({ onOpenChange: alCerrar });
    await user.type(screen.getByLabelText(/Actividad/), 'Taller de arranque');
    fireEvent.change(screen.getByLabelText(/Fin/), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Agregar actividad' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('No se pudo guardar la actividad', { description: 'No hay permiso' }));
    expect(alCerrar).not.toHaveBeenCalledWith(false);
  });
});
