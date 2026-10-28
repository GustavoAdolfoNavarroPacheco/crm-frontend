import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { actualizar, cambiarEstado, toastError, usuario, datos, permisos, cliente, sensibles } = vi.hoisted(() => ({
  // Referencias estables: el diálogo reinicia su estado cuando cambian estos objetos.
  usuario: { currentUser: { email: 'ana@fullservices.co' }, roles: ['ceo'] },
  cliente: { current: { id: 'cl1', nombre: 'Acme SAS', rutArchivo: 'https://x.test/rut.pdf', camaraComercioArchivo: 'https://x.test/camara.pdf' } as { id: string; nombre: string; rutArchivo?: string; camaraComercioArchivo?: string } | undefined },
  datos: {
    allowedUsers: [{ id: 'u1', email: 'ana@fullservices.co', nombre: 'Ana Gómez', roles: ['tech-leap'] }],
    getClientesByEmpresa: (): unknown[] => [],
  },
  permisos: { vinculaciones: true, facturacion: true, funcion: undefined },
  actualizar: vi.fn().mockResolvedValue(undefined),
  cambiarEstado: vi.fn().mockResolvedValue(undefined),
  toastError: vi.fn(),
  sensibles: { valoresComerciales: true, valoresVinculacion: true, salarioVacante: true, datosPersonalesCandidato: true, documentosFormalizacion: true },
}));
datos.getClientesByEmpresa = () => (cliente.current ? [cliente.current] : []);

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => usuario }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => datos }));
vi.mock('@/lib/toast', () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock('@/lib/permissions', () => ({
  puedeEliminarTechLeap: () => false,
  puedeOmitirRequisitosTechLeap: () => false,
}));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => sensibles }));
vi.mock('../data/vinculacionesStore', () => ({
  actualizarVinculacionTechLeap: actualizar,
  cambiarEstadoVinculacionTechLeap: cambiarEstado,
  eliminarVinculacionTechLeap: vi.fn(),
  useVinculacionesTechLeap: () => [],
}));
vi.mock('../hooks/usePermisosEscrituraTechLeap', () => ({ usePermisosEscrituraTechLeap: () => permisos, textoSoloLectura: () => 'Solo lectura' }));
vi.mock('@/features/clientes/components/ClienteDialog', () => ({ ClienteDialog: () => null }));
vi.mock('./HistorialTimeline', () => ({ HistorialTimeline: () => <p>Historial de datos</p> }));
vi.mock('./ActividadesTareasPanel', () => ({ ActividadesTareasPanel: () => <p>Panel de actividades</p> }));
vi.mock('./DocumentosFormalizacionPanel', () => ({ DocumentosFormalizacionPanel: () => <p>Panel de documentos</p> }));
vi.mock('./FacturacionVinculacionPanel', () => ({ FacturacionVinculacionPanel: () => <p>Panel de facturación</p> }));

import { VinculacionDetalleDialog } from './VinculacionDetalleDialog';
import type { Vinculacion } from '../data/vinculacionesData';

const vinculacion = {
  id: 'vi1', empresaId: 'e1', empresaNombre: 'Acme', oportunidadId: 'o1', vacanteId: 'v1', vacanteTitulo: 'Dev React', postulacionId: 'p1',
  candidatoId: 'c1', candidatoNombre: 'Ana Ruiz', modalidad: 'Staffing', estado: 'En validación',
  valorAcordado: 4500000, fechaInicioFacturacion: '2026-11-01', periodicidadFacturacion: 'Mensual', fechaFin: '2027-05-01', observaciones: 'Contrato a 6 meses',
  historialEstados: [{ id: 'h1', estado: 'En validación', fecha: '2026-09-01T10:00:00.000Z', responsable: 'ana@fullservices.co', motivo: 'Documentos completos' }],
  createdAt: '2026-09-01T00:00:00.000Z',
} as Vinculacion;

