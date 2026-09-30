import { useState } from 'react';
import { MoreVertical, CalendarDays, Clock, UserRound, Users, MapPin, Video } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { cn } from '@/lib/utils';
import { Sesion, ESTADO_SESION_COLOR } from '../../data/formacionesData';
import { deleteSesion } from '../../data/sesionesStore';
import { deleteBloque, useBloquesCalendario } from '../../data/calendarioStore';

interface SesionCardProps {
  sesion: Sesion;
  selected: boolean;
  onToggle: (checked: boolean) => void;
  onEdit: (sesion: Sesion) => void;
}

export function SesionCard({ sesion, selected, onToggle, onEdit }: SesionCardProps) {
  const navigate = useNavigate();
  const todosBloques = useBloquesCalendario();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const goToDetalle = () => navigate(`/ia-academy/formaciones/${sesion.formacionId}/sesiones/${sesion.id}`);

  const handleEliminar = async () => {
    const bloque = todosBloques.find((b) => b.sesionId === sesion.id);
    await deleteSesion(sesion.id, sesion.formacionId, sesion.outlookEventId);
    if (bloque) await deleteBloque(bloque.id);
    toast.success('Sesión eliminada', { description: `${sesion.nombre} fue eliminada.` });
  };

  return (
    <>
      <Card
        role="button"
        tabIndex={0}
        onClick={goToDetalle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            goToDetalle();
          }
        }}
        className="flex cursor-pointer flex-col p-4 shadow-sm transition-colors hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <Checkbox
              checked={selected}
              onCheckedChange={(checked) => onToggle(checked === true)}
              onClick={(e) => e.stopPropagation()}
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
              {sesion.teamsMeetingUrl && (
                <span
                  title="Simulado — la integración con Microsoft Teams aún no está conectada a una cuenta real."
                  className="inline-flex items-center gap-1 rounded-full border border-[#464EB8]/30 bg-[#464EB8]/10 px-2 py-0.5 text-[10px] font-semibold text-[#464EB8] dark:text-[#7B83EB]"
                >
                  <Video className="h-3 w-3" />
                  Teams (simulado)
                </span>
              )}
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Acciones de la sesión"
                onClick={(e) => e.stopPropagation()}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onSelect={goToDetalle}>Ver detalle</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onEdit(sesion)}>Editar</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setConfirmOpen(true)} className="text-destructive">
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

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Eliminar sesión"
        description={`¿Está seguro de eliminar la sesión "${sesion.nombre}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={handleEliminar}
      />
    </>
  );
}
