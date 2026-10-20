import { CalendarClock, ListChecks, Sparkles, TrendingUp, UserSearch, type LucideIcon } from 'lucide-react';
import { listaDeAreasOrbit, sugerenciasOrbit, type AreaConsultaOrbit } from '../../data/orbitData';

/** Ícono de cada pregunta sugerida, en el mismo orden que las sugerencias (se repiten si hay más preguntas que íconos). */
const ICONOS_SUGERENCIAS: LucideIcon[] = [TrendingUp, UserSearch, CalendarClock, ListChecks];

interface EstadoVacioOrbitProps {
  /** Cómo se llama el agente (el original, «Orbit», o el que eligió la persona). */
  nombreAgente: string;
  /** Las áreas que Orbit consulta para esta persona. */
  areas: AreaConsultaOrbit[];
  /** Cargo de quien supervisa todas las áreas (CEO, DEV, CO), o null. */
  cargo: string | null;
  onElegir: (pregunta: string) => void;
}

/** Texto que dice qué puede consultar Orbit: lo de su única área, o las áreas de quien tiene varias (con su cargo si supervisa todas). */
function descripcion(nombreAgente: string, areas: AreaConsultaOrbit[], cargo: string | null): string {
  const cierre = 'Si algo no está registrado, te lo digo — no invento datos.';
  if (areas.length === 1) return `Soy ${nombreAgente}: consulto ${areas[0].alcance} de ${areas[0].nombre}. ${cierre}`;
  if (cargo) return `Soy ${nombreAgente}. Te atiendo como ${cargo}: puedo darte información de las ${areas.length} áreas actuales (${listaDeAreasOrbit(areas)}). ${cierre}`;
  return `Soy ${nombreAgente}: puedo darte información de ${listaDeAreasOrbit(areas)}. ${cierre}`;
}

/** Pantalla inicial de la conversación: dice qué puede consultar Orbit y ofrece preguntas de arranque sobre las áreas de la persona. */
export function EstadoVacioOrbit({ nombreAgente, areas, cargo, onElegir }: EstadoVacioOrbitProps) {
  const sugeridas = sugerenciasOrbit(areas);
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
          <h3 className="text-lg font-semibold text-foreground">{areas.length === 1 ? `¿Qué quieres saber de ${areas[0].nombre}?` : '¿Qué quieres saber?'}</h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{descripcion(nombreAgente, areas, cargo)}</p>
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
