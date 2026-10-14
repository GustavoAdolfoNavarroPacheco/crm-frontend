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
import { PREFERENCIAS_ORBIT_VACIAS, TONOS_ORBIT, type AreaOrbit, type PerfilOrbit, type PreferenciasOrbit } from './orbitData';

const COLECCION_PREFERENCIAS = 'chatbot_preferencias';

interface DatosPersona {
  nombre: string;
  celular: string;
}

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

/** Datos de Orbit de la persona autenticada en UN área. `cargando` es true hasta que llegan las dos lecturas (o fallan). */
export function usePerfilOrbit(area: AreaOrbit, email: string | undefined): PerfilOrbit {
  const [persona, setPersona] = useState<DatosPersona | null>(null);
  const [preferencias, setPreferencias] = useState<PreferenciasOrbit | null>(null);

  useEffect(() => {
    setPersona(null);
    setPreferencias(null);
    if (!email) return undefined;
    const correo = email.toLowerCase();
    const cancelarPersona = onSnapshot(
      doc(db, 'allowed_users', correo),
      (snap) => {
        const datos = snap.data() ?? {};
        setPersona({ nombre: textoDe(datos.nombre), celular: soloDigitos(textoDe(datos.celular)) });
      },
      (error) => {
        console.error('No se pudo leer el perfil de Orbit', error);
        setPersona({ nombre: '', celular: '' });
      },
    );
    const cancelarPreferencias = onSnapshot(
      query(collection(db, COLECCION_PREFERENCIAS), where('usuarioEmail', '==', correo), where('area', '==', area)),
      (snap) => setPreferencias(preferenciasDe(snap.docs[0]?.data())),
      (error) => {
        console.error('No se pudieron leer las preferencias de Orbit', error);
        setPreferencias(PREFERENCIAS_ORBIT_VACIAS);
      },
    );
    return () => {
      cancelarPersona();
      cancelarPreferencias();
    };
  }, [area, email]);

  return useMemo(() => ({
    cargando: Boolean(email) && (persona === null || preferencias === null),
    nombre: persona?.nombre ?? '',
    celular: persona?.celular ?? '',
    tieneCelular: tieneCelularRegistrado(persona?.celular),
    preferencias: preferencias ?? PREFERENCIAS_ORBIT_VACIAS,
  }), [email, persona, preferencias]);
}

/** Registra (o cambia) el número de WhatsApp de la persona autenticada. Devuelve los dígitos guardados. */
export async function registrarCelularOrbit(celular: string): Promise<string> {
  const llamar = httpsCallable<{ celular: string }, { celular: string }>(functions, 'orbitRegistrarCelular');
  const resultado = await llamar({ celular });
  return resultado.data.celular;
}

/** Guarda las preferencias de la persona autenticada en esa área. Lo que se deja vacío vuelve a su valor original. */
export async function guardarPreferenciasOrbit(area: AreaOrbit, preferencias: PreferenciasOrbit): Promise<PreferenciasOrbit> {
  const llamar = httpsCallable<{ area: AreaOrbit } & PreferenciasOrbit, { preferencias: PreferenciasOrbit }>(functions, 'orbitGuardarPreferencias');
  const resultado = await llamar({ area, ...preferencias });
  return resultado.data.preferencias;
}
