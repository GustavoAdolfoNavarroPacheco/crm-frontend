import React, { useState } from 'react';
import { DocSection } from '../data/docData';
import { DocMockUI } from './DocMockUI';
import { DocFlowDiagram } from './DocFlowDiagram';
import {
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  Info,
  Layers,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface DocSectionCardProps {
  section: DocSection;
  defaultExpanded?: boolean;
}

export const DocSectionCard: React.FC<DocSectionCardProps> = ({
  section,
  defaultExpanded = true,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);

  return (
    <div
      id={section.id}
      className="rounded-xl border border-border/80 bg-card shadow-sm transition-all duration-300 scroll-mt-20 overflow-hidden"
    >
      {/* Cabecera de la Sección */}
      <div className="p-4 md:p-6 bg-card border-b border-border/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-3 rounded-xl bg-primary/10 text-primary border border-primary/20 shrink-0 mt-1">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/20">
                {section.badge}
              </span>
              <span className="text-xs text-muted-foreground font-mono">ID: #{section.id}</span>
            </div>
            <h3 className="text-xl font-bold text-foreground">{section.title}</h3>
            <p className="text-xs md:text-sm text-muted-foreground mt-1 max-w-3xl">
              {section.summary}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="self-start md:self-center flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-md border border-border bg-background hover:bg-muted transition-colors text-foreground"
        >
          <span>{isExpanded ? 'Contraer' : 'Expandir Sección'}</span>
          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {/* Contenido expandible */}
      {isExpanded && (
        <div className="p-4 md:p-6 space-y-8 bg-background/30">
          {/* Si es la sección de automatización, mostramos el diagrama principal de flujo */}
          {section.id === 'automatizacion' && (
            <div className="mb-6">
              <DocFlowDiagram />
            </div>
          )}

          {section.subsections.map((sub) => (
            <div
              key={sub.id}
              id={sub.id}
              className="p-4 md:p-5 rounded-lg border border-border/60 bg-card space-y-4 shadow-2xs scroll-mt-24"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-2">
                <h4 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Layers className="h-4 w-4 text-primary" />
                  <span>{sub.title}</span>
                </h4>
              </div>

              <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                {sub.description}
              </p>

              {/* Si incluye un mockup vectorial de interfaz */}
              {sub.mockType && (
                <div className="my-4">
                  <DocMockUI type={sub.mockType} />
                </div>
              )}

              {/* Pasos estructurados */}
              {sub.steps && sub.steps.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <h5 className="text-xs font-bold text-foreground uppercase tracking-wide">
                    Pasos de Operación:
                  </h5>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {sub.steps.map((step, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-md border border-border/60 bg-background/60 flex items-start gap-2.5"
                      >
                        <div className="p-1.5 rounded-full bg-primary/10 text-primary shrink-0 mt-0.5">
                          <CheckCircle2 className="h-4 w-4" />
                        </div>
                        <div>
                          <h6 className="text-xs font-bold text-foreground">{step.title}</h6>
                          <p className="text-xs text-muted-foreground mt-0.5 leading-normal">
                            {step.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tips o Consejos */}
              {sub.tips && sub.tips.length > 0 && (
                <div className="p-3.5 rounded-md border border-emerald-500/30 bg-emerald-500/5 space-y-1">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                    <Lightbulb className="h-4 w-4" />
                    <span>Recomendación Operativa</span>
                  </div>
                  <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1 pl-1">
                    {sub.tips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Advertencias */}
              {sub.warnings && sub.warnings.length > 0 && (
                <div className="p-3.5 rounded-md border border-amber-500/30 bg-amber-500/5 space-y-1">
                  <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-xs">
                    <AlertTriangle className="h-4 w-4" />
                    <span>Advertencia / Precaución</span>
                  </div>
                  <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1 pl-1">
                    {sub.warnings.map((warn, idx) => (
                      <li key={idx}>{warn}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
