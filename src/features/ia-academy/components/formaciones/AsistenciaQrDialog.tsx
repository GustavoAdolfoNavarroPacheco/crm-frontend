import { useEffect, useState } from 'react';
import { QrCode, Copy, Check, ExternalLink, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import QRCode from 'qrcode';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface AsistenciaQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sesionId: string;
  sesionNombre: string;
}

/** Mismo patrón que EncuestaQrDialog.tsx (QR + copiar enlace + abrir), apuntando a la
 * confirmación pública de asistencia en vez de a la encuesta de satisfacción — son dos
 * códigos QR distintos y con propósitos distintos, por eso no comparten componente. */
export function AsistenciaQrDialog({
  open,
  onOpenChange,
  sesionId,
  sesionNombre,
}: AsistenciaQrDialogProps) {
  // Ref como callback (no useRef): DialogContent de Radix monta su contenido en un portal, y
  // en el build de producción el <canvas> puede insertarse en el DOM DESPUÉS de que este efecto
  // ya corrió con `open:true` — con useRef normal, canvasRef.current llega null y el QR nunca
  // se dibuja (sin ningún error visible, así se manifestó el bug: el recuadro quedaba en blanco
  // en producción, aunque en desarrollo parecía funcionar por una diferencia de timing). Guardar
  // el nodo en estado hace que React vuelva a ejecutar este efecto en cuanto el <canvas>
  // realmente exista, sin importar cuándo lo monte Radix.
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  const attendanceUrl = `${window.location.origin}/asistencia/${sesionId}`;

  useEffect(() => {
    if (!open || !canvasEl) return;

    QRCode.toCanvas(
      canvasEl,
      attendanceUrl,
      {
        width: 240,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      },
      (err) => {
        if (err) console.error('Error generando QR de asistencia:', err);
      },
    );
  }, [open, canvasEl, attendanceUrl]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(attendanceUrl);
      setCopied(true);
      toast.success('Enlace copiado al portapapeles', { description: attendanceUrl });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('No se pudo copiar el enlace', { description: attendanceUrl });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-6 text-center">
        <DialogHeader>
          <div className="flex justify-center mb-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <QrCode className="h-6 w-6" />
            </div>
          </div>
          <DialogTitle className="text-lg font-bold">Código QR de Asistencia</DialogTitle>
          <DialogDescription className="text-xs">{sesionNombre}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center justify-center my-3 p-4 rounded-xl border border-border bg-card shadow-sm">
          <canvas ref={setCanvasEl} className="rounded-lg shadow-inner block" />
          <p className="text-[11px] text-muted-foreground mt-3 flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-primary" />
            Los estudiantes pueden escanear este código con su celular para confirmar asistencia
          </p>
        </div>

        <div className="space-y-3">
          <div className="rounded-lg bg-muted/50 p-2 text-xs font-mono text-muted-foreground break-all border border-border select-all">
            {attendanceUrl}
          </div>

          <div className="flex items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyLink}
              className="gap-1.5 text-xs h-8 flex-1"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copiado!' : 'Copiar enlace'}
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => window.open(attendanceUrl, '_blank')}
              className="gap-1.5 text-xs h-8 flex-1"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir formulario
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
