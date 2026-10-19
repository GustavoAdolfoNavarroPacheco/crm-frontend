import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { DetalleOportunidadHubuxDialog } from './DetalleOportunidadHubuxDialog';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { email: 'ana@fullservices.co' } }) }));
vi.mock('../data/oportunidadesHubuxStore', () => ({
  actualizarOportunidadHubux: vi.fn(),
  cambiarEtapaOportunidadHubux: vi.fn(),
  agregarNotaBitacoraHubux: vi.fn(),
}));

const oportunidad = {
  id: 'h4',
  cliente: 'Prueba Hubux 4',
  etapa: 'Cerrado',
  tipoEspacio: 'Salón',
  valor: 4500000,
  fechaEvento: '2026-09-25',
  observaciones: '',
  contacto: '',
  contactoTelefono: '',
  bitacora: [{ id: 'n1', usuario: 'ana@fullservices.co', fecha: '2026-09-01T10:00:00.000Z', comentario: 'Nota' }],
} as never;

describe('DetalleOportunidadHubuxDialog: indicador de la pestaña activa', () => {
  beforeEach(() => {
    // Sin diseño en jsdom: cada elemento mide 120 px, así que la barra debe medirse para quedar visible.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 120, height: 40, right: 120, bottom: 40, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect);
  });
  afterEach(() => vi.restoreAllMocks());

  it('al abrir el diálogo ya montado cerrado, el indicador de «Información» queda visible (no se queda en opacidad 0)', async () => {
    const { rerender } = render(<DetalleOportunidadHubuxDialog open={false} onOpenChange={() => {}} oportunidad={oportunidad} />);
    // Espera a que pase el primer intento de medir con el diálogo cerrado (no hay lista de pestañas todavía).
    await new Promise((resolve) => setTimeout(resolve, 400));

    rerender(<DetalleOportunidadHubuxDialog open onOpenChange={() => {}} oportunidad={oportunidad} />);

    const indicador = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('[role="tablist"] [aria-hidden="true"]');
      if (!el || el.style.opacity !== '1') throw new Error('el indicador sigue invisible');
      return el;
    });
    expect(indicador.style.width).toBe('120px');
  });
});
