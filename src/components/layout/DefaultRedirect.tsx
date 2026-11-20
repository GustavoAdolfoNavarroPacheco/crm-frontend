import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { destinoInicial } from '@/lib/rutaInicial';

/**
 * A dónde va "/" (la pantalla al abrir la web ya logeado). `ProtectedRoute` ya esperó a que
 * `loading` termine antes de montar esto, así que `roles` viene resuelto — ver el onSnapshot de
 * allowed_users en AuthContext.tsx. El destino está en `destinoInicial`.
 */
export function DefaultRedirect() {
  const { roles } = useAuth();
  return <Navigate to={destinoInicial(roles)} replace />;
}
