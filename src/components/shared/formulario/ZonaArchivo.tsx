import { useRef, useState } from 'react';
import { ExternalLink, FileText, Trash2, UploadCloud } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ArchivoMostrado {
  nombre: string;
  /** Segunda línea: "Se subirá al guardar · 1,2 MB", "Guardada"… */
  detalle: string;
  /** Si existe, el nombre abre el archivo en otra pestaña. */
  url?: string;
}

interface ZonaArchivoProps {
  id: string;
  /** Archivo actual (pendiente o ya guardado); null muestra la zona para adjuntar. */
  archivo: ArchivoMostrado | null;
  onSeleccionar: (file: File) => void;
  onQuitar: () => void;
  accept: string;
  /** Texto de formatos y tamaño permitidos, p. ej. "PDF, DOC o DOCX · máximo 15 MB". */
  formatos: string;
  disabled?: boolean;
  invalido?: boolean;
}

/**
 * Adjuntar un documento: zona para arrastrar y soltar (o hacer clic) cuando no hay archivo, y
 * una ficha con abrir / reemplazar / quitar cuando lo hay. La validación de tipo y tamaño la
 * hace quien la usa en `onSeleccionar`, igual para el selector y para lo que se suelta.
 */
export function ZonaArchivo({ id, archivo, onSeleccionar, onQuitar, accept, formatos, disabled, invalido }: ZonaArchivoProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);

  const abrirSelector = () => inputRef.current?.click();

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSeleccionar(file);
          e.target.value = '';
        }}
      />
      {archivo ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <FileText className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            {archivo.url ? (
              <a
                href={archivo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                <span className="truncate">{archivo.nombre}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            ) : (
              <p className="truncate text-sm font-medium text-foreground">{archivo.nombre}</p>
            )}
            <p className="text-xs text-muted-foreground">{archivo.detalle}</p>
          </div>
          <button
            type="button"
            onClick={abrirSelector}
            disabled={disabled}
            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground outline-hidden transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            Reemplazar
          </button>
          <button
            type="button"
            onClick={onQuitar}
            disabled={disabled}
            aria-label={`Quitar ${archivo.nombre}`}
            title="Quitar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-hidden transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          id={id}
          type="button"
          onClick={abrirSelector}
          disabled={disabled}
          aria-invalid={invalido}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastrando(false);
            const file = e.dataTransfer.files?.[0];
            if (file) onSeleccionar(file);
          }}
          className={cn(
            'group flex w-full flex-col items-center gap-1.5 rounded-lg border-2 border-dashed px-4 py-5 text-center outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
            arrastrando ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/40',
            invalido && 'border-destructive',
          )}
        >
          <UploadCloud className={cn('h-6 w-6 transition-colors', arrastrando ? 'text-primary' : 'text-muted-foreground group-hover:text-primary')} />
          <span className="text-sm font-medium text-foreground">
            Arrastra el archivo aquí o <span className="text-primary">selecciónalo</span>
          </span>
          <span className="text-xs text-muted-foreground">{formatos}</span>
        </button>
      )}
    </>
  );
}
