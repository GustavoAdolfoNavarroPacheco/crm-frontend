import { useSyncExternalStore } from 'react';

/**
 * Estado del centro de notificaciones (panel lateral derecho) y de la preferencia de avisos
 * emergentes. Vive fuera de React para que la campana, el panel, el visor de avisos y el
 * NotificationProvider lo compartan sin depender de un mismo árbol de contextos.
 */

export type VistaCentro = 'notificaciones' | 'actividad';

const CLAVE_AVISOS = 'notificaciones.avisosEmergentes';

type Listener = () => void;
const listeners = new Set<Listener>();
let estado = { abierto: false, vista: 'notificaciones' as VistaCentro, avisos: leerPreferencia() };

function leerPreferencia(): boolean {
  try {
    return localStorage.getItem(CLAVE_AVISOS) !== 'off';
  } catch {
    return true;
  }
}

function cambiar(parcial: Partial<typeof estado>) {
  estado = { ...estado, ...parcial };
  listeners.forEach((l) => l());
}

const suscribir = (l: Listener) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const centroNotificaciones = {
  abrir: (vista?: VistaCentro) => cambiar({ abierto: true, ...(vista ? { vista } : {}) }),
  cerrar: () => cambiar({ abierto: false }),
  alternar: () => cambiar({ abierto: !estado.abierto }),
  cambiarVista: (vista: VistaCentro) => cambiar({ vista }),
  estaAbierto: () => estado.abierto,
  /** Si el usuario silenció los avisos emergentes de notificaciones nuevas (siguen llegando al centro). */
  avisosActivos: () => estado.avisos,
  fijarAvisos: (activos: boolean) => {
    try {
      localStorage.setItem(CLAVE_AVISOS, activos ? 'on' : 'off');
    } catch {
      /* sin almacenamiento: la preferencia dura solo la sesión */
    }
    cambiar({ avisos: activos });
  },
};

export function useCentroNotificaciones() {
  return useSyncExternalStore(suscribir, () => estado, () => estado);
}
