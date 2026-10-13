// Store respaldado por Firestore (colección 'tech_leap_facturas'). La suscripción por
// vinculacionId es filtrada con la SDK directa (no `subscribeToCollection`) — mismo patrón que
// `useActividadesEntidad`/`useDocumentosFormalizacion`.
import { collection, query, where, onSnapshot, getDocs } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '@/firebase';
import { addItem, updateItem, deleteItem, convertDoc } from '@/services/firebaseService';
import { crearNotificacion } from '@/services/notificationService';
import { FacturaTechLeap, EstadoFacturaTechLeap } from './facturasTechLeapData';
import { Vinculacion } from './vinculacionesData';
import { eliminarRecaudosPorFactura } from './recaudosTechLeapStore';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'tech_leap_facturas';

const SIN_FACTURAS: FacturaTechLeap[] = [];

/** Todas las Facturas del módulo — usado por Reportes para el panel "Pendientes por Función"
 * (§13.3 de la verificación de requerimientos): Financiera necesita ver el total pendiente en
 * cualquier estado que no sea "Pagado", no solo la de una Vinculación puntual.
 * `habilitada`: la colección solo la leen quienes ven valores de vinculación; con `false` no se suscribe. */
/** Igual que `useFacturasTechLeap`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useFacturasTechLeapConEstado(habilitada: boolean) {
  const { datos, cargando } = useColeccionFirestore<FacturaTechLeap>(COLLECTION, 'createdAt', habilitada);
  return { datos: habilitada ? datos : SIN_FACTURAS, cargando };
}

export function useFacturasTechLeap(habilitada: boolean): FacturaTechLeap[] {
  return useFacturasTechLeapConEstado(habilitada).datos;
}

/** Una Vinculación Staffing tiene, como mucho, una Factura — ver idempotencia más abajo. */
export function useFacturaPorVinculacion(vinculacionId: string | undefined, habilitada: boolean): FacturaTechLeap | null {
  const [factura, setFactura] = useState<FacturaTechLeap | null>(null);

  useEffect(() => {
    if (!vinculacionId || !habilitada) {
      setFactura(null);
      return;
    }
    const q = query(collection(db, COLLECTION), where('vinculacionId', '==', vinculacionId));
    return onSnapshot(q, (snapshot) => {
      setFactura(snapshot.empty ? null : convertDoc<FacturaTechLeap>(snapshot.docs[0]));
    });
  }, [vinculacionId, habilitada]);

  return factura;
}

/** Genera la Factura de una Vinculación Staffing con los datos ya capturados en ella (valor,
 * fecha de inicio, periodicidad) y notifica que hay una nueva facturación por gestionar (§10 de
 * la especificación). Se llama automáticamente cuando la Vinculación pasa a "Vinculado" (ver
 * `cambiarEstadoVinculacionTechLeap` en vinculacionesStore.ts), pero también puede dispararse a
 * mano desde el panel de facturación para vinculaciones que ya estaban en "Vinculado" antes de
 * que este módulo existiera. Es un no-op silencioso si la modalidad no es Staffing o si ya
 * existe una Factura para esta vinculación — así una vinculación que sale y vuelve a "Vinculado"
 * (regresión de estado, permitida por la especificación) no genera una segunda factura. */
export async function crearFacturaDesdeVinculacionTechLeap(vinculacion: Vinculacion, responsable: string): Promise<void> {
  if (vinculacion.modalidad !== 'Staffing') return;

  const existentes = await getDocs(query(collection(db, COLLECTION), where('vinculacionId', '==', vinculacion.id)));
  if (!existentes.empty) return;

  const now = new Date().toISOString();
  const nueva: Omit<FacturaTechLeap, 'id'> = {
    vinculacionId: vinculacion.id,
    empresaId: vinculacion.empresaId,
    empresaNombre: vinculacion.empresaNombre,
    candidatoNombre: vinculacion.candidatoNombre,
    vacanteTitulo: vinculacion.vacanteTitulo,
    clienteId: vinculacion.clienteId,
    valor: vinculacion.valorAcordado || 0,
    fechaInicio: vinculacion.fechaInicioFacturacion || now.slice(0, 10),
    periodicidad: vinculacion.periodicidadFacturacion || 'Mensual',
    estado: vinculacion.clienteId ? 'Pendiente de facturar' : 'Pendiente de habilitación',
    createdAt: now,
  };
  await addItem(COLLECTION, nueva);

  await crearNotificacion({
    tipo: 'tech_leap_factura_generada',
    mensaje: `Nueva facturación por gestionar: ${vinculacion.empresaNombre} — ${vinculacion.candidatoNombre} (${vinculacion.vacanteTitulo})`,
    visibilidad: 'todos',
    creadoPor: responsable,
    accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
  }).catch((err) => console.error('Error creando notificación de nueva factura Tech Leap:', err));
}

export async function actualizarFacturaTechLeap(id: string, updates: Partial<FacturaTechLeap>): Promise<void> {
  await updateItem(COLLECTION, id, { ...updates, updatedAt: new Date().toISOString() });
}

export async function cambiarEstadoFacturaTechLeap(id: string, estado: EstadoFacturaTechLeap): Promise<void> {
  await updateItem(COLLECTION, id, { estado, updatedAt: new Date().toISOString() });
}

/** Cascada al eliminar una Vinculación — borra su Factura y, con ella, los Recaudos asociados.
 * Una Vinculación Staffing tiene como mucho una Factura, pero se recorren todas por seguridad
 * (p. ej. si `crearFacturaDesdeVinculacionTechLeap` llegó a ejecutarse dos veces antes de esta
 * protección). */
export async function eliminarFacturaDeVinculacion(vinculacionId: string): Promise<void> {
  const snapshot = await getDocs(query(collection(db, COLLECTION), where('vinculacionId', '==', vinculacionId)));
  if (snapshot.empty) return;
  for (const facturaDoc of snapshot.docs) {
    await eliminarRecaudosPorFactura(facturaDoc.id);
    await deleteItem(COLLECTION, facturaDoc.id);
  }
}
