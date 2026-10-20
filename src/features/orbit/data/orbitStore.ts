// Store de Orbit — el número de WhatsApp y las preferencias de la persona, en vivo.
//
// Solo LEE de Firestore (su propio documento de allowed_users y sus preferencias, que las reglas dejan leer solo a su dueña). Escribir se hace
// siempre por Cloud Function: el número lo registra orbitRegistrarCelular con el correo del token (nadie puede poner el de otra persona) y las
// preferencias las guarda orbitGuardarPreferencias, que limpia el texto antes de que llegue a un prompt.
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '@/firebase';
import { tieneCelularRegistrado, soloDigitos } from './celular';
import { ID_PREFERENCIAS_ORBIT, PREFERENCIAS_ORBIT_VACIAS, TONOS_ORBIT, type PerfilOrbit, type PreferenciasOrbit } from './orbitData';

const COLECCION_PREFERENCIAS = 'chatbot_preferencias';

const textoDe = (valor: unknown): string => (typeof valor === 'string' ? valor : '');

function preferenciasDe(datos: Record<string, unknown> | undefined): PreferenciasOrbit {
  if (!datos) return PREFERENCIAS_ORBIT_VACIAS;
  const tono = textoDe(datos.tono);
  return {
    apodo: textoDe(datos.apodo),
    nombreAgente: textoDe(datos.nombreAgente),
    tono: TONOS_ORBIT.some((t) => t.id === tono) ? (tono as PreferenciasOrbit['tono']) : '',
  };
}

/** Datos de Orbit de la persona autenticada: su nombre, su número y sus preferencias. `cargando` es true hasta que llegan las lecturas (o fallan). */
export function usePerfilOrbit(email: string | undefined): PerfilOrbit {
  const [nombre, setNombre] = useState<string | null>(null);
  const [celular, setCelular] = useState<string | null>(null);
  const [preferencias, setPreferencias] = useState<PreferenciasOrbit | null>(null);

  useEffect(() => {
    setNombre(null);
    setCelular(null);
    setPreferencias(null);
    if (!email) return undefined;
    const correo = email.toLowerCase();
    // El nombre está en allowed_users y el celular en allowed_users_privado: ambos son de la propia persona (firestore.rules).
    const cancelarCuenta = onSnapshot(
      doc(db, 'allowed_users', correo),
      (snap) => setNombre(textoDe(snap.data()?.nombre)),
      (error) => {
        console.error('No se pudo leer el perfil de Orbit', error);
        setNombre('');
      },
    );
    const cancelarPrivado = onSnapshot(
      doc(db, 'allowed_users_privado', correo),
      (snap) => setCelular(soloDigitos(textoDe(snap.data()?.celular))),
      (error) => {
        console.error('No se pudo leer el celular de Orbit', error);
        setCelular('');
      },
    );
    const cancelarPreferencias = onSnapshot(
      query(collection(db, COLECCION_PREFERENCIAS), where('usuarioEmail', '==', correo), where('area', '==', ID_PREFERENCIAS_ORBIT)),
      (snap) => setPreferencias(preferenciasDe(snap.docs[0]?.data())),
      (error) => {
        console.error('No se pudieron leer las preferencias de Orbit', error);
        setPreferencias(PREFERENCIAS_ORBIT_VACIAS);
      },
    );
    return () => {
      cancelarCuenta();
      cancelarPrivado();
      cancelarPreferencias();
    };
  }, [email]);

  return useMemo(() => ({
    cargando: Boolean(email) && (nombre === null || celular === null || preferencias === null),
    nombre: nombre ?? '',
    celular: celular ?? '',
    tieneCelular: tieneCelularRegistrado(celular ?? undefined),
    preferencias: preferencias ?? PREFERENCIAS_ORBIT_VACIAS,
  }), [email, nombre, celular, preferencias]);
}

/** Registra (o cambia) el número de WhatsApp de la persona autenticada. Devuelve los dígitos guardados. */
export async function registrarCelularOrbit(celular: string): Promise<string> {
  const llamar = httpsCallable<{ celular: string }, { celular: string }>(functions, 'orbitRegistrarCelular');
  const resultado = await llamar({ celular });
  return resultado.data.celular;
}

/** Guarda las preferencias de la persona autenticada. Lo que se deja vacío vuelve a su valor original. */
export async function guardarPreferenciasOrbit(preferencias: PreferenciasOrbit): Promise<PreferenciasOrbit> {
  const llamar = httpsCallable<{ area: string } & PreferenciasOrbit, { preferencias: PreferenciasOrbit }>(functions, 'orbitGuardarPreferencias');
  const resultado = await llamar({ area: ID_PREFERENCIAS_ORBIT, ...preferencias });
  return resultado.data.preferencias;
}
