import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CalendarPlus } from 'lucide-react';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { TEXT_LIMITS, dateInputMaxYearsFromNow } from '@/lib/validation';
import { EntidadActividadTechLeap } from '../data/actividadesData';
import { registrarActividadTechLeap } from '../data/actividadesStore';
import { crearEventoCalendar } from '@/services/googleWorkspaceService';
import { useGoogleWorkspaceAction } from '../hooks/useGoogleWorkspaceAction';

interface AgendarReunionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entidadTipo: EntidadActividadTechLeap;
  entidadId: string;
  entidadNombre: string;
  invitadoSugerido?: string;
}

/** Crea un evento REAL en el Google Calendar del usuario logueado (§7 de la especificación) —
 * a diferencia del "Outlook" simulado de IA Academy, esto sí llama a la API real. Requiere
 * conectar Google la primera vez (ver useGoogleWorkspaceAction). */
export function AgendarReunionDialog({ open, onOpenChange, entidadTipo, entidadId, entidadNombre, invitadoSugerido }: AgendarReunionDialogProps) {
  const { currentUser } = useAuth();
  const { ejecutar } = useGoogleWorkspaceAction();
  const responsable = currentUser?.email || 'Sistema';

  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState('');
  const [horaInicio, setHoraInicio] = useState('');
  const [horaFin, setHoraFin] = useState('');
  const [invitados, setInvitados] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (open) {
      setTitulo(`Reunión — ${entidadNombre}`);
      setFecha('');
      setHoraInicio('');
      setHoraFin('');
      setInvitados(invitadoSugerido || '');
      setDescripcion('');
    }
  }, [open, entidadNombre, invitadoSugerido]);

  const handleAgendar = async () => {
    if (!titulo.trim() || !fecha || !horaInicio || !horaFin) {
      toast.error('Completa título, fecha y horario de inicio/fin.');
      return;
    }
    const inicio = new Date(`${fecha}T${horaInicio}:00`);
    const fin = new Date(`${fecha}T${horaFin}:00`);
    if (fin <= inicio) {
      toast.error('La hora de fin debe ser posterior a la de inicio.');
      return;
    }

    setGuardando(true);
    try {
      const invitadosArr = invitados.split(',').map((s) => s.trim()).filter(Boolean);
      const resultado = await ejecutar((token) =>
        crearEventoCalendar(token, {
          titulo: titulo.trim(),
          descripcion: descripcion.trim() || undefined,
          inicioISO: inicio.toISOString(),
          finISO: fin.toISOString(),
          invitados: invitadosArr,
        }),
      );
      if (!resultado) return; // token expirado — ya se mostró el toast de reconectar

      await registrarActividadTechLeap({
        entidadTipo,
        entidadId,
        entidadNombre,
        canal: 'Reunión',
        comentario: `Reunión agendada en Google Calendar: "${titulo.trim()}" — ${fecha} de ${horaInicio} a ${horaFin}.`,
        responsable,
      });

      toast.success('Reunión agendada en Google Calendar', {
        description: 'Se registró también como actividad.',
        action: { label: 'Ver evento', onClick: () => window.open(resultado.htmlLink, '_blank', 'noopener,noreferrer') },
      });
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo agendar la reunión', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <CalendarPlus className="h-4 w-4 text-primary" />
            Agendar reunión en Google Calendar
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3 text-xs">
          <div>
            <Label className="font-semibold text-foreground">Título</Label>
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={TEXT_LIMITS.titulo} className="mt-1 h-8 text-xs" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label className="font-semibold text-foreground">Fecha</Label>
              <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} max={dateInputMaxYearsFromNow(3)} className="mt-1 h-8 text-xs" />
            </div>
            <div>
              <Label className="font-semibold text-foreground">Inicio</Label>
              <Input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} className="mt-1 h-8 text-xs" />
            </div>
            <div>
              <Label className="font-semibold text-foreground">Fin</Label>
              <Input type="time" value={horaFin} onChange={(e) => setHoraFin(e.target.value)} className="mt-1 h-8 text-xs" />
            </div>
          </div>
          <div>
            <Label className="font-semibold text-foreground">Invitados (correos separados por coma)</Label>
            <Input value={invitados} onChange={(e) => setInvitados(e.target.value)} placeholder="correo@empresa.com, otro@empresa.com" className="mt-1 h-8 text-xs" />
          </div>
          <div>
            <Label className="font-semibold text-foreground">Descripción (opcional)</Label>
            <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={TEXT_LIMITS.comentarioCorto} className="mt-1 text-xs min-h-[60px]" />
          </div>
        </div>

        <DialogFooter className="mt-2 gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button size="sm" disabled={guardando} onClick={handleAgendar}>{guardando ? 'Agendando...' : 'Agendar en Calendar'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
