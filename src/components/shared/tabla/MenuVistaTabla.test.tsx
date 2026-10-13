import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import type { ColumnConfig } from '@/types';
import { MenuVistaTabla } from './MenuVistaTabla';

type Fila = { id: string; nit: string; razon: string; ciudad: string; sinTexto: string };

const columnas: ColumnConfig<Fila>[] = [
  { key: 'nit', header: 'NIT' },
  // Encabezado con ícono y sin `headerLabel`: el menú debe sacar el texto («Razón Social»).
  { key: 'razon', header: <span className="flex"><svg data-testid="icono" />Razón Social</span> },
  { key: 'ciudad', header: 'Ciudad', headerLabel: 'Ciudad de la empresa' },
  // Encabezado sin texto alguno: el menú cae a la clave.
  { key: 'sinTexto', header: <svg /> },
];

/** Una página mínima: el hook y el botón juntos, y el estado actual a la vista para comprobarlo. */
function Pagina() {
  const vista = usePreferenciasTabla('prueba:tabla:menu');
  return (
    <>
      <MenuVistaTabla columnas={columnas} preferencias={vista} className="clase-extra" />
      <output data-testid="estado">{`${vista.densidad}|${[...vista.ocultas].join(',')}|${vista.esPorDefecto ? 'defecto' : 'cambiada'}`}</output>
    </>
  );
}

const abrir = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Opciones de vista de la tabla' }));
  return user;
};

describe('MenuVistaTabla', () => {
  beforeEach(() => localStorage.clear());

  it('es un botón «Vista» con el alto de la barra de herramientas, sin insignia mientras no haya columnas ocultas', () => {
    render(<Pagina />);
    const boton = screen.getByRole('button', { name: 'Opciones de vista de la tabla' });
    expect(boton).toHaveTextContent('Vista');
    expect(boton).toHaveClass('h-10', 'bg-card', 'clase-extra');
    expect(screen.queryByText(/ocultas/)).not.toBeInTheDocument();
  });

  it('el menú ofrece la densidad y todas las columnas MENOS la primera, con su nombre legible', async () => {
    render(<Pagina />);
    await abrir();
    expect(screen.getByRole('menuitemradio', { name: 'Cómoda' })).toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'Compacta (más filas)' })).not.toBeChecked();
    // La primera columna identifica la fila: no se puede ocultar, así que no figura.
    expect(screen.queryByRole('menuitemcheckbox', { name: 'NIT' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitemcheckbox', { name: 'Razón Social' })).toBeChecked();
    expect(screen.getByRole('menuitemcheckbox', { name: 'Ciudad de la empresa' })).toBeChecked();
    expect(screen.getByRole('menuitemcheckbox', { name: 'sinTexto' })).toBeChecked();
  });

  it('ocultar una columna la desmarca, suma la insignia «N ocultas» y el menú sigue abierto para marcar más', async () => {
    render(<Pagina />);
    const user = await abrir();
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Ciudad de la empresa' }));
    expect(screen.getByTestId('estado')).toHaveTextContent('comoda|ciudad|cambiada');
    expect(screen.getByRole('menuitemcheckbox', { name: 'Ciudad de la empresa' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Opciones de vista de la tabla', hidden: true })).toHaveTextContent('1 oculta');
    expect(screen.getByRole('button', { name: 'Opciones de vista de la tabla', hidden: true })).not.toHaveTextContent('1 ocultas');

    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Razón Social' }));
    expect(screen.getByTestId('estado')).toHaveTextContent('comoda|ciudad,razon|cambiada');
    // Con el menú abierto, Radix marca el resto de la página como oculta para los lectores de pantalla: de ahí `hidden: true`.
    expect(screen.getByRole('button', { name: 'Opciones de vista de la tabla', hidden: true })).toHaveTextContent('2 ocultas');
  });

  it('elegir «Compacta» cambia la densidad', async () => {
    render(<Pagina />);
    const user = await abrir();
    await user.click(screen.getByRole('menuitemradio', { name: 'Compacta (más filas)' }));
    expect(screen.getByTestId('estado')).toHaveTextContent('compacta||cambiada');
    expect(screen.getByRole('menuitemradio', { name: 'Compacta (más filas)' })).toBeChecked();
  });

  it('«Restablecer vista» está deshabilitado mientras no haya cambios y, tras cambiar algo, lo deja todo como estaba', async () => {
    render(<Pagina />);
    const user = await abrir();
    expect(screen.getByRole('menuitem', { name: 'Restablecer vista' })).toHaveAttribute('aria-disabled', 'true');

    await user.click(screen.getByRole('menuitemradio', { name: 'Compacta (más filas)' }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Razón Social' }));
    expect(screen.getByRole('menuitem', { name: 'Restablecer vista' })).not.toHaveAttribute('aria-disabled', 'true');

    await user.click(screen.getByRole('menuitem', { name: 'Restablecer vista' }));
    expect(screen.getByTestId('estado')).toHaveTextContent('comoda||defecto');
  });

  it('con una sola columna no hay lista de columnas (no hay nada que ocultar), pero sí la densidad', async () => {
    function UnaSola() {
      const vista = usePreferenciasTabla('prueba:tabla:una');
      return <MenuVistaTabla columnas={columnas.slice(0, 1)} preferencias={vista} />;
    }
    render(<UnaSola />);
    await abrir();
    expect(screen.queryByText('Columnas')).not.toBeInTheDocument();
    expect(screen.getByRole('menuitemradio', { name: 'Cómoda' })).toBeInTheDocument();
  });
});
