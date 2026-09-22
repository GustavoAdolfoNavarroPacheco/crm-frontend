import { useEffect, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { GUIA_ACENTO, type GuiaApartado } from './guiaTypes';

const RADIO = 150;
const TAMANO = 2 * RADIO + 80;
/** Velocidad de crucero: una vuelta completa cada 72 s. */
const GRADOS_POR_SEGUNDO = 5;

interface GuiaOrbitaProps {
  apartados: GuiaApartado[];
  activo: number;
  icono: LucideIcon;
  onSeleccionar: (indice: number) => void;
}

/**
 * Los apartados del área orbitando alrededor de su insignia. La rotación se calcula en un
 * requestAnimationFrame con velocidad suavizada: al pasar el cursor la órbita desacelera hasta
 * detenerse (en vez de congelarse de golpe como con `animation-play-state`) y al salir vuelve a
 * acelerar. Se detiene fuera de pantalla y con `prefers-reduced-motion`.
 */
export function GuiaOrbita({ apartados, activo, icono: Icono, onSeleccionar }: GuiaOrbitaProps) {
  const a = GUIA_ACENTO;
  const contenedorRef = useRef<HTMLDivElement>(null);
  const anilloRef = useRef<HTMLDivElement>(null);
  const contraRefs = useRef<(HTMLDivElement | null)[]>([]);
  const velocidadObjetivo = useRef(1);

  useEffect(() => {
    const contenedor = contenedorRef.current;
    const anillo = anilloRef.current;
    if (!contenedor || !anillo) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let angulo = 0;
    let velocidad = 0;
    let ultimo = 0;
    let frame = 0;
    let corriendo = false;

    const tick = (t: number) => {
      const dt = ultimo ? Math.min((t - ultimo) / 1000, 0.05) : 0;
      ultimo = t;
      velocidad += (velocidadObjetivo.current - velocidad) * (1 - Math.exp(-dt * 3.5));
      angulo = (angulo + velocidad * GRADOS_POR_SEGUNDO * dt) % 360;
      anillo.style.transform = `rotate(${angulo}deg)`;
      for (const el of contraRefs.current) {
        if (el) el.style.transform = `rotate(${-angulo}deg)`;
      }
      frame = requestAnimationFrame(tick);
    };

    const iniciar = () => {
      if (corriendo) return;
      corriendo = true;
      ultimo = 0;
      frame = requestAnimationFrame(tick);
    };
    const detener = () => {
      corriendo = false;
      cancelAnimationFrame(frame);
    };

    const observer = new IntersectionObserver(([entry]) => (entry.isIntersecting ? iniciar() : detener()));
    observer.observe(contenedor);
    return () => {
      observer.disconnect();
      detener();
    };
  }, []);

  const pausar = () => { velocidadObjetivo.current = 0; };
  const reanudar = () => { velocidadObjetivo.current = 1; };

  return (
    <div
      ref={contenedorRef}
      className="relative shrink-0"
      style={{ width: TAMANO, height: TAMANO }}
      onPointerEnter={pausar}
      onPointerLeave={reanudar}
      onFocus={pausar}
      onBlur={reanudar}
    >
      {/* Trazos guía: órbita exterior punteada y anillo interior con un satélite que gira. */}
      <div
        aria-hidden="true"
        className="absolute rounded-full border border-dashed border-border"
        style={{ inset: TAMANO / 2 - RADIO }}
      />
      <div
        aria-hidden="true"
        className="guia-giro-lento absolute rounded-full border border-border/60"
        style={{ inset: TAMANO / 2 - RADIO * 0.58 }}
      >
        <span className={cn('absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full', a.solido)} />
      </div>
      <div
        aria-hidden="true"
        className="guia-giro-lento-inverso absolute rounded-full"
        style={{ inset: TAMANO / 2 - RADIO * 0.58 }}
      >
        <span className="absolute -bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-muted-foreground/40" />
      </div>

      {/* Insignia central del área */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <span aria-hidden="true" className={cn('guia-ping absolute inset-0 rounded-[1.75rem]', a.halo)} />
        <span aria-hidden="true" className={cn('guia-ping-lento absolute inset-0 rounded-[1.75rem]', a.halo)} />
        <div
          className={cn(
            'relative flex h-24 w-24 items-center justify-center rounded-[1.75rem] border bg-card shadow-lg',
            a.borde,
          )}
        >
          <Icono className={cn('h-10 w-10', a.texto)} strokeWidth={1.6} />
        </div>
      </div>

      {/* Apartados en órbita */}
      <div ref={anilloRef} className="absolute inset-0 will-change-transform">
        {apartados.map((apartado, i) => {
          const grados = (360 / apartados.length) * i - 90;
          const Icon = apartado.icon;
          const esActivo = i === activo;
          return (
            <div
              key={apartado.codigo}
              className="absolute left-1/2 top-1/2 -ml-6 -mt-6 h-12 w-12 hover:z-20 focus-within:z-20"
              style={{ transform: `rotate(${grados}deg) translateX(${RADIO}px) rotate(${-grados}deg)` }}
            >
              <div
                ref={(el) => { contraRefs.current[i] = el; }}
                className="h-full w-full will-change-transform"
              >
                <button
                  type="button"
                  onClick={() => onSeleccionar(i)}
                  aria-label={`Ver ${apartado.titulo}`}
                  aria-pressed={esActivo}
                  className={cn(
                    'group/orbita relative flex h-12 w-12 items-center justify-center rounded-2xl border bg-card shadow-sm',
                    'transition-[transform,box-shadow,border-color,color] duration-300 ease-out',
                    'hover:scale-[1.15] hover:shadow-lg focus-visible:scale-[1.15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    esActivo
                      ? cn(a.borde, a.texto, 'shadow-md ring-4', a.anillo)
                      : 'border-border text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span
                    className={cn(
                      'pointer-events-none absolute left-1/2 top-full z-10 mt-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-[11px] font-medium text-popover-foreground opacity-0 shadow-md',
                      'transition-[opacity,transform] duration-200 ease-out',
                      'group-hover/orbita:translate-y-0 group-hover/orbita:opacity-100 group-focus-visible/orbita:translate-y-0 group-focus-visible/orbita:opacity-100',
                    )}
                  >
                    {apartado.titulo}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
