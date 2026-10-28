import { useEffect, useState } from 'react';
import { motivoValido } from '../reglas/requisitos';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { TEXT_LIMITS } from '@/lib/validation';

interface MotivoCambioEstadoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Qué se mueve ("la oportunidad «Portal web»"). */
  elemento: string;
  estadoAnterior: string;
  estadoNuevo: string;
  onConfirmar: (motivo: string) => Promise<void> | void;
}

/**
 * Pide el motivo de un cambio de estado que se hace sin formulario (p. ej. arrastrar una
 * oportunidad a otra columna del tablero). El motivo es obligatorio y queda en el historial con
 * quién hizo el cambio y cuándo — levantamiento de Tech Leap, §5.2 a §5.4.
 */
export function MotivoCambioEstadoDialog({ open, onOpenChange, elemento, estadoAnterior, estadoNuevo, onConfirmar }: MotivoCambioEstadoDialogProps) {
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (open) {
      setMotivo('');
      setIntentado(false);
    }
  }, [open]);

  const faltaMotivo = !motivoValido(motivo);

  const confirmar = async () => {
    setIntentado(true);
    if (faltaMotivo || guardando) return;
    setGuardando(true);
    try {
      await onConfirmar(motivo.trim());
      onOpenChange(false);
    } catch {
      // Quien llama ya avisó del error; el diálogo queda abierto para reintentar.
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!guardando) onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md [&>button.absolute]:top-[26px]">
        <DialogHeader>
          <DialogTitle className="text-base font-medium leading-5">Motivo del cambio</DialogTitle>
          <DialogDescription>
            Vas a mover {elemento}. El motivo queda en el historial junto con quién hizo el cambio y cuándo.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
          <span className="truncate text-muted-foreground">{estadoAnterior}</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate text-foreground">{estadoNuevo}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="motivo-cambio-estado" className="text-sm">
            Motivo <span className="text-primary" aria-hidden="true">*</span>
          </Label>
          <Textarea
            id="motivo-cambio-estado"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) confirmar();
            }}
            placeholder="Ej: La empresa confirmó el requerimiento en la reunión del martes."
            maxLength={TEXT_LIMITS.comentarioCorto}
            aria-invalid={intentado && faltaMotivo}
            autoFocus
            className="min-h-[88px] text-sm aria-invalid:border-destructive"
          />
          {intentado && faltaMotivo && (
            <p role="alert" className="text-xs text-destructive">Escribe el motivo para poder hacer el cambio (mínimo 3 caracteres).</p>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={guardando}>Cancelar</Button>
          <Button type="button" onClick={confirmar} disabled={guardando} className="gap-2">
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            Confirmar cambio
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
