import { useState } from 'react';
import { AlertTriangle, ListChecks, Loader2, ShieldAlert } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface RequisitosPendientesDialogProps {
  open: boolean;
  onOpenChange: (abierto: boolean) => void;
  faltantes: string[];
  /** Líderes o acceso total: puede avanzar dejando la excepción registrada. */
  puedeOmitir: boolean;
  onOmitir: () => Promise<void>;
}

/** Aviso de lo que falta para avanzar de etapa. Quien no puede saltarse los requisitos solo lo ve;
 * un Líder puede avanzar igual («excepción»), que queda en el historial con la lista de faltantes. */
export function RequisitosPendientesDialog({ open, onOpenChange, faltantes, puedeOmitir, onOmitir }: RequisitosPendientesDialogProps) {
  const [omitiendo, setOmitiendo] = useState(false);

  const handleOmitir = async () => {
    setOmitiendo(true);
    try {
      await onOmitir();
      onOpenChange(false);
    } finally {
      setOmitiendo(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(siguiente) => { if (!omitiendo) onOpenChange(siguiente); }}>
      <DialogContent className="sm:max-w-[460px] min-w-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
            Faltan requisitos para avanzar
          </DialogTitle>
          <DialogDescription>Antes de pasar a la siguiente etapa hay que completar lo siguiente:</DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3.5">
          {faltantes.map((f) => (
            <li key={f} className="flex items-start gap-2.5 text-sm text-foreground">
              <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{f.charAt(0).toUpperCase() + f.slice(1)}</span>
            </li>
          ))}
        </ul>

        {puedeOmitir && (
          <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Como Líder puedes avanzar igual. La excepción queda registrada en el historial con estos faltantes.
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={omitiendo}>
            {puedeOmitir ? 'Cancelar' : 'Entendido'}
          </Button>
          {puedeOmitir && (
            <Button type="button" onClick={handleOmitir} disabled={omitiendo}>
              {omitiendo && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Avanzar de todos modos
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
