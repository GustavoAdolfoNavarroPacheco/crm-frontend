import { Lock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { hasFullAccess, RoleSlug } from '@/lib/permissions';

interface ModuloEnDesarrolloProps {
  children: React.ReactNode;
  /** Reemplaza el mensaje por defecto — p. ej. para nombrar el apartado bloqueado. */
  mensaje?: string;
  /** El bloqueo SOLO se muestra a quien tenga alguno de estos roles — p. ej. `['hubux']` durante
   * la ronda de demos: Paola (rol hubux, sin acceso total) lo ve bloqueado, pero cualquier cuenta
   * de desarrollo/QA (DEV, CEO, Coordinador de Operaciones — ver hasFullAccess) lo sigue viendo
   * normal, sea cual sea su rol, porque esas cuentas necesitan ver todo para poder probar y
   * verificar. Si se omite, bloquea para cualquiera sin excepción (uso genérico). */
  soloParaRoles?: RoleSlug[];
}

/**
 * Envuelve una página que YA existe en producción pero que, por ahora, no debe verse ni usarse
 * para ciertos roles (p. ej. durante una demo a un área que no es la dueña de ese apartado). El
 * contenido real sigue montado tal cual —sin perder su estado ni afectar sus datos— solo queda
 * visualmente detrás de un blur, sin poder interactuar con él, con un candado y un mensaje
 * encima. Quitar el bloqueo más adelante es tan simple como dejar de envolver la página con este
 * componente (o quitarle `soloParaRoles`).
 */
export function ModuloEnDesarrollo({ children, mensaje, soloParaRoles }: ModuloEnDesarrolloProps) {
  const { roles } = useAuth();
  const debeBloquear = !soloParaRoles || (!hasFullAccess(roles) && soloParaRoles.some((r) => roles.includes(r)));

  if (!debeBloquear) return <>{children}</>;

  return (
    <div className="relative">
      <div aria-hidden="true" className="pointer-events-none select-none blur-md brightness-[0.55] saturate-50">
        {children}
      </div>
      {/* `fixed` (no `absolute inset-0`) a propósito: la página bloqueada de abajo puede ser
          bastante más alta que un solo viewport (p. ej. Empresas, con su tabla completa) —
          centrar el aviso dentro de TODO ese alto lo dejaba fuera de vista hasta hacer scroll.
          Fijo a la ventana, con el mismo recorte de TopNavbar/sidebar colapsado que ya usan los
          Sheet de Hubux (ver GestionarFacturacionHubuxSheet), se ve siempre sin importar el
          scroll ni el alto real del contenido de atrás. */}
      <div className="fixed z-20 flex items-center justify-center p-6" style={{ top: '4rem', left: '3.5rem', right: 0, bottom: 0 }}>
        <div className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-border bg-card px-8 py-7 text-center shadow-2xl">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <Lock className="h-7 w-7 text-primary" />
          </div>
          <p className="text-base font-bold text-foreground">Apartado bloqueado</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {mensaje || 'Este apartado se encuentra en fase de desarrollo y estará disponible próximamente.'}
          </p>
        </div>
      </div>
    </div>
  );
}
