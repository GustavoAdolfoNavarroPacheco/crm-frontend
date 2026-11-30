import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { OportunidadRedCampus } from '../data/redCampusData';
import type { EtapaRedCampus } from '../reglas/etapas';
import { RedCampusPipelineKanban } from './RedCampusPipelineKanban';

const op = (id: string, nombre: string, etapa: EtapaRedCampus, extra: Partial<OportunidadRedCampus> = {}): OportunidadRedCampus => ({
  id, aliadoId: 'a1', aliadoNombre: 'Alcaldía de Prueba', nombre, etapa, estadoCierre: 'Activa', responsable: 'lider@campuslands.com', equipo: [], visiblePara: ['lider@campuslands.com'], ...extra,
});

const dibujar = (oportunidades: OportunidadRedCampus[], extra: Partial<React.ComponentProps<typeof RedCampusPipelineKanban>> = {}) =>
  render(
    <RedCampusPipelineKanban
      oportunidades={oportunidades}
      nombreDe={(correo) => (correo === 'lider@campuslands.com' ? 'Luis Líder' : correo)}
      puedeMover
      diasSinContacto={() => null}
      onSelectOportunidad={vi.fn()}
      onCambiarEtapa={vi.fn()}
      {...extra}
    />,
  );

describe('RedCampusPipelineKanban', () => {
  it('agrupa las 12 etapas en 4 fases, con cada etapa como sección de su fase', () => {
    dibujar([]);
    for (const fase of ['Relación', 'Propuesta', 'Acuerdo', 'Ejecución']) expect(screen.getByRole('region', { name: `Fase ${fase}` })).toBeInTheDocument();
    const relacion = screen.getByRole('region', { name: 'Fase Relación' });
    expect(within(relacion).getAllByRole('region').map((s) => s.getAttribute('aria-label'))).toEqual(['Identificado', 'Contactado', 'En relacionamiento']);
    expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(12);
  });

  it('cada oportunidad aparece en la sección de su etapa, y la fase y la etapa cuentan las suyas', () => {
    dibujar([op('1', 'Convenio A', 'Contactado'), op('2', 'Convenio B', 'Contactado'), op('3', 'Convenio C', 'En negociación')]);
    const contactado = screen.getByRole('region', { name: 'Contactado' });
    expect(within(contactado).getByText('Convenio A')).toBeInTheDocument();
    expect(within(contactado).getByText('Convenio B')).toBeInTheDocument();
    expect(within(contactado).queryByText('Convenio C')).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Fase Relación' })).getAllByText('2').length).toBeGreaterThan(0);
    expect(within(screen.getByRole('region', { name: 'Fase Acuerdo' })).getByText('Convenio C')).toBeInTheDocument();
  });

  it('una etapa vacía ocupa una sola línea con su aviso, sin abrir un hueco', () => {
    dibujar([op('1', 'Convenio A', 'Contactado')]);
    const identificado = screen.getByRole('region', { name: 'Identificado' });
    expect(within(identificado).getByText('Sin oportunidades')).toBeInTheDocument();
    expect(within(identificado).queryByRole('button')).toBeNull();
  });

  it('una oportunidad pausada, rechazada o cancelada muestra su estado en la tarjeta', () => {
    dibujar([op('1', 'Convenio A', 'En negociación', { estadoCierre: 'Pausada' })]);
    expect(screen.getByText('Pausada')).toBeInTheDocument();
  });

  it('abrir una tarjeta avisa cuál es', async () => {
    const user = userEvent.setup();
    const alSeleccionar = vi.fn();
    const una = op('1', 'Convenio A', 'Contactado');
    dibujar([una], { onSelectOportunidad: alSeleccionar });
    await user.click(screen.getByText('Convenio A'));
    expect(alSeleccionar).toHaveBeenCalledWith(una);
  });

  it('el menú «Mover a otra etapa» agrupa los destinos por fase, no ofrece la etapa actual y pide el cambio', async () => {
    const user = userEvent.setup();
    const alCambiar = vi.fn();
    const una = op('1', 'Convenio A', 'Contactado');
    dibujar([una], { onCambiarEtapa: alCambiar });
    await user.click(screen.getByRole('button', { name: /Mover «Convenio A» a otra etapa/ }));
    const items = await screen.findAllByRole('menuitem');
    expect(items).toHaveLength(11);
    expect(screen.queryByRole('menuitem', { name: 'Mover a Contactado' })).toBeNull();
    const menu = screen.getByRole('menu');
    for (const fase of ['Relación', 'Propuesta', 'Acuerdo', 'Ejecución']) expect(within(menu).getByText(fase)).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Mover a Propuesta presentada' }));
    expect(alCambiar).toHaveBeenCalledWith(una, 'Propuesta presentada');
  });

  it('quien no puede mover no ve el menú ni el asa de arrastre', () => {
    dibujar([op('1', 'Convenio A', 'Contactado')], { puedeMover: false });
    expect(screen.queryByRole('button', { name: /Mover «Convenio A»/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Arrastrar «Convenio A»/ })).toBeNull();
  });
});
