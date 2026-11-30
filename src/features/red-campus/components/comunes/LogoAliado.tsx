import { cn } from '@/lib/utils';
import { iniciales } from './formatoRedCampus';

interface LogoAliadoProps {
  nombre: string;
  className?: string;
}

/** Un aliado aún no tiene logo: sus iniciales en un recuadro dan algo a qué mirar y distinguen las filas de un vistazo. */
export function LogoAliado({ nombre, className }: LogoAliadoProps) {
  return (
    <span aria-hidden="true" className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-xs font-semibold text-muted-foreground', className)}>
      {iniciales(nombre)}
    </span>
  );
}
