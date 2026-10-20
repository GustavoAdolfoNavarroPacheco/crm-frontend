import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

/** Ícono de información: al pasar el cursor (o enfocarlo con el teclado) muestra una explicación breve. */
export function PistaInfoOrbit({ etiqueta, titulo, lineas }: { etiqueta: string; titulo: string; lineas: string[] }) {
  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={etiqueta}
            className="inline-flex shrink-0 rounded-full text-muted-foreground transition-colors hover:text-primary focus-visible:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <Info className="h-4 w-4" aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="end" collisionPadding={16} className="w-64 space-y-2 p-3.5 text-left">
          <p className="text-sm font-semibold text-foreground">{titulo}</p>
          {lineas.map((l) => <p key={l} className="text-xs leading-relaxed text-muted-foreground">{l}</p>)}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** «¿Olvidaste tus credenciales?» sin más texto: lo que hay que hacer aparece al pasar el cursor. */
export function OlvideCredencialesOrbit() {
  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="w-fit text-xs text-muted-foreground underline decoration-dotted underline-offset-4 transition-colors hover:text-primary focus-visible:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            ¿Olvidaste tus credenciales?
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" align="start" collisionPadding={16} className="w-60 p-3.5 text-left text-xs leading-relaxed">
          Pídele a un DEV, CEO o Coordinador de Operaciones que las restablezca. Después podrás registrar unas nuevas.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
