import { useLayoutEffect, useReducer } from 'react';
import { useLocation } from 'react-router-dom';
import { withFadeTransition } from './viewTransition';

export type Tema = 'light' | 'dark';

/** El login y el resto de la web tienen tema predeterminado y preferencia independientes. */
export type ContextoTema = 'login' | 'web';

const PREDETERMINADO: Record<ContextoTema, Tema> = { login: 'dark', web: 'light' };

/** Claves nuevas: solo se escriben cuando la persona cambia el tema a mano. La antigua clave
 * 'theme' se guardaba automáticamente al cargar, así que no distingue una elección real. */
const CLAVE: Record<ContextoTema, string> = { login: 'tema-login', web: 'tema-web' };

export const contextoTema = (pathname: string): ContextoTema => (pathname === '/login' ? 'login' : 'web');

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

/** Tema elegido por la persona en ese contexto, o el predeterminado si nunca lo cambió. */
export function temaDe(contexto: ContextoTema): Tema {
  const guardado = leer(CLAVE[contexto]);
  return guardado === 'light' || guardado === 'dark' ? guardado : PREDETERMINADO[contexto];
}

export function aplicarTema(tema: Tema): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', tema);
  root.classList.toggle('dark', tema === 'dark');
}

/** Tema del contexto de la ruta actual. Lo aplica al cambiar de ruta (login ↔ web) y
 * `cambiarTema` guarda la elección solo para ese contexto. */
export function useTema(): { tema: Tema; cambiarTema: (tema: Tema) => void } {
  const contexto = contextoTema(useLocation().pathname);
  const [, refrescar] = useReducer((n: number) => n + 1, 0);
  const tema = temaDe(contexto);

  // Sin dependencias a propósito: otro selector pudo cambiar el DOM desde el último render, así
  // que al volver a renderizar (p. ej. por cambio de ruta) siempre se reafirma el tema correcto.
  useLayoutEffect(() => {
    aplicarTema(tema);
  });

  const cambiarTema = (nuevo: Tema) => {
    // La mutación del DOM debe ser síncrona dentro de withFadeTransition (ver viewTransition.ts).
    withFadeTransition(() => {
      try {
        localStorage.setItem(CLAVE[contexto], nuevo);
      } catch {
        // Sin almacenamiento el cambio solo dura hasta recargar.
      }
      aplicarTema(nuevo);
      refrescar();
    });
  };

  return { tema, cambiarTema };
}

/** Aplica el tema del contexto en cada cambio de ruta (p. ej. al pasar del login a la web),
 * aunque la página no tenga selector de tema. Va una sola vez dentro del router. */
export function SincronizarTema(): null {
  useTema();
  return null;
}
