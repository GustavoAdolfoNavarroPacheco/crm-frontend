import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface GuiaRevelarProps {
  children: ReactNode;
  className?: string;
  /** Retraso en ms, para escalonar bloques que entran juntos. */
  retraso?: number;
}

/**
 * Hace aparecer su contenido (fade + desplazamiento) la primera vez que entra en pantalla.
 * El observer usa el viewport como raíz: funciona dentro del contenedor con scroll de
 * MainLayout porque IntersectionObserver ya descuenta el recorte de los ancestros.
 */
export function GuiaRevelar({ children, className, retraso = 0 }: GuiaRevelarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-visible={visible}
      className={cn('guia-revelar', className)}
      style={{ '--guia-d': `${retraso}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}

interface GuiaSeccionTituloProps {
  id: string;
  eyebrow: string;
  titulo: string;
  descripcion: string;
  acentoTexto: string;
  accion?: ReactNode;
}

export function GuiaSeccionTitulo({ id, eyebrow, titulo, descripcion, acentoTexto, accion }: GuiaSeccionTituloProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className={cn('text-[11px] font-semibold uppercase tracking-[0.18em]', acentoTexto)}>{eyebrow}</p>
        <h2 id={id} className="mt-1.5 text-xl font-bold tracking-tight text-foreground md:text-2xl">
          {titulo}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{descripcion}</p>
      </div>
      {accion}
    </div>
  );
}
