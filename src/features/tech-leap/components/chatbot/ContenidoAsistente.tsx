import { Fragment, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { analizarTexto } from './analizarTextoAsistente';

/** Inline de las respuestas del asistente: **negrita** y "nombres entre comillas" (candidatos,
 * oportunidades, tareas…) que se resaltan como etiquetas para que se ubiquen de un vistazo.
 * DeepSeek suele responder en markdown; mostrar los asteriscos crudos se vería roto. */
function renderEnLinea(linea: string): ReactNode[] {
  return linea.split(/(\*\*[^*]+\*\*|"[^"]{2,60}"|“[^”]{2,60}”)/g).map((trozo, i) => {
    if (/^\*\*[^*]+\*\*$/.test(trozo)) return <strong key={i} className="font-semibold text-foreground">{trozo.slice(2, -2)}</strong>;
    if (/^("[^"]+"|“[^”]+”)$/.test(trozo)) {
      return (
        <span key={i} className="mx-px rounded-md bg-primary/10 px-1.5 py-0.5 text-[0.92em] font-medium text-primary ring-1 ring-inset ring-primary/15">
          {trozo.slice(1, -1)}
        </span>
      );
    }
    return <Fragment key={i}>{trozo}</Fragment>;
  });
}

/** Respuesta del asistente con jerarquía visual: títulos con acento, listas con viñetas y números
 * en insignia, y los datos "Etiqueta: valor" en un panel de filas — en vez de un bloque de texto. */
export function ContenidoAsistente({ texto }: { texto: string }) {
  const bloques = analizarTexto(texto);
  return (
    <div className="flex flex-col gap-2">
      {bloques.map((b, i) => {
        switch (b.tipo) {
          case 'espacio':
            return <div key={i} className="h-0.5" />;
          case 'titulo':
            return (
              <div key={i} className="mt-1 flex items-center gap-2 first:mt-0">
                <span aria-hidden="true" className="h-3.5 w-1 rounded-full bg-gradient-to-b from-primary to-primary/30" />
                <h4 className="text-sm font-semibold tracking-tight text-foreground">{b.texto}</h4>
              </div>
            );
          case 'vineta':
            return (
              <div key={i} className="flex gap-2.5 pl-1">
                <span aria-hidden="true" className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-gradient-to-br from-primary to-primary/40 shadow-sm shadow-primary/30" />
                <span>{renderEnLinea(b.texto)}</span>
              </div>
            );
          case 'numero':
            return (
              <div key={i} className="flex gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary ring-1 ring-inset ring-primary/20">{b.n}</span>
                <span>{renderEnLinea(b.texto)}</span>
              </div>
            );
          case 'datos':
            return (
              <div key={i} className="overflow-hidden rounded-xl border border-border/70 bg-muted/40 shadow-inner">
                {b.filas.map((f, k) => (
                  <div key={k} className={cn('grid grid-cols-[minmax(0,9rem)_1fr] items-baseline gap-3 px-3 py-1.5', k > 0 && 'border-t border-border/60')}>
                    <span className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">{f.etiqueta}</span>
                    <span className="min-w-0 break-words text-foreground">{renderEnLinea(f.valor)}</span>
                  </div>
                ))}
              </div>
            );
          default:
            return <p key={i}>{renderEnLinea(b.texto)}</p>;
        }
      })}
    </div>
  );
}
