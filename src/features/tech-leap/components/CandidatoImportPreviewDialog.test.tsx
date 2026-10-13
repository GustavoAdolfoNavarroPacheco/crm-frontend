import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const { sensibles } = vi.hoisted(() => ({
  sensibles: { valoresComerciales: true, valoresVinculacion: true, salarioVacante: true, datosPersonalesCandidato: true, documentosFormalizacion: true },
}));

vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => sensibles }));

import { CandidatoImportPreviewDialog, type CandidatoImportRow } from './CandidatoImportPreviewDialog';

const filas: CandidatoImportRow[] = [{
  rowNum: 2,
  nombreCompleto: 'Ana Ruiz',
  documento: '1020304050',
  email: 'ana@correo.com',
  telefono: '3001234567',
  experiencia: '',
  habilidadesTecnicas: '',
  disponibilidad: 'Inmediata',
  status: 'ok',
}];

const renderizar = () => render(
  <CandidatoImportPreviewDialog open fileName="candidatos.xlsx" rows={filas} importing={false} onCancel={() => {}} onConfirm={() => {}} />,
);

describe('CandidatoImportPreviewDialog', () => {
  beforeEach(() => { sensibles.datosPersonalesCandidato = true; });

  it('con datos personales muestra documento, correo y teléfono de cada fila', () => {
    renderizar();

    expect(screen.getByRole('columnheader', { name: 'Documento' })).toBeInTheDocument();
    expect(screen.getByText('1020304050')).toBeInTheDocument();
    expect(screen.getByText('ana@correo.com')).toBeInTheDocument();
    expect(screen.getByText('3001234567')).toBeInTheDocument();
  });

  it('sin datos personales no muestra esas columnas ni sus valores', () => {
    sensibles.datosPersonalesCandidato = false;
    renderizar();

    expect(screen.queryByRole('columnheader', { name: 'Documento' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Correo' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Teléfono' })).toBeNull();
    expect(screen.queryByText('1020304050')).toBeNull();
    expect(screen.queryByText('ana@correo.com')).toBeNull();
    expect(screen.getByText('Ana Ruiz')).toBeInTheDocument();
  });
});
