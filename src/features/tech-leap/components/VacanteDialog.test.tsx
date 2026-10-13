import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { crear, actualizar, toastError, usuario, datos, permisos, oportunidades, sensibles } = vi.hoisted(() => ({
  // Referencias estables: el diálogo reinicia su estado cuando cambia `currentUser` u `oportunidadFija`.
  usuario: { currentUser: { email: 'ana@fullservices.co' } },
  datos: { allowedUsers: [{ id: 'u1', email: 'ana@fullservices.co', nombre: 'Ana', roles: ['tech-leap'] }] },
  permisos: { vacantes: true, funcion: undefined },
  sensibles: { valoresComerciales: true, valoresVinculacion: true, salarioVacante: true, datosPersonalesCandidato: true, documentosFormalizacion: true },
  oportunidades: [] as unknown[],
  crear: vi.fn().mockResolvedValue('v-nueva'),
  actualizar: vi.fn().mockResolvedValue(undefined),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => usuario }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => datos }));
vi.mock('@/lib/toast', () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock('../data/vacantesStore', () => ({ crearVacanteTechLeap: crear, actualizarVacanteTechLeap: actualizar, useVacantesTechLeap: () => [] }));
vi.mock('./ActividadesTareasPanel', () => ({ ActividadesTareasPanel: () => <p>Panel de actividades</p> }));
vi.mock('./HistorialTimeline', () => ({ HistorialTimeline: () => <p>Línea de historial</p> }));
vi.mock('../data/oportunidadesStore', () => ({ useOportunidadesTechLeap: () => oportunidades }));
vi.mock('../hooks/usePermisosEscrituraTechLeap', () => ({
  usePermisosEscrituraTechLeap: () => permisos,
  textoSoloLectura: () => 'Solo lectura',
}));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => sensibles }));

import { VacanteDialog } from './VacanteDialog';
import type { OportunidadTechLeap } from '../data/oportunidadesData';
import type { Vacante } from '../data/vacantesData';

const oportunidadFija = { id: 'o1', nombre: 'Staffing Q4', empresaId: 'e1', empresaNombre: 'Acme', modalidad: 'Staffing', etapa: 'Ganada' } as OportunidadTechLeap;

