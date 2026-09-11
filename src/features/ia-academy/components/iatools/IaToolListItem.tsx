import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { IaTool } from '../../data/iaToolsData';
import { cn } from '@/lib/utils';

interface IaToolListItemProps {
  tool: IaTool;
}

/** Fila desplegable de una herramienta: colapsada muestra logo, nombre, descripción y horas
 * totales; expandida muestra el currículo completo por niveles y la ruta rápida (FastTrack). */
export function IaToolListItem({ tool }: IaToolListItemProps) {
  const [open, setOpen] = useState(false);
  const panelId = `ia-tool-panel-${tool.id}`;

  return (
    <div className="rounded-lg border border-border bg-card shadow-sm overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <img
          src={tool.logo}
          alt=""
          aria-hidden="true"
          className="h-9 w-9 shrink-0 rounded-xl border border-border/60 object-cover"
        />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-foreground">{tool.name}</p>
          <p className="truncate text-xs text-muted-foreground">{tool.objective}</p>
        </div>

        <span className="shrink-0 text-xs font-semibold text-muted-foreground whitespace-nowrap">
          Total: {tool.totalHours}
        </span>

        <ChevronDown
          className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>

      {/* Animación de expansión suave: el contenedor exterior transiciona su única fila de
          grid entre 0fr y 1fr (en vez de max-height, que necesitaría un valor fijo adivinado)
          — la fila crece hasta la altura real del contenido sin importar cuánto mida cada
          herramienta. El contenido sigue siempre montado (oculto por overflow-hidden a 0fr)
          para que la transición tenga algo que medir desde el primer clic. */}
      <div
        className={cn(
          // minmax(0, Nfr), no solo `Nfr`: con un contenedor de alto automático (como este,
          // sin alto propio fijo), la especificación resuelve un track `<flex>` "suelto" como
          // minmax(auto, <flex>) — y ese "auto" vuelve a colar el alto mínimo de contenido del
          // panel (el padding, ~24px) aunque el panel ya tenga min-h-0. Fijar el mínimo del
          // track en 0 explícitamente evita esa sustitución y sí colapsa a 0 real.
          'grid transition-[grid-template-rows] duration-300 ease-in-out',
          open ? '[grid-template-rows:minmax(0,1fr)]' : '[grid-template-rows:minmax(0,0fr)]',
        )}
      >
        <div
          id={panelId}
          aria-hidden={!open}
          className={cn(
            // min-h-0 es necesario: un hijo de grid con `min-height: auto` (el default) nunca
            // baja de su "automatic minimum size" (el alto mínimo de su contenido), así que sin
            // esto la fila `grid-rows-[0fr]` no llegaba a 0 real — se veía una rendija con el
            // borde del panel asomando debajo de cada fila colapsada.
            'flex min-h-0 flex-col gap-3 overflow-hidden bg-muted/20 px-3 py-3',
            open && 'border-t border-border/60',
          )}
        >
          {tool.levels.map((level) => (
            <div key={level.name} className="rounded-lg border border-border bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-foreground">{level.name}</p>
                <span className="shrink-0 text-xs font-semibold text-primary">Duración: {level.duration}</span>
              </div>

              <div className="mt-2.5 flex flex-col gap-2.5">
                {level.sections.map((section) => (
                  <div key={section.title}>
                    <p className="text-xs font-semibold text-foreground">{section.title}</p>
                    <p className="text-xs text-muted-foreground">{section.description}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-primary">Horas: {section.hours}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Ruta rápida (FastTrack) */}
          <div className="rounded-lg border border-primary/25 bg-primary/5 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">Ruta rápida</p>
                <p className="text-xs text-muted-foreground">{tool.fastTrack.objective}</p>
              </div>
              <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-primary">
                Total: {tool.fastTrack.total}
              </span>
            </div>

            <div className="mt-2.5 flex flex-col gap-1.5">
              {tool.fastTrack.blocks.map((block) => (
                <div key={block.title} className="flex items-center justify-between gap-2">
                  <span className="text-xs text-foreground">{block.title}</span>
                  <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    {block.hours}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {tool.keyFeatures.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tool.keyFeatures.map((feature) => (
                <span
                  key={feature}
                  className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground"
                >
                  {feature}
                </span>
              ))}
            </div>
          )}

          {tool.websiteUrl && (
            <a
              href={tool.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="self-start text-xs font-semibold text-primary hover:underline"
            >
              Ir al sitio oficial de {tool.name} ↗
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
