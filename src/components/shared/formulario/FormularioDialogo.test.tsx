import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createPortal } from 'react-dom';
import type { FormEvent } from 'react';
import { FormularioDialogo, FormularioPagina } from './FormularioDialogo';
import { enfocarCampoInvalido, esEnvioPropio } from './enfocarCampoInvalido';
import { Plus } from 'lucide-react';

const rect = (top: number, height: number) => ({ top, height, bottom: top + height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

describe('enfocarCampoInvalido', () => {
  let scrollIntoView: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoView as unknown as typeof HTMLElement.prototype.scrollIntoView;
  });
  afterEach(() => cleanup());

  const montar = () => {
    document.body.innerHTML = `<form id="f"><div id="cuerpo"><input id="ok" /><input id="malo" aria-invalid="true" /></div></form>`;
    return {
      form: document.getElementById('f') as HTMLElement,
      cuerpo: document.getElementById('cuerpo') as HTMLElement,
      malo: document.getElementById('malo') as HTMLElement,
    };
  };

  it('en un diálogo desplaza solo el cuerpo (nunca scrollIntoView) y centra el campo', () => {
    const { form, cuerpo, malo } = montar();
    const scrollTo = vi.fn();
    cuerpo.scrollTo = scrollTo as unknown as typeof cuerpo.scrollTo;
    cuerpo.scrollTop = 100;
    cuerpo.getBoundingClientRect = () => rect(50, 400);
    malo.getBoundingClientRect = () => rect(450, 40);
    const focus = vi.spyOn(malo, 'focus');

    enfocarCampoInvalido(form, cuerpo);

    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(scrollIntoView).not.toHaveBeenCalled();
    // 100 (scroll actual) + (450 − 50) − (400 − 40)/2 = 320
    expect(scrollTo).toHaveBeenCalledWith({ top: 320, behavior: 'smooth' });
  });

  it('nunca pide un scroll negativo', () => {
    const { form, cuerpo, malo } = montar();
    const scrollTo = vi.fn();
    cuerpo.scrollTo = scrollTo as unknown as typeof cuerpo.scrollTo;
    cuerpo.getBoundingClientRect = () => rect(0, 400);
    malo.getBoundingClientRect = () => rect(10, 40);
    enfocarCampoInvalido(form, cuerpo);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('sin contenedor (formulario de página) desplaza la página con scrollIntoView', () => {
    const { form } = montar();
    enfocarCampoInvalido(form, null);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });
  });

  it('sin campos inválidos no hace nada', () => {
    document.body.innerHTML = '<form id="f"><input /></form>';
    expect(() => enfocarCampoInvalido(document.getElementById('f'), null)).not.toThrow();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('esEnvioPropio', () => {
  it('solo es propio si el evento nació en el mismo formulario', () => {
    const a = document.createElement('form');
    const b = document.createElement('form');
    expect(esEnvioPropio({ target: a, currentTarget: a })).toBe(true);
    expect(esEnvioPropio({ target: b, currentTarget: a })).toBe(false);
  });
});

describe('FormularioDialogo / FormularioPagina — formularios anidados', () => {
  afterEach(() => cleanup());

  /** Diálogo hijo con su propio <form>, renderizado en un portal dentro del padre (como Radix). */
  function HijoAnidado({ onHijo }: { onHijo: () => void }) {
    return createPortal(
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onHijo();
        }}
      >
        <button type="submit">Enviar hijo</button>
      </form>,
      document.body,
    );
  }

  it('FormularioPagina: enviar el formulario hijo no dispara el envío del padre', () => {
    const padre = vi.fn((e: FormEvent) => e.preventDefault());
    const hijo = vi.fn();
    render(
      <FormularioPagina icon={Plus} titulo="Padre" onSubmit={padre} onCancelar={() => {}} textoEnviar="Guardar padre">
        <HijoAnidado onHijo={hijo} />
      </FormularioPagina>,
    );

    fireEvent.click(screen.getByText('Enviar hijo'));
    expect(hijo).toHaveBeenCalledTimes(1);
    expect(padre).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Guardar padre'));
    expect(padre).toHaveBeenCalledTimes(1);
  });

  it('FormularioDialogo: el formulario hijo tampoco dispara el envío del padre', async () => {
    const padre = vi.fn((e: FormEvent) => e.preventDefault());
    const hijo = vi.fn();
    render(
      <FormularioDialogo open onOpenChange={() => {}} titulo="Padre" onSubmit={padre} textoEnviar="Guardar padre">
        <HijoAnidado onHijo={hijo} />
      </FormularioDialogo>,
    );

    fireEvent.click(screen.getByText('Enviar hijo'));
    expect(hijo).toHaveBeenCalledTimes(1);
    expect(padre).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Guardar padre'));
    await waitFor(() => expect(padre).toHaveBeenCalledTimes(1));
  });
});
