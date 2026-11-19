import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GuiaRevelar, GuiaSeccionTitulo } from './GuiaBase';
import { GuiaHero } from './GuiaHero';
import { GuiaDirectorio } from './GuiaDirectorio';
import { GuiaRecorrido } from './GuiaRecorrido';
import { GuiaRoles } from './GuiaRoles';
import { GUIA_ACENTO, type GuiaAreaConfig } from './guiaTypes';
import './guia.css';

/**
 * Página Guía de un área (IA Academy, Tech Leap, Hubux, Red Campus): hero con los apartados en órbita,
 * directorio de apartados, recorrido del ciclo comercial, «quién puede qué» (si el área reparte el trabajo por funciones) y aviso de alcance. Cada área solo
 * aporta su `config`; toda la presentación vive aquí.
 */
export function GuiaAreaPage({ config }: { config: GuiaAreaConfig }) {
  const navigate = useNavigate();
  const a = GUIA_ACENTO;
  const [apartadoActivo, setApartadoActivo] = useState(() =>
    Math.max(0, config.apartados.findIndex((ap) => ap.destacado)),
  );

  const irASeccion = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const seleccionarDesdeOrbita = (indice: number) => {
    setApartadoActivo(indice);
    irASeccion('guia-apartados');
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-12 pb-12 md:gap-16">
      <GuiaHero
        config={config}
        apartadoActivo={apartadoActivo}
        onSeleccionarApartado={seleccionarDesdeOrbita}
        onIrASeccion={irASeccion}
      />

      <section id="guia-apartados" aria-labelledby="guia-apartados-titulo" className="scroll-mt-6">
        <GuiaRevelar className="flex flex-col gap-6">
          <GuiaSeccionTitulo
            id="guia-apartados-titulo"
            eyebrow="Directorio"
            titulo={`Los apartados de ${config.area}`}
            descripcion="Elige un apartado para ver qué resuelve y qué encontrarás dentro antes de abrirlo."
            acentoTexto={a.texto}
          />
          <GuiaDirectorio
            apartados={config.apartados}
            activo={apartadoActivo}
            onSeleccionar={setApartadoActivo}
            onAbrir={(url) => navigate(url)}
          />
        </GuiaRevelar>
      </section>

      <section id="guia-recorrido" aria-labelledby="guia-recorrido-titulo" className="scroll-mt-6">
        <GuiaRevelar className="flex flex-col gap-6">
          <GuiaSeccionTitulo
            id="guia-recorrido-titulo"
            eyebrow="Recorrido"
            titulo={config.ruta.titulo}
            descripcion={config.ruta.descripcion}
            acentoTexto={a.texto}
          />
          <GuiaRecorrido ruta={config.ruta} onAbrirTablero={() => navigate(config.ruta.url)} />
        </GuiaRevelar>
      </section>

      {config.roles && (
        <section id="guia-roles" aria-labelledby="guia-roles-titulo" className="scroll-mt-6">
          <GuiaRevelar className="flex flex-col gap-6">
            <GuiaSeccionTitulo
              id="guia-roles-titulo"
              eyebrow="Funciones"
              titulo={config.roles.titulo}
              descripcion={config.roles.descripcion}
              acentoTexto={a.texto}
            />
            <GuiaRoles config={config.roles} />
          </GuiaRevelar>
        </section>
      )}

      <section aria-labelledby="guia-alcance-titulo">
        <GuiaRevelar>
          <div className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card/60 p-5 transition-colors duration-300 hover:border-primary/40 sm:p-6">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:gap-8">
              <div className="flex items-start gap-4 md:w-80 md:shrink-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:-rotate-6">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                    Fuera del alcance de {config.area}
                  </p>
                  <h2 id="guia-alcance-titulo" className="mt-1 text-base font-bold tracking-tight text-foreground">
                    {config.alcance.titulo}
                  </h2>
                </div>
              </div>

              <ul className="flex flex-1 flex-col gap-2 md:border-l md:border-border/70 md:pl-8">
                {config.alcance.puntos.map((texto) => (
                  <li key={texto} className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    {texto}
                  </li>
                ))}
              </ul>

              <Button
                variant="outline"
                className="group/cta shrink-0 rounded-xl font-medium"
                onClick={() => navigate(config.alcance.url)}
              >
                {config.alcance.ctaLabel}
                <ArrowRight className="transition-transform duration-300 group-hover/cta:translate-x-1" />
              </Button>
            </div>
          </div>
        </GuiaRevelar>
      </section>

      <footer className="-mt-4 text-center text-xs uppercase tracking-[0.2em] text-muted-foreground md:-mt-8">
        {config.pie}
      </footer>
    </div>
  );
}
