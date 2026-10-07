import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Eliminar',
  cancelLabel = 'Cancelar',
  destructive = true,
  onConfirm,
}: ConfirmDialogProps) {
  // Antes cerraba el diálogo de inmediato al hacer clic, sin esperar onConfirm — así, si la
  // acción fallaba, el usuario nunca veía el estado de carga ni sabía que había fallado (el
  // diálogo ya estaba cerrado). Ahora espera a que onConfirm termine: si tiene éxito, cierra;
  // si lanza un error, se queda abierto para que el toast.error del llamador tenga sentido.
  const [confirming, setConfirming] = useState(false);

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!confirming) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-[420px] min-w-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 min-w-0">
            {destructive && <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />}
            <span className="truncate">{title}</span>
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground wrap-break-word">{description}</p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={confirming}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'default'}
            onClick={handleConfirm}
            disabled={confirming}
          >
            {confirming && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
