import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightLeft, CalendarRange, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { CampoFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { toast } from '@/lib/toast';
import { ESTILO_ESTADO_PROYECTO, ESTILO_VIGENCIA_PROYECTO } from '../data/estilosRedCampus';
import { cambiarEstadoProyecto, eliminarProyecto } from '../data/proyectosStore';
import { hoyISO, type AliadoRedCampus, type OportunidadRedCampus, type ProyectoRedCampus } from '../data/redCampusData';
import { useActividades } from '../hooks/useDatosRedCampus';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { resumenCronograma } from '../reglas/actividades';
import { diasRestantes } from '../reglas/compromisos';
import { ESTADOS_PROYECTO, estadoVigencia, type EstadoProyecto } from '../reglas/proyectos';
import { CronogramaDialog } from './CronogramaDialog';
import { MotivoDialog } from './MotivoDialog';
import { ProyectoDialog } from './ProyectoDialog';
import { fechaCorta } from './comunes/formatoRedCampus';
import { MenuAcciones, type AccionMenu } from './comunes/MenuAcciones';
import { BarraAvance } from './comunes/BarraAvance';
import { Persona } from './comunes/Persona';

interface ProyectosListaProps {
  proyectos: ProyectoRedCampus[];
  /** Los aliados de los proyectos: para editarlos. */
  aliados: AliadoRedCampus[];
  oportunidades?: OportunidadRedCampus[];
  /** Muestra el aliado (con enlace a su ficha) en cada proyecto: en la ficha del propio aliado sobra. */
  mostrarAliado?: boolean;
  vacio?: string;
}

/** La vigencia como rango corto («13 sep → 31 may 2027»); si está en riesgo lo dice la etiqueta de la tarjeta, no se repite en texto. */
function rangoVigencia(p: ProyectoRedCampus, hoy: string): string {
  if (!p.vigenciaInicio && !p.vigenciaFin) return 'Sin vigencia';
  return [p.vigenciaInicio, p.vigenciaFin].filter(Boolean).map((f) => fechaCorta(f, hoy)).join(' → ');
}

/** Qué parte del plazo de la vigencia ya pasó (0–100); null si falta alguna de las dos fechas o la vigencia no tiene duración. */
function plazoTranscurrido(p: ProyectoRedCampus, hoy: string): number | null {
  if (!p.vigenciaInicio || !p.vigenciaFin) return null;
  const total = diasRestantes(p.vigenciaFin, p.vigenciaInicio);
  if (total <= 0) return null;
  return Math.max(0, Math.min(100, Math.round(((total - diasRestantes(p.vigenciaFin, hoy)) / total) * 100)));
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-0.5 min-w-0 text-sm text-foreground">{children}</dd>
    </div>
  );
}

