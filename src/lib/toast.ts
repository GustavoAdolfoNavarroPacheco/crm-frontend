import { useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import type { TipoNotificacion } from '@/types/notificacion';

/**
 * Sistema ÚNICO de avisos de la aplicación. Antes convivían tres: los toasts de sonner (abajo),
 * los de Radix `use-toast` (abajo) y los avisos en vivo de notificaciones (arriba). Ahora todo
 * pasa por aquí y se pinta en un solo lugar (`ToastViewport`):
 *
 *  - Retroalimentación de una acción: `toast.success/error/warning/info/loading(...)`.
 *  - Notificación persistente recién llegada: `toast.notificacion(...)` (la crea NotificationProvider).
 *  - Todo lo que se muestra queda además en un historial de la sesión (pestaña «Actividad» del
 *    centro de notificaciones), para poder releer un aviso que desapareció.
 *
 * Es un store a nivel de módulo (no un contexto) porque hay avisos que se disparan desde fuera de
 * React (stores, servicios) y desde páginas públicas que no están dentro de ningún provider.
 */

export type NivelToast = 'exito' | 'error' | 'advertencia' | 'info' | 'cargando' | 'notificacion';

export interface AccionToast {
  label: string;
  onClick: () => void;
  /** false para que la acción NO cierre el aviso (p. ej. reintentar sin perder el mensaje). */
  cierra?: boolean;
}

export interface OpcionesToast {
  /** Mismo id = actualiza el aviso existente en vez de apilar otro (p. ej. «sin conexión»). */
  id?: string;
  /** Texto o contenido (p. ej. una lista de conflictos). */
  description?: ReactNode;
  /** Milisegundos; `Infinity` lo deja fijo hasta que se cierre o se reemplace. */
  duration?: number;
  action?: AccionToast;
  cancel?: AccionToast;
  onDismiss?: () => void;
  icono?: ComponentType<{ className?: string }>;
}

export interface ToastData {
  id: string;
  nivel: NivelToast;
  titulo: string;
  descripcion?: ReactNode;
  duracion: number;
  acciones: AccionToast[];
  icono?: ComponentType<{ className?: string }>;
  /** Solo para avisos de una notificación persistente: define icono y color. */
  tipoNotificacion?: TipoNotificacion;
  /** Veces que se repitió el mismo aviso seguido (se muestra como «×3»). */
  repeticiones: number;
  /** Cambia cada vez que el aviso se renueva: reinicia la cuenta regresiva. */
  version: number;
  estado: 'visible' | 'saliendo';
  onDismiss?: () => void;
}

export interface RegistroActividad {
  id: string;
  nivel: NivelToast;
  titulo: string;
  descripcion?: ReactNode;
  tipoNotificacion?: TipoNotificacion;
  repeticiones: number;
  ts: number;
}

const DURACION_POR_NIVEL: Record<NivelToast, number> = {
  exito: 4000,
  info: 5000,
  advertencia: 7000,
  error: 8000,
  cargando: Infinity,
  notificacion: 9000,
};
/** Un aviso con botones necesita más tiempo para que dé tiempo a decidir. */
const DURACION_MINIMA_CON_ACCION = 9000;
export const MAX_TOASTS_VISIBLES = 4;
const MAX_HISTORIAL = 60;

type Listener = () => void;
const listeners = new Set<Listener>();
let toasts: ToastData[] = [];
let historial: RegistroActividad[] = [];
let contador = 0;

function emitir() {
  listeners.forEach((l) => l());
}

function suscribir(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function registrar(t: ToastData, esRepeticion: boolean) {
  if (esRepeticion) {
    historial = historial.map((h) => (h.id === t.id ? { ...h, repeticiones: t.repeticiones, ts: Date.now() } : h));
    return;
  }
  const nuevo: RegistroActividad = {
    id: t.id,
    nivel: t.nivel,
    titulo: t.titulo,
    descripcion: t.descripcion,
    tipoNotificacion: t.tipoNotificacion,
    repeticiones: t.repeticiones,
    ts: Date.now(),
  };
  historial = [nuevo, ...historial.filter((h) => h.id !== t.id)].slice(0, MAX_HISTORIAL);
}

interface EntradaCrear {
  nivel: NivelToast;
  titulo: string;
  opciones?: OpcionesToast;
  tipoNotificacion?: TipoNotificacion;
  acciones?: AccionToast[];
}

function crear({ nivel, titulo, opciones = {}, tipoNotificacion, acciones }: EntradaCrear): string {
  const listaAcciones = acciones ?? [opciones.action, opciones.cancel].filter((a): a is AccionToast => !!a);
  const base = opciones.duration ?? DURACION_POR_NIVEL[nivel];
  const duracion = listaAcciones.length > 0 && Number.isFinite(base) ? Math.max(base, DURACION_MINIMA_CON_ACCION) : base;

  // Mismo id: se renueva en sitio (y reinicia la cuenta regresiva).
  const porId = opciones.id ? toasts.find((t) => t.id === opciones.id) : undefined;
  // Mismo mensaje seguido: no se apila, suma una repetición. Evita 5 avisos iguales al fallar un lote.
  const igual = porId ?? toasts.find(
    (t) => t.estado === 'visible' && t.nivel === nivel && t.titulo === titulo && t.descripcion === opciones.description && !t.tipoNotificacion,
  );

  if (igual) {
    const actualizado: ToastData = {
      ...igual,
      nivel,
      titulo,
      descripcion: opciones.description,
      duracion,
      acciones: listaAcciones,
      icono: opciones.icono ?? igual.icono,
      tipoNotificacion,
      repeticiones: porId ? 1 : igual.repeticiones + 1,
      version: igual.version + 1,
      estado: 'visible',
      onDismiss: opciones.onDismiss,
    };
    toasts = toasts.map((t) => (t.id === igual.id ? actualizado : t));
    if (porId) registrar(actualizado, false);
    else registrar(actualizado, true);
    emitir();
    return igual.id;
  }

  const id = opciones.id ?? `toast_${++contador}`;
  const nuevo: ToastData = {
    id,
    nivel,
    titulo,
    descripcion: opciones.description,
    duracion,
    acciones: listaAcciones,
    icono: opciones.icono,
    tipoNotificacion,
    repeticiones: 1,
    version: 0,
    estado: 'visible',
    onDismiss: opciones.onDismiss,
  };
  toasts = [nuevo, ...toasts];
  registrar(nuevo, false);
  emitir();
  return id;
}

/** Inicia la salida animada de un aviso (o de todos). El visor lo retira al terminar la animación. */
function cerrar(id?: string) {
  const objetivo = (t: ToastData) => (id === undefined || t.id === id) && t.estado === 'visible';
  const aCerrar = toasts.filter(objetivo);
  if (aCerrar.length === 0) return;
  toasts = toasts.map((t) => (objetivo(t) ? { ...t, estado: 'saliendo' } : t));
  emitir();
  aCerrar.forEach((t) => t.onDismiss?.());
}

/** Quita definitivamente un aviso ya animado. Uso interno del visor. */
export function retirarToast(id: string) {
  if (!toasts.some((t) => t.id === id)) return;
  toasts = toasts.filter((t) => t.id !== id);
  emitir();
}

export function limpiarActividad() {
  if (historial.length === 0) return;
  historial = [];
  emitir();
}

type ToastFn = (titulo: string, opciones?: OpcionesToast) => string;

function fabrica(nivel: NivelToast): ToastFn {
  return (titulo, opciones) => crear({ nivel, titulo, opciones });
}

/** API pública. Misma forma que la de sonner (`toast.success(msg, { description })`), para que
 * migrar una pantalla sea cambiar el import. */
export const toast = Object.assign(fabrica('info'), {
  success: fabrica('exito'),
  error: fabrica('error'),
  warning: fabrica('advertencia'),
  info: fabrica('info'),
  loading: fabrica('cargando'),
  dismiss: (id?: string) => cerrar(id),
  /** Aviso en vivo de una notificación persistente (la crea NotificationProvider). */
  notificacion: (tipo: TipoNotificacion, mensaje: string, id: string, acciones: AccionToast[]) =>
    crear({ nivel: 'notificacion', titulo: mensaje, tipoNotificacion: tipo, opciones: { id: `notif_${id}` }, acciones }),
  /** Convierte un aviso «cargando» en su resultado, en el mismo lugar. */
  promise: async <T,>(
    promesa: Promise<T>,
    textos: { loading: string; success: string | ((v: T) => string); error: string | ((e: unknown) => string) },
  ): Promise<T> => {
    const id = crear({ nivel: 'cargando', titulo: textos.loading });
    try {
      const valor = await promesa;
      crear({ nivel: 'exito', titulo: typeof textos.success === 'function' ? textos.success(valor) : textos.success, opciones: { id } });
      return valor;
    } catch (err) {
      crear({ nivel: 'error', titulo: typeof textos.error === 'function' ? textos.error(err) : textos.error, opciones: { id } });
      throw err;
    }
  },
});

export function useToasts(): ToastData[] {
  return useSyncExternalStore(suscribir, () => toasts, () => toasts);
}

export function useActividadToasts(): RegistroActividad[] {
  return useSyncExternalStore(suscribir, () => historial, () => historial);
}

/** Solo para pruebas: deja el store vacío. */
export function reiniciarToastsParaPruebas() {
  toasts = [];
  historial = [];
  contador = 0;
  emitir();
}

export function obtenerToastsParaPruebas() {
  return { toasts, historial };
}
