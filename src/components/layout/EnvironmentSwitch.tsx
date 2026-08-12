import { MapPin, Globe } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EnvironmentSwitchProps {
  value: 'local' | 'international';
  onChange: (value: 'local' | 'international') => void;
}

// Switch de dos posiciones con un indicador que se desliza suavemente entre
// "Local" e "Internacional" (transform + transición CSS), en vez de que el
// resaltado simplemente aparezca/desaparezca en el botón activo.
export function EnvironmentSwitch({ value, onChange }: EnvironmentSwitchProps) {
  const isIntl = value === 'international';

  return (
    <div
      role="radiogroup"
      aria-label="Entorno"
      className="relative flex items-center bg-muted border border-border rounded-lg p-1 h-8 w-[168px] shrink-0"
    >
      <div
        className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-md bg-foreground shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
        style={{ transform: isIntl ? 'translateX(calc(100% + 4px))' : 'translateX(0)' }}
      />
      <button
        type="button"
        role="radio"
        aria-checked={!isIntl}
        onClick={() => onChange('local')}
        className={cn(
          'relative z-10 flex-1 h-full flex items-center justify-center gap-1 text-[10px] font-bold uppercase rounded-md transition-colors duration-300',
          !isIntl ? 'text-background' : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <MapPin className="h-3 w-3" />
        Local
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={isIntl}
        onClick={() => onChange('international')}
        className={cn(
          'relative z-10 flex-1 h-full flex items-center justify-center gap-1 text-[10px] font-bold uppercase rounded-md transition-colors duration-300',
          isIntl ? 'text-background' : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Globe className="h-3 w-3" />
        Intl
      </button>
    </div>
  );
}
