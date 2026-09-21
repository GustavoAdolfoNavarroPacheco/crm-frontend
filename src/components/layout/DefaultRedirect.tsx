import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { hasFullAccess, type RoleSlug } from '@/lib/permissions';

// A dónde aterriza cada rol de área — su propia Guía en vez del apartado general (§ ronda de
// demos: es lo primero que debe ver quien entra al área, antes que cualquier otra pantalla).
// Ampliado de solo Hubux a las 3 áreas en cuanto arrancó la demo de Tech Leap/IA Academy.
const GUIA_POR_ROL: Partial<Record<RoleSlug, string>> = {
  hubux: '/hubux/guia',
  'tech-leap': '/tech-leap/guia',
  'ia-academy': '/ia-academy/guia',
};

/**
 * A dónde va "/" (la pantalla al abrir la web ya logeado) — por defecto Empresas, salvo para un
 * rol de área con Guía propia (ver GUIA_POR_ROL). `ProtectedRoute` ya esperó a que `loading`
 * termine antes de montar esto, así que `roles` viene resuelto — ver el onSnapshot de
 * allowed_users en AuthContext.tsx.
 */
export function DefaultRedirect() {
  const { roles } = useAuth();
  // Igual que el candado de Empresas/Clientes (ver ModuloEnDesarrollo): una cuenta de
  // desarrollo/QA con acceso total (DEV/CEO/Coordinador de Operaciones) sigue aterrizando en
  // Empresas como siempre, aunque también tenga asignado un rol de área — necesita ver el
  // apartado general por defecto, no la Guía de una sola área.
  const guia = hasFullAccess(roles) ? undefined : roles.map((r) => GUIA_POR_ROL[r]).find((url) => !!url);
  return <Navigate to={guia ?? '/empresas'} replace />;
}
