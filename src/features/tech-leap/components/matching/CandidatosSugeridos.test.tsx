import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CandidatosSugeridos } from './CandidatosSugeridos';
import type { Candidato } from '../../data/candidatosData';
import type { Vacante } from '../../data/vacantesData';

const vacante = {
  id: 'v1', empresaId: 'e1', empresaNombre: 'Acme', titulo: 'Dev React', perfilRequerido: '', modalidadTrabajo: 'Remoto',
  tecnologiasRequeridas: ['react', 'typescript'], tecnologiasDeseables: ['docker'], experienciaMinimaAnios: 2,
} as Vacante;

const cand = (p: Partial<Candidato>): Candidato => ({
  id: 'x', nombreCompleto: 'X', documento: '1', experiencia: '', habilidadesTecnicas: '', disponibilidad: '', createdAt: '2026-01-01T00:00:00',
  modalidadesTrabajo: ['Remoto'], ...p,
});

const candidatos = [
  cand({ id: 'flojo', nombreCompleto: 'Flora Flojo', documento: '10', tecnologias: ['java'], experienciaAnios: 0 }),
  cand({ id: 'perfecto', nombreCompleto: 'Pedro Perfecto', documento: '20', tecnologias: ['react', 'typescript', 'docker'], experienciaAnios: 4 }),
  cand({ id: 'bueno', nombreCompleto: 'Berta Bueno', documento: '30', tecnologias: ['react'], experienciaAnios: 2 }),
];

const props = { vacante, candidatos, verDatosPersonales: true, puedePostular: true, textoSinPermiso: 'Solo lectura', postulandoId: null, onPostular: vi.fn() };

describe('CandidatosSugeridos', () => {
  it('lista a los candidatos del que mejor encaja al que menos', () => {
    render(<CandidatosSugeridos {...props} />);
    const filas = within(screen.getByRole('list', { name: /ordenados por afinidad/i })).getAllByRole('listitem');
    expect(filas.map((f) => f.textContent)).toEqual([
      expect.stringContaining('Pedro Perfecto'),
      expect.stringContaining('Berta Bueno'),
      expect.stringContaining('Flora Flojo'),
    ]);
    expect(within(filas[0]).getByLabelText('Puntaje 100 de 100, nivel excelente')).toBeInTheDocument();
    expect(within(filas[2]).getByLabelText(/Puntaje \d+ de 100, nivel bajo/)).toBeInTheDocument();
  });

  it('resume en una línea cuánto cubre y detalla lo que falta al desplegar', async () => {
    const user = userEvent.setup();
    render(<CandidatosSugeridos {...props} />);
    const berta = screen.getByText('Berta Bueno').closest('li')!;
    expect(within(berta).getByText(/Cubre 1 de 2 tecnologías/)).toBeInTheDocument();
    expect(within(berta).queryByText('Falta TypeScript')).toBeNull();
    await user.click(within(berta).getByRole('button', { name: /Ver el desglose de Berta Bueno/ }));
    expect(within(berta).getByText('Falta TypeScript')).toBeInTheDocument();
  });

  it('postula al candidato elegido', async () => {
    const onPostular = vi.fn();
    const user = userEvent.setup();
    render(<CandidatosSugeridos {...props} onPostular={onPostular} />);
    await user.click(screen.getByRole('button', { name: 'Postular a Berta Bueno' }));
    expect(onPostular).toHaveBeenCalledWith(expect.objectContaining({ id: 'bueno' }));
  });

  it('sin permiso de escritura no deja postular', () => {
    render(<CandidatosSugeridos {...props} puedePostular={false} />);
    expect(screen.getByRole('button', { name: 'Postular a Pedro Perfecto' })).toBeDisabled();
  });

  it('busca por nombre, documento o tecnología sin importar tildes ni mayúsculas', async () => {
    const user = userEvent.setup();
    render(<CandidatosSugeridos {...props} />);
    await user.type(screen.getByRole('searchbox', { name: /buscar candidato/i }), 'JAVA');
    expect(screen.getByText('Flora Flojo')).toBeInTheDocument();
    expect(screen.queryByText('Pedro Perfecto')).toBeNull();
  });

  it('con datos personales busca también por documento', async () => {
    const user = userEvent.setup();
    render(<CandidatosSugeridos {...props} />);
    await user.type(screen.getByRole('searchbox', { name: /buscar candidato/i }), '20');
    expect(screen.getByText('Pedro Perfecto')).toBeInTheDocument();
  });

  it('sin datos personales no busca por documento y no lo menciona en el buscador', async () => {
    const user = userEvent.setup();
    render(<CandidatosSugeridos {...props} verDatosPersonales={false} />);
    const buscador = screen.getByRole('searchbox', { name: /buscar candidato/i });
    expect(buscador).toHaveAttribute('placeholder', 'Buscar por nombre o tecnología…');
    await user.type(buscador, '20');
    expect(screen.queryByText('Pedro Perfecto')).toBeNull();
  });

  it('despliega el desglose por criterio', async () => {
    const user = userEvent.setup();
    render(<CandidatosSugeridos {...props} />);
    await user.click(screen.getByRole('button', { name: /Ver el desglose de Pedro Perfecto/ }));
    expect(screen.getAllByText(/Tecnologías/).length).toBeGreaterThan(0);
    expect(screen.getByText(/35 pts/)).toBeInTheDocument();
    // La vacante de la prueba no fija áreas técnicas: ese criterio no se muestra.
    expect(screen.queryByText(/25 pts/)).toBeNull();
    expect(screen.getAllByText(/20 pts/)).toHaveLength(2);
  });

  it('avisa cuando la vacante no tiene requisitos con qué comparar', () => {
    render(<CandidatosSugeridos {...props} vacante={{ ...vacante, titulo: 'Analista', tecnologiasRequeridas: [], tecnologiasDeseables: [], experienciaMinimaAnios: undefined }} />);
    expect(screen.getByText(/no tiene tecnologías, áreas ni experiencia definidas/i)).toBeInTheDocument();
  });

  it('marca el desempate por tiempo de espera entre candidatos con el mismo puntaje', () => {
    const iguales = [
      cand({ id: 'a', nombreCompleto: 'Ana Nueva', tecnologias: ['react', 'typescript', 'docker'], experienciaAnios: 3, fechaIngresoEtapaElectiva: '2026-09-28' }),
      cand({ id: 'b', nombreCompleto: 'Beto Antiguo', tecnologias: ['react', 'typescript', 'docker'], experienciaAnios: 3, fechaIngresoEtapaElectiva: '2026-03-01' }),
    ];
    render(<CandidatosSugeridos {...props} candidatos={iguales} />);
    const filas = screen.getAllByRole('listitem');
    expect(filas[0].textContent).toContain('Beto Antiguo');
    expect(within(filas[0]).getByLabelText('Prioridad por espera')).toBeInTheDocument();
    expect(within(filas[1]).queryByLabelText('Prioridad por espera')).toBeNull();
  });
});
