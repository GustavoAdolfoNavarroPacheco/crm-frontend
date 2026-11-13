import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import GuiaTechLeapPage from './GuiaTechLeapPage';

// jsdom no trae IntersectionObserver (el navegador sí): la guía lo usa para marcar el apartado visible.
beforeAll(() => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } });
});

describe('GuiaTechLeapPage', () => {
  it('se dibuja sin errores y presenta el área con sus apartados', () => {
    const { container } = render(<MemoryRouter><TooltipProvider><GuiaTechLeapPage /></TooltipProvider></MemoryRouter>);
    expect(container.textContent?.length ?? 0).toBeGreaterThan(200);
    expect(screen.getAllByText(/Tech Leap/).length).toBeGreaterThan(0);
    // Los apartados principales del área están en la guía.
    for (const apartado of ['Oportunidades', 'Vacantes', 'Candidatos', 'Vinculaciones']) expect(screen.getAllByText(apartado).length).toBeGreaterThan(0);
  });
});
