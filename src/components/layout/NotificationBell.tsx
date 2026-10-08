import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { centroNotificaciones, useCentroNotificaciones } from '@/lib/centroNotificacionesStore';
import { useNotifications } from '@/contexts/NotificationContext';

/**
 * Campana de la barra superior: abre el centro de notificaciones (panel lateral derecho).
 * Suena («se agita») cuando el contador de no leídas SUBE, no al cargar ni al leer.
 */
export function NotificationBell() {
  const { noLeidasCount } = useNotifications();
  const { abierto } = useCentroNotificaciones();
  const anterior = useRef<number | null>(null);
  const [agitar, setAgitar] = useState(0);

  useEffect(() => {
    if (anterior.current !== null && noLeidasCount > anterior.current) setAgitar((n) => n + 1);
    anterior.current = noLeidasCount;
  }, [noLeidasCount]);

  return (
    <Button
      variant="ghost"
      size="icon"
      data-notif-toggle
      aria-haspopup="dialog"
      aria-expanded={abierto}
      aria-label={noLeidasCount > 0 ? `Notificaciones, ${noLeidasCount} sin leer` : 'Notificaciones'}
      title="Notificaciones"
      onClick={() => centroNotificaciones.alternar()}
      className={cn(
        'blanco-cobalto relative shrink-0 border-transparent text-primary hover:bg-primary/10 hover:text-primary',
        abierto && 'bg-primary/10',
      )}
    >
      <Bell key={agitar} className={cn('h-6! w-6! origin-top', agitar > 0 && 'animate-bell-ring motion-reduce:animate-none')} />
      {noLeidasCount > 0 && (
        <span
          key={noLeidasCount}
          className="insignia-notificacion animate-badge-pop absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground"
        >
          {noLeidasCount > 99 ? '99+' : noLeidasCount}
        </span>
      )}
    </Button>
  );
}
