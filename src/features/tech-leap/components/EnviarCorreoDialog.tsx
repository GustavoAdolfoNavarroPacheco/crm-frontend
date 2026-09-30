import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Mail } from 'lucide-react';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { TEXT_LIMITS } from '@/lib/validation';
import { EntidadActividadTechLeap } from '../data/actividadesData';
import { registrarActividadTechLeap } from '../data/actividadesStore';
import { enviarCorreoGmail } from '@/services/googleWorkspaceService';
import { useGoogleWorkspaceAction } from '../hooks/useGoogleWorkspaceAction';

interface EnviarCorreoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entidadTipo: EntidadActividadTechLeap;
  entidadId: string;
  entidadNombre: string;
  destinatario: string;
}

/** Envía un correo REAL por Gmail (§7) usando la cuenta de Google del usuario logueado —
 * requiere conectar Google la primera vez (ver useGoogleWorkspaceAction). El correo enviado
 * queda también en "Enviados" de la cuenta del usuario, igual que si lo hubiera mandado a
 * mano desde Gmail. */
export function EnviarCorreoDialog({ open, onOpenChange, entidadTipo, entidadId, entidadNombre, destinatario }: EnviarCorreoDialogProps) {
  const { currentUser } = useAuth();
  const { ejecutar } = useGoogleWorkspaceAction();
  const responsable = currentUser?.email || 'Sistema';

  const [asunto, setAsunto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (open) {
      setAsunto('');
      setMensaje('');
    }
  }, [open]);

  const handleEnviar = async () => {
    if (!asunto.trim() || !mensaje.trim()) {
      toast.error('Completa el asunto y el mensaje.');
      return;
    }

    setEnviando(true);
    try {
      const resultado = await ejecutar((token) =>
        enviarCorreoGmail(token, { destinatario, asunto: asunto.trim(), mensaje: mensaje.trim() }),
      );
      if (resultado === undefined) return; // token expirado — ya se mostró el toast de reconectar

      await registrarActividadTechLeap({
        entidadTipo,
        entidadId,
        entidadNombre,
        canal: 'Correo',
        comentario: `Correo enviado a ${destinatario} — Asunto: "${asunto.trim()}".`,
        responsable,
      });

      toast.success('Correo enviado', { description: `Enviado a ${destinatario} desde tu cuenta de Gmail.` });
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo enviar el correo', { description: message });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Mail className="h-4 w-4 text-primary" />
            Enviar correo por Gmail
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3 text-xs">
          <div>
            <Label className="font-semibold text-foreground">Para</Label>
            <Input value={destinatario} disabled className="mt-1 h-8 text-xs disabled:opacity-70" />
          </div>
          <div>
            <Label className="font-semibold text-foreground">Asunto</Label>
            <Input value={asunto} onChange={(e) => setAsunto(e.target.value)} maxLength={TEXT_LIMITS.titulo} className="mt-1 h-8 text-xs" />
          </div>
          <div>
            <Label className="font-semibold text-foreground">Mensaje</Label>
            <Textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={TEXT_LIMITS.comentarioLargo} className="mt-1 text-xs min-h-[120px]" />
          </div>
        </div>

        <DialogFooter className="mt-2 gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button size="sm" disabled={enviando} onClick={handleEnviar}>{enviando ? 'Enviando...' : 'Enviar correo'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
