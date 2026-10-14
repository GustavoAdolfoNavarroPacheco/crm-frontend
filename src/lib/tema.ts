import { useEffect, useLayoutEffect, useReducer } from 'react';
import { useLocation } from 'react-router-dom';
import { withFadeTransition } from './viewTransition';

/** Lo que la persona elige en Perfil > Apariencia. `auto` sigue el tema del sistema o del navegador. */
export type Preferencia = 'light' | 'dark' | 'cobalto' | 'auto';

/** Apariencia base que se aplica de verdad. Todo el sistema de diseño (variante `dark:` de Tailwind, reglas `[data-theme='dark']`)
 * solo entiende claro u oscuro: Cobalto es "oscuro" con una paleta propia encima (`data-paleta`, ver `Apariencia`). */
export type Tema = 'light' | 'dark';

/** Paleta que redefine los colores de un tema base. Hoy solo existe Cobalto, sobre el tema oscuro. */
export type Paleta = 'cobalto';

export interface Apariencia {
  tema: Tema;
  paleta: Paleta | null;
}

/** El login tiene una apariencia fija y el resto de la web una preferencia elegible. */
export type ContextoTema = 'login' | 'web';

export const PREFERENCIAS: readonly Preferencia[] = ['light', 'dark', 'cobalto', 'auto'];

/** Preferencia de la web si la persona nunca la cambió. */
const PREDETERMINADO_WEB: Preferencia = 'light';

/** Apariencia FIJA del login (Cobalto): no se puede cambiar ni depende de lo que la persona haya elegido en la web. Misma regla que
 * el script de prevención de parpadeo de `index.html`. */
const APARIENCIA_LOGIN: Preferencia = 'cobalto';

/** Clave donde se guarda la elección de la web; solo se escribe cuando la persona cambia el tema a mano. La antigua clave 'theme' se
 * guardaba automáticamente al cargar, así que no distingue una elección real. El login no guarda nada. */
const CLAVE_WEB = 'tema-web';

const CONSULTA_SISTEMA_OSCURO = '(prefers-color-scheme: dark)';

/** El router también muestra el login en `/login/` y `/Login`: si no se reconocen aquí, la página sale con el tema de la web (claro por
 * defecto) y el login se ve blanco. Misma regla en el script de `index.html`. */
const RUTA_LOGIN = /^\/login\/?$/i;

export const contextoTema = (pathname: string): ContextoTema => (RUTA_LOGIN.test(pathname) ? 'login' : 'web');

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

const esPreferencia = (valor: string | null): valor is Preferencia => PREFERENCIAS.includes(valor as Preferencia);

/** Preferencia del contexto: la fija del login, o la que la persona eligió en la web (clara por defecto si nunca la cambió). */
export function preferenciaDe(contexto: ContextoTema): Preferencia {
  if (contexto === 'login') return APARIENCIA_LOGIN;
  const guardado = leer(CLAVE_WEB);
  return esPreferencia(guardado) ? guardado : PREDETERMINADO_WEB;
}

/** true si el sistema operativo o el navegador piden un tema oscuro. Sin `matchMedia` se asume claro. */
export function sistemaPrefiereOscuro(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(CONSULTA_SISTEMA_OSCURO).matches;
}

/** Qué apariencia corresponde a una preferencia. Misma regla que el script de prevención de parpadeo de `index.html`. */
export function resolverApariencia(preferencia: Preferencia, sistemaOscuro: boolean): Apariencia {
  if (preferencia === 'auto') return { tema: sistemaOscuro ? 'dark' : 'light', paleta: null };
  if (preferencia === 'cobalto') return { tema: 'dark', paleta: 'cobalto' };
  return { tema: preferencia, paleta: null };
}

/** Aplica la preferencia al documento: `data-theme` + clase `dark` (tema base) y `data-paleta` (solo si hay una). */
export function aplicarPreferencia(preferencia: Preferencia): Apariencia {
  const apariencia = resolverApariencia(preferencia, sistemaPrefiereOscuro());
  const root = document.documentElement;
  root.setAttribute('data-theme', apariencia.tema);
  root.classList.toggle('dark', apariencia.tema === 'dark');
  if (apariencia.paleta) root.setAttribute('data-paleta', apariencia.paleta);
  else root.removeAttribute('data-paleta');
  return apariencia;
}

/** Tema del contexto de la ruta actual. Lo aplica al cambiar de ruta (login ↔ web); `cambiarTema` guarda la elección de la web (en el
 * login no hace nada). `tema` es la apariencia base ya resuelta (con `auto`, la del sistema en este momento); `preferencia` es lo que
 * la persona eligió. */
export function useTema(): { tema: Tema; preferencia: Preferencia; cambiarTema: (preferencia: Preferencia) => void } {
  const contexto = contextoTema(useLocation().pathname);
  const [, refrescar] = useReducer((n: number) => n + 1, 0);
  const preferencia = preferenciaDe(contexto);

  // Sin dependencias a propósito: otro selector pudo cambiar el DOM desde el último render, así
  // que al volver a renderizar (p. ej. por cambio de ruta) siempre se reafirma el tema correcto.
  useLayoutEffect(() => {
    aplicarPreferencia(preferencia);
  });

  // En automático, si el sistema cambia mientras la app está abierta (p. ej. anochece), la apariencia lo sigue sin recargar.
  useEffect(() => {
    if (preferencia !== 'auto' || typeof window.matchMedia !== 'function') return undefined;
    const consulta = window.matchMedia(CONSULTA_SISTEMA_OSCURO);
    const alCambiar = () => {
      aplicarPreferencia('auto');
      refrescar();
    };
    consulta.addEventListener('change', alCambiar);
    return () => consulta.removeEventListener('change', alCambiar);
  }, [preferencia]);

  const cambiarTema = (nueva: Preferencia) => {
    // El login tiene apariencia fija: no hay nada que cambiar ni que guardar.
    if (contexto === 'login') return;
    // La mutación del DOM debe ser síncrona dentro de withFadeTransition (ver viewTransition.ts).
    withFadeTransition(() => {
      try {
        localStorage.setItem(CLAVE_WEB, nueva);
      } catch {
        // Sin almacenamiento el cambio solo dura hasta recargar.
      }
      aplicarPreferencia(nueva);
      refrescar();
    });
  };

  return { tema: resolverApariencia(preferencia, sistemaPrefiereOscuro()).tema, preferencia, cambiarTema };
}

/** Aplica el tema del contexto en cada cambio de ruta (p. ej. al pasar del login a la web),
 * aunque la página no tenga selector de tema. Va una sola vez dentro del router. */
export function SincronizarTema(): null {
  useTema();
  return null;
}
