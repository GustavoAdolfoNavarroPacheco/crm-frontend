import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DURACION_INGRESO_MS, DURACION_INGRESO_REDUCIDA_MS, primerNombre } from '../data/ingresoExitosoData';

/** Lo que tarda en desvanecerse al salir (ms). */
const SALIDA_MS = 300;
/** La barra de progreso arranca cuando ya apareció el mensaje y termina justo cuando la pantalla empieza a salir. */
const INICIO_PROGRESO_MS = 600;

/** Chispas que salen del emblema. Posiciones fijas (nada aleatorio): la pantalla se ve igual en cada ingreso y en las pruebas. */
const CHISPAS = Array.from({ length: 14 }, (_, i) => {
  const angulo = (i / 14) * Math.PI * 2 + 0.2;
  const distancia = 82 + (i % 3) * 16;
  return {
    dx: Math.round(Math.cos(angulo) * distancia),
    dy: Math.round(Math.sin(angulo) * distancia),
    grande: i % 2 === 0,
    marca: i % 3 !== 0,
    retraso: 450 + (i % 5) * 40,
  };
});

function prefiereMenosMovimiento(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface IngresoExitosoProps {
  /** Nombre completo de la cuenta (`displayName`); se saluda solo con el primer nombre. */
  nombre?: string | null;
  /** Se llama UNA vez cuando la pantalla termina de salir (o enseguida si la persona pulsa «Entrar ahora»). No se llama si se desmonta antes. */
  onTerminar: () => void;
  /** Cuánto dura antes de empezar a salir (ms). Por defecto, el tiempo normal; con «reducir movimiento», el corto. */
  duracionMs?: number;
}

/**
 * Pantalla de ingreso exitoso: aparece cuando el servidor ya confirmó que la cuenta tiene acceso (no cuando solo se autenticó con Google o
 * Microsoft) y acompaña a la persona hasta el CRM. Un emblema con un visto que se dibuja, ondas, chispas, el saludo con su nombre y una
 * barra que avanza hasta que entra. «Entrar ahora» la salta.
 *
 * Con «reducir movimiento» en el sistema no hay trazos, ondas, chispas ni barra: el visto y el mensaje se ven ya terminados, durante menos tiempo.
 */
export function IngresoExitoso({ nombre, onTerminar, duracionMs }: IngresoExitosoProps) {
  const [reducido] = useState(prefiereMenosMovimiento);
  const duracion = duracionMs ?? (reducido ? DURACION_INGRESO_REDUCIDA_MS : DURACION_INGRESO_MS);
  const [saliendo, setSaliendo] = useState(false);
  const [anuncio, setAnuncio] = useState('');

  // Siempre se llama la versión más reciente, sin reiniciar los temporizadores si el padre se vuelve a dibujar.
  const alTerminar = useRef(onTerminar);
  useEffect(() => {
    alTerminar.current = onTerminar;
  }, [onTerminar]);

  const nombrePila = primerNombre(nombre);
  const saludo = nombrePila ? `Hola, ${nombrePila}` : 'Te damos la bienvenida';

  // 1) Pasado el tiempo, empieza a salir. 2) Cuando empezó a salir (por el tiempo o por «Entrar ahora»), avisa una sola vez al terminar.
  useEffect(() => {
    const id = window.setTimeout(() => setSaliendo(true), duracion);
    return () => window.clearTimeout(id);
  }, [duracion]);

  useEffect(() => {
    if (!saliendo) return undefined;
    const id = window.setTimeout(() => alTerminar.current(), reducido ? 0 : SALIDA_MS);
    return () => window.clearTimeout(id);
  }, [saliendo, reducido]);

  // Para lectores de pantalla: un aviso que aparece DESPUÉS de montar (una región «en vivo» que ya nace con texto no siempre se anuncia).
  useEffect(() => {
    setAnuncio(`Ingreso exitoso. ${saludo}. Entrando al CRM.`);
  }, [saludo]);

  return (
    <div
      className={cn(
        'relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-background px-6 text-foreground motion-reduce:animate-none',
        saliendo ? 'animate-out fade-out-0 fill-mode-forwards duration-300' : 'animate-in fade-in-0 duration-300',
      )}
    >
      {/* Resplandor del azul de marca detrás del emblema. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[44rem] w-[44rem] max-w-[160vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,hsl(var(--marca)/0.24),transparent)] animate-in fade-in-0 zoom-in-50 duration-1000 motion-reduce:animate-none"
      />

      <p role="status" className="sr-only">{anuncio}</p>

      <div className="relative flex flex-col items-center text-center">
        <div aria-hidden="true" className="relative flex h-44 w-44 items-center justify-center">
          {/* Ondas que se expanden desde el emblema (empiezan invisibles: opacity-0 hasta que arranca su animación). */}
          {[600, 1500].map((retraso) => (
            <span
              key={retraso}
              className="absolute inset-[3.25rem] rounded-full border-2 border-[hsl(var(--marca)/0.55)] opacity-0 animate-ingreso-onda motion-reduce:hidden"
              style={{ animationDelay: `${retraso}ms` }}
            />
          ))}

          {CHISPAS.map((chispa, i) => (
            <span
              key={i}
              className={cn(
                'absolute left-1/2 top-1/2 rounded-full animate-ingreso-chispa motion-reduce:hidden',
                chispa.grande ? '-ml-[3px] -mt-[3px] h-1.5 w-1.5' : '-ml-0.5 -mt-0.5 h-1 w-1',
                chispa.marca ? 'bg-[hsl(var(--marca))]' : 'bg-foreground',
              )}
              style={{ '--dx': `${chispa.dx}px`, '--dy': `${chispa.dy}px`, animationDelay: `${chispa.retraso}ms` } as CSSProperties}
            />
          ))}

          <div className="animate-ingreso-pop motion-reduce:animate-none">
            <svg viewBox="0 0 120 120" className="h-28 w-28 overflow-visible">
              <circle cx="60" cy="60" r="44" className="fill-primary" />
              {/* Anillo y visto se dibujan con el trazo: pathLength=1 hace que el desplazamiento del guion sea un 0–1 sin importar el largo real. */}
              <circle
                cx="60" cy="60" r="54" fill="none" strokeWidth="3.5" strokeLinecap="round"
                pathLength={1} strokeDasharray={1} strokeDashoffset={0} transform="rotate(-90 60 60)"
                className="stroke-[hsl(var(--marca))] animate-ingreso-trazo motion-reduce:animate-none"
                style={{ animationDelay: '150ms' }}
              />
              <path
                d="M40 62 L55 77 L82 46" fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"
                pathLength={1} strokeDasharray={1} strokeDashoffset={0}
                className="stroke-primary-foreground animate-ingreso-trazo motion-reduce:animate-none"
                style={{ animationDelay: '450ms', animationDuration: '0.4s' }}
              />
            </svg>
          </div>
        </div>

        {/* El aviso para lectores de pantalla ya está arriba (región «en vivo»): esto es solo lo visual. */}
        <div aria-hidden="true">
          <h2
            className="mt-6 text-3xl font-bold tracking-tight animate-in fade-in-0 slide-in-from-bottom-3 fill-mode-backwards duration-500 motion-reduce:animate-none"
            style={{ animationDelay: '550ms' }}
          >
            Ingreso exitoso
          </h2>
          <p
            className="mt-2 text-lg text-foreground/90 animate-in fade-in-0 slide-in-from-bottom-3 fill-mode-backwards duration-500 motion-reduce:animate-none"
            style={{ animationDelay: '700ms' }}
          >
            {saludo}
          </p>
          <p
            className="mt-1 text-sm text-muted-foreground animate-in fade-in-0 slide-in-from-bottom-3 fill-mode-backwards duration-500 motion-reduce:animate-none"
            style={{ animationDelay: '850ms' }}
          >
            Preparando tu espacio de trabajo…
          </p>

          <div
            className="mx-auto mt-8 h-1 w-56 overflow-hidden rounded-full bg-foreground/15 animate-in fade-in-0 fill-mode-backwards duration-500 motion-reduce:hidden"
            style={{ animationDelay: `${INICIO_PROGRESO_MS}ms` }}
          >
            <div
              className="h-full origin-left rounded-full bg-[hsl(var(--marca))] animate-ingreso-progreso"
              style={{ animationDelay: `${INICIO_PROGRESO_MS}ms`, animationDuration: `${Math.max(duracion - INICIO_PROGRESO_MS, 300)}ms` }}
            />
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setSaliendo(true)}
          className="mt-6 text-muted-foreground animate-in fade-in-0 fill-mode-backwards duration-500 motion-reduce:animate-none"
          style={{ animationDelay: '1000ms' }}
        >
          Entrar ahora
        </Button>
      </div>

      <img src="/campuslands-texto.svg" alt="" aria-hidden="true" className="logo-marca absolute bottom-8 h-5 w-auto opacity-60" />
    </div>
  );
}
