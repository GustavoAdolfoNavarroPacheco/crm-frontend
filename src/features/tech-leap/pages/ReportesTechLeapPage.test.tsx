import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

const { sensibles, facturas, recaudos, documentos, conjuntos } = vi.hoisted(() => ({
  sensibles: { valoresComerciales: false, valoresVinculacion: false, salarioVacante: false, datosPersonalesCandidato: false, documentosFormalizacion: false },
  facturas: vi.fn((_habilitada: boolean) => []),
  recaudos: vi.fn((_habilitada: boolean) => []),
  documentos: vi.fn((_habilitada: boolean) => []),
  conjuntos: vi.fn((_entrada: unknown) => []),
}));

vi.mock('@/contexts/DataContext', () => ({ useData: () => ({ empresas: [], ciudades: [] }) }));
vi.mock('../hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => sensibles }));
vi.mock('../hooks/useNombreResponsable', () => ({ useNombreResponsable: () => (correo: string) => correo }));
vi.mock('../data/oportunidadesStore', () => ({ useOportunidadesTechLeap: () => [] }));
vi.mock('../data/vacantesStore', () => ({ useVacantesTechLeap: () => [] }));
vi.mock('../data/postulacionesStore', () => ({ usePostulacionesTechLeap: () => [] }));
vi.mock('../data/vinculacionesStore', () => ({ useVinculacionesTechLeap: () => [] }));
vi.mock('../data/candidatosStore', () => ({ useCandidatosTechLeap: () => [] }));
vi.mock('../data/historialStore', () => ({
  useFechasVacanteCubierta: () => new Map(),
  useTiempoRespuestaEmpresaPorOportunidad: () => new Map(),
}));
vi.mock('../data/documentosFormalizacionStore', () => ({ useDocumentosFormalizacionEnRevision: documentos }));
vi.mock('../data/facturasTechLeapStore', () => ({ useFacturasTechLeap: facturas }));
vi.mock('../data/recaudosTechLeapStore', () => ({ useRecaudosTechLeap: recaudos }));
vi.mock('../data/reportesTechLeapExport', () => ({ exportarReportesTechLeapPDF: vi.fn() }));
vi.mock('../components/reportes/FiltrosReportesTechLeap', () => ({ FiltrosReportesTechLeap: () => null }));
vi.mock('../components/reportes/DescargasReportesTechLeap', () => ({ DescargasReportesTechLeap: () => null }));
vi.mock('../components/reportes/PanelesLateralesReportes', () => ({
  PanelDesgloseEquipo: () => null,
  PanelFacturacionClientes: () => null,
  PanelTiemposCiclo: () => null,
}));
vi.mock('../components/reportes/conjuntosExportablesReportes', () => ({ conjuntosExportablesReportes: conjuntos }));

import ReportesTechLeapPage from './ReportesTechLeapPage';

describe('ReportesTechLeapPage: suscripciones y exportaciones con permiso (G-01)', () => {
  beforeEach(() => {
    sensibles.valoresComerciales = false;
    sensibles.valoresVinculacion = false;
    sensibles.salarioVacante = false;
    sensibles.datosPersonalesCandidato = false;
    sensibles.documentosFormalizacion = false;
    facturas.mockClear();
    recaudos.mockClear();
    documentos.mockClear();
    conjuntos.mockClear();
  });

  it('sin permisos no se suscribe a facturas, recaudos ni documentos', () => {
    render(<ReportesTechLeapPage />);
    expect(facturas).toHaveBeenLastCalledWith(false);
    expect(recaudos).toHaveBeenLastCalledWith(false);
    expect(documentos).toHaveBeenLastCalledWith(false);
  });

  it('con permiso de valores de vinculación se suscribe a facturas y recaudos', () => {
    sensibles.valoresVinculacion = true;
    render(<ReportesTechLeapPage />);
    expect(facturas).toHaveBeenLastCalledWith(true);
    expect(recaudos).toHaveBeenLastCalledWith(true);
  });

  it('con permiso de documentos de formalización se suscribe a los documentos en revisión', () => {
    sensibles.documentosFormalizacion = true;
    render(<ReportesTechLeapPage />);
    expect(documentos).toHaveBeenLastCalledWith(true);
  });

  it('pasa a la exportación solo las opciones que la persona puede ver', () => {
    sensibles.valoresComerciales = true;
    sensibles.salarioVacante = true;
    render(<ReportesTechLeapPage />);
    expect(conjuntos).toHaveBeenLastCalledWith(expect.objectContaining({
      opciones: {
        puedeVerValores: true,
        puedeVerValoresVinculacion: false,
        puedeVerSalario: true,
        puedeVerDatosPersonales: false,
      },
    }));
  });
});
