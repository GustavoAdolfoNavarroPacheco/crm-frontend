import { useState } from 'react';
import { Building2, MoreVertical, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { useAltoElemento } from '@/hooks/useAltoElemento';
import { densidadPorAlto } from '@/lib/ajusteAlto';
import { cn } from '@/lib/utils';
import { Formacion, ESTADO_FORMACION_SUAVE, TIPO_ORGANIZACION_SUAVE, formatDinero } from '../../data/formacionesData';
import { deleteFormacion } from '../../data/formacionesStore';

/** Alto de la tarjeta (px) a partir del cual se muestra todo (amplia) o lo principal (media); por debajo, solo lo esencial. */
const UMBRALES = { amplia: 250, media: 190 };

/** Avance de un contador «hecho/total» como porcentaje (0–100), sin pasarse de 100 ni dividir por cero. */
const porcentaje = (hecho: number, total: number) => (total > 0 ? Math.min(100, Math.round((hecho / total) * 100)) : 0);

function Indicador({ etiqueta, hecho, total, conBarra }: { etiqueta: string; hecho: number; total: number; conBarra: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{etiqueta}</p>
      <p className="text-sm font-semibold tabular-nums leading-tight text-foreground">
        {hecho}
        <span className="font-normal text-muted-foreground">/{total}</span>
      </p>
      {conBarra && (
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted" role="presentation">
          <div className="h-full rounded-full bg-primary" style={{ width: `${porcentaje(hecho, total)}%` }} />
        </div>
      )}
    </div>
  );
}

/**
 * Tarjeta de formación. Ocupa la celda de la cuadrícula (alto fijo por la página) y adapta su detalle a ese alto:
 * amplia = descripción, quién la dirige, indicadores con barra, plan y valor; media = sin descripción y con plan/valor en
 * una línea; compacta = título, quién la dirige e indicadores.
 */
export function FormacionCard({ formacion }: { formacion: Formacion }) {
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [refTarjeta, alto] = useAltoElemento<HTMLDivElement>();
  const densidad = densidadPorAlto(alto, UMBRALES);

  const goToDetalle = () => navigate(`/ia-academy/formaciones/${formacion.id}`);
  const goToEditar = () => navigate(`/ia-academy/formaciones/${formacion.id}/editar`);

  const handleEliminar = async () => {
    try {
      setIsDeleting(true);
      await deleteFormacion(formacion.id, {
        propuestaUrl: formacion.propuestaUrl,
        deleteAssociatedSesiones: true,
      });
      toast.success('Formación eliminada', {
        description: `"${formacion.nombre}" fue eliminada correctamente junto con sus sesiones asociadas.`,
      });
    } catch (err: unknown) {
      console.error('Error al eliminar formación:', err);
      toast.error('Error al eliminar', {
        description: (err instanceof Error && err.message) || 'No se pudo eliminar la formación.',
      });
    } finally {
      setIsDeleting(false);
      setConfirmOpen(false);
    }
  };

  const quien = formacion.empresa ?? 'Particular';

  return (
    <>
      <Card
        ref={refTarjeta}
        role="button"
        tabIndex={0}
        onClick={goToDetalle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            goToDetalle();
          }
        }}
        className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden p-4 shadow-xs transition-colors hover:border-primary/30 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* Estado y categoría a la izquierda; acciones a la derecha. */}
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <EtiquetaEstado estilo={ESTADO_FORMACION_SUAVE[formacion.estado]}>{formacion.estado}</EtiquetaEstado>
            <EtiquetaEstado estilo={TIPO_ORGANIZACION_SUAVE} punto={false}>{formacion.tipoOrganizacion}</EtiquetaEstado>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Acciones de la formación"
                onClick={(e) => e.stopPropagation()}
                className="-mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onSelect={goToDetalle}>Ver detalle</DropdownMenuItem>
              <DropdownMenuItem onSelect={goToEditar}>Editar</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setConfirmOpen(true)} className="text-destructive focus:text-destructive">
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Qué es: título (y descripción si hay sitio). */}
        <div className="min-h-0 shrink-0">
          <h3 className={cn('text-[15px] font-semibold leading-snug text-foreground', densidad === 'compacta' ? 'line-clamp-1' : 'line-clamp-2')}>
            {formacion.nombre}
          </h3>
          {densidad === 'amplia' && <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{formacion.descripcion}</p>}
        </div>

        {/* Quién: empresa y trainer. */}
        <div className="flex min-w-0 shrink-0 items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex min-w-0 items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{quien}</span>
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{formacion.trainer ?? 'Sin trainer'}</span>
          </span>
        </div>

        {/* Avance: horas, sesiones y personas (con barra cuando hay sitio). */}
        <div className="mt-auto grid shrink-0 grid-cols-3 gap-3 rounded-lg bg-muted/40 px-3 py-2.5">
          <Indicador etiqueta="Horas" hecho={formacion.horasRealizadas} total={formacion.horasTotales} conBarra={densidad !== 'compacta'} />
          <Indicador etiqueta="Sesiones" hecho={formacion.sesionesRealizadas} total={formacion.sesionesTotales} conBarra={densidad !== 'compacta'} />
          <Indicador etiqueta="Personas" hecho={formacion.personasActuales} total={formacion.personasCapacidad} conBarra={densidad !== 'compacta'} />
        </div>

        {/* Plan y valor (pie). */}
        {densidad !== 'compacta' && (
          <div className="flex shrink-0 items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              Plan <span className="font-semibold text-foreground">{formacion.plan}</span>
            </span>
            <span className="font-semibold tabular-nums text-foreground">{formatDinero(formacion.dinero)}</span>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Eliminar formación"
        description={`¿Está seguro de eliminar la formación "${formacion.nombre}"? Esta acción eliminará permanentemente la formación, su propuesta comercial y sus sesiones programadas.`}
        confirmLabel={isDeleting ? 'Eliminando...' : 'Eliminar'}
        onConfirm={handleEliminar}
      />
    </>
  );
}
