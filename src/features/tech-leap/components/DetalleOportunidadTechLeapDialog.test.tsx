import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { actualizar, agregarNota, cambiarEtapa, usuario, datos, permisos, sensibles } = vi.hoisted(() => ({
  // Referencias estables: los hooks del formulario se reinician cuando cambia el objeto de la oportunidad.
  usuario: { currentUser: { email: 'ana@fullservices.co' }, roles: ['ceo'] },
  datos: { allowedUsers: [{ id: 'u1', email: 'ana@fullservices.co', nombre: 'Ana Gómez', roles: ['tech-leap'] }] },
  permisos: { oportunidades: true, vacantes: true, funcion: undefined },
  sensibles: { valoresComerciales: true, valoresVinculacion: true, salarioVacante: true, datosPersonalesCandidato: true, documentosFormalizacion: true },
  actualizar: vi.fn().mockResolvedValue(undefined),
  agregarNota: vi.fn().mockResolvedValue(undefined),
  cambiarEtapa: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => usuario }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => datos }));
vi.mock('@/lib/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/permissions', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('@/lib/permissions')>()),
  puedeOmitirRequisitosTechLeap: () => false,
}));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => sensibles }));
vi.mock('../data/oportunidadesStore', () => ({
  actualizarOportunidadTechLeap: actualizar,
  cambiarEtapaOportunidadTechLeap: cambiarEtapa,
  toggleChecklistItemTechLeap: vi.fn(),
  agregarNotaBitacoraTechLeap: agregarNota,
}));
vi.mock('../data/historialStore', () => ({ registrarEventoHistorial: vi.fn() }));
vi.mock('../data/vacantesStore', () => ({ useVacantesTechLeap: () => [] }));
vi.mock('../data/vinculacionesStore', () => ({ useVinculacionesTechLeap: () => [] }));
vi.mock('../hooks/usePermisosEscrituraTechLeap', () => ({ usePermisosEscrituraTechLeap: () => permisos, textoSoloLectura: () => 'Solo lectura' }));
vi.mock('./VacanteDialog', () => ({ VacanteDialog: () => null }));
vi.mock('./EnviarCorreoDialog', () => ({ EnviarCorreoDialog: () => null }));
vi.mock('./ActividadesTareasPanel', () => ({ ActividadesTareasPanel: () => <p>Panel de actividades</p> }));
vi.mock('./DocumentosFormalizacionPanel', () => ({ DocumentosFormalizacionPanel: () => <p>Panel de documentos</p> }));
vi.mock('./HistorialTimeline', () => ({ HistorialTimeline: () => <p>Línea de historial</p> }));

import { DetalleOportunidadTechLeapDialog } from './DetalleOportunidadTechLeapDialog';
import type { OportunidadTechLeap } from '../data/oportunidadesData';

const oportunidad = {
  id: 'o1', nombre: 'Staffing Q4', empresaId: 'e1', empresaNombre: 'Acme', contactoNombre: 'Carlos Ruiz', contactoEmail: 'carlos@acme.co', contactoTelefono: '3001234567',
  responsable: 'ana@fullservices.co', modalidad: 'Staffing', valorEstimado: 5000000, etapa: 'Identificada', fechaEstimadaCierre: '01/12/2026',
  observaciones: 'Primer contacto', checklist: [], bitacora: [], createdAt: '2026-09-01T00:00:00.000Z',
} as OportunidadTechLeap;

describe('DetalleOportunidadTechLeapDialog (información en dos columnas)', () => {
  beforeEach(() => { vi.clearAllMocks(); sensibles.valoresComerciales = true; });

  it('sin valores comerciales no muestra el valor estimado y no lo envía al guardar', async () => {
    sensibles.valoresComerciales = false;
    const user = userEvent.setup();
    render(<DetalleOportunidadTechLeapDialog open onOpenChange={() => {}} oportunidad={{ ...oportunidad, valorEstimado: undefined }} />);

    expect(screen.queryByLabelText('Valor estimado (COP)')).toBeNull();
    expect(screen.queryByText(/Valor estimado:/)).toBeNull();

    await user.type(screen.getByLabelText('Observaciones y requerimientos'), ' y propuesta');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(actualizar).toHaveBeenCalledTimes(1));
    expect(actualizar.mock.calls[0][1]).toMatchObject({ observaciones: 'Primer contacto y propuesta', modalidad: 'Staffing' });
    expect(actualizar.mock.calls[0][1]).not.toHaveProperty('valorEstimado');
  });

  it('muestra la oportunidad en el encabezado y reparte la información en seguimiento, notas, interlocutor y condiciones', () => {
    render(<DetalleOportunidadTechLeapDialog open onOpenChange={() => {}} oportunidad={oportunidad} />);

    expect(screen.getByRole('heading', { name: 'Staffing Q4' })).toBeInTheDocument();
    expect(screen.getAllByText('Identificada').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Acme')).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Información', 'Checklist0%', 'Bitácora0', 'Actividades', 'Documentos', 'Historial']);
    expect(screen.getByLabelText('Etapa en el pipeline')).toBeInTheDocument();
    expect(screen.getByLabelText('Observaciones y requerimientos')).toHaveValue('Primer contacto');
    expect(screen.getByText('Carlos Ruiz')).toBeInTheDocument();
    expect(screen.getByText('carlos@acme.co')).toBeInTheDocument();
    expect(screen.getByLabelText('Valor estimado (COP)')).toBeInTheDocument();
  });

  it('«Guardar cambios» se habilita solo con cambios y envía los campos de la oportunidad', async () => {
    const user = userEvent.setup();
    render(<DetalleOportunidadTechLeapDialog open onOpenChange={() => {}} oportunidad={oportunidad} />);

    const guardar = screen.getByRole('button', { name: 'Guardar cambios' });
    expect(guardar).toBeDisabled();
    expect(screen.getByText('Sin cambios pendientes')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Observaciones y requerimientos'), ' y propuesta enviada');
    expect(screen.getByText('Tienes cambios sin guardar')).toBeInTheDocument();
    await user.click(guardar);

    await waitFor(() => expect(actualizar).toHaveBeenCalledTimes(1));
    expect(actualizar.mock.calls[0][0]).toMatchObject({ id: 'o1' });
    expect(actualizar.mock.calls[0][1]).toMatchObject({ observaciones: 'Primer contacto y propuesta enviada', modalidad: 'Staffing', valorEstimado: 5000000 });
    expect(cambiarEtapa).not.toHaveBeenCalled();
  });

  it('en la bitácora, Enter registra la nota sin guardar la oportunidad (no hay formularios anidados)', async () => {
    const user = userEvent.setup();
    render(<DetalleOportunidadTechLeapDialog open onOpenChange={() => {}} oportunidad={oportunidad} />);

    await user.click(screen.getByRole('tab', { name: /Bitácora/ }));
    await user.type(screen.getByLabelText('Nueva nota de bitácora'), 'Llamé al cliente{Enter}');

    await waitFor(() => expect(agregarNota).toHaveBeenCalledTimes(1));
    expect(agregarNota.mock.calls[0][1]).toBe('Llamé al cliente');
    expect(actualizar).not.toHaveBeenCalled();
  });
});
