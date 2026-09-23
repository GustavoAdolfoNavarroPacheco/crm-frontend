import { useMemo, useState } from 'react';
import { ArrowRight, CalendarPlus, History, PencilLine, Search, Trash2, type LucideIcon } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import { ChipOpcion } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { formatHora12h } from '../data/agendamientosHubuxData';
import {
  ACCIONES_HISTORIAL_AGENDAMIENTO_HUBUX,
  AccionHistorialAgendamientoHubux,
  EventoHistorialAgendamientoHubux,
} from '../data/historialAgendamientosHubuxData';
import { useHistorialAgendamientoHubux, useHistorialAgendamientosRecienteHubux } from '../data/agendamientosHubuxStore';

/** Tope de registros del panel general: suficiente para varias semanas de operación del área
 * (12 espacios, una sola usuaria) sin traer toda la colección, que crece para siempre. */
const LIMITE_HISTORIAL_GENERAL = 300;

const ICONO_ACCION: Record<AccionHistorialAgendamientoHubux, LucideIcon> = {
  Creado: CalendarPlus,
  Modificado: PencilLine,
  Eliminado: Trash2,
};

const formatoFechaEvento = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
const formatoMomento = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const formatoDia = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

function fechaISOaTexto(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return y ? formatoFechaEvento.format(new Date(y, m - 1, d)) : iso;
}

function hace(fecha: Date): string {
  const minutos = Math.round((Date.now() - fecha.getTime()) / 60000);
  if (minutos < 1) return 'hace un momento';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  return formatoMomento.format(fecha);
}

/** Nombre de quien hizo el cambio (del directorio de usuarios), o su correo si no está. */
function useNombreUsuario() {
  const { allowedUsers } = useData();
  return (correo: string) => allowedUsers.find((u) => u.email === correo)?.nombre || correo;
}

interface EventoHistorialProps {
  evento: EventoHistorialAgendamientoHubux;
  /** En la ficha de un agendamiento ya se sabe cuál es: no se repite espacio/fecha/hora. */
  mostrarDetalle: boolean;
  nombreUsuario: (correo: string) => string;
  /** El último de la lista no dibuja la línea que lo une con el siguiente. */
  ultimo: boolean;
}

function EventoHistorial({ evento, mostrarDetalle, nombreUsuario, ultimo }: EventoHistorialProps) {
  const Icono = ICONO_ACCION[evento.accion];
  const eliminado = evento.accion === 'Eliminado';
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!ultimo && <span aria-hidden="true" className="absolute bottom-0 left-4 top-9 w-px bg-border" />}
      <span
        className={cn(
          'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
          eliminado ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
        )}
      >
        <Icono className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <span className="text-sm font-medium text-foreground">
            {evento.accion}
            <span className="font-normal text-muted-foreground"> por {nombreUsuario(evento.usuario)}</span>
          </span>
          <time dateTime={evento.createdAt.toISOString()} title={evento.createdAt.toLocaleString('es-CO')} className="text-xs text-muted-foreground">
            {hace(evento.createdAt)}
          </time>
        </p>
        {mostrarDetalle && (
          <p className={cn('mt-0.5 text-xs text-muted-foreground', eliminado && 'line-through decoration-muted-foreground/50')}>
            <span className="font-medium text-foreground">{evento.espacioNombre}</span>
            {' · '}
            <span className="inline-block first-letter:uppercase">{fechaISOaTexto(evento.fecha)}</span>
            {' · '}
            {formatHora12h(evento.horaInicio)}–{formatHora12h(evento.horaFin)}
            {evento.cliente ? ` · ${evento.cliente}` : ''}
          </p>
        )}
        {evento.cambios && evento.cambios.length > 0 && (
          <ul className="mt-1.5 flex flex-col gap-1 rounded-md border border-border bg-muted/30 px-2.5 py-2">
            {evento.cambios.map((c) => (
              <li key={c.campo} className="flex flex-wrap items-center gap-x-1.5 text-xs">
                <span className="font-medium text-foreground">{c.campo}:</span>
                <span className="text-muted-foreground">{c.antes}</span>
                <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="text-foreground">{c.despues}</span>
              </li>
            ))}
          </ul>
        )}
        {evento.serieId && evento.accion === 'Creado' && mostrarDetalle && (
          <p className="mt-1 text-[11px] text-muted-foreground">Parte de un agendamiento en lote.</p>
        )}
      </div>
    </li>
  );
}

function SinHistorial({ texto }: { texto: string }) {
  return (
    <p className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
      <History className="h-5 w-5" aria-hidden="true" />
      {texto}
    </p>
  );
}

