import { createContext, useContext, ReactNode, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAuth } from './AuthContext';
import { useData } from './DataContext';
import { hasFullAccess } from '@/lib/permissions';
import { Notificacion } from '@/types/notificacion';
import {
  subscribeToNotificaciones,
  crearNotificacionConId,
  crearNotificacionesSiNoExisten,
  marcarLeida as marcarLeidaService,
  marcarNoLeida as marcarNoLeidaService,
  marcarVariasLeidas,
  restaurarEntidad,
} from '@/services/notificationService';
import { useOportunidadesTechLeap } from '@/features/tech-leap/data/oportunidadesStore';
import { useVacantesTechLeap } from '@/features/tech-leap/data/vacantesStore';
import { useVinculacionesTechLeap } from '@/features/tech-leap/data/vinculacionesStore';
import { useTareasTechLeap } from '@/features/tech-leap/data/tareasTechLeapStore';
import { usePostulacionesTechLeap } from '@/features/tech-leap/data/postulacionesStore';
import { useDocumentosFormalizacionPendientes } from '@/features/tech-leap/data/documentosFormalizacionStore';
import { calcularAlertasTechLeap } from '@/features/tech-leap/data/alertasTechLeapData';
import { useFacturasTechLeap } from '@/features/tech-leap/data/facturasTechLeapStore';
import { usePermisosSensiblesTechLeap } from '@/features/tech-leap/hooks/usePermisosSensiblesTechLeap';
import { toast, type AccionToast } from '@/lib/toast';
import { centroNotificaciones } from '@/lib/centroNotificacionesStore';
import { rutaDeNotificacion } from '@/lib/notificacionEstilos';

