import type { CSSProperties } from 'react';
import { ArrowDown, BookOpen, Route } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { GuiaOrbita } from './GuiaOrbita';
import { GUIA_ACENTO, type GuiaAreaConfig } from './guiaTypes';

interface GuiaHeroProps {
  config: GuiaAreaConfig;
  apartadoActivo: number;
  onSeleccionarApartado: (indice: number) => void;
  onIrASeccion: (id: string) => void;
}

const RETRASO_PALABRA = 55;
const RETRASO_INICIAL = 120;

export function GuiaHero({ config, apartadoActivo, onSeleccionarApartado, onIrASeccion }: GuiaHeroProps) {
  const a = GUIA_ACENTO;
  const [inicio, resaltado] = config.titular;
  const palabras = [
    ...inicio.split(' ').map((texto) => ({ texto, resaltada: false })),
    ...resaltado.split(' ').map((texto) => ({ texto, resaltada: true })),
  ];
  // Lo que sigue al titular entra justo cuando termina de "escribirse".
  const retrasoCuerpo = RETRASO_INICIAL + palabras.length * RETRASO_PALABRA + 150;
  const retraso = (extra: number) => ({ '--guia-d': `${retrasoCuerpo + extra}ms` }) as CSSProperties;

  return (
    <section
      aria-labelledby="guia-titular"
      className="relative isolate overflow-hidden rounded-3xl border border-border/70 bg-card/70 shadow-sm"
    >
      {/* Atmósfera: halos del acento que derivan lentamente + retícula de puntos desvanecida. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className={cn('guia-deriva-a absolute -left-24 -top-32 h-96 w-96 rounded-full blur-3xl', a.halo)} />
        <div className={cn('guia-deriva-b absolute -bottom-40 right-0 h-[28rem] w-[28rem] rounded-full blur-3xl', a.haloAlt)} />
        <div
          className="absolute inset-0 text-foreground opacity-[0.07] [mask-image:radial-gradient(ellipse_at_70%_50%,black_10%,transparent_70%)]"
          style={{ backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)', backgroundSize: '22px 22px' }}
        />
      </div>

      <div className="grid items-center gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-6 lg:p-12 xl:px-16">
        <div className="max-w-2xl">
          <p
            className={cn(
              'guia-entrada inline-flex items-center gap-2 rounded-full border bg-background/60 py-1 pl-1 pr-3 text-xs font-medium text-muted-foreground backdrop-blur',
              a.borde,
            )}
          >
            <span className={cn('flex h-6 w-6 items-center justify-center rounded-full', a.suave, a.texto)}>
              <BookOpen className="h-3.5 w-3.5" />
            </span>
            Guía de navegación
            <span aria-hidden="true" className="text-border">/</span>
            <span className="font-semibold text-foreground">{config.area}</span>
          </p>

          <h1
            id="guia-titular"
            className="mt-5 text-[2rem] font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl xl:text-[3.5rem]"
          >
            <span className="sr-only">{`${inicio} ${resaltado}`}</span>
            <span aria-hidden="true">
              {palabras.map((p, i) => (
                <span key={i}>
                  <span className="guia-palabra-mascara">
                    <span
                      className={cn('guia-palabra', p.resaltada && a.texto)}
                      style={{ '--guia-d': `${RETRASO_INICIAL + i * RETRASO_PALABRA}ms` } as CSSProperties}
                    >
                      {p.texto}
                    </span>
                  </span>
                  {i < palabras.length - 1 && ' '}
                </span>
              ))}
            </span>
          </h1>

          <p className="guia-entrada mt-5 text-sm leading-relaxed text-muted-foreground sm:text-base" style={retraso(0)}>
            {config.descripcion}
          </p>

          <div className="guia-entrada mt-8 flex flex-wrap items-center gap-3" style={retraso(90)}>
            <Button
              size="lg"
              className="group h-11 rounded-xl px-5 font-semibold shadow-md shadow-primary/20 transition-[transform,box-shadow,background-color] duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/25 active:translate-y-0"
              onClick={() => onIrASeccion('guia-apartados')}
            >
              Explorar los apartados
              <ArrowDown className="transition-transform duration-300 group-hover:translate-y-0.5" />
            </Button>
            <Button
              size="lg"
              variant="ghost"
              className="group h-11 rounded-xl px-4 font-medium text-muted-foreground hover:text-foreground"
              onClick={() => onIrASeccion('guia-recorrido')}
            >
              <Route className="transition-transform duration-300 group-hover:rotate-12" />
              Ver el {config.ruta.titulo.toLowerCase()}
            </Button>
          </div>

          <dl className="guia-entrada mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-border/60 pt-5" style={retraso(180)}>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Apartados</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{config.apartados.length}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Etapas del ciclo</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{config.ruta.etapas.length}</dd>
            </div>
          </dl>
        </div>

        <div className="guia-entrada hidden justify-center lg:flex" style={retraso(-200)}>
          <GuiaOrbita
            apartados={config.apartados}
            activo={apartadoActivo}
            icono={config.icono}
            onSeleccionar={onSeleccionarApartado}
          />
        </div>
      </div>
    </section>
  );
}
