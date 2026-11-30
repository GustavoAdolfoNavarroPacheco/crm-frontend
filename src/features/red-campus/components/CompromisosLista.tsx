import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, CircleCheck, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { cambiarEstadoCompromiso, eliminarCompromiso } from '../data/compromisosStore';
import { ESTILO_ESTADO_COMPROMISO, ESTILO_PLAZO_RED_CAMPUS } from '../data/estilosRedCampus';
import { hoyISO, type AliadoRedCampus, type CompromisoRedCampus, type OportunidadRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { estaVencido, type EstadoCompromiso } from '../reglas/compromisos';
import { CompromisoDialog } from './CompromisoDialog';
import { MotivoDialog } from './MotivoDialog';
import { fechaCorta, plazoLegible, type TonoPlazo } from './comunes/formatoRedCampus';
import { MenuAcciones, type AccionMenu } from './comunes/MenuAcciones';
import { Persona } from './comunes/Persona';
import { GrupoFilas } from './comunes/RedCampusPagina';

interface CompromisosListaProps {
  compromisos: CompromisoRedCampus[];
  /** Los aliados de los compromisos: para editarlos y para recalcular quién los ve al reasignar. */
  aliados: AliadoRedCampus[];
  oportunidades?: OportunidadRedCampus[];
  /** Muestra el aliado (con enlace a su ficha) en cada compromiso: en la ficha del propio aliado sobra. */
  mostrarAliado?: boolean;
  vacio?: string;
}

/** Cómo se pide el motivo de cada cambio de estado (todos lo exigen: matriz de permisos y reglas de Firestore). */
const PASO_ESTADO: Record<EstadoCompromiso, { titulo: string; etiquetaMotivo: string; confirmar: string; exito: string }> = {
  Cumplido: { titulo: 'Marcar como cumplido', etiquetaMotivo: 'Cómo se cumplió', confirmar: 'Marcar como cumplido', exito: 'Compromiso cumplido' },
  Cancelado: { titulo: 'Cancelar el compromiso', etiquetaMotivo: 'Por qué se cancela', confirmar: 'Cancelar compromiso', exito: 'Compromiso cancelado' },
  Pendiente: { titulo: 'Reabrir el compromiso', etiquetaMotivo: 'Por qué se reabre', confirmar: 'Reabrir', exito: 'Compromiso reabierto' },
};

/** La franja izquierda de cada fila avisa de lo urgente antes de leer: roja vencido, ámbar esta semana; el resto sin franja. */
const BORDE_PLAZO: Record<TonoPlazo, string> = {
  vencido: 'border-l-rose-500',
  urgente: 'border-l-amber-500',
  normal: 'border-l-transparent',
};

const porFechaAsc = (a: CompromisoRedCampus, b: CompromisoRedCampus) => a.fechaLimite.localeCompare(b.fechaLimite);

/** Los compromisos por bloques —vencidos, pendientes y cerrados—, con sus acciones (cumplir, reabrir y, en «⋯», cancelar, editar y eliminar) y los diálogos que piden el motivo. */
export function CompromisosLista({ compromisos, aliados, oportunidades = [], mostrarAliado = false, vacio = 'No hay compromisos.' }: CompromisosListaProps) {
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const hoy = hoyISO();

  const [enEdicion, setEnEdicion] = useState<CompromisoRedCampus | null>(null);
  const [cambio, setCambio] = useState<{ compromiso: CompromisoRedCampus; estado: EstadoCompromiso } | null>(null);
  const [aEliminar, setAEliminar] = useState<CompromisoRedCampus | null>(null);

  const grupos = useMemo(() => {
    const vencidos = compromisos.filter((c) => estaVencido(c, hoy)).sort(porFechaAsc);
    const pendientes = compromisos.filter((c) => c.estado === 'Pendiente' && !estaVencido(c, hoy)).sort(porFechaAsc);
    const cerrados = compromisos.filter((c) => c.estado !== 'Pendiente').sort((a, b) => b.fechaLimite.localeCompare(a.fechaLimite));
    return { vencidos, pendientes, cerrados };
  }, [compromisos, hoy]);

  if (compromisos.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{vacio}</p>;

  const puedeActuar = permisos.escribe.compromisos;
  const paso = cambio ? PASO_ESTADO[cambio.estado] : null;

  const fila = (c: CompromisoRedCampus) => {
    const cerrado = c.estado !== 'Pendiente';
    const plazo = cerrado ? null : plazoLegible(c.fechaLimite, hoy);
    const acciones: AccionMenu[] = [];
    if (puedeActuar && !cerrado) acciones.push({ id: 'cancelar', etiqueta: 'Cancelar compromiso', icon: Ban, onSelect: () => setCambio({ compromiso: c, estado: 'Cancelado' }) });
    if (puedeActuar) acciones.push({ id: 'editar', etiqueta: 'Editar compromiso', icon: Pencil, onSelect: () => setEnEdicion(c) });
    if (puedeActuar && permisos.puedeEliminar) acciones.push({ id: 'eliminar', etiqueta: 'Eliminar compromiso', icon: Trash2, destructiva: true, onSelect: () => setAEliminar(c) });

    return (
      <li key={c.id} className={cn('flex flex-col gap-3 border-l-[3px] px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4', plazo ? BORDE_PLAZO[plazo.tono] : 'border-l-transparent')}>
        <div className="min-w-0 flex-1">
          <p className={cn('text-sm font-medium text-foreground', c.estado === 'Cancelado' && 'text-muted-foreground line-through')}>{c.descripcion}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {mostrarAliado && <Link to={`/red-campus/aliados/${c.aliadoId}`} className="font-medium text-primary hover:underline">{c.aliadoNombre}</Link>}
            <Persona nombre={nombrePersona(personas, c.responsable)} className="text-xs text-muted-foreground" />
            <span>{c.origen}</span>
          </div>
          {cerrado && c.motivoCierre && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              {c.estado === 'Cumplido' ? `Cumplido el ${fechaCorta(c.fechaCumplimiento, hoy)}` : 'Cancelado'}: {c.motivoCierre}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
          {plazo ? (
            <span title={`Fecha límite: ${c.fechaLimite}`}><EtiquetaEstado estilo={ESTILO_PLAZO_RED_CAMPUS[plazo.tono]}>{plazo.texto}</EtiquetaEstado></span>
          ) : (
            <EtiquetaEstado estilo={ESTILO_ESTADO_COMPROMISO[c.estado]}>{c.estado}</EtiquetaEstado>
          )}
          {puedeActuar && (
            <span className="flex items-center gap-1">
              {cerrado ? (
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label="Reabrir compromiso" title="Reabrir compromiso" onClick={() => setCambio({ compromiso: c, estado: 'Pendiente' })}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-700 dark:hover:text-emerald-300" aria-label="Marcar como cumplido" title="Marcar como cumplido" onClick={() => setCambio({ compromiso: c, estado: 'Cumplido' })}>
                  <CircleCheck className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
              <MenuAcciones etiqueta="Más acciones del compromiso" acciones={acciones} />
            </span>
          )}
        </div>
      </li>
    );
  };

  // Con un solo grupo a la vista el título repite el filtro: se omite.
  const titulos = [grupos.vencidos, grupos.pendientes, grupos.cerrados].filter((g) => g.length > 0).length > 1;

  return (
    <>
      <div className="flex flex-col gap-5">
        {grupos.vencidos.length > 0 && <GrupoFilas titulo={titulos ? 'Vencidos' : undefined} tono="alerta">{grupos.vencidos.map(fila)}</GrupoFilas>}
        {grupos.pendientes.length > 0 && <GrupoFilas titulo={titulos ? 'Pendientes' : undefined}>{grupos.pendientes.map(fila)}</GrupoFilas>}
        {grupos.cerrados.length > 0 && <GrupoFilas titulo={titulos ? 'Cerrados' : undefined}>{grupos.cerrados.map(fila)}</GrupoFilas>}
      </div>

      <CompromisoDialog
        open={!!enEdicion}
        onOpenChange={(abierto) => { if (!abierto) setEnEdicion(null); }}
        aliados={aliados}
        oportunidades={oportunidades}
        compromiso={enEdicion}
      />

      <MotivoDialog
        open={!!cambio}
        onOpenChange={(abierto) => { if (!abierto) setCambio(null); }}
        titulo={paso?.titulo ?? ''}
        descripcion={cambio?.compromiso.descripcion}
        textoConfirmar={paso?.confirmar ?? ''}
        etiquetaMotivo={paso?.etiquetaMotivo}
        onConfirmar={async (motivo) => {
          if (!cambio) return;
          await cambiarEstadoCompromiso(cambio.compromiso, cambio.estado, permisos.email, motivo);
          toast.success(PASO_ESTADO[cambio.estado].exito);
        }}
      />

      <MotivoDialog
        open={!!aEliminar}
        onOpenChange={(abierto) => { if (!abierto) setAEliminar(null); }}
        titulo="Eliminar el compromiso"
        descripcion={aEliminar?.descripcion}
        textoConfirmar="Eliminar compromiso"
        onConfirmar={async (motivo) => {
          if (!aEliminar) return;
          await eliminarCompromiso(aEliminar, motivo, permisos.email);
          toast.success('Compromiso eliminado');
        }}
      />
    </>
  );
}
