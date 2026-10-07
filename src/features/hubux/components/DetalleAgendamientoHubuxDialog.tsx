import { useEffect, useState } from 'react';
import { CalendarClock, CalendarDays, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  CampoFormulario,
  FormularioDialogo,
  SeccionFormulario,
  SelectorSegmentado,
} from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA } from '@/components/shared/formulario/estilos';
import { TEXT_LIMITS } from '@/lib/validation';
import { EspacioHubux } from '../data/espaciosHubuxData';
import {
  AgendamientoHubux,
  ESTADOS_AGENDAMIENTO_HUBUX,
  EstadoAgendamientoHubux,
  formatHora12h,
} from '../data/agendamientosHubuxData';
import { actualizarAgendamientoHubux, eliminarAgendamientoHubux } from '../data/agendamientosHubuxStore';
import { HistorialAgendamientoHubux } from './HistorialAgendamientosHubux';

interface DetalleAgendamientoHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agendamiento: AgendamientoHubux | null;
  espacio: EspacioHubux | undefined;
}

const formatoFechaLarga = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

function fechaLegible(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return y ? formatoFechaLarga.format(new Date(y, m - 1, d)) : iso;
}

/** Ficha de un agendamiento: editar estado/cliente/observaciones, eliminarlo y ver su historial
 * (cada guardado o eliminación queda registrado con quién y cuándo). */
export function DetalleAgendamientoHubuxDialog({ open, onOpenChange, agendamiento, espacio }: DetalleAgendamientoHubuxDialogProps) {
  const { currentUser } = useAuth();
  const [estado, setEstado] = useState<EstadoAgendamientoHubux>('Reservado');
  const [cliente, setCliente] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  useEffect(() => {
    if (agendamiento) {
      setEstado(agendamiento.estado);
      setCliente(agendamiento.cliente || '');
      setObservaciones(agendamiento.observaciones || '');
    }
  }, [agendamiento]);

  if (!agendamiento) return null;

  const usuario = currentUser?.email || 'Sistema';
  const espacioNombre = espacio?.nombre || 'Espacio';

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await actualizarAgendamientoHubux(
        agendamiento,
        {
          estado,
          cliente: cliente.trim() || undefined,
          observaciones: observaciones.trim() || undefined,
        },
        usuario,
        espacioNombre,
      );
      toast.success('Agendamiento actualizado');
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar el agendamiento', { description: message });
    } finally {
      setLoading(false);
    }
  };

  const handleEliminar = async () => {
    try {
      await eliminarAgendamientoHubux(agendamiento, usuario, espacioNombre);
      toast.success('Agendamiento eliminado', { description: 'Queda registrado en el historial.' });
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar el agendamiento', { description: message });
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={CalendarDays}
      titulo={espacioNombre}
      descripcion="Edita el agendamiento o revisa sus cambios."
      tamano="sm"
      onSubmit={handleGuardar}
      textoEnviar="Guardar cambios"
      enviando={loading}
      accionesEncabezado={
        <button
          type="button"
          onClick={() => setConfirmarEliminar(true)}
          aria-label="Eliminar agendamiento"
          title="Eliminar agendamiento"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground outline-hidden transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      }
      extra={
        <ConfirmDialog
          open={confirmarEliminar}
          onOpenChange={setConfirmarEliminar}
          title="Eliminar agendamiento"
          description={`¿Estás segura de eliminar este agendamiento de "${espacioNombre}"? Quedará registrado en el historial.`}
          onConfirm={handleEliminar}
        />
      }
    >
      <SeccionFormulario titulo="Agendamiento">
        <p className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-sm text-muted-foreground">
          <CalendarClock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="inline-block first-letter:uppercase">{fechaLegible(agendamiento.fecha)}</span>
          <span>
            · {formatHora12h(agendamiento.horaInicio)}–{formatHora12h(agendamiento.horaFin)}
          </span>
        </p>
        <CampoFormulario id="det-estado" label="Estado">
          <SelectorSegmentado<EstadoAgendamientoHubux>
            id="det-estado"
            etiqueta="Estado"
            opciones={ESTADOS_AGENDAMIENTO_HUBUX}
            valor={estado}
            onChange={setEstado}
          />
        </CampoFormulario>
        <CampoFormulario id="det-cliente" label="Cliente">
          <Input
            id="det-cliente"
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
            maxLength={TEXT_LIMITS.nombreCorto}
            placeholder="Quién ocupa el espacio"
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="det-observaciones" label="Observaciones">
          <Textarea
            id="det-observaciones"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            maxLength={TEXT_LIMITS.comentarioCorto}
            className={cn(CONTROL_AREA, 'min-h-[64px]')}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Historial">
        <HistorialAgendamientoHubux agendamientoId={agendamiento.id} />
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
