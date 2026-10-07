import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import {
  useOutlookIntegration,
  conectarOutlook,
  desconectarOutlook,
  toggleAutoSync,
  crearEventoPrueba,
  eliminarEventoOutlook,
  perfilMicrosoft,
  MicrosoftAuthExpiredError,
  MicrosoftNoConectadoError,
} from '../data/microsoftGraphService';
import type { EventoPrueba } from '../components/integraciones/TarjetaMicrosoft';
import { IntegracionesVista } from '../components/integraciones/IntegracionesVista';

/** Cerrar la ventana de Microsoft no es un fallo: la persona decidió no continuar. */
const CODIGOS_VENTANA_CERRADA = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

function esVentanaCerrada(err: unknown): boolean {
  const codigo = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  return CODIGOS_VENTANA_CERRADA.includes(codigo);
}

export default function IntegracionesPage() {
  const navigate = useNavigate();
  const outlook = useOutlookIntegration();
  const { microsoftAccessToken, connectMicrosoftGraph, disconnectMicrosoftGraph } = useAuth();

  const [isConnecting, setIsConnecting] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isDeletingTest, setIsDeletingTest] = useState(false);
  const [testResult, setTestResult] = useState<EventoPrueba | null>(null);

  // El estado «conectado» es compartido (Firestore: quién conectó la integración); el token de
  // Microsoft es de ESTA pestaña y dura ~1 hora, así que puede faltar aunque esté conectada.
  const sesionActiva = Boolean(microsoftAccessToken);

  const handleOutlookConnect = async () => {
    try {
      setIsConnecting(true);
      await connectMicrosoftGraph();
      const cuenta = await perfilMicrosoft();
      await conectarOutlook(cuenta);
      toast.success('Outlook conectado', { description: `Cuenta: ${cuenta.email}` });
    } catch (err) {
      if (esVentanaCerrada(err)) return;
      console.error('Error al conectar con Outlook:', err);
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo conectar con Outlook', { description: message });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleOutlookDisconnect = async () => {
    try {
      disconnectMicrosoftGraph();
      await desconectarOutlook();
      toast.info('Outlook desconectado', {
        description: 'La sincronización automática de sesiones ha sido pausada.',
      });
      setTestResult(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al desconectar', { description: message });
    }
  };

  const handleToggleAutoSync = async (checked: boolean) => {
    try {
      await toggleAutoSync(checked);
      toast.success(checked ? 'Sincronización automática activada' : 'Sincronización automática pausada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al cambiar configuración', { description: message });
    }
  };

  const handleTestEvent = async () => {
    try {
      setIsTesting(true);
      setTestResult(null);
      const res = await crearEventoPrueba();
      setTestResult(res);
      toast.success('Evento de prueba creado', { description: 'Búscalo en tu calendario de Outlook.' });
    } catch (err) {
      if (err instanceof MicrosoftAuthExpiredError || err instanceof MicrosoftNoConectadoError) {
        toast.error('La conexión con Microsoft no está activa', { description: 'Pulsa «Reconectar» y vuelve a intentarlo.' });
      } else {
        const message = err instanceof Error ? err.message : 'No se pudo crear el evento.';
        toast.error('Error al crear evento de prueba', { description: message });
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleDeleteTestEvent = async () => {
    if (!testResult) return;
    try {
      setIsDeletingTest(true);
      await eliminarEventoOutlook(testResult.eventId);
      setTestResult(null);
      toast.success('Evento de prueba eliminado');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo eliminar el evento.';
      toast.error('Error al eliminar el evento de prueba', { description: message });
    } finally {
      setIsDeletingTest(false);
    }
  };

  return (
    <IntegracionesVista
      estado={outlook}
      sesionActiva={sesionActiva}
      conectando={isConnecting}
      probando={isTesting}
      eliminandoPrueba={isDeletingTest}
      resultadoPrueba={testResult}
      onVolver={() => navigate('/ia-academy/calendario')}
      onConectar={handleOutlookConnect}
      onDesconectar={handleOutlookDisconnect}
      onAutoSync={handleToggleAutoSync}
      onProbar={handleTestEvent}
      onEliminarPrueba={handleDeleteTestEvent}
    />
  );
}
