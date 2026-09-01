import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Sparkles, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { PROMPT_TEMPLATES, PromptTemplate } from '../../data/iaToolsData';
import { cn } from '@/lib/utils';

interface PromptStudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PromptStudioDialog({ open, onOpenChange }: PromptStudioDialogProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<PromptTemplate>(PROMPT_TEMPLATES[0]);
  const [variablesValues, setVariablesValues] = useState<Record<string, string>>({
    Tema: 'Inteligencia Artificial Aplicada a Finanzas y Riesgo',
    'Empresa/Sector': 'Sector Bancario y Fintech',
    'Nivel (Básico/Avanzado)': 'Intermedio - Avanzado',
    'Horas Totales': '24',
  });
  const [copied, setCopied] = useState(false);

  const handleSelectTemplate = (template: PromptTemplate) => {
    setSelectedTemplate(template);
    const initialVars: Record<string, string> = {};
    template.variables.forEach((v) => {
      initialVars[v] = '';
    });
    setVariablesValues(initialVars);
  };

  const handleVariableChange = (variableName: string, value: string) => {
    setVariablesValues((prev) => ({
      ...prev,
      [variableName]: value,
    }));
  };

  // Reemplazar variables {{Nombre}} en el prompt
  const compiledPrompt = React.useMemo(() => {
    let result = selectedTemplate.prompt;
    Object.entries(variablesValues).forEach(([key, val]) => {
      const placeholder = `{{${key}}}`;
      result = result.replaceAll(placeholder, val || `[${key}]`);
    });
    return result;
  }, [selectedTemplate, variablesValues]);

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(compiledPrompt);
    setCopied(true);
    toast.success('Prompt copiado al portapapeles', {
      description: 'Pégalo en ChatGPT, Claude o Gemini para generar el contenido.',
    });
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Sparkles className="h-4 w-4" />
            </span>
            <DialogTitle className="text-xl font-bold text-foreground">
              Prompt Studio para Trainers & Formación
            </DialogTitle>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Plantillas de ingeniería de prompts para copiar y pegar en ChatGPT, Claude o Gemini — esta herramienta
            no genera contenido con IA por sí misma, arma el prompt para que lo hagas en tu asistente favorito.
          </p>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4 mt-2">
          {/* Selector de Plantillas */}
          <div className="flex flex-col gap-1.5 border-r border-border pr-3">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
              Plantillas Curriculares
            </span>
            {PROMPT_TEMPLATES.map((tmpl) => (
              <button
                key={tmpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tmpl)}
                className={cn(
                  'flex flex-col items-start p-2.5 rounded-lg text-left transition-all border text-xs',
                  selectedTemplate.id === tmpl.id
                    ? 'border-primary bg-primary/10 text-primary font-bold shadow-sm'
                    : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <span className="line-clamp-1">{tmpl.titulo}</span>
                <span className="text-[10px] font-normal text-muted-foreground mt-0.5">
                  {tmpl.categoria}
                </span>
              </button>
            ))}
          </div>

          {/* Formulario de Variables & Resultado */}
          <div className="flex flex-col gap-3 text-xs">
            <div>
              <h4 className="font-bold text-foreground text-sm">{selectedTemplate.titulo}</h4>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {selectedTemplate.descripcion}
              </p>
            </div>

            {/* Inputs de Variables */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-lg border border-border bg-card p-3 shadow-sm">
              {selectedTemplate.variables.map((v) => (
                <div key={v}>
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">{v}</label>
                  <Input
                    value={variablesValues[v] || ''}
                    onChange={(e) => handleVariableChange(v, e.target.value)}
                    placeholder={`Ingresa ${v.toLowerCase()}...`}
                    className="mt-1 h-8 text-xs bg-muted/30"
                  />
                </div>
              ))}
            </div>

            {/* Prompt Compilado */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">
                  Prompt Listo para Ejecutar
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyPrompt}
                  className="h-7 gap-1 text-xs"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copiado' : 'Copiar Prompt'}
                </Button>
              </div>
              <Textarea
                readOnly
                value={compiledPrompt}
                className="text-xs font-mono min-h-[160px] bg-muted/40 text-foreground resize-none leading-relaxed"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="mt-4 gap-2">
          <Button size="sm" onClick={() => onOpenChange(false)}>
            Listo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