/** Los proyectos y convenios como tarjetas en dos columnas: el avance al frente, lo esencial en cuatro datos y las acciones en «⋯». */
export function ProyectosLista({ proyectos, aliados, oportunidades = [], mostrarAliado = false, vacio = 'No hay proyectos ni convenios.' }: ProyectosListaProps) {
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const hoy = hoyISO();
  const { datos: actividades } = useActividades();

  const [cronograma, setCronograma] = useState<ProyectoRedCampus | null>(null);
  const [enEdicion, setEnEdicion] = useState<ProyectoRedCampus | null>(null);
  const [cambio, setCambio] = useState<ProyectoRedCampus | null>(null);
  const [estadoElegido, setEstadoElegido] = useState<EstadoProyecto | ''>('');
  const [aEliminar, setAEliminar] = useState<ProyectoRedCampus | null>(null);

  if (proyectos.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{vacio}</p>;

  return (
    <>
      <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {proyectos.map((p) => {
          const vigencia = estadoVigencia(p, hoy);
          const transcurrido = plazoTranscurrido(p, hoy);
          const resumen = resumenCronograma(actividades.filter((a) => a.proyectoId === p.id), hoy);
          const acciones: AccionMenu[] = [];
          if (permisos.escribe.proyectos) acciones.push({ id: 'editar', etiqueta: `Editar ${p.nombre}`, icon: Pencil, onSelect: () => setEnEdicion(p) });
          if (permisos.puedeCerrar) acciones.push({ id: 'estado', etiqueta: `Cambiar el estado de ${p.nombre}`, icon: ArrowRightLeft, onSelect: () => { setCambio(p); setEstadoElegido(''); } });
          if (permisos.puedeEliminar) acciones.push({ id: 'eliminar', etiqueta: `Eliminar ${p.nombre}`, icon: Trash2, destructiva: true, onSelect: () => setAEliminar(p) });
          return (
            <li key={p.id} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold text-foreground" title={p.nombre}>{p.nombre}</h3>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {mostrarAliado ? <Link to={`/red-campus/aliados/${p.aliadoId}`} className="text-primary hover:underline">{p.aliadoNombre}</Link> : p.tipo}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {vigencia && vigencia !== 'Sin vigencia' && vigencia !== 'Vigente' && (
                    <EtiquetaEstado estilo={ESTILO_VIGENCIA_PROYECTO[vigencia]}>{vigencia === 'Vencida' ? 'Vigencia vencida' : 'Por vencer'}</EtiquetaEstado>
                  )}
                  <EtiquetaEstado estilo={ESTILO_ESTADO_PROYECTO[p.estado]}>{p.estado}</EtiquetaEstado>
                  <MenuAcciones etiqueta={`Más acciones de ${p.nombre}`} acciones={acciones} className="-mr-2" />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs text-muted-foreground">Avance</span>
                  <span className="text-lg font-semibold tabular-nums leading-none text-foreground">{p.avance} %</span>
                </div>
                <BarraAvance
                  valor={p.avance} etiqueta={`Avance ${p.avance} %`} tono={p.avance >= 100 ? 'exito' : 'normal'}
                  marca={transcurrido !== null && p.estado === 'En ejecución' ? { valor: transcurrido, etiqueta: `Plazo transcurrido: ${transcurrido} %` } : undefined}
                />
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <Dato etiqueta="Vigencia"><span className="block truncate">{rangoVigencia(p, hoy)}</span>{transcurrido !== null && p.estado === 'En ejecución' && <span className="mt-0.5 block text-xs text-muted-foreground">{transcurrido} % del plazo</span>}</Dato>
                <Dato etiqueta="Responsable"><Persona nombre={nombrePersona(personas, p.responsable)} /></Dato>
              </dl>

              {p.motivoEstado && p.estado !== 'En ejecución' && <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">{p.motivoEstado}</p>}

              {permisos.puedeLeer && (
                <button
                  type="button"
                  onClick={() => setCronograma(p)}
                  aria-label={`Cronograma de ${p.nombre}`}
                  className="-mx-2 -mb-2 mt-auto flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <CalendarRange className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{resumen.total > 0 ? `Cronograma · ${resumen.completadas} de ${resumen.total}` : 'Cronograma'}</span>
                    {resumen.atrasadas > 0 && <span className="shrink-0 font-semibold text-destructive">{resumen.atrasadas} atrasada{resumen.atrasadas === 1 ? '' : 's'}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <CronogramaDialog open={!!cronograma} onOpenChange={(abierto) => { if (!abierto) setCronograma(null); }} proyecto={cronograma} />
      <ProyectoDialog open={!!enEdicion} onOpenChange={(abierto) => { if (!abierto) setEnEdicion(null); }} aliados={aliados} oportunidades={oportunidades} proyecto={enEdicion} />

      <MotivoDialog
        open={!!cambio}
        onOpenChange={(abierto) => { if (!abierto) setCambio(null); }}
        titulo="Cambiar el estado"
        descripcion={cambio ? `${cambio.nombre} está «${cambio.estado}».` : undefined}
        textoConfirmar="Cambiar estado"
        etiquetaMotivo="Motivo del cambio"
        bloqueado={!estadoElegido}
        onConfirmar={async (motivo) => {
          if (!cambio || !estadoElegido) return;
          await cambiarEstadoProyecto(cambio, estadoElegido, permisos.email, motivo);
          toast.success('Estado actualizado', { description: `${cambio.nombre} quedó «${estadoElegido}».` });
        }}
      >
        <CampoFormulario id="pr-nuevo-estado" label="Nuevo estado" requerido>
          <Select value={estadoElegido || 'none'} onValueChange={(v) => setEstadoElegido(v === 'none' ? '' : (v as EstadoProyecto))}>
            <SelectTrigger id="pr-nuevo-estado" className={CONTROL_SELECT}><SelectValue placeholder="Elige el estado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Elige el estado</SelectItem>
              {ESTADOS_PROYECTO.filter((e) => e !== cambio?.estado).map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      </MotivoDialog>

      <MotivoDialog
        open={!!aEliminar}
        onOpenChange={(abierto) => { if (!abierto) setAEliminar(null); }}
        titulo="Eliminar el proyecto o convenio"
        descripcion={aEliminar?.nombre}
        textoConfirmar="Eliminar"
        onConfirmar={async (motivo) => {
          if (!aEliminar) return;
          await eliminarProyecto(aEliminar, motivo, permisos.email);
          toast.success('Eliminado');
        }}
      />
    </>
  );
}
