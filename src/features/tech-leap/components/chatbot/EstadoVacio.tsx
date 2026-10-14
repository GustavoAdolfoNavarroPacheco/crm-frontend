import { CalendarClock, ListChecks, Sparkles, TrendingUp, UserSearch, type LucideIcon } from 'lucide-react';
import { PREGUNTAS_SUGERIDAS_CHATBOT_TECH_LEAP } from '../../data/chatbotTechLeapData';

/** Ícono de cada pregunta sugerida, en el mismo orden que PREGUNTAS_SUGERIDAS_CHATBOT_TECH_LEAP. */
const ICONOS_SUGERENCIAS: LucideIcon[] = [TrendingUp, UserSearch, CalendarClock, ListChecks];

export function EstadoVacio({ nombreAgente, onElegir }: { nombreAgente: string; onElegir: (pregunta: string) => void }) {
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
          <h3 className="text-lg font-semibold text-foreground">¿Qué quieres saber de Tech Leap?</h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            Soy {nombreAgente}: consulto tus empresas, oportunidades, vacantes, candidatos y tareas. Si algo no está registrado, te lo digo — no invento datos.
          </p>
        </div>
      </div>

      <div className="grid w-full gap-3 sm:grid-cols-2">
        {PREGUNTAS_SUGERIDAS_CHATBOT_TECH_LEAP.map((pregunta, i) => {
          const Icono = ICONOS_SUGERENCIAS[i % ICONOS_SUGERENCIAS.length];
          return (
            <button
              key={pregunta}
              type="button"
              onClick={() => onElegir(pregunta)}
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40 active:translate-y-0 animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards motion-reduce:animate-none motion-reduce:transition-none"
              style={{ animationDelay: `${150 + i * 70}ms` }}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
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
