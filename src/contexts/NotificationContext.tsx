import React, { createContext, useContext, ReactNode, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useData } from './DataContext';
import { hasFullAccess } from '@/lib/permissions';
import { Notificacion } from '@/types/notificacion';
import {
  subscribeToNotificaciones,
  crearNotificacionConId,
  crearNotificacionSiNoExiste,
  marcarLeida as marcarLeidaService,
  marcarVariasLeidas,
  restaurarEntidad,
} from '@/services/notificationService';
import { useOportunidadesTechLeap } from '@/features/tech-leap/data/oportunidadesStore';
import { useVacantesTechLeap } from '@/features/tech-leap/data/vacantesStore';
import { useVinculacionesTechLeap } from '@/features/tech-leap/data/vinculacionesStore';
import { useTareasTechLeap } from '@/features/tech-leap/data/tareasTechLeapStore';
import { fechaSoloDiaALocal } from '@/features/tech-leap/data/fechaUtils';
import { usePostulacionesTechLeap } from '@/features/tech-leap/data/postulacionesStore';
import { useDocumentosFormalizacionPendientes } from '@/features/tech-leap/data/documentosFormalizacionStore';
import { alertasDocumentosTechLeap, alertasEntrevistasTechLeap } from '@/features/tech-leap/data/alertasTechLeapData';

