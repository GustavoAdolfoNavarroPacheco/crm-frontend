import { useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Trash2, ListPlus, CalendarPlus, Phone, Mail, Users, MessageSquare, Send, MessageCircle, MoreHorizontal, NotebookPen,
  type LucideIcon,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CONTROL_AREA } from '@/components/shared/formulario/estilos';
import { cn } from '@/lib/utils';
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

/** Ícono de cada canal, para reconocer la actividad de un vistazo en el timeline. */
const ICONO_CANAL: Record<CanalActividad, LucideIcon> = {
  Llamada: Phone,
  Correo: Mail,
  'Reunión': Users,
  Entrevista: MessageSquare,
  'Envío de perfil': Send,
  'Retroalimentación': MessageCircle,
  Otro: MoreHorizontal,
};

/** Panel de Actividades — registro de lo que YA pasó (llamada, correo, reunión...), §5.8 de la
 * especificación. Las Tareas ("qué falta por hacer") viven en su propio apartado
 * (/tech-leap/tareas, ver TareasTechLeapPage.tsx) porque necesitan asignación a otra persona,
 * prioridad y un tablero propio — aquí solo se ofrece el atajo para crear una ya vinculada a
 * esta ficha, sin tener que ir a buscarla en el selector del apartado general. */
export function ActividadesTareasPanel({ entidadTipo, entidadId, entidadNombre, invitadoSugerido }: ActividadesTareasPanelProps) {
  const { currentUser } = useAuth();
  const { allowedUsers } = useData();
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
  const [porEliminar, setPorEliminar] = useState<string | null>(null);

  const nombreDe = (correo: string) => allowedUsers.find((u) => u.email.toLowerCase() === correo.toLowerCase())?.nombre || correo;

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

  // Ctrl/Cmd + Enter registra sin tomar el mouse; Enter solo sigue haciendo salto de línea.
  const handleTecla = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (!guardando) void handleAgregar();
    }
  };

  const handleEliminar = async () => {
    if (!porEliminar) return;
    try {
      await eliminarActividadTechLeap(porEliminar);
      toast.success('Actividad eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar', { description: message });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* div, no <form>: este panel se embebe dentro del <form> principal de VacanteDialog /
          CandidatoDialog (edición) — un <form> anidado es HTML inválido y el comportamiento de
          submit/Enter entre navegadores no está garantizado. */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-foreground">Registrar actividad</p>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={canal} onValueChange={(v) => setCanal(v as CanalActividad)}>
              <SelectTrigger aria-label="Canal de la actividad" className="h-8 w-[185px] gap-2 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CANALES_ACTIVIDAD.map((c) => {
                  const Icono = ICONO_CANAL[c];
                  return (
                    <SelectItem key={c} value={c} className="text-xs">
                      <span className="flex items-center gap-2"><Icono className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />{c}</span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setCrearTareaOpen(true)}>
              <ListPlus className="h-3.5 w-3.5" aria-hidden="true" /> Crear tarea
            </Button>
            {puedeAgendarReunion && (
              <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setAgendarReunionOpen(true)}>
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" /> Agendar reunión
              </Button>
            )}
          </div>
        </div>

        <Textarea
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          onKeyDown={handleTecla}
          placeholder="¿Qué se hizo? Ej.: se llamó al interlocutor y confirmó el perfil."
          maxLength={TEXT_LIMITS.comentarioCorto}
          aria-label="Descripción de la actividad"
          className={cn(CONTROL_AREA, 'min-h-[72px]')}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            <kbd className="rounded border border-border bg-muted px-1 font-sans">Ctrl</kbd> + <kbd className="rounded border border-border bg-muted px-1 font-sans">Enter</kbd> para registrar
          </span>
          <Button type="button" size="sm" className="h-9" disabled={guardando || !comentario.trim()} onClick={handleAgregar}>
            {guardando ? 'Guardando...' : 'Registrar actividad'}
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <NotebookPen className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Todavía no hay actividades registradas.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {items.length === 1 ? '1 actividad' : `${items.length} actividades`}
          </p>
          <ol className="flex flex-col">
            {items.map((item, indice) => {
              const Icono = ICONO_CANAL[item.canal] ?? MoreHorizontal;
              return (
                <li
                  key={item.id}
                  className="group relative flex gap-3 pb-4 last:pb-0 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards motion-reduce:animate-none"
                  style={{ animationDelay: `${Math.min(indice, 10) * 30}ms` }}
                >
                  {/* Línea que une los íconos del timeline (no se dibuja bajo el último). */}
                  <span className="absolute bottom-0 left-4 top-9 w-px bg-border group-last:hidden" aria-hidden="true" />
                  <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
                    <Icono className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 rounded-lg border border-border bg-card px-3.5 py-2.5 transition-colors group-hover:border-foreground/20">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-foreground">{item.canal}</p>
                      <div className="flex shrink-0 items-center gap-1">
                        <time className="text-xs tabular-nums text-muted-foreground" dateTime={item.createdAt.toISOString()}>
                          {item.createdAt.toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                        </time>
                        <button
                          type="button"
                          onClick={() => setPorEliminar(item.id)}
                          className="rounded-md p-1 text-muted-foreground opacity-0 transition-[opacity,color] hover:text-destructive focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100"
                          aria-label={`Eliminar actividad: ${item.canal}`}
                          title="Eliminar"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 whitespace-pre-line wrap-break-word text-sm text-muted-foreground">{item.comentario}</p>
                    <p className="mt-1.5 text-xs text-muted-foreground">Por {nombreDe(item.responsable)}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <ConfirmDialog
        open={porEliminar !== null}
        onOpenChange={(abierto) => { if (!abierto) setPorEliminar(null); }}
        title="Eliminar actividad"
        description="La actividad se quitará del registro de esta ficha. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        destructive
        onConfirm={handleEliminar}
      />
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
