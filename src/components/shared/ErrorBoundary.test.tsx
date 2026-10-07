import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary, ErrorBoundaryDeRuta } from './ErrorBoundary';

/** Lanza al renderizar mientras `estado.falla` sea true. */
const estado = { falla: true, mensaje: 'Boom' };
function Bomba() {
  if (estado.falla) throw new Error(estado.mensaje);
  return <p>Contenido sano</p>;
}

beforeEach(() => {
  estado.falla = true;
  estado.mensaje = 'Boom';
  // React y el propio ErrorBoundary escriben el error en consola: se silencia para que la salida de la prueba sea legible.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('ErrorBoundary', () => {
  it('sin errores muestra el contenido tal cual', () => {
    estado.falla = false;
    render(<ErrorBoundary><Bomba /></ErrorBoundary>);
    expect(screen.getByText('Contenido sano')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('un error de renderizado se contiene: aviso en lugar de pantalla en blanco, y queda registrado en consola', () => {
    render(<ErrorBoundary><Bomba /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Algo salió mal en esta pantalla')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Recargar la página/ })).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith('[ErrorBoundary] Error de renderizado:', expect.objectContaining({ message: 'Boom' }), expect.any(String));
  });

  it('«Reintentar» vuelve a mostrar el contenido cuando la causa ya pasó, y mantiene el aviso si sigue fallando', () => {
    render(<ErrorBoundary><Bomba /></ErrorBoundary>);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByRole('alert')).toBeInTheDocument(); // sigue fallando

    estado.falla = false;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByText('Contenido sano')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('«Recargar la página» recarga el navegador', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    render(<ErrorBoundary><Bomba /></ErrorBoundary>);
    fireEvent.click(screen.getByRole('button', { name: /Recargar la página/ }));
    expect(reload).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('un fragmento que no se pudo cargar sugiere recargar y no ofrece «Reintentar» (reintentar no lo arregla)', () => {
    estado.mensaje = 'Failed to fetch dynamically imported module: https://x/assets/Pagina-abc.js';
    render(<ErrorBoundary><Bomba /></ErrorBoundary>);
    expect(screen.getByText('No se pudo cargar esta pantalla')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Recargar la página/ })).toBeInTheDocument();
  });

  it('un cambio de `claveReinicio` descarta el error mostrado', () => {
    const { rerender } = render(<ErrorBoundary claveReinicio="a"><Bomba /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    estado.falla = false;
    rerender(<ErrorBoundary claveReinicio="b"><Bomba /></ErrorBoundary>);
    expect(screen.getByText('Contenido sano')).toBeInTheDocument();
  });

  it('sin cambio de `claveReinicio` el error se queda aunque la causa ya haya pasado', () => {
    const { rerender } = render(<ErrorBoundary claveReinicio="a"><Bomba /></ErrorBoundary>);
    estado.falla = false;
    rerender(<ErrorBoundary claveReinicio="a"><Bomba /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('pantallaCompleta ocupa toda la ventana; por defecto, solo el área de contenido', () => {
    const { rerender } = render(<ErrorBoundary pantallaCompleta><Bomba /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveClass('min-h-screen');
    rerender(<ErrorBoundary key="otro"><Bomba /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveClass('min-h-[70vh]');
  });
});

describe('ErrorBoundaryDeRuta', () => {
  it('el menú sigue vivo y al navegar a otra ruta el error de la anterior desaparece', () => {
    render(
      <MemoryRouter initialEntries={['/rota']}>
        <nav><Link to="/sana">Ir a la sana</Link></nav>
        <ErrorBoundaryDeRuta>
          <Routes>
            <Route path="/rota" element={<Bomba />} />
            <Route path="/sana" element={<p>Página sana</p>} />
          </Routes>
        </ErrorBoundaryDeRuta>
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    // El menú (fuera del límite) no se desmontó.
    expect(screen.getByRole('link', { name: 'Ir a la sana' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Ir a la sana' }));
    expect(screen.getByText('Página sana')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
