import { useMemo, useState } from 'react';
import { ArrowRightLeft, CalendarRange, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CampoFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { cambiarEstadoActividad, eliminarActividad } from '../data/actividadesStore';
import { ESTILO_ESTADO_ACTIVIDAD } from '../data/estilosRedCampus';
import { hoyISO, type ActividadRedCampus, type ProyectoRedCampus } from '../data/redCampusData';
import { useActividades } from '../hooks/useDatosRedCampus';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { ESTADOS_ACTIVIDAD, estaAtrasada, resumenCronograma, type EstadoActividad } from '../reglas/actividades';
import { diasRestantes } from '../reglas/compromisos';
import { ActividadDialog } from './ActividadDialog';
import { MotivoDialog } from './MotivoDialog';

interface CronogramaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proyecto: ProyectoRedCampus | null;
}

function textoPlazo(a: ActividadRedCampus, hoy: string): string {
  const rango = [a.fechaInicio, a.fechaFin].filter(Boolean).join(' → ');
  if (a.estado === 'Completada') return `${rango} · completada el ${a.fechaCompletada ?? '—'}`;
  if (a.estado === 'Cancelada') return rango;
  const d = diasRestantes(a.fechaFin, hoy);
  if (d < 0) return `${rango} · atrasada ${-d} d`;
  if (d === 0) return `${rango} · termina hoy`;
  return `${rango} · faltan ${d} d`;
}

/** El cronograma de un proyecto o convenio: sus actividades con responsable, fechas y estado, y cuánto llevan avanzado. */
export function CronogramaDialog({ open, onOpenChange, proyecto }: CronogramaDialogProps) {
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { datos: todas } = useActividades();
  const hoy = hoyISO();

  const [creando, setCreando] = useState(false);
  const [enEdicion, setEnEdicion] = useState<ActividadRedCampus | null>(null);
  const [cambio, setCambio] = useState<ActividadRedCampus | null>(null);
  const [estadoElegido, setEstadoElegido] = useState<EstadoActividad | ''>('');
  const [aEliminar, setAEliminar] = useState<ActividadRedCampus | null>(null);

  const actividades = useMemo(() => (proyecto ? todas.filter((a) => a.proyectoId === proyecto.id) : []), [todas, proyecto]);
  const resumen = useMemo(() => resumenCronograma(actividades, hoy), [actividades, hoy]);

  if (!proyecto) return null;
  const puedeEscribir = permisos.escribe.actividades;

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={CalendarRange}
      titulo="Cronograma"
      descripcion={proyecto.nombre}
      onSubmit={(e) => e.preventDefault()}
      textoEnviar="Cerrar"
      soloCerrar
      accionesEncabezado={puedeEscribir ? (
        <Button type="button" size="sm" className="h-8 gap-1.5" onClick={() => setCreando(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Nueva actividad
        </Button>
      ) : undefined}
      extra={(
        <>
          <ActividadDialog open={creando} onOpenChange={setCreando} proyecto={proyecto} />
          <ActividadDialog open={!!enEdicion} onOpenChange={(abierto) => { if (!abierto) setEnEdicion(null); }} proyecto={proyecto} actividad={enEdicion} />
          <MotivoDialog
            open={!!cambio}
            onOpenChange={(abierto) => { if (!abierto) setCambio(null); }}
            titulo="Cambiar el estado de la actividad"
            descripcion={cambio ? `${cambio.nombre} está «${cambio.estado}».` : undefined}
            textoConfirmar="Cambiar estado"
            etiquetaMotivo="Motivo del cambio"
            bloqueado={!estadoElegido}
            onConfirmar={async (motivo) => {
              if (!cambio || !estadoElegido) return;
              await cambiarEstadoActividad(cambio, estadoElegido, permisos.email, motivo);
              toast.success('Estado actualizado', { description: `${cambio.nombre} quedó «${estadoElegido}».` });
            }}
          >
            <CampoFormulario id="ac-nuevo-estado" label="Nuevo estado" requerido>
              <Select value={estadoElegido || 'none'} onValueChange={(v) => setEstadoElegido(v === 'none' ? '' : (v as EstadoActividad))}>
                <SelectTrigger id="ac-nuevo-estado" className={CONTROL_SELECT}><SelectValue placeholder="Elige el estado" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Elige el estado</SelectItem>
                  {ESTADOS_ACTIVIDAD.filter((e) => e !== cambio?.estado).map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                </SelectContent>
              </Select>
            </CampoFormulario>
          </MotivoDialog>
          <MotivoDialog
            open={!!aEliminar}
            onOpenChange={(abierto) => { if (!abierto) setAEliminar(null); }}
            titulo="Eliminar la actividad"
            descripcion={aEliminar?.nombre}
            textoConfirmar="Eliminar actividad"
            onConfirmar={async (motivo) => {
              if (!aEliminar) return;
              await eliminarActividad(aEliminar, motivo, permisos.email);
              toast.success('Actividad eliminada');
            }}
          />
        </>
      )}
    >
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {resumen.total === 0
          ? 'Este proyecto aún no tiene actividades en su cronograma.'
          : `${resumen.completadas} de ${resumen.total} completadas${resumen.porcentaje === null ? '' : ` (${resumen.porcentaje} %)`}${resumen.atrasadas > 0 ? ` · ${resumen.atrasadas} atrasada${resumen.atrasadas === 1 ? '' : 's'}` : ''}`}
      </p>

      {actividades.length > 0 && (
        <ul className="flex flex-col gap-2">
          {actividades.map((a) => {
            const atrasada = estaAtrasada(a, hoy);
            return (
              <li key={a.id} className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-3 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className={cn('min-w-0 font-medium text-foreground', a.estado === 'Cancelada' && 'text-muted-foreground line-through')}>{a.nombre}</p>
                  <span className={cn('inline-flex shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold', ESTILO_ESTADO_ACTIVIDAD[atrasada ? 'Atrasada' : a.estado])}>{atrasada ? 'Atrasada' : a.estado}</span>
                </div>
                {a.descripcion && <p className="text-xs text-muted-foreground">{a.descripcion}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    <span className={cn(atrasada && 'font-semibold text-destructive')}>{textoPlazo(a, hoy)}</span>
                    {' · '}Responsable: {nombrePersona(personas, a.responsable)}
                  </p>
                  {puedeEscribir && (
                    <span className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Editar ${a.nombre}`} title="Editar" onClick={() => setEnEdicion(a)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Cambiar el estado de ${a.nombre}`} title="Cambiar el estado" onClick={() => { setCambio(a); setEstadoElegido(''); }}><ArrowRightLeft className="h-3.5 w-3.5" /></Button>
                      {permisos.puedeEliminar && (
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" aria-label={`Eliminar ${a.nombre}`} title="Eliminar" onClick={() => setAEliminar(a)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      )}
                    </span>
                  )}
                </div>
                {a.motivoCierre && a.estado !== 'Pendiente' && a.estado !== 'En curso' && <p className="text-xs text-muted-foreground">{a.estado}: {a.motivoCierre}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </FormularioDialogo>
  );
}
