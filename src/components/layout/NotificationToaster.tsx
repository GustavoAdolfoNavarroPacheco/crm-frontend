import { useNavigate } from 'react-router-dom';
import { X, Undo2, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ICONO_POR_TIPO, colorPorTipo } from '@/lib/notificacionEstilos';
import { useNotifications } from '@/contexts/NotificationContext';
import { Notificacion } from '@/types/notificacion';

export function NotificationToaster() {
  const navigate = useNavigate();
  const { toasts, cerrarToast, marcarLeida, deshacerEliminacion } = useNotifications();

  const handleVer = (n: Notificacion) => {
    marcarLeida(n.id);
    cerrarToast(n.id);
    if (n.accion?.ruta) navigate(n.accion.ruta);
  };

  const handleDeshacer = (n: Notificacion) => {
    marcarLeida(n.id);
    deshacerEliminacion(n);
    cerrarToast(n.id);
  };

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 top-20 z-50 flex w-full max-w-sm flex-col gap-2">
      {toasts.map(({ notificacion: n, saliendo }) => {
        const Icono = ICONO_POR_TIPO[n.tipo] || X;

        return (
          <div
            key={n.id}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-lg',
              saliendo
                ? 'animate-out fade-out-0 slide-out-to-right-full duration-200'
                : 'animate-in fade-in-0 slide-in-from-right-full duration-300'
            )}
          >
            <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', colorPorTipo(n.tipo))}>
              <Icono className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium leading-snug text-foreground">{n.mensaje}</p>
              {n.accion?.tipo === 'ver' && (
                <button
                  onClick={() => handleVer(n)}
                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                >
                  {n.accion.label}
                  <ExternalLink className="h-3 w-3" />
                </button>
              )}
              {n.accion?.tipo === 'deshacer' && (
                <button
                  onClick={() => handleDeshacer(n)}
                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                >
                  {n.accion.label}
                  <Undo2 className="h-3 w-3" />
                </button>
              )}
            </div>
            <button
              onClick={() => cerrarToast(n.id)}
              className="shrink-0 rounded-md p-0.5 text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Cerrar"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