/** Historial de un agendamiento, para su ficha de detalle. */
export function HistorialAgendamientoHubux({ agendamientoId }: { agendamientoId: string }) {
  const eventos = useHistorialAgendamientoHubux(agendamientoId);
  const nombreUsuario = useNombreUsuario();
  if (eventos.length === 0) return <SinHistorial texto="Sin cambios registrados todavía." />;
  return (
    <ol className="flex flex-col">
      {eventos.map((e, i) => (
        <EventoHistorial key={e.id} evento={e} mostrarDetalle={false} nombreUsuario={nombreUsuario} ultimo={i === eventos.length - 1} />
      ))}
    </ol>
  );
}

type FiltroAccion = AccionHistorialAgendamientoHubux | 'Todos';

interface HistorialAgendamientosHubuxSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Panel con el historial de todos los agendamientos — incluye los eliminados, que ya no tienen
 * ficha donde consultarlos. Agrupado por día, con filtro por acción y búsqueda por espacio o
 * cliente.
 */
export function HistorialAgendamientosHubuxSheet({ open, onOpenChange }: HistorialAgendamientosHubuxSheetProps) {
  const eventos = useHistorialAgendamientosRecienteHubux(LIMITE_HISTORIAL_GENERAL, open);
  const nombreUsuario = useNombreUsuario();
  const [filtro, setFiltro] = useState<FiltroAccion>('Todos');
  const [busqueda, setBusqueda] = useState('');

  const grupos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const filtrados = eventos.filter(
      (e) =>
        (filtro === 'Todos' || e.accion === filtro) &&
        (q === '' || e.espacioNombre.toLowerCase().includes(q) || (e.cliente ?? '').toLowerCase().includes(q)),
    );
    const porDia = new Map<string, EventoHistorialAgendamientoHubux[]>();
    filtrados.forEach((e) => {
      const dia = formatoDia.format(e.createdAt);
      porDia.set(dia, [...(porDia.get(dia) ?? []), e]);
    });
    return [...porDia];
  }, [eventos, filtro, busqueda]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 border-l border-border p-0 sm:max-w-lg dark:bg-zinc-900 shadow-[-16px_0_40px_-12px_rgba(0,0,0,0.35),inset_0_10px_10px_-10px_rgba(0,0,0,0.25)] dark:shadow-[-16px_0_40px_-8px_rgba(0,0,0,0.75),inset_0_10px_10px_-10px_rgba(0,0,0,0.8)] [clip-path:inset(0_0_0_-80px)]"
        style={{ top: '4rem', height: 'calc(100% - 4rem)' }}
        // Mismo ajuste que los demás paneles de Hubux: no cubre la barra superior ni el sidebar.
        // La sombra se recorta arriba (clip-path) para que el panel quede visualmente bajo la barra,
        // que a su vez proyecta su sombra sobre él (inset superior).
        overlayStyle={{ top: '4rem', height: 'calc(100% - 4rem)', left: '3.5rem' }}
      >
        <SheetHeader className="shrink-0 space-y-1 border-b border-border px-6 pb-4 pt-5 text-left">
          <SheetTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-primary" />
            Historial de agendamientos
          </SheetTitle>
          <SheetDescription className="text-[13px]">Quién creó, cambió o eliminó cada agendamiento, y cuándo.</SheetDescription>
          <div className="flex flex-col gap-2.5 pt-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por espacio o cliente…"
                aria-label="Buscar en el historial"
                className={cn(CONTROL, 'pl-9')}
              />
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por acción">
              {(['Todos', ...ACCIONES_HISTORIAL_AGENDAMIENTO_HUBUX] as FiltroAccion[]).map((a) => (
                <ChipOpcion key={a} activo={filtro === a} onClick={() => setFiltro(a)}>
                  {a === 'Todos' ? 'Todos' : `${a}s`}
                </ChipOpcion>
              ))}
            </div>
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {grupos.length === 0 ? (
            <SinHistorial texto={eventos.length === 0 ? 'Todavía no hay cambios registrados.' : 'Ningún registro coincide con los filtros.'} />
          ) : (
            <div className="flex flex-col gap-5">
              {grupos.map(([dia, lista]) => (
                <section key={dia} aria-label={dia}>
                  <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">{dia}</h3>
                  <ol className="flex flex-col">
                    {lista.map((e, i) => (
                      <EventoHistorial key={e.id} evento={e} mostrarDetalle nombreUsuario={nombreUsuario} ultimo={i === lista.length - 1} />
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}
          {eventos.length >= LIMITE_HISTORIAL_GENERAL && (
            <p className="pt-4 text-center text-xs text-muted-foreground">Se muestran los últimos {LIMITE_HISTORIAL_GENERAL} registros.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
