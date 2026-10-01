import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/** Título de sección dentro de una pestaña de detalle (mismo estilo que SeccionFormulario). */
export function TituloSeccion({ icon: Icon, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      {children}
    </h3>
  );
}
