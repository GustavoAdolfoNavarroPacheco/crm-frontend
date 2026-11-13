import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

/** Quita las barras del final de una ruta (`/tech-leap/` → `/tech-leap`); la raíz `/` se queda como está. */
function rutaSinBarraFinal(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : pathname;
}

/**
 * Deja una sola forma de cada dirección. El hosting redirige `/tech-leap` a `/tech-leap/` (las áreas tienen su propia
 * `index.html` para la vista previa del enlace, ver `src/lib/vistaPrevia.ts`), y varias partes de la app comparan la ruta
 * exacta (`pathname === '/ia-academy'`). Con la barra final esas comparaciones fallarían; aquí se corrige antes de pintar
 * nada, conservando la consulta (`?…`) y el ancla (`#…`).
 */
export function SinBarraFinal({ children }: { children: ReactNode }) {
  const { pathname, search, hash } = useLocation();
  const limpia = rutaSinBarraFinal(pathname);
  if (limpia !== pathname) return <Navigate to={`${limpia}${search}${hash}`} replace />;
  return <>{children}</>;
}
