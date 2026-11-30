import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Building2, CalendarRange, FileText, FolderKanban, Handshake, ListChecks, MessagesSquare, UserRound, Wallet, type LucideIcon } from 'lucide-react';
import { EncabezadoGrupo } from '@/components/shared/dashboard/PanelDashboard';
import { diasEntre } from '../data/seguimientoRedCampus';
import type { EntidadHistorialRedCampus, EventoHistorialRedCampus } from '../data/redCampusData';

const ICONO: Record<EntidadHistorialRedCampus, LucideIcon> = {
  Aliado: Building2,
  Contacto: UserRound,
  Oportunidad: Handshake,
  Interaccion: MessagesSquare,
  Compromiso: ListChecks,
  Proyecto: FolderKanban,
  Actividad: CalendarRange,
  Financiero: Wallet,
  Movimiento: ArrowLeftRight,
  Documento: FileText,
};

const NOMBRE: Record<EntidadHistorialRedCampus, string> = {
  Aliado: 'aliado',
  Contacto: 'contacto',
  Oportunidad: 'oportunidad',
  Interaccion: 'interacción',
  Compromiso: 'compromiso',
  Proyecto: 'proyecto',
  Actividad: 'actividad',
  Financiero: 'presupuesto',
  Movimiento: 'movimiento',
  Documento: 'documento',
};

/** «Hoy», «Ayer» o «12 nov»: el encabezado de cada día de la línea de tiempo. */
function etiquetaDia(fecha: Date, hoy: Date): string {
  const dias = diasEntre(fecha, hoy);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

/** Hora del evento: relativa si es de la última hora; si no, la hora del día (el día ya lo da el encabezado del grupo). */
function horaEvento(fecha: Date, ahora: Date): string {
  const minutos = Math.floor((ahora.getTime() - fecha.getTime()) / 60000);
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  return fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
}

interface ActividadRecienteProps {
  eventos: EventoHistorialRedCampus[];
  nombreDe: (correo: string) => string;
}

/** «Actividad reciente» como en los demás Dashboards: la línea de tiempo agrupada por día; cada evento lleva a la ficha de su aliado. */
export function ActividadReciente({ eventos, nombreDe }: ActividadRecienteProps) {
  const navigate = useNavigate();
  const ahora = new Date();
  const dias: { dia: string; eventos: EventoHistorialRedCampus[] }[] = [];
  for (const e of eventos) {
    const dia = etiquetaDia(e.createdAt, ahora);
    const ultimo = dias[dias.length - 1];
    if (ultimo?.dia === dia) ultimo.eventos.push(e);
    else dias.push({ dia, eventos: [e] });
  }

  return (
    <>
      {dias.map(({ dia, eventos: delDia }) => (
        <div key={dia}>
          <EncabezadoGrupo titulo={dia} cantidad={delDia.length} />
          <ol className="relative ml-[1.35rem] border-l border-border">
            {delDia.map((e) => {
              const Icono = ICONO[e.entidadTipo] ?? FileText;
              const detalle = e.campo ? `${e.campo}: ${e.valorAnterior ?? '—'} → ${e.valorNuevo ?? '—'}` : nombreDe(e.responsable.toLowerCase());
              return (
                <li key={e.id} className="relative">
                  <button
                    type="button"
                    onClick={() => e.aliadoId && navigate(`/red-campus/aliados/${e.aliadoId}`)}
                    className="block w-full rounded-r-lg py-2 pl-5 pr-2.5 text-left transition-colors hover:bg-muted/40"
                  >
                    <span className="absolute -left-3 top-2 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-primary">
                      <Icono className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-[13px] font-medium text-foreground">{e.accion} · {NOMBRE[e.entidadTipo]}</span>
                      <time className="shrink-0 text-[11px] tabular-nums text-muted-foreground" dateTime={e.createdAt.toISOString()}>{horaEvento(e.createdAt, ahora)}</time>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{detalle}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </>
  );
}
