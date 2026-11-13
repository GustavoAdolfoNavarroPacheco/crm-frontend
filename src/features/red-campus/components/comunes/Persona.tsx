import { cn } from '@/lib/utils';
import { iniciales, nombreCorto } from './formatoRedCampus';

interface PersonaProps {
  nombre: string;
  /** Texto de ayuda al pasar el cursor (por defecto, el nombre completo). */
  titulo?: string;
  className?: string;
}

/** Una persona como iniciales + nombre corto: reconocible de un vistazo sin ocupar una línea de texto gris con el correo. */
export function Persona({ nombre, titulo, className }: PersonaProps) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5 text-sm text-foreground', className)} title={titulo ?? nombre}>
      <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
        {iniciales(nombre)}
      </span>
      <span className="truncate">{nombreCorto(nombre)}</span>
    </span>
  );
}
