import { ArrowRight, Clock } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CampoFormulario, ChipOpcion, FilaFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { START_HOUR, END_HOUR, toMinutes } from '../../data/calendarioData';

const HORA_OPTIONS = Array.from({ length: (END_HOUR - START_HOUR) * 2 + 1 }, (_, i) => {
  const totalMin = START_HOUR * 60 + i * 30;
  return `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
});
const HORA_INICIO_PRESETS = ['08:00', '14:00', '18:00'];
const DURACION_PRESETS = [1, 2, 3, 4];

interface SelectorHorarioProps {
  idBase: string;
  horaInicio: string;
  onHoraInicio: (hora: string) => void;
  duracionHoras: number;
  onDuracionHoras: (horas: number) => void;
  /** true = el usuario elige la hora de fin a mano en vez de una duración. */
  manual: boolean;
  onManual: (manual: boolean) => void;
  horaFinManual: string;
  onHoraFinManual: (hora: string) => void;
  horaFin: string;
  disabled?: boolean;
  /** Mensaje bajo el resumen (p. ej. "Usando el horario de los bloques seleccionados"). */
  nota?: string;
}

/**
 * Horario de una sesión de IA Academy: inicio (atajos + lista cada 30 min) y duración (atajos)
 * o, en modo manual, hora de fin. El resumen "08:00 → 10:00 · 2 h" confirma lo elegido sin
 * hacer cuentas. Compartido por "Nueva sesión" (formación) y "Crear sesión desde calendario".
 */
export function SelectorHorario({
  idBase,
  horaInicio,
  onHoraInicio,
  duracionHoras,
  onDuracionHoras,
  manual,
  onManual,
  horaFinManual,
  onHoraFinManual,
  horaFin,
  disabled = false,
  nota,
}: SelectorHorarioProps) {
  const minutos = Math.max(0, toMinutes(horaFin) - toMinutes(horaInicio));
  const duracionTexto = minutos % 60 === 0 ? `${minutos / 60} h` : `${Math.floor(minutos / 60)} h ${minutos % 60} min`;

  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-4 disabled:opacity-60">
      <FilaFormulario>
        <CampoFormulario id={`${idBase}-inicio`} label="Hora de inicio">
          <Select value={horaInicio} onValueChange={onHoraInicio} disabled={disabled}>
            <SelectTrigger id={`${idBase}-inicio`} className={`${CONTROL_SELECT} tabular-nums`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HORA_OPTIONS.map((h) => (
                <SelectItem key={h} value={h}>
                  {h}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex flex-wrap gap-1.5">
            {HORA_INICIO_PRESETS.map((h) => (
              <ChipOpcion key={h} activo={horaInicio === h} onClick={() => onHoraInicio(h)} disabled={disabled}>
                {h}
              </ChipOpcion>
            ))}
          </div>
        </CampoFormulario>

        {manual ? (
          <CampoFormulario
            id={`${idBase}-fin`}
            label="Hora de fin"
            accionLabel={<BotonModo manual onClick={() => onManual(false)} disabled={disabled} />}
          >
            <Select value={horaFinManual} onValueChange={onHoraFinManual} disabled={disabled}>
              <SelectTrigger id={`${idBase}-fin`} className={`${CONTROL_SELECT} tabular-nums`}>
                <SelectValue placeholder="Hora de fin" />
              </SelectTrigger>
              <SelectContent>
                {HORA_OPTIONS.filter((h) => toMinutes(h) > toMinutes(horaInicio)).map((h) => (
                  <SelectItem key={h} value={h}>
                    {h}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
        ) : (
          <CampoFormulario
            id={`${idBase}-duracion`}
            label="Duración"
            accionLabel={<BotonModo manual={false} onClick={() => onManual(true)} disabled={disabled} />}
          >
            <div id={`${idBase}-duracion`} className="flex h-10 flex-wrap items-center gap-1.5">
              {DURACION_PRESETS.map((d) => (
                <ChipOpcion key={d} activo={duracionHoras === d} onClick={() => onDuracionHoras(d)} disabled={disabled}>
                  {d} h
                </ChipOpcion>
              ))}
            </div>
          </CampoFormulario>
        )}
      </FilaFormulario>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-sm">
        <Clock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="font-medium tabular-nums text-foreground">{horaInicio}</span>
        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        <span className="font-medium tabular-nums text-foreground">{horaFin}</span>
        <span className="text-muted-foreground">· {minutos > 0 ? duracionTexto : 'horario inválido'}</span>
        {nota && <span className="basis-full text-xs text-muted-foreground">{nota}</span>}
      </div>
    </fieldset>
  );
}

function BotonModo({ manual, onClick, disabled }: { manual: boolean; onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded px-1 text-xs font-medium text-primary outline-hidden transition-colors hover:text-primary/80 hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
    >
      {manual ? 'Usar duración' : 'Elegir hora de fin'}
    </button>
  );
}
