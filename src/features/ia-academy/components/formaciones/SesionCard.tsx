import { useState } from 'react';
import { MoreVertical, CalendarDays, Clock, UserRound, Users, MapPin, Video, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { cn } from '@/lib/utils';
import { Sesion, ESTADO_SESION_SUAVE, TIPO_ORGANIZACION_SUAVE } from '../../data/formacionesData';
import { deleteSesion } from '../../data/sesionesStore';
import { teamsUrlReal } from '../../data/microsoftGraphService';
import { deleteBloque, useBloquesCalendario } from '../../data/calendarioStore';

interface SesionCardProps {
  sesion: Sesion;
  selected: boolean;
  onToggle: (checked: boolean) => void;
  onEdit: (sesion: Sesion) => void;
  /** Con la selección activa aparece el check y pulsar la tarjeta la marca en vez de abrir el detalle. */
  modoSeleccion: boolean;
}

/** Dato de la tarjeta: ícono, rótulo pequeño y valor en una línea. */
function Dato({ icono: Icono, etiqueta, valor }: { icono: LucideIcon; etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icono className="h-3 w-3 shrink-0" aria-hidden="true" />
        {etiqueta}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-medium text-foreground" title={valor}>{valor}</dd>
    </div>
  );
}

export function SesionCard({ sesion, selected, onToggle, onEdit, modoSeleccion }: SesionCardProps) {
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

  // En modo selección la tarjeta entera marca/desmarca; fuera de él abre el detalle.
  const alPulsar = () => (modoSeleccion ? onToggle(!selected) : goToDetalle());

  return (
    <>
      <Card
        role="button"
        tabIndex={0}
        onClick={alPulsar}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            alPulsar();
          }
        }}
        aria-pressed={modoSeleccion ? selected : undefined}
        className={cn(
          'flex cursor-pointer flex-col gap-3 p-4 shadow-xs transition-colors hover:border-primary/30 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
          selected && 'border-primary/50 bg-primary/5',
        )}
      >
        {/* Estado y modalidad a la izquierda; selección o acciones a la derecha. */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <EtiquetaEstado estilo={ESTADO_SESION_SUAVE[sesion.estado]}>{sesion.estado}</EtiquetaEstado>
            <EtiquetaEstado estilo={TIPO_ORGANIZACION_SUAVE} punto={false}>{sesion.modalidad}</EtiquetaEstado>
            {teamsUrlReal(sesion.teamsMeetingUrl) && (
              <EtiquetaEstado
                estilo="border-teams/20 bg-teams/5 text-teams dark:text-teams-claro"
                punto={false}
                className="gap-1"
              >
                <Video className="h-3 w-3" aria-hidden="true" />
                Teams
              </EtiquetaEstado>
            )}
          </div>

          {modoSeleccion ? (
            <Checkbox
              checked={selected}
              onCheckedChange={(checked) => onToggle(checked === true)}
              onClick={(e) => e.stopPropagation()}
              aria-label={`Seleccionar sesión ${sesion.nombre}`}
            />
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Acciones de la sesión"
                  onClick={(e) => e.stopPropagation()}
                  className="-mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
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
          )}
        </div>

        {/* Qué es: nombre y descripción breve. */}
        <div className="min-w-0">
          <h3 className="line-clamp-1 text-[15px] font-semibold leading-snug text-foreground">{sesion.nombre}</h3>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{sesion.descripcion}</p>
        </div>

        {/* Cuándo, quién y cuántos: cuatro datos con su rótulo, en dos columnas. */}
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-lg bg-muted/40 px-3 py-2.5">
          <Dato icono={CalendarDays} etiqueta="Fecha" valor={sesion.fecha} />
          <Dato icono={Clock} etiqueta="Horario" valor={`${sesion.horaInicio}–${sesion.horaFin}`} />
          <Dato icono={UserRound} etiqueta="Trainer" valor={sesion.responsable} />
          <Dato icono={Users} etiqueta="Cupo" valor={`${sesion.participantesActuales}/${sesion.participantesCapacidad}`} />
        </dl>

        {/* Dónde. */}
        <p className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate" title={sesion.ubicacion}>{sesion.ubicacion}</span>
        </p>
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
