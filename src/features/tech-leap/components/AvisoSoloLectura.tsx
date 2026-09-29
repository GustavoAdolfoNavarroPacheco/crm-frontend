import { Lock } from 'lucide-react';

/** Franja que explica por qué una pantalla está en solo lectura para la función de la persona. */
export function AvisoSoloLectura({ texto }: { texto: string }) {
  return (
    <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {texto}
    </p>
  );
}
