import { useState } from 'react';
import { AlertTriangle, CalendarCheck2, ChevronDown, Repeat } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { CampoFormulario, ChipOpcion, SelectorSegmentado } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { EspacioHubux } from '../data/espaciosHubuxData';
import {
  AgendamientoHubux,
  MAX_SEMANAS_REPETICION_HUBUX,
  SlotAgendamientoHubux,
  formatHora12h,
  sumarDiasISO,
} from '../data/agendamientosHubuxData';

const MODOS = ['Solo esta fecha', 'Cada semana'] as const;
type ModoRepeticion = (typeof MODOS)[number];
const SEMANAS_RAPIDAS = [4, 8, 12];

const formatoDia = new Intl.DateTimeFormat('es-CO', { weekday: 'long' });
const formatoFechaCorta = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
const formatoFechaLarga = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });

function aFecha(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

interface RepeticionSemanalHubuxProps {
  idBase: string;
  /** 1 = solo la fecha elegida. */
  semanas: number;
  onSemanas: (semanas: number) => void;
  fechaInicial: string;
}

/**
 * "Solo esta fecha" o "Cada semana" durante N semanas — el mismo día de la semana que la fecha
 * elegida (p. ej. todos los sábados). Pensado para el agendamiento semanal de salones que el área
 * hacía uno por uno.
 */
export function RepeticionSemanalHubux({ idBase, semanas, onSemanas, fechaInicial }: RepeticionSemanalHubuxProps) {
  const modo: ModoRepeticion = semanas > 1 ? 'Cada semana' : 'Solo esta fecha';
  const dia = fechaInicial ? formatoDia.format(aFecha(fechaInicial)) : null;
  const ultima = fechaInicial && semanas > 1 ? formatoFechaLarga.format(aFecha(sumarDiasISO(fechaInicial, (semanas - 1) * 7))) : null;

  return (
    <CampoFormulario id={`${idBase}-repeticion`} label="Repetición">
      <SelectorSegmentado<ModoRepeticion>
        id={`${idBase}-repeticion`}
        etiqueta="Repetición"
        opciones={MODOS}
        valor={modo}
        onChange={(m) => onSemanas(m === 'Cada semana' ? Math.max(semanas, SEMANAS_RAPIDAS[0]) : 1)}
      />
      {modo === 'Cada semana' && (
        <div className="flex flex-col gap-2 pt-1 animate-in fade-in-0 slide-in-from-top-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] text-muted-foreground">Durante</span>
            {SEMANAS_RAPIDAS.map((n) => (
              <ChipOpcion key={n} activo={semanas === n} onClick={() => onSemanas(n)}>
                {n} semanas
              </ChipOpcion>
            ))}
            <div className="relative w-24">
              <Input
                id={`${idBase}-semanas`}
                type="number"
                inputMode="numeric"
                min={2}
                max={MAX_SEMANAS_REPETICION_HUBUX}
                value={semanas}
                onChange={(e) => onSemanas(Math.max(2, Math.min(MAX_SEMANAS_REPETICION_HUBUX, Number(e.target.value) || 2)))}
                aria-label="Número de semanas"
                className={cn(CONTROL, 'h-8 pr-7 text-[13px] tabular-nums')}
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">sem</span>
            </div>
          </div>
          {dia && ultima && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Repeat className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              Cada <span className="font-medium text-foreground">{dia}</span> hasta el {ultima}.
            </p>
          )}
        </div>
      )}
    </CampoFormulario>
  );
}

interface ResumenLoteHubuxProps {
  libres: SlotAgendamientoHubux[];
  ocupados: { slot: SlotAgendamientoHubux; conflicto: AgendamientoHubux }[];
  espacios: EspacioHubux[];
}

/**
 * Cuántos agendamientos se van a crear y cuáles se omiten por chocar con algo ya agendado — se
 * ve antes de confirmar, así nunca se crea una serie "a ciegas".
 */
export function ResumenLoteHubux({ libres, ocupados, espacios }: ResumenLoteHubuxProps) {
  const [verOcupados, setVerOcupados] = useState(false);
  const nombreEspacio = (id: string) => espacios.find((e) => e.id === id)?.nombre ?? 'Espacio';
  const total = libres.length + ocupados.length;
  if (total === 0) return null;

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-3" aria-live="polite">
      <p className="flex items-center gap-2 text-sm text-foreground">
        <CalendarCheck2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        {libres.length > 0 ? (
          <span>
            Se {libres.length === 1 ? 'creará' : 'crearán'} <span className="font-semibold tabular-nums">{libres.length}</span>{' '}
            {libres.length === 1 ? 'agendamiento' : 'agendamientos'}
          </span>
        ) : (
          <span className="font-medium">Todos los horarios elegidos ya están ocupados</span>
        )}
      </p>
      {ocupados.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setVerOcupados((v) => !v)}
            aria-expanded={verOcupados}
            className="flex items-center gap-2 rounded text-left text-xs text-muted-foreground outline-hidden transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />
            <span>
              <span className="font-semibold tabular-nums text-foreground">{ocupados.length}</span>{' '}
              {ocupados.length === 1 ? 'se omitirá porque ese horario ya está ocupado' : 'se omitirán porque esos horarios ya están ocupados'}
            </span>
            <ChevronDown className={cn('ml-auto h-3.5 w-3.5 shrink-0 transition-transform', verOcupados && 'rotate-180')} aria-hidden="true" />
          </button>
          {verOcupados && (
            <ul className="flex flex-col gap-1 border-t border-border pt-2 animate-in fade-in-0 slide-in-from-top-1">
              {ocupados.map(({ slot, conflicto }) => (
                <li key={`${slot.espacioId}-${slot.fecha}`} className="flex flex-wrap items-baseline gap-x-1.5 text-xs">
                  <span className="font-medium text-foreground">{nombreEspacio(slot.espacioId)}</span>
                  <span className="text-muted-foreground first-letter:uppercase">{formatoFechaCorta.format(aFecha(slot.fecha))}</span>
                  <span className="text-muted-foreground">
                    · ocupado {formatHora12h(conflicto.horaInicio)}–{formatHora12h(conflicto.horaFin)}
                    {conflicto.cliente ? ` por ${conflicto.cliente}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
