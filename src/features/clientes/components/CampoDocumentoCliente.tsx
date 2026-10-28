import { useId, useRef } from 'react';
import { CheckCircle2, ExternalLink, FileText, Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ACEPTA_DOCUMENTO_CLIENTE } from '../data/archivosCliente';

interface CampoDocumentoClienteProps {
  etiqueta: string;
  /** Dirección del documento ya guardado, si lo hay. */
  urlGuardada?: string;
  /** Archivo elegido que se subirá al guardar. */
  archivo: File | null;
  /** Motivo por el que el archivo elegido no sirve. */
  error?: string | null;
  deshabilitado?: boolean;
  onElegir: (archivo: File) => void;
  onQuitar: () => void;
}

/**
 * Un documento del cliente (RUT o Cámara de Comercio). El archivo elegido no se sube hasta guardar el cliente: si se cancela el diálogo no
 * quedan archivos sueltos en Storage. Reemplazar o quitar el guardado tampoco borra nada hasta que el cliente se guarda.
 */
export function CampoDocumentoCliente({ etiqueta, urlGuardada, archivo, error, deshabilitado = false, onElegir, onQuitar }: CampoDocumentoClienteProps) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const hayDocumento = !!archivo || !!urlGuardada;

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-foreground">{etiqueta}</p>
      <div className="flex min-h-10 flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5">
        {archivo ? (
          <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-foreground">
            <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{archivo.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">se sube al guardar</span>
          </span>
        ) : urlGuardada ? (
          <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span className="text-foreground">Cargado</span>
            <a href={urlGuardada} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
              Ver <ExternalLink className="h-3 w-3" aria-hidden="true" />
              <span className="sr-only">el documento ({etiqueta})</span>
            </a>
          </span>
        ) : (
          <span className="flex-1 text-sm text-muted-foreground">Sin adjuntar</span>
        )}
        <input
          ref={entrada}
          id={id}
          type="file"
          accept={ACEPTA_DOCUMENTO_CLIENTE}
          className="sr-only"
          aria-label={`Archivo de ${etiqueta}`}
          disabled={deshabilitado}
          onChange={(e) => {
            const elegido = e.target.files?.[0];
            if (elegido) onElegir(elegido);
            e.target.value = '';
          }}
        />
        <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled={deshabilitado} onClick={() => entrada.current?.click()}>
          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
          {hayDocumento ? 'Reemplazar' : 'Adjuntar'}
        </Button>
        {hayDocumento && (
          <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive" disabled={deshabilitado} onClick={onQuitar} aria-label={`Quitar ${etiqueta}`}>
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
      {error && <p role="alert" className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}
