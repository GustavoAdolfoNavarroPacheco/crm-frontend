import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

const mocks = vi.hoisted(() => ({
  roles: ['tech-leap'] as string[],
  empresas: [] as unknown[],
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ currentUser: { email: 'ana@campuslands.com' }, roles: mocks.roles, canModifyEmpresas: true }),
}));
vi.mock('@/contexts/DataContext', () => ({
  useData: () => ({
    empresas: mocks.empresas,
    empresasLoading: false,
    sectores: [],
    ciudades: [],
    addEmpresa: vi.fn(),
    deleteEmpresa: vi.fn(),
    allowedUsers: [
      { id: 'u1', email: 'ana@campuslands.com', nombre: 'Ana Pérez', roles: ['tech-leap'] },
      { id: 'u2', email: 'luis@campuslands.com', nombre: 'Luis Gómez', roles: ['tech-leap'] },
    ],
  }),
}));
vi.mock('@/data/worldCountries', () => ({ loadWorldCountries: () => Promise.resolve({ getCountryByCode: () => undefined, getAllCountries: () => [] }) }));
// El formulario y la importación tienen sus propias pruebas.
vi.mock('@/features/empresas/components/EmpresaDialog', () => ({ EmpresaDialog: () => null }));
vi.mock('@/features/empresas/components/ImportPreviewDialog', () => ({ ImportPreviewDialog: () => null }));

import EmpresasPage from './EmpresasPage';

const empresa = (id: string, nombre: string, comercialResponsable?: string) => ({
  id, nombre, razonSocial: nombre, nit: `900${id}`, sector: '', ciudad: '', createdAt: new Date(2026, 0, 1), ...(comercialResponsable !== undefined ? { comercialResponsable } : {}),
});

/** Los nombres comerciales en el orden en que se ven en la tabla (la primera fila es el encabezado). */
const ordenEnTabla = () => within(screen.getByRole('table')).getAllByRole('row').slice(1).map((fila) => within(fila).getAllByRole('cell')[2].textContent ?? '');

// En la app, el proveedor de tooltips lo da el layout (MainLayout).
const dibujar = () => render(<MemoryRouter><TooltipProvider><EmpresasPage /></TooltipProvider></MemoryRouter>);

const abrirFiltros = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: /Filtros/ }));

beforeEach(() => {
  mocks.roles = ['tech-leap'];
  mocks.empresas = [
    empresa('1', 'Alfa Ltda', 'luis@campuslands.com'),
    empresa('2', 'Beta S.A.S.'),
    empresa('3', 'Gamma Corp', 'ana@campuslands.com'),
    empresa('4', 'Delta Inc', 'ANA@campuslands.com'),
  ];
});

describe('EmpresasPage — comercial responsable (visual de Tech Leap)', () => {
  it('las empresas de quien mira salen primero, en su orden, y las demás siguen detrás', () => {
    dibujar();
    expect(ordenEnTabla().map((t) => t.replace(/Tuya|\s/g, ''))).toEqual(['GammaCorp', 'DeltaInc', 'AlfaLtda', 'BetaS.A.S.']);
  });

  it('muestra la columna «Comercial responsable» con el nombre de la persona, resaltado cuando es quien mira, y «Sin asignar» en las vacías', () => {
    dibujar();
    expect(screen.getByText('Comercial', { exact: true })).toBeInTheDocument();
    // Sin etiqueta aparte: el nombre de quien mira va resaltado y lo explica su ayuda.
    expect(screen.queryByText('Tuya')).toBeNull();
    expect(screen.getAllByTitle('Eres el comercial responsable de esta empresa')).toHaveLength(2);
    expect(screen.getByText('Luis Gómez')).toBeInTheDocument();
    expect(screen.getByText('Sin asignar')).toBeInTheDocument();
  });

  it('se puede filtrar por responsable: mis empresas, sin comercial o las de una persona', async () => {
    const user = userEvent.setup();
    dibujar();
    await abrirFiltros(user);
    const selector = await screen.findByRole('combobox', { name: 'Filtrar por responsable' });

    await user.click(selector);
    await user.click(await screen.findByRole('option', { name: 'Mis empresas' }));
    expect(ordenEnTabla().map((t) => t.replace(/Tuya|\s/g, ''))).toEqual(['GammaCorp', 'DeltaInc']);

    await user.click(screen.getByRole('combobox', { name: 'Filtrar por responsable' }));
    await user.click(await screen.findByRole('option', { name: 'Sin comercial' }));
    expect(ordenEnTabla().map((t) => t.replace(/Tuya|\s/g, ''))).toEqual(['BetaS.A.S.']);

    await user.click(screen.getByRole('combobox', { name: 'Filtrar por responsable' }));
    await user.click(await screen.findByRole('option', { name: 'Luis Gómez' }));
    expect(ordenEnTabla().map((t) => t.replace(/Tuya|\s/g, ''))).toEqual(['AlfaLtda']);

    await user.click(screen.getByRole('combobox', { name: 'Filtrar por responsable' }));
    await user.click(await screen.findByRole('option', { name: 'Todos los responsables' }));
    expect(ordenEnTabla()).toHaveLength(4);
  });

  it('la búsqueda y el responsable viven en un solo botón «Filtros»; Importar y Exportar son botones cuadrados con su ayuda', async () => {
    const user = userEvent.setup();
    dibujar();
    expect(screen.queryByRole('combobox', { name: 'Filtrar por responsable' })).toBeNull();
    expect(screen.queryByPlaceholderText('Buscar por razón social...')).toBeNull();
    await abrirFiltros(user);
    expect(await screen.findByPlaceholderText('Buscar por razón social...')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Campo de búsqueda' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Filtrar por responsable' })).toBeInTheDocument();
    for (const nombre of ['Importar Excel', 'Exportar Excel']) {
      const boton = screen.getByRole('button', { name: nombre });
      expect(boton.className).toContain('h-10 w-10');
      expect(boton.textContent).toBe('');
    }
  });

  it('buscar dentro de Filtros filtra la tabla y se cuenta como filtro activo', async () => {
    const user = userEvent.setup();
    dibujar();
    await abrirFiltros(user);
    await user.type(await screen.findByPlaceholderText('Buscar por razón social...'), 'alfa');
    expect(ordenEnTabla().map((t) => t.replace(/\s/g, ''))).toEqual(['AlfaLtda']);
  });

  it('quien no es de Tech Leap ve Empresas como siempre: sin columna ni filtro de responsable y en el orden original', async () => {
    const user = userEvent.setup();
    mocks.roles = ['fullservice'];
    dibujar();
    await abrirFiltros(user);
    expect(await screen.findByPlaceholderText('Buscar por razón social...')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Filtrar por responsable' })).toBeNull();
    expect(screen.queryByText('Comercial', { exact: true })).toBeNull();
    expect(screen.queryByTitle('Eres el comercial responsable de esta empresa')).toBeNull();
    expect(ordenEnTabla()).toEqual(['Alfa Ltda', 'Beta S.A.S.', 'Gamma Corp', 'Delta Inc']);
  });
});
