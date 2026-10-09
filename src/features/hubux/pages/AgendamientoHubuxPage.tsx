import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileSpreadsheet, History, Plus, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEspaciosHubux } from '../data/espaciosHubuxStore';
import { useAgendamientosHubux } from '../data/agendamientosHubuxStore';
import { ESTADO_AGENDAMIENTO_HUBUX_COLOR } from '../data/agendamientosHubuxData';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { AgendamientoHubux } from '../data/agendamientosHubuxData';
import { AgendamientoGridHubux } from '../components/AgendamientoGridHubux';
import { NuevoAgendamientoHubuxDialog } from '../components/NuevoAgendamientoHubuxDialog';
import { NuevoAgendamientoManualHubuxDialog } from '../components/NuevoAgendamientoManualHubuxDialog';
import { HistorialAgendamientosHubuxSheet } from '../components/HistorialAgendamientosHubux';
import { ExportarOcupacionHubuxDialog } from '../components/ExportarOcupacionHubuxDialog';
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
  const [historialOpen, setHistorialOpen] = useState(false);
  const [exportarOpen, setExportarOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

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
          <Button type="button" variant="outline" size="icon" className="bg-card" aria-label="Día anterior" onClick={() => setFecha((f) => sumarDias(f, -1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            aria-label="Fecha del agendamiento"
            className="w-[160px] bg-card"
          />
          <Button type="button" variant="outline" size="icon" className="bg-card" aria-label="Día siguiente" onClick={() => setFecha((f) => sumarDias(f, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button type="button" variant="outline" className="bg-card" onClick={() => setFecha(hoyISO())}>
            Hoy
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" className="gap-1.5 bg-card" onClick={() => setExportarOpen(true)}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Exportar ocupación
          </Button>
          <Button type="button" variant="outline" className="gap-1.5 bg-card" onClick={() => setHistorialOpen(true)}>
            <History className="h-3.5 w-3.5" />
            Historial
          </Button>
          <Button type="button" variant="outline" className="gap-1.5 bg-card" onClick={() => setGestionarOpen(true)}>
            <Settings2 className="h-3.5 w-3.5" />
            Gestionar Espacios
          </Button>
          <Button type="button" className="gap-1.5" onClick={() => setManualOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Nuevo Agendamiento
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold capitalize text-foreground">{formatFechaLarga(fecha)}</p>
        <div className="flex flex-wrap gap-4 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 bg-muted/40" />
            Disponible
          </span>
          {(['Reservado', 'Confirmado', 'Bloqueado'] as const).map((estado) => (
            <span key={estado} className="flex items-center gap-1.5">
              <span className={`h-3 w-3 ${ESTADO_AGENDAMIENTO_HUBUX_COLOR[estado].fill}`} />
              {estado}
            </span>
          ))}
        </div>
      </div>

      <AgendamientoGridHubux
        espacios={espacios}
        agendamientos={agendamientos}
        fecha={fecha}
        onSeleccionCompleta={handleSeleccionCompleta}
        onCeldaOcupada={setDetalleAgendamiento}
      />

      <NuevoAgendamientoHubuxDialog
        open={!!crearInfo}
        onOpenChange={(v) => !v && setCrearInfo(null)}
        espacio={crearInfo?.espacio ?? null}
        fecha={fecha}
        horaInicio={crearInfo?.horaInicio ?? ''}
        horaFinInicial={crearInfo?.horaFin ?? ''}
        agendamientos={agendamientos}
      />

      <NuevoAgendamientoManualHubuxDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        espacios={espacios}
        agendamientos={agendamientos}
        fechaInicial={fecha}
      />

      <DetalleAgendamientoHubuxDialog
        open={!!detalleAgendamiento}
        onOpenChange={(v) => !v && setDetalleAgendamiento(null)}
        agendamiento={detalleAgendamiento}
        espacio={espacioDelDetalle}
      />

      <GestionarEspaciosHubuxSheet open={gestionarOpen} onOpenChange={setGestionarOpen} espacios={espaciosTodos} />
      <HistorialAgendamientosHubuxSheet open={historialOpen} onOpenChange={setHistorialOpen} />
      <ExportarOcupacionHubuxDialog
        open={exportarOpen}
        onOpenChange={setExportarOpen}
        espacios={espaciosTodos}
        agendamientos={agendamientos}
        fechaReferencia={fecha}
      />
    </div>
  );
}
