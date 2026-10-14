import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CLASE_CAMPO_ORBIT } from './estilosOrbit';

interface CampoCelularOrbitProps {
  valor: string;
  onCambio: (valor: string) => void;
  /** Motivo por el que el número no sirve (formato o servidor); se muestra bajo el campo. */
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Una línea corta de ayuda bajo el campo. Se apaga donde ya hay texto explicativo cerca. */
  conAyuda?: boolean;
}

/** Campo del número de WhatsApp (etiqueta, entrada, ayuda corta y error). Lo comparten el registro y el panel de ajustes. */
export function CampoCelularOrbit({ valor, onCambio, error = null, disabled = false, autoFocus = false, conAyuda = true }: CampoCelularOrbitProps) {
  const id = useId();
  const describedby = [conAyuda ? `${id}-ayuda` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${id}-celular`} className="text-xs font-medium text-foreground">Número de WhatsApp</Label>
      <Input
        id={`${id}-celular`}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        placeholder="300 123 4567"
        maxLength={24}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-invalid={error !== null}
        aria-describedby={describedby}
        className={`tabular-nums ${CLASE_CAMPO_ORBIT}`}
      />
      {conAyuda && <p id={`${id}-ayuda`} className="text-xs text-muted-foreground">Colombia: 10 dígitos. Otro país: con indicativo.</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}
