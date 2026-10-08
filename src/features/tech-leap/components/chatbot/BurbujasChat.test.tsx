import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BarraAccion } from './BarraAccion';
import { BurbujaMensaje } from './BurbujasChat';
import type { AccionChatbotTechLeap } from '../../data/chatbotTechLeapData';

const accion = (p: Partial<AccionChatbotTechLeap> = {}): AccionChatbotTechLeap => ({ tipo: 'crear_tarea', id: 'a1', estado: 'pendiente', peligrosa: false, resumen: 'Crear tarea', ...p });

describe('BarraAccion', () => {
  it('una propuesta vigente permite confirmar o cancelar', async () => {
    const user = userEvent.setup();
    const alDecidir = vi.fn();
    render(<BarraAccion accion={accion()} vigente resolviendo={false} onAccion={alDecidir} />);

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(alDecidir.mock.calls).toEqual([['confirmar'], ['cancelar']]);
  });

  it('una propuesta anterior a la última aparece «Expirada» y no se puede confirmar', () => {
    render(<BarraAccion accion={accion()} vigente={false} resolviendo={false} />);
    expect(screen.getByText('Expirada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull();
  });

  it('muestra cómo terminó una acción ya resuelta', () => {
    const { rerender } = render(<BarraAccion accion={accion({ estado: 'confirmada' })} vigente resolviendo={false} />);
    expect(screen.getByText('Confirmada')).toBeInTheDocument();
    rerender(<BarraAccion accion={accion({ estado: 'error' })} vigente resolviendo={false} />);
    expect(screen.getByText('No se pudo completar')).toBeInTheDocument();
  });

  it('mientras se resuelve, los botones quedan deshabilitados', () => {
    render(<BarraAccion accion={accion()} vigente resolviendo onAccion={() => {}} />);
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  });

  it('usa el texto de botón propio de la acción (eliminación en masa: «Sí, continuar» y «Sí, eliminar 23»)', async () => {
    const alDecidir = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<BarraAccion accion={accion({ peligrosa: true, botonOk: 'Sí, continuar' })} vigente resolviendo={false} onAccion={alDecidir} />);
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Sí, continuar' }));
    expect(alDecidir).toHaveBeenCalledWith('confirmar');
    rerender(<BarraAccion accion={accion({ peligrosa: true, botonOk: 'Sí, eliminar 23' })} vigente resolviendo={false} onAccion={alDecidir} />);
    expect(screen.getByRole('button', { name: 'Sí, eliminar 23' })).toBeInTheDocument();
  });
});

describe('BurbujaMensaje', () => {
  it('el mensaje del usuario se muestra tal cual, y «Enviando…» mientras está pendiente', () => {
    render(<BurbujaMensaje rol="usuario" texto="¿Cuántas vacantes hay?" hora="9:30 a. m." indice={0} pendiente />);
    expect(screen.getByText('¿Cuántas vacantes hay?')).toBeInTheDocument();
    expect(screen.getByText('Enviando…')).toBeInTheDocument();
  });

  it('la respuesta del asistente destaca la negrita y ofrece copiar', () => {
    render(<BurbujaMensaje rol="asistente" texto={'Hay **12** vacantes'} hora="9:31 a. m." indice={1} />);
    expect(screen.getByText('12').tagName).toBe('STRONG');
    expect(screen.getByRole('button', { name: 'Copiar respuesta' })).toBeInTheDocument();
  });

  it('una acción pendiente en el último mensaje se anuncia como «por confirmar»', () => {
    render(<BurbujaMensaje rol="asistente" texto="¿Creo la tarea?" hora="9:32 a. m." indice={2} accion={accion()} esUltimo />);
    expect(screen.getByText('Acción por confirmar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeInTheDocument();
  });

  it('una acción peligrosa se rotula como irreversible', () => {
    render(<BurbujaMensaje rol="asistente" texto="¿Elimino la tarea?" hora="9:33 a. m." indice={3} accion={accion({ peligrosa: true })} esUltimo />);
    expect(screen.getByText('Acción irreversible')).toBeInTheDocument();
  });
});