const MS_POR_DIA = 24 * 60 * 60 * 1000;
const DIAS_ALERTA_REUNION = 3;
const DIAS_ALERTA_FACTURA = 5;
const PLAZO_PAGO_DIAS = 30;
const DIAS_ALERTA_TAREA_TECH_LEAP = 2;
const DIAS_ALERTA_INICIO_VINCULACION = 5;
const DIAS_SIN_MOVIMIENTO_TECH_LEAP = 7;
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
  const { currentUser, isAuthorized, roles } = useAuth();
  const { empresas, facturas, recaudos, allowedUsers } = useData();
  const [raw, setRaw] = useState<Notificacion[]>([]);
  const cargadasRef = useRef(false);
  const [cargadas, setCargadas] = useState(false);
  const vistasRef = useRef<Set<string> | null>(null);
  const [toasts, setToasts] = useState<ToastActivo[]>([]);

  const userEmail = currentUser?.email?.toLowerCase();

  // Solo quien tiene el rol 'tech-leap' (o acceso total) puede leer las colecciones de Tech
  // Leap según firestore.rules — sin este chequeo, cualquier otro usuario abriría igual estos
  // listeners y Firestore le devolvería "permission-denied" en cada uno.
  const canSeeTechLeap = isAuthorized && (roles.includes('tech-leap') || hasFullAccess(roles));
  const oportunidadesTechLeap = useOportunidadesTechLeap(canSeeTechLeap);
  const vacantesTechLeap = useVacantesTechLeap(canSeeTechLeap);
  const vinculacionesTechLeap = useVinculacionesTechLeap(canSeeTechLeap);
  const tareasTechLeap = useTareasTechLeap(canSeeTechLeap);
  const postulacionesTechLeap = usePostulacionesTechLeap(canSeeTechLeap);
  const documentosPendientesTechLeap = useDocumentosFormalizacionPendientes(canSeeTechLeap);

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

  // Recordatorios derivados de Tech Leap (§5.9 y §10 de la especificación funcional del
  // módulo): tarea próxima a vencer/vencida, fecha de inicio de facturación próxima (Staffing)
  // y oportunidades/vacantes sin movimiento reciente. Mismo mecanismo que el efecto de arriba
  // (reunion_cercana/factura_cercana): se escanea al cargar/cambiar los datos, con id
  // determinístico para no duplicar. Esto sigue corriendo en cliente (best-effort, mientras
  // alguien tenga el CRM abierto) ADEMÁS de `functions/index.js` (alertasTechLeap, Cloud
  // Function programada diaria) — no se quitó de aquí porque da feedback inmediato mientras el
  // usuario navega, sin esperar a la próxima corrida programada. El id determinístico es
  // idéntico entre ambos (mismo esquema `tl_..._<entidadId>_<fecha>`), así que cualquiera de
  // los dos que corra primero "gana" y el otro simplemente no duplica.
  useEffect(() => {
    if (!canSeeTechLeap || !cargadas) return;

    const idsExistentes = new Set(raw.map((n) => n.id));
    const hoy = new Date();

    tareasTechLeap.forEach((tarea) => {
      if (tarea.estado === 'Completada' || !tarea.fechaVencimiento) return;
      const vencimiento = fechaSoloDiaALocal(tarea.fechaVencimiento);
      const dias = diasEntre(hoy, vencimiento);
      const origen = tarea.entidadNombre ? ` (${tarea.entidadTipo} · ${tarea.entidadNombre})` : '';

      if (dias < 0) {
        const id = `tl_tarea_vencida_${tarea.id}`;
        if (idsExistentes.has(id)) return;
        crearNotificacionConId(id, {
          tipo: 'tech_leap_tarea_vencida',
          mensaje: `Tarea vencida: ${tarea.titulo}${origen}`,
          // Normalizado a minúsculas: `notificaciones` filtra por igualdad exacta contra
          // userEmail (también en minúsculas) — sin esto, una diferencia de mayúsculas en
          // cómo quedó guardado `responsable` dejaría la notificación invisible para su dueño.
          visibilidad: tarea.responsable.toLowerCase(),
          creadoPor: 'sistema',
        }).catch((err) => console.error('Error creando notificación de tarea vencida:', err));
      } else if (dias <= DIAS_ALERTA_TAREA_TECH_LEAP) {
        const id = `tl_tarea_proxima_${tarea.id}_${isoDate(vencimiento)}`;
        if (idsExistentes.has(id)) return;
        crearNotificacionConId(id, {
          tipo: 'tech_leap_tarea_proxima',
          mensaje: `Tarea próxima a vencer ${cuandoTexto(dias)}: ${tarea.titulo}${origen}`,
          visibilidad: tarea.responsable.toLowerCase(),
          creadoPor: 'sistema',
        }).catch((err) => console.error('Error creando notificación de tarea próxima:', err));
      }
    });

    vinculacionesTechLeap.forEach((vinculacion) => {
      if (!vinculacion.fechaInicioFacturacion) return;
      const fechaInicio = fechaSoloDiaALocal(vinculacion.fechaInicioFacturacion);
      const dias = diasEntre(hoy, fechaInicio);
      if (dias < 0 || dias > DIAS_ALERTA_INICIO_VINCULACION) return;

      const id = `tl_vinc_inicio_${vinculacion.id}_${isoDate(fechaInicio)}`;
      if (idsExistentes.has(id)) return;
      crearNotificacionConId(id, {
        tipo: 'tech_leap_vinculacion_inicio_proximo',
        mensaje: `Inicia ${cuandoTexto(dias)} la vinculación de ${vinculacion.candidatoNombre} con ${vinculacion.empresaNombre} (${formatearFecha(fechaInicio)})`,
        visibilidad: 'todos',
        creadoPor: 'sistema',
        accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
      }).catch((err) => console.error('Error creando notificación de inicio de vinculación próximo:', err));
    });

    const ETAPAS_OPORTUNIDAD_ACTIVAS = new Set(['Identificada', 'Requerimiento levantado', 'En gestión', 'Perfiles enviados', 'En entrevistas', 'En negociación']);
    oportunidadesTechLeap.forEach((op) => {
      if (!ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa)) return;
      const referencia = op.updatedAt ? new Date(op.updatedAt) : new Date(op.createdAt);
      const dias = diasEntre(referencia, hoy);
      if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;

      const id = `tl_op_sin_mov_${op.id}_${isoDate(referencia)}`;
      if (idsExistentes.has(id)) return;
      crearNotificacionConId(id, {
        tipo: 'tech_leap_proceso_sin_movimiento',
        mensaje: `La oportunidad "${op.nombre}" (${op.empresaNombre}) lleva ${dias} días sin movimiento en "${op.etapa}"`,
        visibilidad: 'todos',
        creadoPor: 'sistema',
        accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/oportunidades' },
      }).catch((err) => console.error('Error creando notificación de oportunidad sin movimiento:', err));
    });

    const ESTADOS_VACANTE_ACTIVOS = new Set(['Abierta', 'En búsqueda de perfiles', 'Perfiles presentados', 'En evaluación por la empresa']);
    vacantesTechLeap.forEach((vac) => {
      if (!ESTADOS_VACANTE_ACTIVOS.has(vac.estado)) return;
      const referencia = vac.updatedAt ? new Date(vac.updatedAt) : new Date(vac.createdAt);
      const dias = diasEntre(referencia, hoy);
      if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;

      const id = `tl_vac_sin_mov_${vac.id}_${isoDate(referencia)}`;
      if (idsExistentes.has(id)) return;
      crearNotificacionConId(id, {
        tipo: 'tech_leap_proceso_sin_movimiento',
        mensaje: `La vacante "${vac.titulo}" (${vac.empresaNombre}) lleva ${dias} días sin movimiento en "${vac.estado}"`,
        visibilidad: 'todos',
        creadoPor: 'sistema',
        accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
      }).catch((err) => console.error('Error creando notificación de vacante sin movimiento:', err));
    });
  }, [canSeeTechLeap, cargadas, raw, tareasTechLeap, vinculacionesTechLeap, oportunidadesTechLeap, vacantesTechLeap]);

  // Entrevistas/pruebas de hoy o mañana y documentos pendientes (En revisión, pendiente de
  // firma, vinculaciones esperando documentos). La lógica vive en alertasTechLeapData.ts y la
  // espeja functions/index.js con los mismos ids, así que ninguno de los dos duplica.
  useEffect(() => {
    if (!canSeeTechLeap || !cargadas) return;

    const idsExistentes = new Set(raw.map((n) => n.id));
    const hoy = new Date();
    const aprobadores = allowedUsers
      .filter((u) => u.roles.includes('tech-leap') && u.funcionTechLeap)
      .map((u) => ({ email: u.email, funcionTechLeap: u.funcionTechLeap }));

    [
      ...alertasEntrevistasTechLeap(postulacionesTechLeap, vacantesTechLeap, hoy),
      ...alertasDocumentosTechLeap(documentosPendientesTechLeap, vinculacionesTechLeap, aprobadores, hoy),
    ].forEach(({ id, ...alerta }) => {
      if (idsExistentes.has(id)) return;
      crearNotificacionSiNoExiste(id, { ...alerta, creadoPor: 'sistema' })
        .catch((err) => console.error('Error creando alerta de Tech Leap:', err));
    });
  }, [canSeeTechLeap, cargadas, raw, allowedUsers, postulacionesTechLeap, vacantesTechLeap, documentosPendientesTechLeap, vinculacionesTechLeap]);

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
