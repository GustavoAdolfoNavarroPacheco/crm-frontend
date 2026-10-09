import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { IngresoExitoso } from './IngresoExitoso';
import { DURACION_INGRESO_MS, DURACION_INGRESO_REDUCIDA_MS } from '../data/ingresoExitosoData';

/** `matchMedia` simulado: solo responde a «reducir movimiento». */
function simularMovimientoReducido(reducido: boolean) {
  window.matchMedia = vi.fn().mockImplementation((consulta: string) => ({
    matches: reducido && consulta.includes('prefers-reduced-motion'),
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/**
 * Avanza el reloj simulado en pasos cortos, cada uno dentro de su propio `act`. En el navegador cada temporizador dispara su propio
 * ciclo de React (el segundo temporizador, el de salida, se programa al terminar el primero); un solo `act` largo junta todo en un único
 * ciclo y no lo reproduce.
 */
const avanzar = (ms: number) => {
  let restante = ms;
  do {
    const paso = Math.min(100, restante);
    act(() => { vi.advanceTimersByTime(paso); });
    restante -= paso;
  } while (restante > 0);
};

describe('IngresoExitoso', () => {
  const original = window.matchMedia;
  beforeEach(() => {
    vi.useFakeTimers();
    simularMovimientoReducido(false);
  });
  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = original;
  });

  describe('contenido', () => {
    it('anuncia el ingreso con el primer nombre, para lectores de pantalla', () => {
      render(<IngresoExitoso nombre="Gustavo Adolfo Navarro" onTerminar={() => {}} />);
      expect(screen.getByRole('status')).toHaveTextContent('Ingreso exitoso. Hola, Gustavo. Entrando al CRM.');
    });

    it('sin nombre en la cuenta saluda sin inventarlo', () => {
      render(<IngresoExitoso nombre={null} onTerminar={() => {}} />);
      expect(screen.getByRole('status')).toHaveTextContent('Ingreso exitoso. Te damos la bienvenida. Entrando al CRM.');
      expect(screen.getByText('Te damos la bienvenida')).toBeInTheDocument();
    });

    it('muestra el mensaje de éxito, el saludo y lo que viene', () => {
      render(<IngresoExitoso nombre="Ana Pérez" onTerminar={() => {}} />);
      expect(screen.getByText('Ingreso exitoso')).toBeInTheDocument();
      expect(screen.getByText('Hola, Ana')).toBeInTheDocument();
      expect(screen.getByText('Preparando tu espacio de trabajo…')).toBeInTheDocument();
    });

    it('lo visual no se lee dos veces: el texto de la pantalla va oculto a los lectores y el aviso es una sola región «en vivo»', () => {
      const { container } = render(<IngresoExitoso nombre="Ana" onTerminar={() => {}} />);
      expect(screen.getAllByRole('status')).toHaveLength(1);
      expect(screen.getByText('Ingreso exitoso').closest('[aria-hidden="true"]')).not.toBeNull();
      // El emblema, las ondas y las chispas son decoración.
      expect(container.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
    });

    it('ofrece «Entrar ahora» para no esperar', () => {
      render(<IngresoExitoso nombre="Ana" onTerminar={() => {}} />);
      expect(screen.getByRole('button', { name: 'Entrar ahora' })).toBeEnabled();
    });
  });

  describe('tiempos: terminar ocurre exactamente una vez', () => {
    it('no avisa antes de tiempo, y avisa una vez al terminar de salir', () => {
      const alTerminar = vi.fn();
      render(<IngresoExitoso nombre="Ana" onTerminar={alTerminar} />);
      avanzar(DURACION_INGRESO_MS - 1);
      expect(alTerminar).not.toHaveBeenCalled();
      // Empieza a salir…
      avanzar(1);
      expect(alTerminar).not.toHaveBeenCalled();
      // …y avisa cuando termina el desvanecimiento (300 ms).
      avanzar(299);
      expect(alTerminar).not.toHaveBeenCalled();
      avanzar(1);
      expect(alTerminar).toHaveBeenCalledTimes(1);
      // Aunque pase más tiempo, no se repite.
      avanzar(10_000);
      expect(alTerminar).toHaveBeenCalledTimes(1);
    });

    it('«Entrar ahora» la salta: avisa tras el desvanecimiento, una sola vez, aunque se pulse varias veces o llegue el tiempo', () => {
      const alTerminar = vi.fn();
      render(<IngresoExitoso nombre="Ana" onTerminar={alTerminar} />);
      avanzar(500);
      const saltar = screen.getByRole('button', { name: 'Entrar ahora' });
      fireEvent.click(saltar);
      fireEvent.click(saltar);
      expect(alTerminar).not.toHaveBeenCalled();
      avanzar(300);
      expect(alTerminar).toHaveBeenCalledTimes(1);
      avanzar(DURACION_INGRESO_MS + 5000);
      expect(alTerminar).toHaveBeenCalledTimes(1);
    });

    it('si se desmonta antes de terminar, no avisa (no navega después de haberse ido)', () => {
      const alTerminar = vi.fn();
      const { unmount } = render(<IngresoExitoso nombre="Ana" onTerminar={alTerminar} />);
      avanzar(1000);
      unmount();
      avanzar(DURACION_INGRESO_MS + 5000);
      expect(alTerminar).not.toHaveBeenCalled();
    });

    it('si se desmonta ya saliendo, tampoco avisa', () => {
      const alTerminar = vi.fn();
      const { unmount } = render(<IngresoExitoso nombre="Ana" onTerminar={alTerminar} />);
      avanzar(DURACION_INGRESO_MS + 100);
      unmount();
      avanzar(5000);
      expect(alTerminar).not.toHaveBeenCalled();
    });

    it('usa el último callback recibido, sin reiniciar el tiempo cuando el padre se vuelve a dibujar', () => {
      const primero = vi.fn();
      const ultimo = vi.fn();
      const { rerender } = render(<IngresoExitoso nombre="Ana" onTerminar={primero} />);
      avanzar(1500);
      rerender(<IngresoExitoso nombre="Ana" onTerminar={ultimo} />);
      // Si el re-dibujado hubiera reiniciado el temporizador, aún faltaría tiempo.
      avanzar(DURACION_INGRESO_MS - 1500 + 300);
      expect(primero).not.toHaveBeenCalled();
      expect(ultimo).toHaveBeenCalledTimes(1);
    });

    it('la duración se puede fijar', () => {
      const alTerminar = vi.fn();
      render(<IngresoExitoso nombre="Ana" onTerminar={alTerminar} duracionMs={500} />);
      avanzar(799);
      expect(alTerminar).not.toHaveBeenCalled();
      avanzar(1);
      expect(alTerminar).toHaveBeenCalledTimes(1);
    });
  });

  describe('«reducir movimiento»', () => {
    it('dura menos y sale sin desvanecimiento', () => {
      simularMovimientoReducido(true);
      const alTerminar = vi.fn();
      render(<IngresoExitoso nombre="Ana" onTerminar={alTerminar} />);
      avanzar(DURACION_INGRESO_REDUCIDA_MS - 1);
      expect(alTerminar).not.toHaveBeenCalled();
      avanzar(1);
      avanzar(0);
      expect(alTerminar).toHaveBeenCalledTimes(1);
    });

    it('trazos, ondas, chispas, barra y entrada llevan su variante sin movimiento; el visto queda ya dibujado', () => {
      const { container } = render(<IngresoExitoso nombre="Ana" onTerminar={() => {}} />);
      for (const ondaOChispa of container.querySelectorAll('.animate-ingreso-onda, .animate-ingreso-chispa')) {
        expect(ondaOChispa.className, 'onda o chispa').toContain('motion-reduce:hidden');
      }
      for (const trazo of container.querySelectorAll('.animate-ingreso-trazo')) {
        expect(trazo.getAttribute('class'), 'trazo').toContain('motion-reduce:animate-none');
        // Estado final del propio elemento: sin animación, el trazo está completo (desplazamiento 0).
        expect(trazo.getAttribute('stroke-dashoffset')).toBe('0');
      }
      expect(container.querySelector('.animate-ingreso-progreso')?.parentElement?.className).toContain('motion-reduce:hidden');
      expect((container.firstElementChild as HTMLElement).className).toContain('motion-reduce:animate-none');
      expect(container.querySelector('.animate-ingreso-pop')?.className).toContain('motion-reduce:animate-none');
    });
  });

  describe('animación', () => {
    it('tiene 14 chispas con posiciones fijas (la pantalla se ve igual en cada ingreso) y dos ondas', () => {
      const { container, unmount } = render(<IngresoExitoso nombre="Ana" onTerminar={() => {}} />);
      const chispas = [...container.querySelectorAll('.animate-ingreso-chispa')];
      expect(chispas).toHaveLength(14);
      expect(container.querySelectorAll('.animate-ingreso-onda')).toHaveLength(2);
      const firma = chispas.map((c) => `${(c as HTMLElement).style.getPropertyValue('--dx')},${(c as HTMLElement).style.getPropertyValue('--dy')}`);
      expect(firma.every((f) => /^-?\d+px,-?\d+px$/.test(f))).toBe(true);
      unmount();

      const { container: otra } = render(<IngresoExitoso nombre="Ana" onTerminar={() => {}} />);
      const firmaOtra = [...otra.querySelectorAll('.animate-ingreso-chispa')].map((c) => `${(c as HTMLElement).style.getPropertyValue('--dx')},${(c as HTMLElement).style.getPropertyValue('--dy')}`);
      expect(firmaOtra).toEqual(firma);
    });

    it('el visto y el anillo se dibujan con el trazo normalizado (pathLength 1), anillo antes que visto', () => {
      const { container } = render(<IngresoExitoso nombre="Ana" onTerminar={() => {}} />);
      const [anillo, visto] = [...container.querySelectorAll('.animate-ingreso-trazo')] as SVGElement[];
      for (const trazo of [anillo, visto]) {
        expect(trazo.getAttribute('pathLength')).toBe('1');
        expect(trazo.getAttribute('stroke-dasharray')).toBe('1');
      }
      expect(Number.parseInt(anillo.style.animationDelay, 10)).toBeLessThan(Number.parseInt(visto.style.animationDelay, 10));
    });

    it('la barra de progreso termina justo cuando la pantalla empieza a salir', () => {
      const { container } = render(<IngresoExitoso nombre="Ana" onTerminar={() => {}} duracionMs={3000} />);
      const barra = container.querySelector('.animate-ingreso-progreso') as HTMLElement;
      expect(Number.parseInt(barra.style.animationDelay, 10) + Number.parseInt(barra.style.animationDuration, 10)).toBe(3000);
    });

    it('al salir cambia de «entrar» a «salir» sin mezclar las dos animaciones en el mismo elemento', () => {
      const { container } = render(<IngresoExitoso nombre="Ana" onTerminar={() => {}} />);
      const raiz = container.firstElementChild as HTMLElement;
      expect(raiz.className).toContain('animate-in');
      expect(raiz.className).not.toContain('animate-out');
      fireEvent.click(screen.getByRole('button', { name: 'Entrar ahora' }));
      expect(raiz.className).toContain('animate-out');
      expect(raiz.className).not.toContain('animate-in');
    });

    it('todas las animaciones que usa existen en index.css (no quedan apuntando a un nombre inexistente)', () => {
      const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8');
      for (const nombre of ['ingreso-pop', 'ingreso-trazo', 'ingreso-onda', 'ingreso-chispa', 'ingreso-progreso']) {
        expect(css, `--animate-${nombre}`).toMatch(new RegExp(`--animate-${nombre}:\\s*${nombre}\\b`));
        expect(css, `@keyframes ${nombre}`).toMatch(new RegExp(`@keyframes ${nombre}\\s*\\{`));
      }
    });
  });
});
