import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { RoleSlug } from '@/lib/permissions';

const sesion = vi.hoisted(() => ({
  roles: [] as string[],
  canModify: false,
  canManageUsers: false,
  hasRestrictedView: false,
  isCotizador: false,
  admins: { iaAcademy: false, techLeap: false },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ ...sesion, logout: vi.fn(), currentUser: { email: 'prueba@campuslands.com' } }) }));
vi.mock('@/contexts/DataContext', () => ({ useData: () => ({ allowedUsers: [] }) }));
vi.mock('@/hooks/useSmoothScroll', () => ({ useSmoothScroll: () => ({ wrapperRef: { current: null }, contentRef: { current: null }, lenisRef: { current: null } }) }));

import { SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';

function entrar(roles: RoleSlug[], opciones: { ruta?: string; admins?: { iaAcademy: boolean; techLeap: boolean } } = {}) {
  const supervisor = roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r));
  sesion.roles = roles;
  sesion.canModify = supervisor || roles.includes('fullservice');
  sesion.canManageUsers = supervisor;
  sesion.hasRestrictedView = !supervisor && roles.some((r) => r !== 'fullservice');
  sesion.admins = opciones.admins ?? { iaAcademy: false, techLeap: false };
  return render(
    <MemoryRouter initialEntries={[opciones.ruta ?? '/']}>
      <SidebarProvider defaultOpen>
        <AppSidebar />
      </SidebarProvider>
    </MemoryRouter>,
  );
}

const enlaces = () => screen.getAllByRole('link').map((a) => a.getAttribute('href'));

beforeEach(() => {
  sesion.isCotizador = false;
});

describe('AppSidebar — qué ve cada rol', () => {
  it('todos ven «Apartados Generales»: Empresas y Clientes', () => {
    entrar(['hubux']);
    expect(screen.getByText('Apartados Generales')).toBeInTheDocument();
    expect(enlaces()).toEqual(expect.arrayContaining(['/empresas', '/clientes']));
  });

  it('quien supervisa (dev) ve «Áreas» con un desplegable por área', () => {
    entrar(['dev']);
    expect(screen.getByText('Áreas')).toBeInTheDocument();
    for (const area of ['FullService', 'IA Academy', 'Tech Leap', 'Hubux']) {
      expect(screen.getByRole('button', { name: area })).toBeInTheDocument();
    }
  });

  it('los desplegables incluyen los apartados de cada área, también «Usuarios» para el supervisor', () => {
    entrar(['ceo']);
    expect(enlaces()).toEqual(expect.arrayContaining([
      '/fullservice/proyectos',
      '/ia-academy/estudiantes',
      '/ia-academy/usuarios',
      '/tech-leap/vacantes',
      '/tech-leap/usuarios',
      '/hubux/oportunidades',
    ]));
  });

  it('cada desplegable se abre y se cierra con su botón (alto animado por grid-template-rows)', () => {
    entrar(['dev']);
    const boton = screen.getByRole('button', { name: 'Tech Leap' });
    const panel = () => boton.closest('li')!.nextElementSibling as HTMLElement;
    expect(panel().style.gridTemplateRows).toBe('0fr');
    fireEvent.click(boton);
    expect(panel().style.gridTemplateRows).toBe('1fr');
    expect(within(panel()).getByText('Vacantes')).toBeInTheDocument();
    fireEvent.click(boton);
    expect(panel().style.gridTemplateRows).toBe('0fr');
  });

  it('abrir un desplegable no abre los demás', () => {
    entrar(['dev']);
    fireEvent.click(screen.getByRole('button', { name: 'Hubux' }));
    const alto = (nombre: string) => (screen.getByRole('button', { name: nombre }).closest('li')!.nextElementSibling as HTMLElement).style.gridTemplateRows;
    expect(alto('Hubux')).toBe('1fr');
    expect(alto('Tech Leap')).toBe('0fr');
    expect(alto('IA Academy')).toBe('0fr');
    expect(alto('FullService')).toBe('0fr');
  });

  it('un rol de área ve SOLO su área, aplanada, y no los desplegables de supervisión', () => {
    entrar(['tech-leap']);
    expect(enlaces()).toEqual(expect.arrayContaining(['/tech-leap/oportunidades', '/tech-leap/vacantes', '/tech-leap/candidatos']));
    expect(enlaces()).not.toContain('/fullservice/proyectos');
    expect(enlaces()).not.toContain('/hubux/oportunidades');
    expect(screen.queryByText('Áreas')).not.toBeInTheDocument();
  });

  it('«Usuarios» de Tech Leap solo aparece para su administrador (marca en allowed_users)', () => {
    entrar(['tech-leap']);
    expect(enlaces()).not.toContain('/tech-leap/usuarios');
  });

  it('«Usuarios» de IA Academy solo aparece para su administrador', () => {
    const { unmount } = entrar(['ia-academy']);
    expect(enlaces()).not.toContain('/ia-academy/usuarios');
    unmount();
    entrar(['ia-academy'], { admins: { iaAcademy: true, techLeap: false } });
    expect(enlaces()).toContain('/ia-academy/usuarios');
  });

  it('el apartado de la ruta actual queda marcado como activo', () => {
    entrar(['tech-leap'], { ruta: '/tech-leap/vacantes' });
    const activo = screen.getAllByRole('link').find((a) => a.getAttribute('aria-current') === 'page');
    expect(activo?.getAttribute('href')).toBe('/tech-leap/vacantes');
  });
});
