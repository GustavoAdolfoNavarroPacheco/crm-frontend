import { useId } from 'react';
import { Star, Sparkles, HeartHandshake, MessageSquare } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PREGUNTAS_ENCUESTA } from '../../data/encuestasData';
import { cn } from '@/lib/utils';

const STAR_LABELS: Record<number, string> = {
  1: 'Pésimo',
  2: 'Regular',
  3: 'Aceptable',
  4: 'Bueno',
  5: 'Excelente',
};

interface EncuestaFormFieldsProps {
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  q5: number;
  onChangeQ1: (value: number) => void;
  onChangeQ2: (value: number) => void;
  onChangeQ3: (value: number) => void;
  onChangeQ4: (value: number) => void;
  onChangeQ5: (value: number) => void;
  comentarios: string;
  onChangeComentarios: (value: string) => void;
}

/** Las 5 preguntas de PREGUNTAS_ENCUESTA (4 de estrellas + 1 NPS) más el campo de
 * comentarios — extraído de EncuestaPublicaPage para poder reusarse tal cual en el flujo
 * de asistencia (encuesta obligatoria para marcar presente), sin duplicar el markup. */
export function EncuestaFormFields({
  q1,
  q2,
  q3,
  q4,
  q5,
  onChangeQ1,
  onChangeQ2,
  onChangeQ3,
  onChangeQ4,
  onChangeQ5,
  comentarios,
  onChangeComentarios,
}: EncuestaFormFieldsProps) {
  const idComentarios = useId();
  const preguntasEstrellas = [
    { pregunta: PREGUNTAS_ENCUESTA[0], value: q1, onChange: onChangeQ1, iconClassName: 'text-amber-500' },
    { pregunta: PREGUNTAS_ENCUESTA[1], value: q2, onChange: onChangeQ2, iconClassName: 'text-primary' },
    { pregunta: PREGUNTAS_ENCUESTA[2], value: q3, onChange: onChangeQ3, iconClassName: 'text-primary' },
    { pregunta: PREGUNTAS_ENCUESTA[3], value: q4, onChange: onChangeQ4, iconClassName: 'text-primary' },
  ];

  return (
    <>
      {preguntasEstrellas.map(({ pregunta, value, onChange, iconClassName }) => (
        <div key={pregunta.key} className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-3">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Sparkles className={cn('h-4 w-4', iconClassName)} />
              {pregunta.titulo}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">{pregunta.descripcion}</p>
          </div>

          <div className="flex items-center justify-center gap-2 sm:gap-4 pt-1">
            {[1, 2, 3, 4, 5].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => onChange(val)}
                className="flex flex-col items-center gap-1 group transition-transform active:scale-95"
              >
                <Star
                  className={cn(
                    'h-8 w-8 transition-colors',
                    val <= value
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-muted-foreground/30 group-hover:text-amber-300',
                  )}
                />
                <span className="text-[10px] text-muted-foreground group-hover:text-foreground font-medium">
                  {STAR_LABELS[val]}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}

      {/* Pregunta 5: Recomendación NPS (1 a 10) */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-3">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <HeartHandshake className="h-4 w-4 text-emerald-600" />
            {PREGUNTAS_ENCUESTA[4].titulo}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">{PREGUNTAS_ENCUESTA[4].descripcion}</p>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 pt-1">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => onChangeQ5(val)}
              className={cn(
                'h-10 rounded-lg text-xs font-bold transition-all border',
                q5 === val
                  ? 'bg-primary text-primary-foreground border-primary shadow-xs scale-105'
                  : 'bg-muted/40 border-border text-foreground hover:bg-accent',
              )}
            >
              {val}
            </button>
          ))}
        </div>
        <div className="flex justify-between text-[10px] text-muted-foreground px-1">
          <span>1 = Nada probable</span>
          <span>10 = Muy probable</span>
        </div>
      </div>

      {/* Comentarios abiertos */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-2">
        <Label htmlFor={idComentarios} className="text-xs font-bold text-foreground flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5 text-primary" />
          Comentarios y sugerencias (Opcional)
        </Label>
        <Textarea
          id={idComentarios}
          value={comentarios}
          onChange={(e) => onChangeComentarios(e.target.value)}
          placeholder="¿Qué fue lo que más te gustó? ¿Qué podemos mejorar?"
          rows={3}
          className="text-xs bg-background resize-none"
        />
      </div>
    </>
  );
}
