import { useEffect, useState } from 'react';
import { QrCode, Copy, Check, ExternalLink, Sparkles } from 'lucide-react';
import { toast } from '@/lib/toast';
import QRCode from 'qrcode';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { QR_COLORES } from '@/lib/qrColores';

interface EncuestaQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formacionId: string;
  formacionNombre: string;
  sesionId?: string;
  sesionNombre?: string;
}

export function EncuestaQrDialog({
  open,
  onOpenChange,
  formacionId,
  formacionNombre,
  sesionId,
  sesionNombre,
}: EncuestaQrDialogProps) {
  // Ref como callback (no useRef): ver la nota equivalente en AsistenciaQrDialog.tsx — en
  // producción el <canvas> de DialogContent (portal de Radix) puede montarse después de que
  // este efecto ya corrió con `open:true`, dejando el QR en blanco sin ningún error visible.
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  const surveyUrl = `${window.location.origin}/encuesta/${formacionId}${
    sesionId ? `/${sesionId}` : ''
  }`;

  useEffect(() => {
    if (!open || !canvasEl) return;

    QRCode.toCanvas(
      canvasEl,
      surveyUrl,
      {
        width: 240,
        margin: 2,
        color: {
          ...QR_COLORES,
        },
      },
      (err) => {
        if (err) console.error('Error generando QR de encuesta:', err);
      },
    );
  }, [open, canvasEl, surveyUrl]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(surveyUrl);
      setCopied(true);
      toast.success('Enlace copiado al portapapeles', { description: surveyUrl });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('No se pudo copiar el enlace', { description: surveyUrl });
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
          <DialogTitle className="text-lg font-bold">Código QR de Satisfacción</DialogTitle>
          <DialogDescription className="text-xs">
            {sesionNombre ? `${sesionNombre} · ${formacionNombre}` : formacionNombre}
          </DialogDescription>
        </DialogHeader>

        {/* Contenedor del QR con borde institucional */}
        <div className="flex flex-col items-center justify-center my-3 p-4 rounded-xl border border-border bg-card shadow-xs">
          <canvas ref={setCanvasEl} className="rounded-lg shadow-inner block" />
          <p className="text-[11px] text-muted-foreground mt-3 flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-primary" />
            Los estudiantes pueden escanear este código con su celular para calificar
          </p>
        </div>

        {/* Enlace en texto y acciones */}
        <div className="space-y-3">
          <div className="rounded-lg bg-muted/50 p-2 text-xs font-mono text-muted-foreground break-all border border-border select-all">
            {surveyUrl}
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
              onClick={() => window.open(surveyUrl, '_blank')}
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
