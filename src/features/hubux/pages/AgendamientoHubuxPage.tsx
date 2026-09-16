import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Settings2, CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEspaciosHubux } from '../data/espaciosHubuxStore';
import { useAgendamientosHubux } from '../data/agendamientosHubuxStore';
import { ESTADO_AGENDAMIENTO_HUBUX_COLOR } from '../data/agendamientosHubuxData';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { AgendamientoHubux } from '../data/agendamientosHubuxData';
import { AgendamientoGridHubux } from '../components/AgendamientoGridHubux';
import { NuevoAgendamientoHubuxDialog } from '../components/NuevoAgendamientoHubuxDialog';
import { DetalleAgendamientoHubuxDialog } from '../components/DetalleAgendamientoHubuxDialog';
import { GestionarEspaciosHubuxSheet } from '../components/GestionarEspaciosHubuxSheet';

function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function sumarDias(fechaISO: string, dias: number): string {
  const [y, m, d] = fechaISO.split('-').map(Number);
  const fecha = new Date(y, m - 1, d);
  fecha.setDate(fecha.getDate() + dias);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
}

/** Próximo sábado desde hoy (o hoy mismo si hoy ya es sábado) — atajo directo al proceso que
 * Paola describió como su actividad crítica semanal. */
function proximoSabadoISO(): string {
  const d = new Date();
  const diasHastaSabado = (6 - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + diasHastaSabado);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatFechaLarga(fechaISO: string): string {
  const [y, m, d] = fechaISO.split('-').map(Number);
  const fecha = new Date(y, m - 1, d);
  return fecha.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function AgendamientoHubuxPage() {
  const espaciosTodos = useEspaciosHubux();
  const agendamientos = useAgendamientosHubux();
  const espacios = useMemo(() => espaciosTodos.filter((e) => e.activo), [espaciosTodos]);

  const [fecha, setFecha] = useState(hoyISO());
  const [gestionarOpen, setGestionarOpen] = useState(false);

  const [crearInfo, setCrearInfo] = useState<{ espacio: EspacioHubux; horaInicio: string; horaFin: string } | null>(null);
  const [detalleAgendamiento, setDetalleAgendamiento] = useState<AgendamientoHubux | null>(null);

  const handleSeleccionCompleta = (espacio: EspacioHubux, horaInicio: string, horaFin: string) => {
    setCrearInfo({ espacio, horaInicio, horaFin });
  };

  const espacioDelDetalle = detalleAgendamiento
    ? espaciosTodos.find((e) => e.id === detalleAgendamiento.espacioId)
    : undefined;

  return (
    <div className="flex flex-col gap-4">
      {/* El título "Agendamiento" ya no se repite aquí: lo muestra la barra superior (TopNavbar).
          Toolbar estandarizada al patrón de Empresas: mismo alto por defecto (h-10, sin overrides
          h-8/h-9/text-xs) y fondo blanco (bg-card) en inputs y botones outline. */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="icon" className="bg-card" onClick={() => setFecha((f) => sumarDias(f, -1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="w-[160px] bg-card"
          />
          <Button type="button" variant="outline" size="icon" className="bg-card" onClick={() => setFecha((f) => sumarDias(f, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button type="button" variant="outline" className="bg-card" onClick={() => setFecha(hoyISO())}>
            Hoy
          </Button>
          <Button type="button" variant="outline" className="gap-1.5 bg-card" onClick={() => setFecha(proximoSabadoISO())}>
            <CalendarClock className="h-3.5 w-3.5" />
            Próximo sábado
          </Button>
        </div>

        <Button type="button" variant="outline" className="gap-1.5 bg-card" onClick={() => setGestionarOpen(true)}>
          <Settings2 className="h-3.5 w-3.5" />
          Gestionar Espacios
        </Button>
      </div>

      <p className="text-sm font-semibold capitalize text-foreground">{formatFechaLarga(fecha)}</p>

      <AgendamientoGridHubux
        espacios={espacios}
        agendamientos={agendamientos}
        fecha={fecha}
        onSeleccionCompleta={handleSeleccionCompleta}
        onCeldaOcupada={setDetalleAgendamiento}
      />

      <div className="flex flex-wrap gap-4 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-dashed border-border/70" />
          Disponible
        </span>
        {(['Reservado', 'Confirmado', 'Bloqueado'] as const).map((estado) => (
          <span key={estado} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded border ${ESTADO_AGENDAMIENTO_HUBUX_COLOR[estado].fill} ${ESTADO_AGENDAMIENTO_HUBUX_COLOR[estado].border}`} />
            {estado}
          </span>
        ))}
      </div>

      <NuevoAgendamientoHubuxDialog
        open={!!crearInfo}
        onOpenChange={(v) => !v && setCrearInfo(null)}
        espacio={crearInfo?.espacio ?? null}
        fecha={fecha}
        horaInicio={crearInfo?.horaInicio ?? ''}
        horaFinInicial={crearInfo?.horaFin ?? ''}
      />

      <DetalleAgendamientoHubuxDialog
        open={!!detalleAgendamiento}
        onOpenChange={(v) => !v && setDetalleAgendamiento(null)}
        agendamiento={detalleAgendamiento}
        espacio={espacioDelDetalle}
      />

      <GestionarEspaciosHubuxSheet open={gestionarOpen} onOpenChange={setGestionarOpen} espacios={espaciosTodos} />
    </div>
  );
}
