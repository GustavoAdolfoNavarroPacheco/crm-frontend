import { useState } from 'react';
import { CalendarDays, Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { RANGO_VACIO, describirRango, fechaISO, type RangoFechas } from './formatos';

interface Preset {
  id: string;
  etiqueta: string;
  rango: () => RangoFechas;
}

function haceDias(n: number): RangoFechas {
  const hoy = new Date();
  const desde = new Date(hoy);
  desde.setDate(desde.getDate() - (n - 1));
  return { desde: fechaISO(desde), hasta: fechaISO(hoy) };
}

const PRESETS: Preset[] = [
  { id: '7d', etiqueta: 'Últimos 7 días', rango: () => haceDias(7) },
  { id: '30d', etiqueta: 'Últimos 30 días', rango: () => haceDias(30) },
  { id: '90d', etiqueta: 'Últimos 90 días', rango: () => haceDias(90) },
  {
    id: 'mes',
    etiqueta: 'Este mes',
    rango: () => {
      const hoy = new Date();
      return { desde: fechaISO(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: fechaISO(hoy) };
    },
  },
  {
    id: 'anio',
    etiqueta: 'Este año',
    rango: () => {
      const hoy = new Date();
      return { desde: `${hoy.getFullYear()}-01-01`, hasta: fechaISO(hoy) };
    },
  },
  {
    id: 'anio-ant',
    etiqueta: 'Año anterior',
    rango: () => {
      const y = new Date().getFullYear() - 1;
      return { desde: `${y}-01-01`, hasta: `${y}-12-31` };
    },
  },
];

function presetActivo(rango: RangoFechas): Preset | undefined {
  return PRESETS.find((p) => {
    const r = p.rango();
    return r.desde === rango.desde && r.hasta === rango.hasta;
  });
}

interface FiltroPeriodoProps {
  valor: RangoFechas;
  onChange: (rango: RangoFechas) => void;
}

/**
 * Selector de período único para Métricas y Reportes: rangos rápidos (un clic, y habilitan la
 * comparación "vs período anterior" de los KPIs porque siempre tienen inicio y fin) más un
 * rango personalizado. El botón muestra el período elegido en vez de un genérico "Fecha".
 */
export function FiltroPeriodo({ valor, onChange }: FiltroPeriodoProps) {
  const [abierto, setAbierto] = useState(false);
  const activo = !!(valor.desde || valor.hasta);
  const preset = presetActivo(valor);

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            'h-9 max-w-full gap-2 bg-card px-3 text-xs font-medium',
            activo && 'border-primary/40 bg-primary/5 text-foreground hover:bg-primary/10',
          )}
        >
          <CalendarDays className={cn('!size-3.5', activo && 'text-primary')} />
          <span className="truncate">{preset?.etiqueta ?? describirRango(valor)}</span>
          <ChevronDown className="!size-3.5 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(340px,calc(100vw-2rem))] p-0">
        <div className="grid grid-cols-2 gap-1 p-2">
          <OpcionPeriodo
            etiqueta="Todo el período"
            seleccionada={!activo}
            onClick={() => {
              onChange(RANGO_VACIO);
              setAbierto(false);
            }}
          />
          {PRESETS.map((p) => (
            <OpcionPeriodo
              key={p.id}
              etiqueta={p.etiqueta}
              seleccionada={preset?.id === p.id}
              onClick={() => {
                onChange(p.rango());
                setAbierto(false);
              }}
            />
          ))}
        </div>
        <div className="border-t border-border p-3">
          <p className="mb-2 text-xs font-semibold text-foreground">Personalizado</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
              Desde
              <Input
                type="date"
                value={valor.desde}
                max={valor.hasta || undefined}
                onChange={(e) => onChange({ ...valor, desde: e.target.value })}
                className="h-8 px-2 text-xs md:text-xs"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
              Hasta
              <Input
                type="date"
                value={valor.hasta}
                min={valor.desde || undefined}
                onChange={(e) => onChange({ ...valor, hasta: e.target.value })}
                className="h-8 px-2 text-xs md:text-xs"
              />
            </label>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function OpcionPeriodo({ etiqueta, seleccionada, onClick }: { etiqueta: string; seleccionada: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-8 items-center justify-between gap-2 rounded-md px-2.5 text-left text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
        seleccionada ? 'bg-primary/10 font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      {etiqueta}
      {seleccionada && <Check className="h-3.5 w-3.5 text-primary" />}
    </button>
  );
}
