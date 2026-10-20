import { useId, useState } from 'react';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CampoFlotanteOrbitProps {
  valor: string;
  onCambio: (valor: string) => void;
  etiqueta: string;
  icono: LucideIcon;
  /** Contraseña: el texto va oculto y un ojo permite verlo. */
  secreto?: boolean;
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  autoComplete?: string;
  maxLength?: number;
  /** Se llama al tocar el campo (por ejemplo, para mostrar la ayuda que le corresponde). */
  onEnfocar?: () => void;
}

/**
 * Campo de WhatsApp Login: ícono a la izquierda y etiqueta que sube al enfocar o al escribir. Al enfocar, el borde y la etiqueta toman el azul
 * de la página. Con `secreto` el texto va oculto y un ojo lo muestra u oculta.
 */
export function CampoFlotanteOrbit({
  valor, onCambio, etiqueta, icono: Icono, secreto = false, error = null, disabled = false, autoFocus = false, autoComplete, maxLength, onEnfocar,
}: CampoFlotanteOrbitProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [enfocado, setEnfocado] = useState(false);
  const arriba = enfocado || valor.length > 0;

  return (
    <div className="space-y-1.5">
      <div
        className={cn(
          'relative flex h-14 items-center gap-3 rounded-xl border bg-card px-3.5 shadow-xs transition-[border-color,box-shadow] duration-200 motion-reduce:transition-none',
          error ? 'border-destructive' : enfocado ? 'border-primary ring-2 ring-primary/25' : 'border-foreground/20',
          disabled && 'opacity-60',
        )}
      >
        <Icono className={cn('h-4.5 w-4.5 shrink-0 transition-colors', enfocado ? 'text-primary' : 'text-muted-foreground')} aria-hidden={true} />
        <div className="relative h-full min-w-0 flex-1">
          <label
            htmlFor={id}
            className={cn(
              'pointer-events-none absolute left-0 origin-left transition-all duration-200 motion-reduce:transition-none',
              arriba ? 'top-2 text-xs font-medium' : 'top-1/2 -translate-y-1/2 text-sm',
              enfocado ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            {etiqueta}
          </label>
          <input
            id={id}
            type={secreto && !visible ? 'password' : 'text'}
            value={valor}
            onChange={(e) => onCambio(e.target.value)}
            onFocus={() => { setEnfocado(true); onEnfocar?.(); }}
            onBlur={() => setEnfocado(false)}
            disabled={disabled}
            autoFocus={autoFocus}
            autoComplete={autoComplete}
            maxLength={maxLength}
            spellCheck={false}
            autoCapitalize="none"
            aria-invalid={error !== null}
            aria-describedby={error ? `${id}-error` : undefined}
            className="absolute inset-x-0 bottom-2 w-full bg-transparent text-sm text-foreground outline-hidden"
          />
        </div>
        {secreto && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            disabled={disabled}
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={visible}
            className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            {visible ? <EyeOff className="h-4.5 w-4.5" aria-hidden="true" /> : <Eye className="h-4.5 w-4.5" aria-hidden="true" />}
          </button>
        )}
      </div>
      {error && <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}
