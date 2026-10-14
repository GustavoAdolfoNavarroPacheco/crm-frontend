import { CalendarClock, ListChecks, Sparkles, TrendingUp, UserSearch, type LucideIcon } from 'lucide-react';

/** Ícono de cada pregunta sugerida, en el mismo orden que `sugeridas` (se repiten si hay más preguntas que íconos). */
const ICONOS_SUGERENCIAS: LucideIcon[] = [TrendingUp, UserSearch, CalendarClock, ListChecks];

interface EstadoVacioAreaProps {
  /** Cómo se llama el agente (el original, «Orbit <área>», o el que eligió la persona). */
  nombreAgente: string;
  nombreArea: string;
  /** Qué consulta el asistente, dicho en segunda persona («tus formaciones, sesiones y estudiantes»). */
  alcance: string;
  sugeridas: string[];
  onElegir: (pregunta: string) => void;
}

/** Pantalla inicial de la conversación de un área: dice qué puede consultar el asistente y ofrece preguntas de arranque. Misma
 * presentación que el estado vacío del ChatBot de Tech Leap, pero con el texto del área. */
export function EstadoVacioArea({ nombreAgente, nombreArea, alcance, sugeridas, onElegir }: EstadoVacioAreaProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-7 py-6 text-center">
      <div className="flex flex-col items-center gap-4 animate-in fade-in-0 zoom-in-95 duration-500 motion-reduce:animate-none">
        <span className="relative flex h-20 w-20 items-center justify-center">
          <span aria-hidden="true" className="absolute inset-0 animate-pulse rounded-full bg-primary/20 blur-2xl [animation-duration:3s] motion-reduce:animate-none" />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-linear-to-br from-primary to-primary/60 text-primary-foreground shadow-xl shadow-primary/30 rotate-3">
            <Sparkles className="h-8 w-8 -rotate-3" />
          </span>
        </span>
        <div>
          <h3 className="text-lg font-semibold text-foreground">¿Qué quieres saber de {nombreArea}?</h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            Soy {nombreAgente}: consulto {alcance}. Si algo no está registrado, te lo digo: no invento datos. Solo veo información de {nombreArea}.
          </p>
        </div>
      </div>

      <div className="grid w-full gap-3 sm:grid-cols-2">
        {sugeridas.map((pregunta, i) => {
          const Icono = ICONOS_SUGERENCIAS[i % ICONOS_SUGERENCIAS.length];
          return (
            <button
              key={pregunta}
              type="button"
              onClick={() => onElegir(pregunta)}
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40 animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards duration-500 motion-reduce:animate-none motion-reduce:transition-none"
              style={{ animationDelay: `${150 + i * 70}ms` }}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground motion-reduce:transition-none">
                <Icono className="h-4.5 w-4.5" />
              </span>
              <span className="text-sm font-medium leading-snug text-foreground">{pregunta}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
