import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserPermission } from '@/contexts/DataContext';
import { CeldaUsuario } from './TablaUsuarios';
import { EtiquetasPermisos } from './EtiquetasPermisos';

const persona = (extra: Partial<UserPermission> = {}): UserPermission => ({ id: 'ana@x.co', email: 'ana@x.co', nombre: 'Ana Pérez', roles: ['ia-academy'], isCotizador: false, ...extra });

describe('indicador de líder de área', () => {
  it('va a la derecha del nombre, solo con el ícono: sin borde ni fondo', () => {
    render(<CeldaUsuario usuario={persona({ adminUsuariosIaAcademy: true })} />);
    const icono = screen.getByRole('img', { name: 'Líder de IA Academy' });
    // En la misma línea que el nombre, después de él.
    const linea = icono.parentElement as HTMLElement;
    expect(within(linea).getByText('Ana Pérez')).toBeInTheDocument();
    expect(linea.firstElementChild).toHaveTextContent('Ana Pérez');
    expect(icono).toHaveClass('text-amber-500');
    expect(icono.className).not.toMatch(/\bborder|\bbg-|\brounded/);
  });

  it('al pasar el cursor dice de qué área es líder y qué gestiona', async () => {
    const user = userEvent.setup();
    render(<CeldaUsuario usuario={persona({ adminUsuariosIaAcademy: true })} />);
    await user.hover(screen.getByRole('img', { name: 'Líder de IA Academy' }));
    expect((await screen.findAllByText('Gestiona el apartado Usuarios del área')).length).toBeGreaterThan(0);
  });

  it('quien lidera dos áreas lleva un ícono por cada una', () => {
    render(<CeldaUsuario usuario={persona({ roles: ['ia-academy', 'hubux'], adminUsuariosIaAcademy: true, adminUsuariosHubux: true })} />);
    expect(screen.getAllByRole('img').map((i) => i.getAttribute('aria-label'))).toEqual(['Líder de IA Academy', 'Líder de Hubux']);
  });

  it('sin liderazgo —o con una marca que quedó de un rol que ya no tiene— no se dibuja', () => {
    const { rerender } = render(<CeldaUsuario usuario={persona()} />);
    expect(screen.queryByRole('img', { name: /Líder de/ })).toBeNull();
    rerender(<CeldaUsuario usuario={persona({ roles: ['hubux'], adminUsuariosIaAcademy: true })} />);
    expect(screen.queryByRole('img', { name: /Líder de/ })).toBeNull();
  });

  it('la columna de permisos ya no lo dibuja, pero el título conserva el dato', () => {
    const { container } = render(<EtiquetasPermisos usuario={persona({ adminUsuariosIaAcademy: true })} />);
    expect(screen.queryByRole('img', { name: /Líder de/ })).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('title', expect.stringContaining('Líder de IA Academy'));
  });
});
