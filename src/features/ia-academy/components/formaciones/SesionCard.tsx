import { MoreVertical, CalendarDays, Clock, UserRound, Users, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { Sesion, ESTADO_SESION_COLOR } from '../../data/formacionesData';

const notifyProximamente = (accion: string) =>
  toast.info('Próximamente', { description: `${accion} estará disponible pronto.` });

interface SesionCardProps {
  sesion: Sesion;
  selected: boolean;
  onToggle: (checked: boolean) => void;
}

export function SesionCard({ sesion, selected, onToggle }: SesionCardProps) {
  return (
    <Card className="flex flex-col p-4 shadow-sm transition-colors hover:border-primary/30">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Checkbox
            checked={selected}
            onCheckedChange={(checked) => onToggle(checked === true)}
            aria-label={`Seleccionar sesión ${sesion.nombre}`}
            className="mt-0.5"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                ESTADO_SESION_COLOR[sesion.estado],
              )}
            >
              {sesion.estado}
            </span>
            <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {sesion.modalidad}
            </span>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Acciones de la sesión"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => notifyProximamente('Ver detalle de la sesión')}>Ver detalle</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => notifyProximamente('Editar sesión')}>Editar</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => notifyProximamente('Eliminar sesión')} className="text-destructive">
              Eliminar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <h3 className="mt-2.5 text-sm font-bold leading-snug text-foreground">{sesion.nombre}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{sesion.descripcion}</p>

      <div className="mt-3 flex flex-col gap-1.5 border-t pt-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground">{sesion.fecha}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground">
            {sesion.horaInicio}–{sesion.horaFin}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <UserRound className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground">{sesion.responsable}</span>
        </div>
        <div className="flex items-center gap-2">
          <Users className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground">
            {sesion.participantesActuales}/{sesion.participantesCapacidad}
          </span>
        </div>
      </div>

      <div className="mt-2.5 flex items-start gap-2 border-t pt-2.5 text-xs text-muted-foreground">
        <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
        <span className="min-w-0">{sesion.ubicacion}</span>
      </div>
    </Card>
  );
}
