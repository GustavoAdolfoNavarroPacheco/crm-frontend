import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { REQUISITOS_CONTRASENA, fuerzaContrasena, requisitosContrasena, type NivelContrasena } from '../data/contrasena';

const COLORES: Record<NivelContrasena, { barra: string; texto: string }> = {
  vacia: { barra: 'bg-border', texto: 'text-muted-foreground' },
  debil: { barra: 'bg-rose-500', texto: 'text-rose-600 dark:text-rose-400' },
  aceptable: { barra: 'bg-amber-500', texto: 'text-amber-600 dark:text-amber-400' },
  fuerte: { barra: 'bg-emerald-500', texto: 'text-emerald-600 dark:text-emerald-400' },
};

/**
 * Seguridad de la contraseña mientras se escribe: tres barras que se llenan con una animación, el nivel (Débil, Aceptable o Fuerte) y los
 * cuatro requisitos con su palomita. Solo se acepta al llegar al máximo: las tres barras en verde, con todos los requisitos.
 */
export function FuerzaContrasenaOrbit({ contrasena }: { contrasena: string }) {
  const fuerza = fuerzaContrasena(contrasena);
  const cumplidos = requisitosContrasena(contrasena);
  const color = COLORES[fuerza.nivel];

  return (
    <div className="rounded-xl border border-border bg-muted/40 p-3.5">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
              <span
                className={cn('block h-full rounded-full transition-[width,background-color] duration-500 ease-out motion-reduce:transition-none', color.barra)}
                style={{ width: i < fuerza.barras ? '100%' : '0%' }}
              />
            </span>
          ))}
        </div>
        <span role="status" aria-live="polite" className={cn('shrink-0 text-xs font-semibold transition-colors', color.texto)}>{fuerza.etiqueta}</span>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5">
        {REQUISITOS_CONTRASENA.map((r) => {
          const cumple = cumplidos[r.id];
          return (
            <li key={r.id} className={cn('flex items-center gap-1.5 text-xs transition-colors', cumple ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')}>
              {cumple ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              <span>{r.texto}</span>
              <span className="sr-only">{cumple ? '(cumplido)' : '(pendiente)'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
