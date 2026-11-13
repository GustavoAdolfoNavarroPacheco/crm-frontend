import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  auth: { currentUser: { email: 'ana@x.com' }, isAuthorized: true, roles: ['tech-leap'] as string[] },
  sensibles: { valoresComerciales: false, valoresVinculacion: false, salarioVacante: false, datosPersonalesCandidato: false, documentosFormalizacion: false },
  facturas: vi.fn((_habilitada: boolean) => []),
  documentos: vi.fn((_habilitada: boolean) => []),
  alertas: [] as { id: string; tipo: string; mensaje: string; visibilidad: string }[],
  suscripcion: { cb: null as null | ((datos: unknown[]) => void) },
  crearAlertas: vi.fn(async (_items: unknown[]) => undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/contexts/DataContext', () => ({
  useData: () => ({ empresas: [], facturas: [], recaudos: [], allowedUsers: [] }),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => () => undefined }));
vi.mock('@/services/notificationService', () => ({
  subscribeToNotificaciones: (cb: (datos: unknown[]) => void) => { mocks.suscripcion.cb = cb; return () => undefined; },
  crearNotificacionConId: vi.fn(async () => undefined),
  crearNotificacionesSiNoExisten: mocks.crearAlertas,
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
vi.mock('@/features/tech-leap/data/alertasTechLeapData', () => ({ calcularAlertasTechLeap: () => mocks.alertas }));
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

describe('NotificationProvider: alertas de Tech Leap sin inundar Firestore', () => {
  const alerta = (n: number) => ({ id: `alerta_${n}`, tipo: 'tech_leap_tarea_vencida', mensaje: `Tarea ${n}`, visibilidad: 'todos' });
  const entregarNotificaciones = (datos: { id: string }[]) => act(() => mocks.suscripcion.cb!(datos.map((d) => ({ ...d, leidoPor: [], visibilidad: 'todos', tipo: 'x', mensaje: 'x' })) as unknown[]));

  beforeEach(() => {
    mocks.auth.roles = ['tech-leap'];
    mocks.alertas = [];
    mocks.crearAlertas.mockClear();
  });

  it('pide crear solo las alertas que no están en la lista en memoria, en UNA sola llamada', () => {
    mocks.alertas = [alerta(1), alerta(2), alerta(3)];
    montar();
    entregarNotificaciones([{ id: 'alerta_2' }]);
    expect(mocks.crearAlertas).toHaveBeenCalledTimes(1);
    expect((mocks.crearAlertas.mock.calls[0][0] as { id: string }[]).map((i) => i.id)).toEqual(['alerta_1', 'alerta_3']);
  });

  it('no reintenta las que ya resolvió cuando la lista cambia (antes cada cambio reabría una transacción por alerta)', () => {
    mocks.alertas = [alerta(1), alerta(2)];
    montar();
    entregarNotificaciones([]);
    expect(mocks.crearAlertas).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 5; i++) entregarNotificaciones([{ id: `otra_${i}` }]);
    expect(mocks.crearAlertas).toHaveBeenCalledTimes(1);
  });

  it('si aparece una alerta nueva, solo esa se pide en la siguiente pasada', () => {
    mocks.alertas = [alerta(1)];
    montar();
    entregarNotificaciones([]);
    mocks.alertas = [alerta(1), alerta(2)];
    entregarNotificaciones([{ id: 'otra' }]);
    expect(mocks.crearAlertas).toHaveBeenCalledTimes(2);
    expect((mocks.crearAlertas.mock.calls[1][0] as { id: string }[]).map((i) => i.id)).toEqual(['alerta_2']);
  });
});