describe('VacanteDialog (nueva vacante desde una oportunidad)', () => {
  beforeEach(() => { vi.clearAllMocks(); sensibles.salarioVacante = true; });

  it('sin permiso sobre el salario no lo pide y la vacante se crea sin ese dato', async () => {
    sensibles.salarioVacante = false;
    const user = userEvent.setup();
    render(<VacanteDialog open onOpenChange={() => {}} oportunidadFija={oportunidadFija} />);

    expect(screen.queryByLabelText(/Salario \/ presupuesto/)).toBeNull();
    await user.type(screen.getByLabelText(/Título de la vacante/), 'Dev React');
    await user.click(screen.getByRole('button', { name: /Crear vacante|Guardar/ }));

    await waitFor(() => expect(crear).toHaveBeenCalledTimes(1));
    expect(crear.mock.calls[0][0]).not.toHaveProperty('salarioPresupuesto');
  });

  it('muestra la oportunidad de origen fija y no deja guardar sin título', async () => {
    const user = userEvent.setup();
    render(<VacanteDialog open onOpenChange={() => {}} oportunidadFija={oportunidadFija} />);

    expect(screen.getByText('Staffing Q4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Crear vacante|Guardar/ }));

    expect(crear).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Revisa: Título.');
  });

  it('una fecha de inicio con formato inválido se marca y bloquea el guardado', async () => {
    const user = userEvent.setup();
    render(<VacanteDialog open onOpenChange={() => {}} oportunidadFija={oportunidadFija} />);

    await user.type(screen.getByLabelText(/Título de la vacante/), 'Dev React');
    await user.type(screen.getByLabelText(/Inicio esperado/), '2026-10-01');

    expect(await screen.findByText('Usa el formato DD/MM/AAAA.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Crear vacante|Guardar/ })).toBeDisabled();
  });

  it('crea la vacante heredando empresa y oportunidad de origen', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    render(<VacanteDialog open onOpenChange={alCerrar} oportunidadFija={oportunidadFija} />);

    await user.type(screen.getByLabelText(/Título de la vacante/), '  Dev React  ');
    await user.click(screen.getByRole('button', { name: /Crear vacante|Guardar/ }));

    await waitFor(() => expect(crear).toHaveBeenCalledTimes(1));
    expect(crear.mock.calls[0][0]).toMatchObject({ oportunidadId: 'o1', empresaId: 'e1', empresaNombre: 'Acme', titulo: 'Dev React', responsable: 'ana@fullservices.co' });
    expect(crear.mock.calls[0][1]).toBe('ana@fullservices.co');
    await waitFor(() => expect(alCerrar).toHaveBeenCalledWith(false));
  });
});

const vacanteGuardada = {
  id: 'v1', oportunidadId: 'o1', empresaId: 'e1', empresaNombre: 'Acme', titulo: 'Dev React', perfilRequerido: 'React y TypeScript, 3+ años',
  modalidadTrabajo: 'Remoto', tipoVinculacion: 'Staffing', fechaEsperadaInicio: '01/11/2026', cantidadVacantes: 2, estado: 'Abierta',
  responsable: 'ana@fullservices.co', observaciones: 'Urgente', createdAt: '2026-09-01T00:00:00.000Z',
} as Vacante;

describe('VacanteDialog (editar vacante: detalles en dos columnas)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('abre en lectura con el estado y la vacante en el encabezado, y reparte el contenido en «Detalles»', () => {
    render(<VacanteDialog open onOpenChange={() => {}} vacante={vacanteGuardada} />);

    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Detalles', 'Actividades', 'Historial']);
    // Encabezado: qué vacante es y su estado.
    expect(screen.getByText('Dev React')).toBeInTheDocument();
    expect(screen.getByText('Abierta')).toBeInTheDocument();
    // Ficha lateral (gestión y condiciones) y columna principal (perfil, requisitos, observaciones), todo en una pestaña.
    expect(screen.getByText('Remoto')).toBeInTheDocument();
    expect(screen.getByText('01/11/2026')).toBeInTheDocument();
    expect(screen.getByText('React y TypeScript, 3+ años')).toBeInTheDocument();
    expect(screen.getByText('Urgente')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Título de la vacante/)).toBeNull();
    expect(screen.getByRole('button', { name: /Editar/ })).toBeInTheDocument();
  });

  it('«Editar» habilita todos los campos de «Detalles» y «Guardar» los envía juntos, sin cerrar el diálogo', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    render(<VacanteDialog open onOpenChange={alCerrar} vacante={vacanteGuardada} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    const titulo = screen.getByLabelText(/Título de la vacante/);
    await user.clear(titulo);
    await user.type(titulo, '  Dev React Senior  ');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(actualizar).toHaveBeenCalledTimes(1));
    const [, parche] = actualizar.mock.calls[0];
    expect(parche).toMatchObject({
      titulo: 'Dev React Senior', cantidadVacantes: 2, observaciones: 'Urgente',
      perfilRequerido: 'React y TypeScript, 3+ años', modalidadTrabajo: 'Remoto', fechaEsperadaInicio: '01/11/2026',
    });
    expect(alCerrar).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByLabelText(/Título de la vacante/)).toBeNull());
  });

  it('«Cancelar» descarta lo escrito y vuelve a la lectura', async () => {
    const user = userEvent.setup();
    render(<VacanteDialog open onOpenChange={() => {}} vacante={vacanteGuardada} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.type(screen.getByLabelText(/Título de la vacante/), ' extra');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(actualizar).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/Título de la vacante/)).toBeNull();
    expect(screen.getByText('Dev React')).toBeInTheDocument();
  });

  it('al cambiar de pestaña con cambios sin guardar pide confirmación', async () => {
    const user = userEvent.setup();
    render(<VacanteDialog open onOpenChange={() => {}} vacante={vacanteGuardada} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.type(screen.getByLabelText(/Título de la vacante/), ' extra');
    await user.click(screen.getByRole('tab', { name: 'Actividades' }));

    expect(await screen.findByText('Hay cambios sin guardar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByLabelText(/Título de la vacante/)).toHaveValue('Dev React extra');
  });

  it('no deja guardar un título vacío', async () => {
    const user = userEvent.setup();
    render(<VacanteDialog open onOpenChange={() => {}} vacante={vacanteGuardada} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.clear(screen.getByLabelText(/Título de la vacante/));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(actualizar).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Revisa: Título.');
  });

  it('sin permiso de escritura no ofrece «Editar»', () => {
    permisos.vacantes = false;
    render(<VacanteDialog open onOpenChange={() => {}} vacante={vacanteGuardada} />);
    permisos.vacantes = true;
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull();
  });
});
