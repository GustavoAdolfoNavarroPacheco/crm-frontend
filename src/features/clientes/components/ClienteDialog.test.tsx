import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Cliente } from '@/types';

const mocks = vi.hoisted(() => ({
  addCliente: vi.fn(),
  updateCliente: vi.fn(),
  uploadFile: vi.fn(),
  deleteFile: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/lib/toast', () => ({ toast: { error: mocks.toastError, success: vi.fn() } }));
vi.mock('@/contexts/DataContext', () => ({
  useData: () => ({
    clientes: [],
    empresas: [{ id: 'e1', nombre: 'Acme SAS' }],
    addCliente: mocks.addCliente,
    updateCliente: mocks.updateCliente,
    uploadFile: mocks.uploadFile,
    deleteFile: mocks.deleteFile,
  }),
}));

import { ClienteDialog } from './ClienteDialog';

const pdf = (nombre: string) => new File(['contenido'], nombre, { type: 'application/pdf' });

const existente = {
  id: 'cl1', empresaId: 'e1', nombre: 'Ana Ruiz', celular: '', cargo: '', cedula: '',
  rutArchivo: 'https://storage.test/rut-viejo.pdf', camaraComercioArchivo: 'https://storage.test/camara-vieja.pdf',
} as Cliente;

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.addCliente.mockResolvedValue(undefined);
  mocks.updateCliente.mockResolvedValue(undefined);
  mocks.deleteFile.mockResolvedValue(undefined);
  let n = 0;
  mocks.uploadFile.mockImplementation(async (_f: File, ruta: string) => `https://storage.test/${++n}/${ruta}`);
});

describe('ClienteDialog: RUT y Cámara de Comercio (G-10)', () => {
  it('se puede crear el cliente sin documentos: no son obligatorios al crear', async () => {
    const user = userEvent.setup();
    render(<ClienteDialog open onClose={vi.fn()} cliente={null} empresaId="e1" />);
    await user.type(screen.getByLabelText(/Nombre/), 'Ana Ruiz');
    await user.click(screen.getByRole('button', { name: 'Crear cliente' }));

    await waitFor(() => expect(mocks.addCliente).toHaveBeenCalledTimes(1));
    expect(mocks.uploadFile).not.toHaveBeenCalled();
    expect(mocks.addCliente.mock.calls[0][0]).not.toHaveProperty('rutArchivo');
  });

  it('los archivos elegidos se suben AL GUARDAR, en la carpeta de la empresa, y sus direcciones quedan en el cliente', async () => {
    const user = userEvent.setup();
    render(<ClienteDialog open onClose={vi.fn()} cliente={null} empresaId="e1" />);
    await user.type(screen.getByLabelText(/Nombre/), 'Ana Ruiz');
    await user.upload(screen.getByLabelText('Archivo de RUT'), pdf('RUT Acme.pdf'));
    await user.upload(screen.getByLabelText('Archivo de Cámara de Comercio'), pdf('Camara.pdf'));
    expect(mocks.uploadFile).not.toHaveBeenCalled();
    expect(screen.getAllByText('se sube al guardar')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Crear cliente' }));

    await waitFor(() => expect(mocks.addCliente).toHaveBeenCalledTimes(1));
    expect(mocks.uploadFile.mock.calls[0][1]).toMatch(/^clientes\/e1\/rut\/\d+_RUT_Acme\.pdf$/);
    expect(mocks.uploadFile.mock.calls[1][1]).toMatch(/^clientes\/e1\/camara-comercio\/\d+_Camara\.pdf$/);
    expect(mocks.addCliente.mock.calls[0][0]).toMatchObject({
      empresaId: 'e1',
      rutArchivo: expect.stringContaining('/clientes/e1/rut/'),
      camaraComercioArchivo: expect.stringContaining('/clientes/e1/camara-comercio/'),
    });
  });

  it('un archivo de otro tipo se rechaza con su motivo y no se sube', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<ClienteDialog open onClose={vi.fn()} cliente={null} empresaId="e1" />);
    await user.upload(screen.getByLabelText('Archivo de RUT'), new File(['x'], 'datos.xlsx'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Adjunta un PDF o una imagen');
    expect(screen.queryByText('se sube al guardar')).toBeNull();
  });

  it('si la subida falla, no se guarda el cliente a medias y se avisa', async () => {
    const user = userEvent.setup();
    mocks.uploadFile.mockRejectedValue(new Error('sin red'));
    render(<ClienteDialog open onClose={vi.fn()} cliente={null} empresaId="e1" />);
    await user.type(screen.getByLabelText(/Nombre/), 'Ana Ruiz');
    await user.upload(screen.getByLabelText('Archivo de RUT'), pdf('RUT.pdf'));
    await user.click(screen.getByRole('button', { name: 'Crear cliente' }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.addCliente).not.toHaveBeenCalled();
  });

  it('reemplazar un documento guardado sube el nuevo y, ya guardado el cliente, borra el anterior', async () => {
    const user = userEvent.setup();
    render(<ClienteDialog open onClose={vi.fn()} cliente={existente} />);
    expect(screen.getAllByText('Cargado')).toHaveLength(2);
    await user.upload(screen.getByLabelText('Archivo de RUT'), pdf('RUT nuevo.pdf'));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(mocks.updateCliente).toHaveBeenCalledTimes(1));
    expect(mocks.updateCliente.mock.calls[0][1]).toMatchObject({ rutArchivo: expect.stringContaining('RUT_nuevo.pdf') });
    expect(mocks.updateCliente.mock.calls[0][1]).not.toHaveProperty('camaraComercioArchivo');
    expect(mocks.deleteFile).toHaveBeenCalledTimes(1);
    expect(mocks.deleteFile).toHaveBeenCalledWith('https://storage.test/rut-viejo.pdf');
  });

  it('quitar un documento guardado lo deja vacío (el cliente ya no es formal) y borra el archivo', async () => {
    const user = userEvent.setup();
    render(<ClienteDialog open onClose={vi.fn()} cliente={existente} />);
    await user.click(screen.getByRole('button', { name: 'Quitar Cámara de Comercio' }));
    expect(screen.getAllByText('Cargado')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(mocks.updateCliente).toHaveBeenCalledTimes(1));
    expect(mocks.updateCliente.mock.calls[0][1]).toMatchObject({ camaraComercioArchivo: '' });
    expect(mocks.deleteFile).toHaveBeenCalledWith('https://storage.test/camara-vieja.pdf');
  });

  it('si el borrado del archivo anterior falla, el cliente igual queda guardado', async () => {
    const user = userEvent.setup();
    mocks.deleteFile.mockRejectedValue(new Error('no existe'));
    const alCerrar = vi.fn();
    render(<ClienteDialog open onClose={alCerrar} cliente={existente} />);
    await user.upload(screen.getByLabelText('Archivo de RUT'), pdf('RUT nuevo.pdf'));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(alCerrar).toHaveBeenCalled());
    expect(mocks.updateCliente).toHaveBeenCalledTimes(1);
  });
});
