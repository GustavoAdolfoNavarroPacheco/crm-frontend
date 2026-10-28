import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotivoCambioEstadoDialog } from './MotivoCambioEstadoDialog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let contenedor: HTMLDivElement;

const boton = (texto: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto) ?? null;

async function renderizar(onConfirmar: (motivo: string) => void, onOpenChange = vi.fn()) {
  await act(async () => {
    root.render(
      <MotivoCambioEstadoDialog
        open
        onOpenChange={onOpenChange}
        elemento="la oportunidad «Portal»"
        estadoAnterior="Identificada"
        estadoNuevo="En gestión"
        onConfirmar={onConfirmar}
      />,
    );
  });
  return onOpenChange;
}

function escribir(texto: string) {
  const area = document.getElementById('motivo-cambio-estado') as HTMLTextAreaElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(area, texto);
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

beforeEach(() => {
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  root = createRoot(contenedor);
});

afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
});

describe('MotivoCambioEstadoDialog', () => {
  it('no confirma sin motivo y lo marca como obligatorio', async () => {
    const onConfirmar = vi.fn();
    await renderizar(onConfirmar);
    await act(async () => { boton('Confirmar cambio')?.click(); });
    expect(onConfirmar).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Escribe el motivo para poder hacer el cambio (mínimo 3 caracteres).');
    expect(document.getElementById('motivo-cambio-estado')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('confirma con el motivo sin espacios sobrantes y se cierra', async () => {
    const onConfirmar = vi.fn();
    const onOpenChange = await renderizar(onConfirmar);
    escribir('  La empresa confirmó el perfil.  ');
    await act(async () => { boton('Confirmar cambio')?.click(); });
    expect(onConfirmar).toHaveBeenCalledWith('La empresa confirmó el perfil.');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
