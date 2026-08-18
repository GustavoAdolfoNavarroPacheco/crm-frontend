import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  FolderKanban,
  FileText,
  Users,
  CalendarClock,
  Wallet,
  CheckCheck,
  Undo2,
  ExternalLink,
  Inbox,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { formatRelativeDate } from '@/lib/relativeDate';
import { useNotifications } from '@/contexts/NotificationContext';
import { useAuth } from '@/contexts/AuthContext';
import { Notificacion, TipoNotificacion } from '@/types/notificacion';

type FiltroNotificacion = 'todas' | 'no_leidas' | 'leidas';

const ICONO_POR_TIPO: Record<TipoNotificacion, typeof Building2> = {
  empresa_registro: Building2,
  empresa_eliminacion: Building2,
  proyecto_registro: FolderKanban,
  proyecto_eliminacion: FolderKanban,
  factura_registro: FileText,
  factura_eliminacion: FileText,
  cliente_registro: Users,
  cliente_eliminacion: Users,
  reunion_cercana: CalendarClock,
  factura_cercana: Wallet,
};

function colorPorTipo(tipo: TipoNotificacion): string {
  if (tipo.endsWith('_eliminacion')) return 'text-red-500 bg-red-500/10';
  if (tipo === 'reunion_cercana' || tipo === 'factura_cercana') return 'text-amber-500 bg-amber-500/10';
  return 'text-emerald-500 bg-emerald-500/10';
}

function NotificationItem({
  notificacion,
  index,
  leida,
  onVer,
  onDeshacer,
}: {
  notificacion: Notificacion;
  index: number;
  leida: boolean;
  onVer: (n: Notificacion) => void;
  onDeshacer: (n: Notificacion) => void;
}) {
  const Icono = ICONO_POR_TIPO[notificacion.tipo] || Bell;

  return (
    <div
      className={cn(
        'group relative flex gap-3 rounded-lg border border-transparent p-3 opacity-0 [animation-fill-mode:forwards] animate-notif-in transition-colors',
        leida ? 'hover:bg-muted/40' : 'bg-primary/5 hover:bg-primary/10'
      )}
      style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
    >
      {!leida && <span className="absolute left-1.5 top-4 h-1.5 w-1.5 rounded-full bg-primary" />}
      <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', colorPorTipo(notificacion.tipo))}>
        <Icono className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn('text-xs leading-snug', leida ? 'text-muted-foreground' : 'text-foreground font-medium')}>
          {notificacion.mensaje}
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">{formatRelativeDate(notificacion.createdAt)}</span>
          {notificacion.accion?.tipo === 'ver' && (
            <Button
              variant="link"
              size="sm"
              className="h-auto p-0 text-[11px] gap-1"
              onClick={() => onVer(notificacion)}
            >
              {notificacion.accion.label}
              <ExternalLink className="h-3 w-3" />
            </Button>
          )}
          {notificacion.accion?.tipo === 'deshacer' && (
            <Button
              variant="link"
              size="sm"
              className="h-auto p-0 text-[11px] gap-1 disabled:no-underline disabled:opacity-60"
              disabled={notificacion.deshecho}
              onClick={() => onDeshacer(notificacion)}
            >
              {notificacion.deshecho ? 'Deshecho' : notificacion.accion.label}
              {!notificacion.deshecho && <Undo2 className="h-3 w-3" />}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function NotificationBell() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { notificaciones, noLeidasCount, marcarLeida, marcarTodasLeidas, deshacerEliminacion } = useNotifications();
  const [open, setOpen] = useState(false);
  const [filtro, setFiltro] = useState<FiltroNotificacion>('todas');

  const userEmail = currentUser?.email?.toLowerCase() || '';
  const esLeida = (n: Notificacion) => n.leidoPor.includes(userEmail);

  const listaFiltrada = useMemo(() => {
    if (filtro === 'no_leidas') return notificaciones.filter((n) => !n.leidoPor.includes(userEmail));
    if (filtro === 'leidas') return notificaciones.filter((n) => n.leidoPor.includes(userEmail));
    return notificaciones;
  }, [notificaciones, filtro, userEmail]);

  const handleVer = (n: Notificacion) => {
    marcarLeida(n.id);
    setOpen(false);
    if (n.accion?.ruta) navigate(n.accion.ruta);
  };

  const handleDeshacer = (n: Notificacion) => {
    marcarLeida(n.id);
    deshacerEliminacion(n);
  };

  const filtros: { key: FiltroNotificacion; label: string }[] = [
    { key: 'todas', label: 'Todas' },
    { key: 'no_leidas', label: 'No leídas' },
    { key: 'leidas', label: 'Leídas' },
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="relative h-9 w-9 shrink-0" title="Notificaciones">
          <Bell className="h-4 w-4" />
          {noLeidasCount > 0 && (
            <span
              key={noLeidasCount}
              className="animate-badge-pop absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground"
            >
              {noLeidasCount > 99 ? '99+' : noLeidasCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-96 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold text-foreground">Notificaciones</h3>
          <Button
            variant="ghost"
            size="sm"
            className="h-auto gap-1.5 px-2 py-1 text-xs"
            disabled={noLeidasCount === 0}
            onClick={() => marcarTodasLeidas()}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Marcar todas como leídas
          </Button>
        </div>

        <div className="flex gap-1 border-b px-3 py-2">
          {filtros.map((f) => (
            <button
              key={f.key}
              onClick={() => setFiltro(f.key)}
              className={cn(
                'rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                filtro === f.key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {f.label}
              {f.key === 'no_leidas' && noLeidasCount > 0 && ` (${noLeidasCount})`}
            </button>
          ))}
        </div>

        <div className="max-h-[420px] overflow-y-auto p-2">
          {listaFiltrada.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Inbox className="h-8 w-8 text-muted-foreground/50" />
              <p className="text-xs text-muted-foreground">
                {filtro === 'no_leidas'
                  ? 'No tienes notificaciones sin leer'
                  : filtro === 'leidas'
                  ? 'No hay notificaciones leídas'
                  : 'No tienes notificaciones todavía'}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {listaFiltrada.map((n, i) => (
                <NotificationItem
                  key={n.id}
                  notificacion={n}
                  index={i}
                  leida={esLeida(n)}
                  onVer={handleVer}
                  onDeshacer={handleDeshacer}
                />
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
