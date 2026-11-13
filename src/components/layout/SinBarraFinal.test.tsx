import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { SinBarraFinal } from './SinBarraFinal';

const Donde = () => {
  const { pathname, search, hash } = useLocation();
  return <p data-testid="donde">{`${pathname}${search}${hash}`}</p>;
};
const dibujar = (inicial: string) => render(<MemoryRouter initialEntries={[inicial]}><SinBarraFinal><Donde /></SinBarraFinal></MemoryRouter>);

describe('SinBarraFinal', () => {
  it('quita la barra final y conserva la consulta y el ancla', () => {
    dibujar('/tech-leap/?pestana=2#arriba');
    expect(screen.getByTestId('donde')).toHaveTextContent('/tech-leap?pestana=2#arriba');
  });

  it('quita varias barras seguidas', () => {
    dibujar('/login//');
    expect(screen.getByTestId('donde')).toHaveTextContent('/login');
  });

  it('no toca una ruta que ya está limpia ni la raíz', () => {
    dibujar('/tech-leap/reportes');
    expect(screen.getByTestId('donde')).toHaveTextContent('/tech-leap/reportes');
  });

  it('la raíz se queda como está', () => {
    dibujar('/');
    expect(screen.getByTestId('donde')).toHaveTextContent('/');
  });
});
