import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TooltipProvider } from '@/components/ui/tooltip';

const { sensibles, vinculaciones } = vi.hoisted(() => ({
  sensibles: { valoresComerciales: false, valoresVinculacion: false, salarioVacante: false, datosPersonalesCandidato: false, documentosFormalizacion: false },
  vinculaciones: [
    {
      id: 'vi1', candidatoId: 'c1', candidatoNombre: 'Ana Pérez', vacanteId: 'v1', vacanteTitulo: 'Dev React', empresaId: 'e1', empresaNombre: 'Acme',
      modalidad: 'Staffing', estado: 'Vinculado', fechaInicioFacturacion: '2026-10-01', valorAcordado: 3000000,
      createdAt: '2026-09-01T00:00:00Z', updatedAt: '2026-09-02T00:00:00Z',
    },
  ],
}));

vi.mock('@/contexts/DataContext', () => ({ useData: () => ({ allowedUsers: [] }) }));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => sensibles }));
vi.mock('../hooks/useNombreResponsable', () => ({ useNombreResponsable: () => (correo?: string) => correo ?? '—' }));
vi.mock('../data/vinculacionesStore', () => ({
  useVinculacionesTechLeapConEstado: () => ({ datos: vinculaciones, cargando: false }),
}));
vi.mock('../data/vacantesStore', () => ({
  useVacantesTechLeapConEstado: () => ({ datos: [{ id: 'v1', responsable: 'ana@x.com' }], cargando: false }),
}));
vi.mock('../components/VinculacionDetalleDialog', () => ({ VinculacionDetalleDialog: () => null }));
vi.mock('../components/ResumenesTechLeap', () => ({ ResumenVinculaciones: () => null }));

import VinculacionesTechLeapPage from './VinculacionesTechLeapPage';

function renderPagina() {
  return render(<TooltipProvider><VinculacionesTechLeapPage /></TooltipProvider>);
}

/** Abre el menú «Vista» y devuelve los nombres de las columnas que ofrece. */
async function columnasOfrecidas(): Promise<string[]> {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Opciones de vista de la tabla' }));
  const menu = await screen.findByRole('menu');
  return within(menu).queryAllByRole('menuitemcheckbox').map((item) => item.textContent?.trim() ?? '');
}

describe('VinculacionesTechLeapPage: datos sensibles', () => {
  beforeEach(() => {
    sensibles.valoresVinculacion = false;
  });

  it('muestra al candidato sin el documento', () => {
    sensibles.valoresVinculacion = true;
    renderPagina();
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.queryByText(/Doc\. /)).toBeNull();
  });

  it('sin permiso de valores de vinculación no ofrece las columnas de valor ni de fecha de facturación', async () => {
    renderPagina();
    const columnas = await columnasOfrecidas();
    expect(columnas).toContain('Responsable');
    expect(columnas).not.toContain('Valor acordado');
    expect(columnas).not.toContain('Inicio de facturación');
  });

  it('con permiso de valores de vinculación ofrece las columnas de valor y fecha de facturación', async () => {
    sensibles.valoresVinculacion = true;
    renderPagina();
    const columnas = await columnasOfrecidas();
    expect(columnas).toContain('Valor acordado');
    expect(columnas).toContain('Inicio de facturación');
  });
});
