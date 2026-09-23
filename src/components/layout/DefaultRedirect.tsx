import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { guiaInicial } from '@/lib/rutaInicial';

/**
 * A dónde va "/" (la pantalla al abrir la web ya logeado) — por defecto Empresas, salvo para un
 * rol de área con Guía propia (ver guiaInicial). `ProtectedRoute` ya esperó a que `loading`
 * termine antes de montar esto, así que `roles` viene resuelto — ver el onSnapshot de
 * allowed_users en AuthContext.tsx.
 */
export function DefaultRedirect() {
  const { roles } = useAuth();
  return <Navigate to={guiaInicial(roles) ?? '/empresas'} replace />;
}
