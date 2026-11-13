import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { Empresa } from '@/types';

/* Datos simulados de Firestore: `empresas` es la lista en vivo, que incluye las escrituras locales aún no confirmadas. */
const fb = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  roles: [] as string[],
}));

vi.mock('@/contexts/DataContext', () => ({ useData: () => fb.data }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { email: 'ana@x.com' }, roles: fb.roles }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@/components/shared/LocationSelector', () => ({ LocationSelector: () => null }));

import { EmpresaDialog } from './EmpresaDialog';

const empresaExistente = (id: string, nit: string): Empresa => ({ id, nombre: `Empresa ${id}`, razonSocial: `Empresa ${id}`, nit } as Empresa);

/** Rellena el formulario de alta con nombre y NIT, como lo haría la persona. */
function llenarAlta(nombre: string, nit: string) {
  fireEvent.change(document.getElementById('emp-nombre')!, { target: { value: nombre } });
  fireEvent.change(document.getElementById('emp-nit')!, { target: { value: nit } });
}

beforeEach(() => {
  fb.data = { empresas: [], sectores: [], addEmpresa: vi.fn(), updateEmpresa: vi.fn(), allowedUsers: [] };
  fb.roles = [];
});

describe('EmpresaDialog — duplicados mientras se guarda', () => {
  it('sin guardado en curso, un NIT que ya existe sí se marca como duplicado', () => {
    fb.data = { ...fb.data, empresas: [empresaExistente('e1', '900123')] };
    render(<EmpresaDialog open onClose={vi.fn()} empresa={null} />);
    llenarAlta('Acme', '900123');
    expect(screen.getByText('Ya existe una empresa con este NIT.')).toBeInTheDocument();
  });

  it('mientras se crea, la empresa recién escrita en local no aparece como duplicada de sí misma', async () => {
    let terminarAlta: () => void = () => {};
    const addEmpresa = vi.fn(() => new Promise<void>((resolve) => { terminarAlta = resolve; }));
    const onClose = vi.fn();
    fb.data = { ...fb.data, addEmpresa };

    const { rerender } = render(<EmpresaDialog open onClose={onClose} empresa={null} />);
    llenarAlta('Acme', '900123');
    fireEvent.click(screen.getByRole('button', { name: 'Crear empresa' }));
    expect(addEmpresa).toHaveBeenCalledTimes(1);

    // Firestore muestra la empresa en local antes de que el servidor confirme la escritura.
    fb.data = { ...fb.data, empresas: [empresaExistente('nueva', '900123')] };
    rerender(<EmpresaDialog open onClose={onClose} empresa={null} />);
    expect(screen.queryByText('Ya existe una empresa con este NIT.')).toBeNull();
    expect(screen.queryByText(/Ya existe una empresa con un nombre igual o muy similar/)).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => { terminarAlta(); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('un segundo envío mientras se guarda no vuelve a crear la empresa', async () => {
    let terminarAlta: () => void = () => {};
    const addEmpresa = vi.fn(() => new Promise<void>((resolve) => { terminarAlta = resolve; }));
    fb.data = { ...fb.data, addEmpresa };

    render(<EmpresaDialog open onClose={vi.fn()} empresa={null} />);
    llenarAlta('Acme', '900123');
    const formulario = document.getElementById('emp-nombre')!.closest('form')!;
    fireEvent.submit(formulario);
    fireEvent.submit(formulario);
    expect(addEmpresa).toHaveBeenCalledTimes(1);

    await act(async () => { terminarAlta(); });
  });
});

describe('EmpresaDialog — comercial responsable (visual de Tech Leap)', () => {
  const personas = [
    { id: 'u1', email: 'ana@x.com', nombre: 'Ana Pérez', roles: ['tech-leap'] },
    { id: 'u2', email: 'luis@x.com', nombre: 'Luis Gómez', roles: ['tech-leap'] },
    { id: 'u3', email: 'otro@x.com', nombre: 'Otro Área', roles: ['fullservice'] },
  ];
  const abrirSelector = () => fireEvent.click(document.getElementById('emp-comercial')!);

  it('quien no es de Tech Leap no ve el campo y, al guardar, el comercial guardado ni viaja ni se toca', async () => {
    const updateEmpresa = vi.fn().mockResolvedValue(undefined);
    fb.data = { ...fb.data, updateEmpresa, allowedUsers: personas };
    fb.roles = ['fullservice'];
    render(<EmpresaDialog open onClose={vi.fn()} empresa={{ ...empresaExistente('e1', '900'), comercialResponsable: 'luis@x.com' }} />);
    expect(document.getElementById('emp-comercial')).toBeNull();
    await act(async () => { fireEvent.submit(document.getElementById('emp-nombre')!.closest('form')!); });
    expect(updateEmpresa).toHaveBeenCalledTimes(1);
    expect(updateEmpresa.mock.calls[0][1]).not.toHaveProperty('comercialResponsable');
  });

  it('quien es de Tech Leap ve el campo con las personas del área (no las de otras áreas) y guarda la elegida', async () => {
    const addEmpresa = vi.fn().mockResolvedValue(undefined);
    fb.data = { ...fb.data, addEmpresa, allowedUsers: personas };
    fb.roles = ['tech-leap'];
    render(<EmpresaDialog open onClose={vi.fn()} empresa={null} />);
    llenarAlta('Acme', '900123');
    abrirSelector();
    expect(await screen.findByRole('option', { name: 'Luis Gómez' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Ana Pérez' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Otro Área' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Luis Gómez' }));
    await act(async () => { fireEvent.submit(document.getElementById('emp-nombre')!.closest('form')!); });
    expect(addEmpresa).toHaveBeenCalledWith(expect.objectContaining({ comercialResponsable: 'luis@x.com' }));
  });

  it('al editar muestra el comercial actual y se puede quitar: queda vacío', async () => {
    const updateEmpresa = vi.fn().mockResolvedValue(undefined);
    fb.data = { ...fb.data, updateEmpresa, allowedUsers: personas };
    fb.roles = ['tech-leap'];
    render(<EmpresaDialog open onClose={vi.fn()} empresa={{ ...empresaExistente('e1', '900'), comercialResponsable: 'luis@x.com' }} />);
    expect(document.getElementById('emp-comercial')).toHaveTextContent('Luis Gómez');
    abrirSelector();
    fireEvent.click(await screen.findByRole('option', { name: 'Sin comercial asignado' }));
    await act(async () => { fireEvent.submit(document.getElementById('emp-nombre')!.closest('form')!); });
    expect(updateEmpresa).toHaveBeenCalledWith('e1', expect.objectContaining({ comercialResponsable: '' }));
  });
});
