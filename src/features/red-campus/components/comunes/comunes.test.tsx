import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pencil } from 'lucide-react';
import { fechaCorta, iniciales, nombreCorto, plazoLegible } from './formatoRedCampus';
import { MenuAcciones } from './MenuAcciones';
import { Persona } from './Persona';

describe('formatoRedCampus', () => {
  it('fechaCorta: «12 nov» en el año en curso, con año en otro, y deja tal cual lo que no es fecha', () => {
    expect(fechaCorta('2026-11-12', '2026-05-01')).toBe('12 nov');
    expect(fechaCorta('2027-01-05', '2026-05-01')).toBe('5 ene 2027');
    expect(fechaCorta(undefined)).toBe('—');
    expect(fechaCorta('pronto')).toBe('pronto');
  });

  it('plazoLegible: vencido, hoy, mañana, esta semana y más adelante', () => {
    const hoy = '2026-11-12';
    expect(plazoLegible('2026-11-11', hoy)).toEqual({ texto: 'Venció hace 1 día', tono: 'vencido' });
    expect(plazoLegible('2026-11-09', hoy)).toEqual({ texto: 'Venció hace 3 días', tono: 'vencido' });
    expect(plazoLegible('2026-11-12', hoy)).toEqual({ texto: 'Vence hoy', tono: 'urgente' });
    expect(plazoLegible('2026-11-13', hoy)).toEqual({ texto: 'Mañana', tono: 'urgente' });
    expect(plazoLegible('2026-11-19', hoy)).toEqual({ texto: 'En 7 días', tono: 'urgente' });
    expect(plazoLegible('2026-11-20', hoy)).toEqual({ texto: 'En 8 días', tono: 'normal' });
  });

  it('nombreCorto e iniciales: nombre y apellido, un solo nombre y correos', () => {
    expect(nombreCorto('Gabriela Gestora Pérez')).toBe('Gabriela G.');
    expect(nombreCorto('Luis')).toBe('Luis');
    expect(nombreCorto('gestor.prueba@example.com')).toBe('Gestor prueba');
    expect(iniciales('Gabriela Gestora')).toBe('GG');
    expect(iniciales('gestor.prueba@example.com')).toBe('GP');
    expect(iniciales('')).toBe('?');
  });
});

describe('Persona', () => {
  it('muestra el nombre corto y deja el completo como ayuda', () => {
    render(<Persona nombre="Gabriela Gestora Pérez" />);
    expect(screen.getByText('Gabriela G.')).toBeInTheDocument();
    expect(screen.getByTitle('Gabriela Gestora Pérez')).toBeInTheDocument();
  });
});

describe('MenuAcciones', () => {
  it('no dibuja nada sin acciones; con acciones las lista y ejecuta la elegida', async () => {
    const user = userEvent.setup();
    const editar = vi.fn();
    const { container, rerender } = render(<MenuAcciones etiqueta="Más acciones" acciones={[]} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<MenuAcciones etiqueta="Más acciones" acciones={[{ id: 'editar', etiqueta: 'Editar', icon: Pencil, onSelect: editar }]} />);
    await user.click(screen.getByRole('button', { name: 'Más acciones' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Editar' }));
    expect(editar).toHaveBeenCalledTimes(1);
  });
});
