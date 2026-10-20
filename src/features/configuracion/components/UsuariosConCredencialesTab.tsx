import { useRef, useState } from 'react';
import { KeyRound, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { cn } from '@/lib/utils';
import { UsuariosTab } from './UsuariosTab';
import { WhatsAppLoginAdminTab } from './WhatsAppLoginAdminTab';

type Pestana = 'usuarios' | 'whatsapp-login';

const PESTANAS: { id: Pestana; etiqueta: string; icono: LucideIcon }[] = [
  { id: 'usuarios', etiqueta: 'Usuarios', icono: Users },
  { id: 'whatsapp-login', etiqueta: 'WhatsApp Login Credenciales', icono: KeyRound },
];

/**
 * «Usuarios» con su pestaña de WhatsApp Login Credenciales, que solo ven DEV, CEO y Coordinador de Operaciones (quienes gestionan usuarios).
 * Quien solo tiene la vista de lectura de Usuarios no ve el selector: sigue viendo lo de siempre.
 */
export function UsuariosConCredencialesTab() {
  const { canManageUsers } = useAuth();
  const [activa, setActiva] = useState<Pestana>('usuarios');
  const switchRef = useRef<HTMLDivElement>(null);
  const indicador = useHorizontalSlidingIndicator(switchRef, activa);

  if (!canManageUsers) return <UsuariosTab />;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div
        ref={switchRef}
        role="tablist"
        aria-label="Usuarios y credenciales"
        className="relative grid h-10 w-full shrink-0 grid-cols-2 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs"
      >
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
          style={{ left: indicador.style.left, width: indicador.style.width, opacity: indicador.style.opacity }}
        />
        {PESTANAS.map((p) => {
          const Icono = p.icono;
          const activo = p.id === activa;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={activo}
              ref={(el) => indicador.registerItem(p.id, el)}
              onClick={() => setActiva(p.id)}
              className={cn(
                'relative z-10 flex h-full min-w-0 items-center justify-center gap-1.5 rounded-md px-1 text-xs font-semibold transition-colors sm:px-3 sm:text-sm',
                activo ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icono className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
              <span className="truncate">{p.etiqueta}</span>
            </button>
          );
        })}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
        {activa === 'usuarios' ? <UsuariosTab /> : <WhatsAppLoginAdminTab />}
      </div>
    </div>
  );
}