describe('VinculacionDetalleDialog (lectura y botón Editar)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permisos.vinculaciones = true;
    sensibles.valoresVinculacion = true;
    cliente.current = { id: 'cl1', nombre: 'Acme SAS', rutArchivo: 'https://x.test/rut.pdf', camaraComercioArchivo: 'https://x.test/camara.pdf' };
  });

  it('sin valores de vinculación no muestra la facturación y no envía las condiciones económicas al guardar', async () => {
    sensibles.valoresVinculacion = false;
    const user = userEvent.setup();
    render(<VinculacionDetalleDialog open onOpenChange={() => {}} vinculacion={vinculacion} />);

    expect(screen.queryByRole('tab', { name: 'Facturación' })).toBeNull();
    expect(screen.queryByText('Facturación (Staffing)')).toBeNull();
    expect(screen.queryByText(/Valor acordado/)).toBeNull();

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    const notas = screen.getByLabelText('Observaciones');
    await user.clear(notas);
    await user.type(notas, 'Revisión');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(actualizar).toHaveBeenCalledTimes(1));
    const cambios = actualizar.mock.calls[0][1];
    expect(cambios).toMatchObject({ observaciones: 'Revisión', fechaFin: '2027-05-01' });
    for (const clave of ['valorAcordado', 'fechaInicioFacturacion', 'periodicidadFacturacion']) {
      expect(cambios).not.toHaveProperty(clave);
    }
  });

  it('abre en lectura con el encabezado de la vinculación y los datos en «Detalles»', () => {
    render(<VinculacionDetalleDialog open onOpenChange={() => {}} vinculacion={vinculacion} />);

    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Detalles', 'Facturación', 'Actividades', 'Documentos', 'Historial1']);
    expect(screen.getByRole('heading', { name: 'Ana Ruiz' })).toBeInTheDocument();
    expect(screen.getByText('Editar vinculación')).toBeInTheDocument();
    expect(screen.getByText('Dev React')).toBeInTheDocument();
    expect(screen.getByText('01/05/2027')).toBeInTheDocument();
    expect(screen.getByText('01/11/2026')).toBeInTheDocument();
    expect(screen.getByText('Contrato a 6 meses')).toBeInTheDocument();
    expect(screen.getByText(/ya tiene un Cliente formal, con RUT y Cámara de Comercio/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Observaciones')).toBeNull();
    expect(screen.getByRole('button', { name: /Editar/ })).toBeInTheDocument();
  });

  it('una vinculación que no es Staffing no muestra la pestaña ni las condiciones de facturación', () => {
    render(<VinculacionDetalleDialog open onOpenChange={() => {}} vinculacion={{ ...vinculacion, modalidad: 'Talent Pool' }} />);

    expect(screen.queryByRole('tab', { name: 'Facturación' })).toBeNull();
    expect(screen.queryByText('Facturación (Staffing)')).toBeNull();
  });

  it('«Editar» habilita los campos y «Guardar» actualiza sin cambiar de estado ni cerrar el diálogo', async () => {
    const user = userEvent.setup();
    const alCerrar = vi.fn();
    render(<VinculacionDetalleDialog open onOpenChange={alCerrar} vinculacion={vinculacion} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    const notas = screen.getByLabelText('Observaciones');
    await user.clear(notas);
    await user.type(notas, 'Contrato a 12 meses');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(actualizar).toHaveBeenCalledTimes(1));
    expect(actualizar.mock.calls[0][0]).toMatchObject({ id: 'vi1' });
    expect(actualizar.mock.calls[0][1]).toMatchObject({ observaciones: 'Contrato a 12 meses', fechaFin: '2027-05-01', valorAcordado: 4500000, periodicidadFacturacion: 'Mensual' });
    expect(cambiarEstado).not.toHaveBeenCalled();
    expect(alCerrar).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByLabelText('Observaciones')).toBeNull());
  });

  it('cambiar el estado exige un motivo y lo envía junto con el cambio', async () => {
    const user = userEvent.setup();
    render(<VinculacionDetalleDialog open onOpenChange={() => {}} vinculacion={vinculacion} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.click(screen.getByLabelText('Estado'));
    await user.click(await screen.findByRole('option', { name: 'Pendiente de acuerdo o contrato' }));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(cambiarEstado).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Escribe el motivo del cambio de estado (mínimo 3 caracteres).');

    await user.type(screen.getByLabelText(/Motivo del cambio/), 'Se envió el contrato');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(cambiarEstado).toHaveBeenCalledTimes(1));
    expect(cambiarEstado.mock.calls[0][1]).toBe('Pendiente de acuerdo o contrato');
    expect(cambiarEstado.mock.calls[0][3]).toBe('Se envió el contrato');
    expect(actualizar).not.toHaveBeenCalled();
  });

  it('«Listo para vinculación» no se puede guardar si la empresa no tiene Cliente formal', async () => {
    const user = userEvent.setup();
    cliente.current = undefined;
    render(<VinculacionDetalleDialog open onOpenChange={() => {}} vinculacion={vinculacion} />);

    expect(screen.getByRole('button', { name: 'Crear Cliente' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.click(screen.getByLabelText('Estado'));
    await user.click(await screen.findByRole('option', { name: 'Listo para vinculación' }));

    expect(screen.getByText('No se puede guardar hasta crear el Cliente de esta empresa.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('con un Cliente SIN el RUT y la Cámara adjuntos tampoco: lo dice, ofrece adjuntarlos (no crear otro) y bloquea «Listo para vinculación» (G-10)', async () => {
    const user = userEvent.setup();
    cliente.current = { id: 'cl1', nombre: 'Acme SAS' };
    render(<VinculacionDetalleDialog open onOpenChange={() => {}} vinculacion={vinculacion} />);

    expect(screen.getByText(/aún no tiene el RUT y la Cámara de Comercio adjuntos/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adjuntar documentos' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Crear Cliente' })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.click(screen.getByLabelText('Estado'));
    await user.click(await screen.findByRole('option', { name: 'Listo para vinculación' }));

    expect(screen.getByText('No se puede guardar hasta adjuntar el RUT y la Cámara de Comercio al Cliente de esta empresa.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('con un Cliente que tiene solo el RUT, sigue sin ser formal', async () => {
    cliente.current = { id: 'cl1', nombre: 'Acme SAS', rutArchivo: 'https://x.test/rut.pdf' };
    render(<VinculacionDetalleDialog open onOpenChange={() => {}} vinculacion={vinculacion} />);
    expect(screen.getByRole('button', { name: 'Adjuntar documentos' })).toBeInTheDocument();
  });

  it('«Cancelar» descarta lo escrito y al cambiar de pestaña con cambios pide confirmación', async () => {
    const user = userEvent.setup();
    render(<VinculacionDetalleDialog open onOpenChange={() => {}} vinculacion={vinculacion} />);

    await user.click(screen.getByRole('button', { name: /Editar/ }));
    await user.type(screen.getByLabelText('Observaciones'), ' extra');
    await user.click(screen.getByRole('tab', { name: 'Actividades' }));
    expect(await screen.findByText('Hay cambios sin guardar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByLabelText('Observaciones')).toHaveValue('Contrato a 6 meses extra');

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(actualizar).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Observaciones')).toBeNull();
    expect(screen.getByText('Contrato a 6 meses')).toBeInTheDocument();
  });

  it('sin permiso de escritura no ofrece «Editar»', () => {
    permisos.vinculaciones = false;
    render(<VinculacionDetalleDialog open onOpenChange={() => {}} vinculacion={vinculacion} />);
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull();
  });
});
