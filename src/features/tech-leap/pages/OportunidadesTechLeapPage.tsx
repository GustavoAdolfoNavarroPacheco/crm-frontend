import { useMemo, useRef, useState } from 'react';
import { Kanban, Table as TableIcon, Plus, Download, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeEliminarTechLeap, puedeVerValoresComercialesTechLeap } from '@/lib/permissions';
import {
  OportunidadTechLeap,
  EtapaOportunidadTechLeap,
  ETAPAS_OPORTUNIDAD_TECH_LEAP,
  calcularMetricasTechLeap,
} from '../data/oportunidadesData';
import {
  useOportunidadesTechLeap,
  eliminarOportunidadTechLeap,
  exportarOportunidadesTechLeapCSV,
  cambiarEtapaOportunidadTechLeap,
} from '../data/oportunidadesStore';
import { TechLeapSummaryKpis } from '../components/TechLeapSummaryKpis';
import { TechLeapPipelineKanban } from '../components/TechLeapPipelineKanban';
import { TechLeapOportunidadesTable } from '../components/TechLeapOportunidadesTable';
import { CrearOportunidadTechLeapDialog } from '../components/CrearOportunidadTechLeapDialog';
import { MotivoCambioEstadoDialog } from '../components/MotivoCambioEstadoDialog';
import { DetalleOportunidadTechLeapDialog } from '../components/DetalleOportunidadTechLeapDialog';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { useRequisitosPendientes } from '../hooks/useRequisitosPendientes';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';

type VistaOportunidades = 'kanban' | 'tabla';

