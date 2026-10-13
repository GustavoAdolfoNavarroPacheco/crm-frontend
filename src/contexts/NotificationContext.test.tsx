import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  auth: { currentUser: { email: 'ana@x.com' }, isAuthorized: true, roles: ['tech-leap'] as string[] },
  sensibles: { valoresComerciales: false, valoresVinculacion: false, salarioVacante: false, datosPersonalesCandidato: false, documentosFormalizacion: false },
  facturas: vi.fn((_habilitada: boolean) => []),
  documentos: vi.fn((_habilitada: boolean) => []),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/contexts/DataContext', () => ({
  useData: () => ({ empresas: [], facturas: [], recaudos: [], allowedUsers: [] }),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => () => undefined }));
vi.mock('@/services/notificationService', () => ({
  subscribeToNotificaciones: () => () => undefined,
  crearNotificacionConId: vi.fn(async () => undefined),
  crearNotificacionSiNoExiste: vi.fn(async () => undefined),
  marcarLeida: vi.fn(async () => undefined),
  marcarNoLeida: vi.fn(async () => undefined),
  marcarVariasLeidas: vi.fn(async () => undefined),
  restaurarEntidad: vi.fn(async () => undefined),
}));
vi.mock('@/features/tech-leap/data/oportunidadesStore', () => ({ useOportunidadesTechLeap: () => [] }));
vi.mock('@/features/tech-leap/data/vacantesStore', () => ({ useVacantesTechLeap: () => [] }));
vi.mock('@/features/tech-leap/data/vinculacionesStore', () => ({ useVinculacionesTechLeap: () => [] }));
vi.mock('@/features/tech-leap/data/tareasTechLeapStore', () => ({ useTareasTechLeap: () => [] }));
vi.mock('@/features/tech-leap/data/postulacionesStore', () => ({ usePostulacionesTechLeap: () => [] }));
vi.mock('@/features/tech-leap/data/facturasTechLeapStore', () => ({ useFacturasTechLeap: mocks.facturas }));
vi.mock('@/features/tech-leap/data/documentosFormalizacionStore', () => ({ useDocumentosFormalizacionPendientes: mocks.documentos }));
vi.mock('@/features/tech-leap/data/alertasTechLeapData', () => ({ calcularAlertasTechLeap: () => [] }));
vi.mock('@/features/tech-leap/hooks/usePermisosSensiblesTechLeap', () => ({ usePermisosSensiblesTechLeap: () => mocks.sensibles }));
vi.mock('@/lib/toast', () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn(), notificacion: vi.fn() },
}));
vi.mock('@/lib/centroNotificacionesStore', () => ({
  centroNotificaciones: { estaAbierto: () => false, avisosActivos: () => false, abrir: vi.fn() },
}));
vi.mock('@/lib/notificacionEstilos', () => ({ rutaDeNotificacion: () => null }));

import { NotificationProvider } from './NotificationContext';

function montar() {
  render(<NotificationProvider><div /></NotificationProvider>);
}

describe('NotificationProvider: suscripciones con permiso (G-01)', () => {
  beforeEach(() => {
    mocks.auth.roles = ['tech-leap'];
    mocks.sensibles.valoresVinculacion = false;
    mocks.sensibles.documentosFormalizacion = false;
    mocks.facturas.mockClear();
    mocks.documentos.mockClear();
  });

  it('no se suscribe a facturas ni a documentos sin permiso', () => {
    montar();
    expect(mocks.facturas).toHaveBeenLastCalledWith(false);
    expect(mocks.documentos).toHaveBeenLastCalledWith(false);
  });

  it('se suscribe a facturas y documentos pendientes con su permiso', () => {
    mocks.sensibles.valoresVinculacion = true;
    mocks.sensibles.documentosFormalizacion = true;
    montar();
    expect(mocks.facturas).toHaveBeenLastCalledWith(true);
    expect(mocks.documentos).toHaveBeenLastCalledWith(true);
  });

  it('sin rol de Tech Leap no se suscribe aunque la función tenga el permiso', () => {
    mocks.auth.roles = ['ventas'];
    mocks.sensibles.valoresVinculacion = true;
    mocks.sensibles.documentosFormalizacion = true;
    montar();
    expect(mocks.facturas).toHaveBeenLastCalledWith(false);
    expect(mocks.documentos).toHaveBeenLastCalledWith(false);
  });
});
