// WhatsApp Login y Sesión Privada de Orbit. NADA de esto se decide aquí: las credenciales y las sesiones viven solo en el servidor (Cloud Functions
// con Admin SDK; firestore.rules cierra esas colecciones al navegador). Este store solo llama a las funciones y ordena los resultados.
import { useCallback, useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/firebase';

export type CanalSesion = 'web' | 'whatsapp';

export interface EstadoSesion {
  activa: boolean;
  /** Milisegundos (época) en que se cerraría por inactividad si no escribe; null si no hay sesión. */
  expiraEn: number | null;
}

export interface EstadoWhatsAppLogin {
  configurado: boolean;
  /** El usuario por defecto: el nombre que sale del correo. */
  usuarioSugerido: string;
  bloqueadoHasta: number | null;
  sesiones: Record<CanalSesion, EstadoSesion>;
}

export interface RegistroWhatsAppLogin {
  email: string;
  usuario: string;
  actualizadoEn: number | null;
  bloqueadoHasta: number | null;
}

/** Error de WhatsApp Login con su código (`credenciales`, `bloqueado`, `sin_configurar`, `invalido`) y el mensaje del servidor, ya listo para mostrar. */
export class ErrorWhatsAppLogin extends Error {
  codigo: string | null;

  constructor(mensaje: string, codigo: string | null) {
    super(mensaje);
    this.name = 'ErrorWhatsAppLogin';
    this.codigo = codigo;
  }
}

async function llamar<Entrada, Salida>(nombre: string, datos: Entrada): Promise<Salida> {
  try {
    const resultado = await httpsCallable<Entrada, Salida>(functions, nombre)(datos);
    return resultado.data;
  } catch (err) {
    const detalle = (err as { details?: { codigo?: string } } | null)?.details;
    const mensaje = err instanceof Error && err.message ? err.message : 'No se pudo completar la solicitud. Intenta de nuevo.';
    throw new ErrorWhatsAppLogin(mensaje, detalle?.codigo ?? null);
  }
}

export const obtenerEstadoWhatsAppLogin = () => llamar<Record<string, never>, EstadoWhatsAppLogin>('orbitWhatsAppLoginEstado', {});

export const verificarWhatsAppLogin = (usuario: string, contrasena: string) =>
  llamar<{ usuario: string; contrasena: string }, { ok: true }>('orbitWhatsAppLoginVerificar', { usuario, contrasena });

export const configurarWhatsAppLogin = (datos: { usuario: string; contrasena: string; actual?: { usuario: string; contrasena: string } }) =>
  llamar<typeof datos, { configurado: true }>('orbitWhatsAppLoginConfigurar', datos);

export const iniciarSesionPrivada = (canal: CanalSesion, usuario: string, contrasena: string) =>
  llamar<{ canal: CanalSesion; usuario: string; contrasena: string }, { activa: true; expiraEn: number }>('orbitIniciarSesionPrivada', { canal, usuario, contrasena });

export const cerrarSesionPrivada = (canal: CanalSesion) => llamar<{ canal: CanalSesion }, { activa: false }>('orbitCerrarSesionPrivada', { canal });

// Administración (DEV, CEO y Coordinador de Operaciones). Las contraseñas no se pueden ver: se guardan con hash y solo se restablecen.
export const listarWhatsAppLogin = () => llamar<Record<string, never>, { registros: RegistroWhatsAppLogin[] }>('orbitWhatsAppLoginListar', {});
export const restablecerWhatsAppLogin = (email: string) => llamar<{ email: string }, { ok: true }>('orbitWhatsAppLoginRestablecer', { email });
export const desbloquearWhatsAppLogin = (email: string) => llamar<{ email: string }, { ok: true }>('orbitWhatsAppLoginDesbloquear', { email });

const SESION_VACIA: EstadoSesion = { activa: false, expiraEn: null };
const REVISION_MS = 30_000;

/** Una sesión sigue abierta solo mientras no llegue su hora de cierre (el servidor la cierra aparte; esto evita mostrarla abierta de más). */
export const sesionVigente = (sesion: EstadoSesion, ahora: number): boolean => sesion.activa && sesion.expiraEn !== null && sesion.expiraEn > ahora;

/**
 * Estado de WhatsApp Login de la persona: si ya lo configuró y cómo van sus sesiones. Se actualiza solo cada 30 s y con `refrescar`;
 * `aplicarSesionWeb` toma la sesión que devolvió el servidor al enviar un mensaje (así el contador de 10 minutos se reinicia sin otra llamada).
 */
export function useWhatsAppLogin(habilitado = true) {
  const [estado, setEstado] = useState<EstadoWhatsAppLogin | null>(null);
  const [cargando, setCargando] = useState(habilitado);
  const [ahora, setAhora] = useState(() => Date.now());

  const refrescar = useCallback(async () => {
    try {
      setEstado(await obtenerEstadoWhatsAppLogin());
    } catch (err) {
      console.error('No se pudo leer el estado de WhatsApp Login', err);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (!habilitado) return undefined;
    void refrescar();
    const id = window.setInterval(() => { void refrescar(); }, REVISION_MS);
    return () => window.clearInterval(id);
  }, [habilitado, refrescar]);

  // El reloj corre cada 10 s para que la etiqueta de la sesión («cierra en 12 min») y su cierre se vean al día sin llamar al servidor.
  useEffect(() => {
    const id = window.setInterval(() => setAhora(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  const aplicarSesionWeb = useCallback((sesion: EstadoSesion) => {
    setAhora(Date.now());
    setEstado((previo) => (previo ? { ...previo, sesiones: { ...previo.sesiones, web: sesion } } : previo));
  }, []);

  const web = estado?.sesiones.web ?? SESION_VACIA;
  return { estado, cargando, refrescar, aplicarSesionWeb, ahora, sesionWebActiva: sesionVigente(web, ahora), expiraEnWeb: web.expiraEn };
}
