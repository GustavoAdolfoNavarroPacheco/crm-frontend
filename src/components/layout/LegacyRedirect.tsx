import { Navigate, useLocation, useParams } from 'react-router-dom';

interface LegacyRedirectProps {
  /** Ruta nueva, con los mismos placeholders `:param` que la ruta vieja que la usa. */
  to: string;
}

/** Redirige una URL previa al prefijo por área (p. ej. `/formaciones` -> `/ia-academy/formaciones`)
 * a su ruta nueva, preservando parámetros dinámicos y query string — evita romper marcadores
 * de navegador y notificaciones ya guardadas en Firestore con la ruta vieja (ver `accion.ruta`
 * en DataContext.tsx). */
export function LegacyRedirect({ to }: LegacyRedirectProps) {
  const params = useParams();
  const location = useLocation();
  const resolved = Object.entries(params).reduce(
    (path, [key, value]) => path.replace(`:${key}`, value ?? ''),
    to,
  );
  return <Navigate to={resolved + location.search} replace />;
}
