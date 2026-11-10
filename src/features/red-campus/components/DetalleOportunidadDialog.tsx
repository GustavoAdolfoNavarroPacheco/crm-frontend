import { Link } from 'react-router-dom';
import { Handshake, MessagesSquare, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { cn } from '@/lib/utils';
import { ESTILO_CIERRE_RED_CAMPUS, ESTILO_ETAPA_RED_CAMPUS } from '../data/estilosRedCampus';
import type { OportunidadRedCampus } from '../data/redCampusData';
import type { EstadoCierreRedCampus } from '../reglas/etapas';

interface DetalleOportunidadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  oportunidad: OportunidadRedCampus | null;
  nombreDe: (correo: string) => string;
  puedeEditar: boolean;
  puedeCerrar: boolean;
  puedeEliminar: boolean;
  puedeRegistrar: boolean;
  onEditar: () => void;
  onRegistrarInteraccion: () => void;
  onCambiarCierre: (estado: EstadoCierreRedCampus) => void;
  onEliminar: () => void;
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  );
}

/** Ficha de una oportunidad: sus datos y las acciones que la función permite (editar, registrar interacción, pausar o cerrar, eliminar). */
export function DetalleOportunidadDialog({
  open, onOpenChange, oportunidad, nombreDe, puedeEditar, puedeCerrar, puedeEliminar, puedeRegistrar, onEditar, onRegistrarInteraccion, onCambiarCierre, onEliminar,
}: DetalleOportunidadDialogProps) {
  if (!oportunidad) return null;
  const op = oportunidad;
  const activa = op.estadoCierre === 'Activa';

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={Handshake}
      titulo={op.nombre}
      sobretitulo="Oportunidad"
      descripcion={<Link to={`/red-campus/aliados/${op.aliadoId}`} className="text-primary hover:underline" onClick={() => onOpenChange(false)}>{op.aliadoNombre}</Link>}
      tamano="md"
      onSubmit={(e) => e.preventDefault()}
      textoEnviar="Cerrar"
      soloCerrar
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn('inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold', ESTILO_ETAPA_RED_CAMPUS[op.etapa].badge)}>{op.etapa}</span>
        <span className={cn('inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold', ESTILO_CIERRE_RED_CAMPUS[op.estadoCierre])}>{op.estadoCierre}</span>
      </div>

      {!activa && op.motivoCierre && (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground"><strong>Motivo:</strong> {op.motivoCierre}</p>
      )}

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Dato etiqueta="Responsable">{nombreDe(op.responsable)}</Dato>
        <Dato etiqueta="Equipo">{op.equipo.length > 0 ? op.equipo.map(nombreDe).join(', ') : 'Sin equipo'}</Dato>
        <Dato etiqueta="Tipo de alianza">{op.tipoAlianza ?? 'Sin definir'}</Dato>
        <Dato etiqueta="Envío de la propuesta">{op.fechaEnvioPropuesta ?? 'Sin registrar'}</Dato>
        <Dato etiqueta="Aprobaciones y documentación">{op.aprobacionesVerificadas ? 'Verificadas' : 'Sin verificar'}</Dato>
      </dl>
      {op.descripcion && <p className="whitespace-pre-line text-sm text-foreground">{op.descripcion}</p>}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        {puedeRegistrar && (
          <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" onClick={onRegistrarInteraccion}>
            <MessagesSquare className="h-4 w-4" aria-hidden="true" /> Registrar interacción
          </Button>
        )}
        {puedeEditar && (
          <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" onClick={onEditar}>
            <Pencil className="h-4 w-4" aria-hidden="true" /> Editar
          </Button>
        )}
        {puedeCerrar && activa && (
          <>
            <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => onCambiarCierre('Pausada')}>Pausar</Button>
            <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => onCambiarCierre('Rechazada')}>Rechazar</Button>
            <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => onCambiarCierre('Cancelada')}>Cancelar</Button>
          </>
        )}
        {puedeCerrar && !activa && (
          <Button type="button" size="sm" className="h-9" onClick={() => onCambiarCierre('Activa')}>Reabrir</Button>
        )}
        {puedeEliminar && (
          <Button type="button" variant="ghost" size="sm" className="ml-auto h-9 gap-1.5 text-muted-foreground hover:text-destructive" onClick={onEliminar}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Eliminar
          </Button>
        )}
      </div>
    </FormularioDialogo>
  );
}
