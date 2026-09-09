import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, ListPlus, CalendarPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { CanalActividad, CANALES_ACTIVIDAD, EntidadActividadTechLeap } from '../data/actividadesData';
import { useActividadesEntidad, registrarActividadTechLeap, eliminarActividadTechLeap } from '../data/actividadesStore';
import { TareaDialog } from './TareaDialog';
import { AgendarReunionDialog } from './AgendarReunionDialog';
import { TEXT_LIMITS } from '@/lib/validation';

interface ActividadesTareasPanelProps {
  entidadTipo: EntidadActividadTechLeap;
  entidadId: string;
  entidadNombre: string;
  /** Correo a prellenar como invitado al agendar una reunión — opcional, ver AgendarReunionDialog. */
  invitadoSugerido?: string;
}

/** Panel de Actividades — registro de lo que YA pasó (llamada, correo, reunión...), §5.8 de la
 * especificación. Las Tareas ("qué falta por hacer") viven en su propio apartado
 * (/tech-leap/tareas, ver TareasTechLeapPage.tsx) porque necesitan asignación a otra persona,
 * prioridad y un tablero propio — aquí solo se ofrece el atajo para crear una ya vinculada a
 * esta ficha, sin tener que ir a buscarla en el selector del apartado general. */
export function ActividadesTareasPanel({ entidadTipo, entidadId, entidadNombre, invitadoSugerido }: ActividadesTareasPanelProps) {
  const { currentUser } = useAuth();
  const responsable = currentUser?.email || 'Sistema';
  const items = useActividadesEntidad(entidadId);
  // Agendar reunión (Google Calendar real, §7) solo tiene sentido para Oportunidad y
  // Vinculación — Vacante/Candidato no lo pidieron y no tienen con quién reunirse todavía.
  const puedeAgendarReunion = entidadTipo === 'Oportunidad' || entidadTipo === 'Vinculacion';

  const [canal, setCanal] = useState<CanalActividad>('Llamada');
  const [comentario, setComentario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [crearTareaOpen, setCrearTareaOpen] = useState(false);
  const [agendarReunionOpen, setAgendarReunionOpen] = useState(false);

  const handleAgregar = async () => {
    if (!comentario.trim()) return;

    setGuardando(true);
    try {
      await registrarActividadTechLeap({ entidadTipo, entidadId, entidadNombre, canal, comentario: comentario.trim(), responsable });
      toast.success('Actividad registrada');
      setComentario('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al guardar', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id: string) => {
    try {
      await eliminarActividadTechLeap(id);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar', { description: message });
    }
  };

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* div, no <form>: este panel se embebe dentro del <form> principal de VacanteDialog /
          CandidatoDialog (edición) — un <form> anidado es HTML inválido y el comportamiento de
          submit/Enter entre navegadores no está garantizado. */}
      <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-2.5 shadow-sm">
        <div className="flex gap-2">
          <Select value={canal} onValueChange={(v) => setCanal(v as CanalActividad)}>
            <SelectTrigger className="h-8 flex-1 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {CANALES_ACTIVIDAD.map((c) => <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" size="sm" className="h-8 shrink-0 gap-1.5 text-xs" onClick={() => setCrearTareaOpen(true)}>
            <ListPlus className="h-3.5 w-3.5" /> Crear tarea
          </Button>
          {puedeAgendarReunion && (
            <Button type="button" variant="outline" size="sm" className="h-8 shrink-0 gap-1.5 text-xs" onClick={() => setAgendarReunionOpen(true)}>
              <CalendarPlus className="h-3.5 w-3.5" /> Agendar reunión
            </Button>
          )}
        </div>
        <Textarea
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          placeholder="Qué se hizo (llamada, correo, reunión...)"
          maxLength={TEXT_LIMITS.comentarioCorto}
          className="text-xs min-h-[50px]"
        />
        <Button type="button" size="sm" className="h-7 self-end text-xs" disabled={guardando} onClick={handleAgregar}>
          {guardando ? 'Guardando...' : 'Registrar actividad'}
        </Button>
      </div>

      <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto pr-1">
        {items.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">Todavía no hay actividades registradas.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="rounded-lg border border-border bg-card p-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground truncate">{item.canal}</span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[10px] text-muted-foreground">{item.createdAt.toLocaleDateString('es-CO')}</span>
                  <button type="button" onClick={() => handleEliminar(item.id)} className="text-muted-foreground hover:text-destructive transition-colors" title="Eliminar">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <p className="mt-1.5 text-muted-foreground">{item.comentario}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Por {item.responsable}</p>
            </div>
          ))
        )}
      </div>

      <TareaDialog
        open={crearTareaOpen}
        onOpenChange={setCrearTareaOpen}
        entidadFija={{ tipo: entidadTipo, id: entidadId, nombre: entidadNombre }}
      />
      {puedeAgendarReunion && (
        <AgendarReunionDialog
          open={agendarReunionOpen}
          onOpenChange={setAgendarReunionOpen}
          entidadTipo={entidadTipo}
          entidadId={entidadId}
          entidadNombre={entidadNombre}
          invitadoSugerido={invitadoSugerido}
        />
      )}
    </div>
  );
}