export default function OportunidadesTechLeapPage() {
  const oportunidades = useOportunidadesTechLeap();
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const responsable = currentUser?.email || 'Sistema';
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === responsable.toLowerCase())?.funcionTechLeap;
  const puedeEliminar = puedeEliminarTechLeap(roles, miFuncion);
  const puedeVerValores = puedeVerValoresComercialesTechLeap(roles, miFuncion);

  const [vista, setVista] = useState<VistaOportunidades>('kanban');
  const vistaSwitchRef = useRef<HTMLDivElement>(null);
  const vistaIndicator = useHorizontalSlidingIndicator(vistaSwitchRef, vista);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState('all');

  const [crearOpen, setCrearOpen] = useState(false);
  const [detalleOpen, setDetalleOpen] = useState(false);
  // Se guarda solo el id, no el objeto — así el diálogo de detalle siempre lee la versión más
  // reciente del listener en vivo (`oportunidades`) en vez de una copia congelada del momento
  // en que se abrió. Sin esto, marcar un checklist o mover de etapa DESDE DENTRO del diálogo
  // guardaba bien en Firestore pero el diálogo seguía mostrando el estado viejo hasta cerrarlo
  // y volver a abrirlo (bug real, encontrado al probar el flujo).
  const [idSeleccionado, setIdSeleccionado] = useState<string | null>(null);
  const oportunidadSeleccionada = idSeleccionado ? oportunidades.find((o) => o.id === idSeleccionado) ?? null : null;

  const metricas = useMemo(() => calcularMetricasTechLeap(oportunidades), [oportunidades]);

  const oportunidadesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return oportunidades.filter((op) => {
      const matchEtapa = filtroEtapa === 'all' || op.etapa === filtroEtapa;
      const matchTexto =
        q === '' ||
        op.nombre.toLowerCase().includes(q) ||
        op.empresaNombre.toLowerCase().includes(q) ||
        op.contactoNombre.toLowerCase().includes(q);
      return matchEtapa && matchTexto;
    });
  }, [oportunidades, busqueda, filtroEtapa]);

  const handleSelectOportunidad = (op: OportunidadTechLeap) => {
    setIdSeleccionado(op.id);
    setDetalleOpen(true);
  };

  // La confirmación ya la resuelve el propio ConfirmDialog integrado en ExcelTable (mismo
  // patrón que Empresas) — este handler solo se llama después de que el usuario confirma ahí,
  // así que no necesita su propio diálogo ni estado aparte.
  const handleEliminarOportunidad = async (id: string, nombre: string) => {
    try {
      await eliminarOportunidadTechLeap(id);
      toast.success(`Oportunidad "${nombre}" eliminada`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la oportunidad', { description: message });
    }
  };

  // Arrastrar a otra columna no mueve la oportunidad de inmediato: primero pide el motivo del
  // cambio (obligatorio, queda en el historial) y la mueve al confirmar.
  const [cambioPendiente, setCambioPendiente] = useState<{ oportunidadId: string; etapa: EtapaOportunidadTechLeap } | null>(null);
  const { manejarRequisitos, dialogoRequisitos } = useRequisitosPendientes();
  const permisos = usePermisosEscrituraTechLeap();
  const oportunidadPendiente = cambioPendiente ? oportunidades.find((o) => o.id === cambioPendiente.oportunidadId) : undefined;

  const handleCambiarEtapaKanban = (id: string, nuevaEtapa: EtapaOportunidadTechLeap) => {
    const oportunidad = oportunidades.find((o) => o.id === id);
    if (!oportunidad || oportunidad.etapa === nuevaEtapa) return;
    if (!permisos.oportunidades) {
      toast.info(textoSoloLectura('oportunidades', permisos.funcion));
      return;
    }
    setCambioPendiente({ oportunidadId: id, etapa: nuevaEtapa });
  };

  const confirmarCambioEtapa = async (motivo: string, omitir = false) => {
    if (!oportunidadPendiente || !cambioPendiente) return;
    // Se captura ahora: al confirmar el motivo, el cambio pendiente se limpia, y el reintento (si
    // faltan requisitos y un Líder decide avanzar igual) necesita la misma oportunidad y etapa.
    const oportunidad = oportunidadPendiente;
    const etapa = cambioPendiente.etapa;
    try {
      await cambiarEtapaOportunidadTechLeap(oportunidad, etapa, responsable, motivo, { omitirRequisitos: omitir });
      toast.success(`Movida a "${etapa}"`);
    } catch (err) {
      if (manejarRequisitos(err, async () => {
        await cambiarEtapaOportunidadTechLeap(oportunidad, etapa, responsable, motivo, { omitirRequisitos: true });
        toast.success(`Movida a "${etapa}" (excepción registrada)`);
      })) return;
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo mover la oportunidad', { description: message });
      throw err;
    }
  };

  return (
    <div className="flex flex-col gap-4 min-w-fit">
      {dialogoRequisitos}
      {/* El título "Oportunidades de Vinculación" ya no se repite aquí: lo muestra la barra
          superior (TopNavbar). Switch, desplegable, buscador y acciones quedan en una sola fila,
          todos al mismo alto (h-9), con el switch a la izquierda y el resto agrupado a la derecha. */}
      <TechLeapSummaryKpis metricas={metricas} puedeVerValores={puedeVerValores} />

      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div ref={vistaSwitchRef} className="relative flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm">
            <span
              aria-hidden="true"
              className="absolute top-1 bottom-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
              style={{ left: vistaIndicator.style.left, width: vistaIndicator.style.width, opacity: vistaIndicator.style.opacity }}
            />
            <button type="button" ref={(el) => vistaIndicator.registerItem('kanban', el)} onClick={() => setVista('kanban')} className={cn('relative z-10 flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors', vista === 'kanban' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              <Kanban className="h-3.5 w-3.5" />
              Pipeline (Kanban)
            </button>
            <button type="button" ref={(el) => vistaIndicator.registerItem('tabla', el)} onClick={() => setVista('tabla')} className={cn('relative z-10 flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors', vista === 'tabla' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              <TableIcon className="h-3.5 w-3.5" />
              Lista ({oportunidadesFiltradas.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            <Select value={filtroEtapa} onValueChange={setFiltroEtapa}>
              <SelectTrigger className="h-9 w-[190px] text-xs bg-card border-border shadow-sm">
                <SelectValue placeholder="Etapa" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las etapas</SelectItem>
                {ETAPAS_OPORTUNIDAD_TECH_LEAP.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
              </SelectContent>
            </Select>

            <div className="relative w-full sm:w-[280px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar oportunidad o empresa..."
                maxLength={TEXT_LIMITS.busqueda}
                className="h-9 pl-9 text-xs md:text-xs placeholder:text-xs bg-card border-border shadow-sm placeholder:text-muted-foreground focus-visible:ring-primary/20"
              />
            </div>

            <Button type="button" variant="outline" onClick={() => exportarOportunidadesTechLeapCSV(oportunidadesFiltradas, puedeVerValores)} className="h-9 gap-1.5 text-xs shadow-sm">
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>
            <Button type="button" onClick={() => setCrearOpen(true)} disabled={!permisos.oportunidades} title={permisos.oportunidades ? undefined : textoSoloLectura('oportunidades', permisos.funcion)} className="h-9 gap-1.5 text-xs shadow-sm">
              <Plus className="h-4 w-4" />
              Nueva Oportunidad
            </Button>
          </div>
        </div>
      </StickyToolbar>

      {vista === 'kanban' ? (
        <TechLeapPipelineKanban
          oportunidades={oportunidadesFiltradas}
          onSelectOportunidad={handleSelectOportunidad}
          onCambiarEtapa={handleCambiarEtapaKanban}
          puedeVerValores={puedeVerValores}
          puedeEliminar={puedeEliminar}
          onEliminarOportunidad={handleEliminarOportunidad}
        />
      ) : (
        <TechLeapOportunidadesTable
          oportunidades={oportunidadesFiltradas}
          onSelectOportunidad={handleSelectOportunidad}
          onEliminarOportunidad={handleEliminarOportunidad}
          puedeEliminar={puedeEliminar}
          puedeVerValores={puedeVerValores}
        />
      )}

      <CrearOportunidadTechLeapDialog open={crearOpen} onOpenChange={setCrearOpen} />
      <MotivoCambioEstadoDialog
        open={!!cambioPendiente && !!oportunidadPendiente}
        onOpenChange={(o) => { if (!o) setCambioPendiente(null); }}
        elemento={`la oportunidad «${oportunidadPendiente?.nombre ?? ''}»`}
        estadoAnterior={oportunidadPendiente?.etapa ?? ''}
        estadoNuevo={cambioPendiente?.etapa ?? ''}
        onConfirmar={confirmarCambioEtapa}
      />
      <DetalleOportunidadTechLeapDialog open={detalleOpen} onOpenChange={setDetalleOpen} oportunidad={oportunidadSeleccionada} />
    </div>
  );
}
