import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, CheckCircle2, Circle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  CanalActividad,
  CANALES_ACTIVIDAD,
  EntidadActividadTechLeap,
  TipoRegistroActividad,
  esTareaVencida,
} from '../data/actividadesData';
import {
  useActividadesEntidad,
  registrarActividadTechLeap,
  crearTareaTechLeap,
  actualizarEstadoTareaTechLeap,
  eliminarActividadTechLeap,
} from '../data/actividadesStore';

interface ActividadesTareasPanelProps {
  entidadTipo: EntidadActividadTechLeap;
  entidadId: string;
  entidadNombre: string;
}

/** Panel reutilizable de Actividades/Tareas (§5.8 de la especificación) — se embebe en la
 * ficha de detalle de Empresa, Oportunidad, Vacante, Candidato y Vinculación. */
export function ActividadesTareasPanel({ entidadTipo, entidadId, entidadNombre }: ActividadesTareasPanelProps) {
  const { currentUser } = useAuth();
  const responsable = currentUser?.email || 'Sistema';
  const items = useActividadesEntidad(entidadId);

  const [modo, setModo] = useState<TipoRegistroActividad>('Actividad');
  const [canal, setCanal] = useState<CanalActividad>('Llamada');
  const [comentario, setComentario] = useState('');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [guardando, setGuardando] = useState(false);

  const handleAgregar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comentario.trim()) return;
    if (modo === 'Tarea' && !fechaVencimiento) {
      toast.error('Selecciona la fecha de vencimiento de la tarea.');
      return;
    }

    setGuardando(true);
    try {
      if (modo === 'Actividad') {
        await registrarActividadTechLeap({ entidadTipo, entidadId, entidadNombre, canal, comentario: comentario.trim(), responsable });
        toast.success('Actividad registrada');
      } else {
        await crearTareaTechLeap({ entidadTipo, entidadId, entidadNombre, comentario: comentario.trim(), responsable, fechaVencimiento });
        toast.success('Tarea creada');
      }
      setComentario('');
      setFechaVencimiento('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al guardar', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const handleToggleTarea = async (id: string, estadoActual: string | undefined) => {
    try {
      await actualizarEstadoTareaTechLeap(id, estadoActual === 'Completada' ? 'Pendiente' : 'Completada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar la tarea', { description: message });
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
      <form onSubmit={handleAgregar} className="flex flex-col gap-2 rounded-lg border border-border bg-card p-2.5 shadow-sm">
        <div className="flex gap-2">
          <Select value={modo} onValueChange={(v) => setModo(v as TipoRegistroActividad)}>
            <SelectTrigger className="h-8 w-[110px] shrink-0 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Actividad" className="text-xs">Actividad</SelectItem>
              <SelectItem value="Tarea" className="text-xs">Tarea</SelectItem>
            </SelectContent>
          </Select>
          {modo === 'Actividad' ? (
            <Select value={canal} onValueChange={(v) => setCanal(v as CanalActividad)}>
              <SelectTrigger className="h-8 flex-1 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CANALES_ACTIVIDAD.map((c) => <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <Input type="date" value={fechaVencimiento} onChange={(e) => setFechaVencimiento(e.target.value)} className="h-8 flex-1 text-xs" />
          )}
        </div>
        <Textarea
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          placeholder={modo === 'Actividad' ? 'Qué se hizo (llamada, correo, reunión...)' : 'Qué hay que hacer...'}
          className="text-xs min-h-[50px]"
        />
        <Button type="submit" size="sm" className="h-7 self-end text-xs" disabled={guardando}>
          {guardando ? 'Guardando...' : modo === 'Actividad' ? 'Registrar actividad' : 'Crear tarea'}
        </Button>
      </form>

      <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto pr-1">
        {items.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">Todavía no hay actividades ni tareas registradas.</p>
        ) : (
          items.map((item) => {
            const vencida = esTareaVencida(item);
            const completada = item.tipo === 'Tarea' && item.estado === 'Completada';
            return (
              <div key={item.id} className={cn('rounded-lg border p-2.5 shadow-sm', vencida ? 'border-destructive/40 bg-destructive/5' : 'border-border bg-card')}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {item.tipo === 'Tarea' && (
                      <button type="button" onClick={() => handleToggleTarea(item.id, item.estado)} title={completada ? 'Marcar pendiente' : 'Marcar completada'} className="shrink-0">
                        {completada ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> : <Circle className="h-3.5 w-3.5 text-muted-foreground" />}
                      </button>
                    )}
                    <span className="font-semibold text-foreground truncate">{item.tipo === 'Actividad' ? item.canal : 'Tarea'}</span>
                    {vencida && <span className="shrink-0 rounded-full border border-destructive/40 bg-destructive/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-destructive">Vencida</span>}
                    {completada && <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Completada</span>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="text-[10px] text-muted-foreground">
                      {item.tipo === 'Tarea' && item.fechaVencimiento
                        ? `Vence ${new Date(item.fechaVencimiento).toLocaleDateString()}`
                        : item.createdAt.toLocaleDateString()}
                    </span>
                    <button type="button" onClick={() => handleEliminar(item.id)} className="text-muted-foreground hover:text-destructive transition-colors" title="Eliminar">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <p className={cn('mt-1.5 text-muted-foreground', completada && 'line-through opacity-70')}>{item.comentario}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Por {item.responsable}</p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
