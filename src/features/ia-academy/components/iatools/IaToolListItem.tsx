import { useState } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { Button } from '@/components/ui/button';
import { IaTool } from '../../data/iaToolsData';
import { cn } from '@/lib/utils';

interface IaToolListItemProps {
  tool: IaTool;
}

const CHIP_NEUTRO = 'border-border bg-muted/40 text-muted-foreground';
const CHIP_PRIMARIO = 'border-primary/20 bg-primary/5 text-primary';

/** Fila desplegable de una herramienta: colapsada muestra logo, nombre, descripción y horas
 * totales; expandida muestra el currículo completo por niveles y la ruta rápida (FastTrack). */
export function IaToolListItem({ tool }: IaToolListItemProps) {
  const [open, setOpen] = useState(false);
  const panelId = `ia-tool-panel-${tool.id}`;

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-accent/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        {/* Logo ya en el azul de marca y centrado en su PNG (ver public/logos/ia-tools). Se muestra a color, no como máscara, para
            conservar los tonos internos de cada marca. */}
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-card">
          <img src={tool.logo} alt="" aria-hidden="true" className="h-10 w-10 object-contain" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{tool.name}</p>
          <p className="truncate text-xs text-muted-foreground">{tool.objective}</p>
        </div>

        <EtiquetaEstado estilo={CHIP_NEUTRO} punto={false} className="hidden shrink-0 sm:inline-flex">
          Total {tool.totalHours}
        </EtiquetaEstado>

        <ChevronDown
          aria-hidden="true"
          className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>

      {/* Expansión suave: la fila única del grid pasa de 0fr a 1fr (no max-height, que exigiría un valor fijo). El elemento que se
          colapsa NO lleva padding ni borde (un padding no se puede encoger por debajo de sí mismo y dejaba asomar los bordes del
          contenido en cada fila cerrada); el relleno va en el contenedor interior. Cerrado, además queda `invisible`, para que
          sus enlaces no entren en el orden del teclado. */}
      <div
        className={cn(
          'grid transition-[grid-template-rows,visibility] duration-300 ease-in-out',
          open ? 'visible grid-rows-[minmax(0,1fr)]' : 'invisible grid-rows-[minmax(0,0fr)]',
        )}
      >
        <div id={panelId} aria-hidden={!open} className="min-h-0 overflow-hidden">
        <div className="flex flex-col gap-4 border-t border-border bg-muted/20 p-4">
          {/* Niveles: uno al lado del otro cuando hay sitio. */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {tool.levels.map((level) => (
              <section key={level.name} className="rounded-lg border border-border bg-card">
                <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                  <h3 className="text-sm font-medium text-foreground">{level.name}</h3>
                  <EtiquetaEstado estilo={CHIP_NEUTRO} punto={false}>
                    {level.duration}
                  </EtiquetaEstado>
                </header>
                <ul className="divide-y divide-border">
                  {level.sections.map((section) => (
                    <li key={section.title} className="flex items-start justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm text-foreground">{section.title}</p>
                        <p className="text-xs text-muted-foreground">{section.description}</p>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{section.hours}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Ruta rápida (FastTrack) */}
          <section className="rounded-lg border border-primary/20 bg-primary/5">
            <header className="flex items-start justify-between gap-3 border-b border-primary/20 px-4 py-2.5">
              <div className="min-w-0">
                <h3 className="text-sm font-medium text-foreground">Ruta rápida</h3>
                <p className="text-xs text-muted-foreground">{tool.fastTrack.objective}</p>
              </div>
              <EtiquetaEstado estilo={CHIP_PRIMARIO} punto={false} className="shrink-0">
                Total {tool.fastTrack.total}
              </EtiquetaEstado>
            </header>
            <ul className="divide-y divide-primary/10">
              {tool.fastTrack.blocks.map((block) => (
                <li key={block.title} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                  <span className="text-foreground">{block.title}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{block.hours}</span>
                </li>
              ))}
            </ul>
          </section>

          {(tool.keyFeatures.length > 0 || tool.websiteUrl) && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {tool.keyFeatures.map((feature) => (
                  <EtiquetaEstado key={feature} estilo={CHIP_NEUTRO} punto={false} className="bg-card">
                    {feature}
                  </EtiquetaEstado>
                ))}
              </div>
              {tool.websiteUrl && (
                <Button asChild variant="outline" size="sm" className="bg-card shadow-xs hover:border-primary/30 hover:text-primary">
                  <a href={tool.websiteUrl} target="_blank" rel="noopener noreferrer">
                    Sitio oficial
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </Button>
              )}
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
