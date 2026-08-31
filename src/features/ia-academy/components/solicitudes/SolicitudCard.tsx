import { Phone, GraduationCap, Clock, Check, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SolicitudContacto, ESTADO_SOLICITUD_COLOR } from '../../data/solicitudesData';

interface SolicitudCardProps {
  solicitud: SolicitudContacto;
  onAprobar: (id: string) => void;
  onRechazar: (id: string) => void;
}

export function SolicitudCard({ solicitud, onAprobar, onRechazar }: SolicitudCardProps) {
  return (
    <Card className="flex flex-col p-4 shadow-sm transition-colors hover:border-primary/30">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-bold text-foreground">{solicitud.nombre}</p>
        <span
          className={cn(
            'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
            ESTADO_SOLICITUD_COLOR[solicitud.estado],
          )}
        >
          {solicitud.estado}
        </span>
      </div>

      <div className="mt-2.5 flex flex-col gap-1.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Phone className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground">{solicitud.telefono}</span>
        </div>
        <div className="flex items-center gap-2">
          <GraduationCap className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground truncate">{solicitud.formacionInteres}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground">{solicitud.horario}</span>
        </div>
      </div>

      <p className="mt-2.5 text-[11px] text-muted-foreground">{solicitud.creado}</p>

      {solicitud.estado === 'Pendiente' && (
        <div className="mt-3 flex items-center gap-2 border-t pt-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1 gap-1.5 border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
            onClick={() => onRechazar(solicitud.id)}
          >
            <X className="h-3.5 w-3.5" />
            Rechazar
          </Button>
          <Button
            type="button"
            size="sm"
            className="flex-1 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
            onClick={() => onAprobar(solicitud.id)}
          >
            <Check className="h-3.5 w-3.5" />
            Aprobar
          </Button>
        </div>
      )}
    </Card>
  );
}