const MS_POR_DIA = 24 * 60 * 60 * 1000;
const DIAS_ALERTA_REUNION = 3;
const DIAS_ALERTA_FACTURA = 5;
const PLAZO_PAGO_DIAS = 30;
/** Más de esto llegando de golpe (p. ej. el escaneo diario de alertas) se resume en UN aviso. */
const MAX_AVISOS_INDIVIDUALES = 2;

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
  marcarNoLeida: (id: string) => Promise<void>;
  marcarTodasLeidas: () => Promise<void>;
  deshacerEliminacion: (notificacion: Notificacion) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { currentUser, isAuthorized, roles } = useAuth();
  const { empresas, facturas, recaudos, allowedUsers } = useData();
  const [raw, setRaw] = useState<Notificacion[]>([]);
  const cargadasRef = useRef(false);
  // Ids de alertas que esta sesión ya intentó crear (o supo que existían): cada una se resuelve UNA vez, no en cada cambio de datos.
  const intentadasRef = useRef<Set<string>>(new Set());
  const [cargadas, setCargadas] = useState(false);
  const vistasRef = useRef<Set<string> | null>(null);
  const navigate = useNavigate();

  const userEmail = currentUser?.email?.toLowerCase();

  // Solo quien tiene el rol 'tech-leap' (o acceso total) puede leer las colecciones de Tech
  // Leap según firestore.rules — sin este chequeo, cualquier otro usuario abriría igual estos
  // listeners y Firestore le devolvería "permission-denied" en cada uno.
  const canSeeTechLeap = isAuthorized && (roles.includes('tech-leap') || hasFullAccess(roles));
  // Facturas y documentos de formalización solo se leen con su permiso (G-01): sin él, la colección se omite.
  const permisosSensiblesTechLeap = usePermisosSensiblesTechLeap();
  const oportunidadesTechLeap = useOportunidadesTechLeap(canSeeTechLeap);
  const vacantesTechLeap = useVacantesTechLeap(canSeeTechLeap);
  const vinculacionesTechLeap = useVinculacionesTechLeap(canSeeTechLeap);
  const tareasTechLeap = useTareasTechLeap(canSeeTechLeap);
  const postulacionesTechLeap = usePostulacionesTechLeap(canSeeTechLeap);
  const facturasTechLeap = useFacturasTechLeap(canSeeTechLeap && permisosSensiblesTechLeap.valoresVinculacion);
  const documentosPendientesTechLeap = useDocumentosFormalizacionPendientes(canSeeTechLeap && permisosSensiblesTechLeap.documentosFormalizacion);

  useEffect(() => {
    if (!isAuthorized) {
      setRaw([]);
      cargadasRef.current = false;
      intentadasRef.current.clear();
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
      if (idsExistentes.has(id) || intentadasRef.current.has(id)) return;
      intentadasRef.current.add(id);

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
        if (idsExistentes.has(id) || intentadasRef.current.has(id)) return;
        intentadasRef.current.add(id);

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

  // Alertas de Tech Leap (tareas, inicio y fin de vinculaciones, entrevistas, documentos, procesos
  // sin movimiento y facturas). La lógica es UNA sola, compartida con la Cloud Function programada
  // `alertasTechLeap` (src/features/tech-leap/reglas/alertas.ts): aquí da aviso inmediato mientras
  // alguien navega; la función corre cada mañana aunque nadie tenga el CRM abierto. Los ids son
  // determinísticos e idénticos en ambos lados, así que ninguno duplica. Se crean con
  // `crearNotificacionSiNoExiste` (comprobado en el servidor), que nunca reescribe una ya leída.
  useEffect(() => {
    if (!canSeeTechLeap || !cargadas) return;

    const idsExistentes = new Set(raw.map((n) => n.id));
    const usuarios = allowedUsers
      .filter((u) => u.roles.includes('tech-leap'))
      .map((u) => ({ email: u.email, funcionTechLeap: u.funcionTechLeap }));

    // Solo las alertas que esta sesión todavía no resolvió: `raw` trae únicamente las últimas notificaciones, así que una alerta vieja ya
    // creada no aparece ahí y, sin este registro, se reintentaría en cada cambio de datos.
    const pendientes = calcularAlertasTechLeap({
      tareas: tareasTechLeap,
      oportunidades: oportunidadesTechLeap,
      vacantes: vacantesTechLeap,
      postulaciones: postulacionesTechLeap,
      vinculaciones: vinculacionesTechLeap,
      facturas: facturasTechLeap,
      documentos: documentosPendientesTechLeap,
      usuarios,
    }, new Date()).filter(({ id }) => !idsExistentes.has(id) && !intentadasRef.current.has(id));
    if (pendientes.length === 0) return;
    pendientes.forEach(({ id }) => intentadasRef.current.add(id));
    crearNotificacionesSiNoExisten(pendientes.map(({ id, ...alerta }) => ({ id, data: { ...alerta, creadoPor: 'sistema' } })))
      .catch((err) => console.error('Error creando alertas de Tech Leap:', err));
  }, [canSeeTechLeap, cargadas, raw, allowedUsers, tareasTechLeap, postulacionesTechLeap, vacantesTechLeap, oportunidadesTechLeap, facturasTechLeap, documentosPendientesTechLeap, vinculacionesTechLeap]);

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

  const marcarNoLeida = useCallback(async (id: string) => {
    if (!userEmail) return;
    await marcarNoLeidaService(id, userEmail);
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

  // Avisa en vivo (con el sistema único de avisos) apenas llega una notificación nueva MIENTRAS la
  // página está abierta. Nunca reproduce el historial: espera a `cargadas` (primer snapshot real)
  // antes de marcar ids como «vistos» — si se marcaran con la lista aún vacía, toda la carga real
  // se vería como nueva. Con el centro abierto no se emite aviso: la novedad aparece resaltada en
  // la propia lista. Si el usuario silenció los avisos emergentes, llegan solo al centro. El centro
  // sigue siendo la fuente de verdad del historial y de lo leído.
  useEffect(() => {
    if (!userEmail || !cargadas) {
      vistasRef.current = null;
      return;
    }

    if (vistasRef.current === null) {
      vistasRef.current = new Set(notificaciones.map((n) => n.id));
      return;
    }

    const nuevas = notificaciones.filter((n) => !vistasRef.current!.has(n.id));
    if (nuevas.length === 0) return;
    nuevas.forEach((n) => vistasRef.current!.add(n.id));
    if (centroNotificaciones.estaAbierto() || !centroNotificaciones.avisosActivos()) return;

    if (nuevas.length > MAX_AVISOS_INDIVIDUALES) {
      toast.info(`${nuevas.length} notificaciones nuevas`, {
        id: 'notificaciones_resumen',
        description: nuevas[0].mensaje,
        icono: Bell,
        action: { label: 'Abrir centro', onClick: () => centroNotificaciones.abrir('notificaciones') },
      });
      return;
    }

    nuevas.forEach((n) => {
      const acciones: AccionToast[] = [];
      const ruta = rutaDeNotificacion(n);
      if (n.accion?.tipo === 'deshacer') {
        acciones.push({
          label: n.accion.label,
          onClick: () => {
            marcarLeida(n.id).catch((err) => console.warn('No se pudo marcar la notificación como leída:', err));
            deshacerEliminacion(n)
              .then(() => toast.success('Se restauró el registro'))
              .catch(() => toast.error('No se pudo deshacer', { description: 'Inténtalo de nuevo desde el centro de notificaciones.' }));
          },
        });
      } else if (ruta) {
        acciones.push({
          label: n.accion?.label || 'Ver',
          onClick: () => {
            marcarLeida(n.id).catch((err) => console.warn('No se pudo marcar la notificación como leída:', err));
            navigate(ruta);
          },
        });
      }
      toast.notificacion(n.tipo, n.mensaje, n.id, acciones);
    });
  }, [notificaciones, userEmail, cargadas, marcarLeida, deshacerEliminacion, navigate]);

  return (
    <NotificationContext.Provider
      value={{ notificaciones, noLeidasCount, marcarLeida, marcarNoLeida, marcarTodasLeidas, deshacerEliminacion }}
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
