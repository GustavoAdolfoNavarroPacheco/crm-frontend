import React, { createContext, useContext, ReactNode, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useData } from './DataContext';
import { Notificacion } from '@/types/notificacion';
import {
  subscribeToNotificaciones,
  crearNotificacionConId,
  marcarLeida as marcarLeidaService,
  marcarVariasLeidas,
  restaurarEntidad,
} from '@/services/notificationService';

const MS_POR_DIA = 24 * 60 * 60 * 1000;
const DIAS_ALERTA_REUNION = 3;
const DIAS_ALERTA_FACTURA = 5;
const PLAZO_PAGO_DIAS = 30;
const DURACION_TOAST_MS = 6000;
const DURACION_SALIDA_TOAST_MS = 250;
const MAX_TOASTS_VISIBLES = 3;

export interface ToastActivo {
  notificacion: Notificacion;
  saliendo: boolean;
}

function inicioDelDia(fecha: Date): Date {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isoDate(fecha: Date): string {
  return inicioDelDia(fecha).toISOString().slice(0, 10);
}

function diasEntre(desde: Date, hasta: Date): number {
  return Math.round((inicioDelDia(hasta).getTime() - inicioDelDia(desde).getTime()) / MS_POR_DIA);
}

function normalizarNumero(valor?: string): string {
  return String(valor || '').trim().toUpperCase();
}

function cuandoTexto(dias: number): string {
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  return `en ${dias} días`;
}

function formatearFecha(fecha: Date): string {
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}

interface NotificationContextType {
  notificaciones: Notificacion[];
  noLeidasCount: number;
  marcarLeida: (id: string) => Promise<void>;
  marcarTodasLeidas: () => Promise<void>;
  deshacerEliminacion: (notificacion: Notificacion) => Promise<void>;
  toasts: ToastActivo[];
  cerrarToast: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { currentUser, isAuthorized } = useAuth();
  const { empresas, facturas, recaudos } = useData();
  const [raw, setRaw] = useState<Notificacion[]>([]);
  const cargadasRef = useRef(false);
  const [cargadas, setCargadas] = useState(false);
  const vistasRef = useRef<Set<string> | null>(null);
  const [toasts, setToasts] = useState<ToastActivo[]>([]);

  const userEmail = currentUser?.email?.toLowerCase();

  useEffect(() => {
    if (!isAuthorized) {
      setRaw([]);
      cargadasRef.current = false;
      setCargadas(false);
      return;
    }

    const unsubscribe = subscribeToNotificaciones((data) => {
      setRaw(data);
      if (!cargadasRef.current) {
        cargadasRef.current = true;
        setCargadas(true);
      }
    });

    return unsubscribe;
  }, [isAuthorized]);

  // Recordatorios derivados: reunión cercana y factura próxima a vencer.
  // Solo se generan una vez que ya sabemos qué notificaciones existen (evita duplicados al arrancar).
  useEffect(() => {
    if (!isAuthorized || !cargadas) return;

    const idsExistentes = new Set(raw.map((n) => n.id));
    const hoy = new Date();

    empresas.forEach((empresa) => {
      if (!empresa.reunion || !empresa.fechaReunion) return;
      const fechaReunion = empresa.fechaReunion instanceof Date ? empresa.fechaReunion : new Date(empresa.fechaReunion);
      const dias = diasEntre(hoy, fechaReunion);
      if (dias < 0 || dias > DIAS_ALERTA_REUNION) return;

      const id = `reunion_${empresa.id}_${isoDate(fechaReunion)}`;
      if (idsExistentes.has(id)) return;

      crearNotificacionConId(id, {
        tipo: 'reunion_cercana',
        mensaje: `Tienes una reunión con ${empresa.nombre} el ${formatearFecha(fechaReunion)} (${cuandoTexto(dias)})`,
        visibilidad: 'todos',
        creadoPor: 'sistema',
        entidad: { coleccion: 'empresas', id: empresa.id },
      }).catch((err) => console.error('Error creando notificación de reunión cercana:', err));
    });

    if (facturas.length > 0) {
      const facturasPorNumero = new Map<string, typeof facturas>();
      facturas.forEach((f) => {
        const key = normalizarNumero(f.numeroFactura);
        if (!facturasPorNumero.has(key)) facturasPorNumero.set(key, []);
        facturasPorNumero.get(key)!.push(f);
      });

      const recaudoPorNumero = new Map<string, number>();
      recaudos.forEach((r) => {
        const key = normalizarNumero(r.numeroFactura);
        recaudoPorNumero.set(key, (recaudoPorNumero.get(key) || 0) + (r.valor || 0));
      });

      facturas.forEach((factura) => {
        const key = normalizarNumero(factura.numeroFactura);
        const grupo = facturasPorNumero.get(key) || [factura];
        const recaudoPorFactura = grupo.length > 0 ? (recaudoPorNumero.get(key) || 0) / grupo.length : 0;
        const saldoPendiente = (factura.valorTotal || 0) - recaudoPorFactura;
        if (saldoPendiente <= 0) return;

        const fechaEmision = factura.fecha instanceof Date ? factura.fecha : new Date(factura.fecha);
        const vencimiento = new Date(fechaEmision.getTime() + PLAZO_PAGO_DIAS * MS_POR_DIA);
        const dias = diasEntre(hoy, vencimiento);
        if (dias < 0 || dias > DIAS_ALERTA_FACTURA) return;

        const id = `factura_venc_${factura.id}_${isoDate(vencimiento)}`;
        if (idsExistentes.has(id)) return;

        crearNotificacionConId(id, {
          tipo: 'factura_cercana',
          mensaje: `Se aproxima el pago de la factura N° ${factura.numeroFactura} de la Empresa ${factura.empresaNombre}, vence el ${formatearFecha(vencimiento)}`,
          visibilidad: 'todos',
          creadoPor: 'sistema',
          entidad: { coleccion: 'facturas', id: factura.id },
        }).catch((err) => console.error('Error creando notificación de factura cercana:', err));
      });
    }
  }, [isAuthorized, cargadas, raw, empresas, facturas, recaudos]);

  const notificaciones = useMemo(() => {
    if (!userEmail) return [];
    return raw.filter((n) => n.visibilidad === 'todos' || n.visibilidad === userEmail);
  }, [raw, userEmail]);

  const noLeidasCount = useMemo(
    () => notificaciones.filter((n) => !n.leidoPor.includes(userEmail || '')).length,
    [notificaciones, userEmail]
  );

  const marcarLeida = useCallback(async (id: string) => {
    if (!userEmail) return;
    await marcarLeidaService(id, userEmail);
  }, [userEmail]);

  const marcarTodasLeidas = async () => {
    if (!userEmail) return;
    const ids = notificaciones.filter((n) => !n.leidoPor.includes(userEmail)).map((n) => n.id);
    await marcarVariasLeidas(ids, userEmail);
  };

  const deshacerEliminacion = useCallback(async (notificacion: Notificacion) => {
    if (!notificacion.entidad || !notificacion.datosRestauracion || notificacion.deshecho) return;
    await restaurarEntidad(
      notificacion.entidad.coleccion,
      notificacion.entidad.id,
      notificacion.datosRestauracion,
      notificacion.id
    );
  }, []);

  // Cierra un toast con su animación de salida y lo quita del todo pasado ese tiempo.
  const cerrarToast = useCallback((id: string) => {
    setToasts((prev) => prev.map((t) => (t.notificacion.id === id ? { ...t, saliendo: true } : t)));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.notificacion.id !== id));
    }, DURACION_SALIDA_TOAST_MS);
  }, []);

  // Encola un toast (animación propia, sin librerías externas) apenas llega una notificación nueva
  // EN VIVO (mientras la página está abierta). Nunca debe reproducir el historial: por eso espera a
  // `cargadas` (primer snapshot real ya recibido) antes de marcar cualquier id como "visto" — de lo
  // contrario, si se marcaban ids con la lista todavía vacía (antes de que Firestore respondiera),
  // toda la carga real que llegaba después se veía como "nueva" y disparaba toasts de notificaciones viejas.
  // El panel de la campana sigue siendo la fuente de verdad para el historial/leídas.
  useEffect(() => {
    if (!userEmail || !cargadas) {
      vistasRef.current = null;
      return;
    }

    if (vistasRef.current === null) {
      // Primera carga real: registra lo existente sin bombardear con toasts del historial.
      vistasRef.current = new Set(notificaciones.map((n) => n.id));
      return;
    }

    notificaciones.forEach((n) => {
      if (vistasRef.current!.has(n.id)) return;
      vistasRef.current!.add(n.id);

      setToasts((prev) => [{ notificacion: n, saliendo: false }, ...prev].slice(0, MAX_TOASTS_VISIBLES));
      setTimeout(() => cerrarToast(n.id), DURACION_TOAST_MS);
    });
  }, [notificaciones, userEmail, cargadas, cerrarToast]);

  return (
    <NotificationContext.Provider
      value={{ notificaciones, noLeidasCount, marcarLeida, marcarTodasLeidas, deshacerEliminacion, toasts, cerrarToast }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
