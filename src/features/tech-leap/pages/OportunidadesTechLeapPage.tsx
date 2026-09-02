import { useMemo, useRef, useState } from 'react';
import { Kanban, Table as TableIcon, Plus, Download, Search, Handshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { useAuth } from '@/contexts/AuthContext';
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
import { DetalleOportunidadTechLeapDialog } from '../components/DetalleOportunidadTechLeapDialog';

type VistaOportunidades = 'kanban' | 'tabla';

export default function OportunidadesTechLeapPage() {
  const oportunidades = useOportunidadesTechLeap();
  const { currentUser } = useAuth();
  const responsable = currentUser?.email || 'Sistema';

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

  // eliminarOpen controla la visibilidad; eliminarTarget conserva el último valor incluso
  // después de cerrar (ver comentario junto al ConfirmDialog, más abajo).
  const [eliminarOpen, setEliminarOpen] = useState(false);
  const [eliminarTarget, setEliminarTarget] = useState<{ id: string; nombre: string } | null>(null);

  const handleSelectOportunidad = (op: OportunidadTechLeap) => {
    setIdSeleccionado(op.id);
    setDetalleOpen(true);
  };

  const handleEliminarOportunidad = (id: string, nombre: string) => {
    setEliminarTarget({ id, nombre });
    setEliminarOpen(true);
  };

  const confirmEliminarOportunidad = async () => {
    if (!eliminarTarget) return;
    try {
      await eliminarOportunidadTechLeap(eliminarTarget.id);
      toast.success('Oportunidad eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la oportunidad', { description: message });
      throw err;
    }
  };

  const handleCambiarEtapaKanban = async (id: string, nuevaEtapa: EtapaOportunidadTechLeap) => {
    const oportunidad = oportunidades.find((o) => o.id === id);
    if (!oportunidad) return;
    try {
      await cambiarEtapaOportunidadTechLeap(oportunidad, nuevaEtapa, responsable);
      toast.success(`Movida a "${nuevaEtapa}"`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo mover la oportunidad', { description: message });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={Handshake}
        title="Oportunidades de Vinculación"
        description="Pipeline de empresas con necesidad de talento tecnológico"
        actions={
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => exportarOportunidadesTechLeapCSV(oportunidadesFiltradas)} className="h-9 gap-1.5 text-xs shadow-sm">
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>
            <Button type="button" size="sm" onClick={() => setCrearOpen(true)} className="h-9 gap-1.5 text-xs shadow-sm">
              <Plus className="h-4 w-4" />
              Nueva Oportunidad
            </Button>
          </>
        }
      />

      <TechLeapSummaryKpis metricas={metricas} />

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

          <div className="relative min-w-[200px] max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar oportunidad o empresa..."
              className="h-9 pl-9 text-xs bg-card border-border shadow-sm placeholder:text-muted-foreground focus-visible:ring-primary/20"
            />
          </div>
        </div>
      </div>

      {vista === 'kanban' ? (
        <TechLeapPipelineKanban oportunidades={oportunidadesFiltradas} onSelectOportunidad={handleSelectOportunidad} onCambiarEtapa={handleCambiarEtapaKanban} />
      ) : (
        <TechLeapOportunidadesTable oportunidades={oportunidadesFiltradas} onSelectOportunidad={handleSelectOportunidad} onEliminarOportunidad={handleEliminarOportunidad} />
      )}

      <CrearOportunidadTechLeapDialog open={crearOpen} onOpenChange={setCrearOpen} />
      <DetalleOportunidadTechLeapDialog open={detalleOpen} onOpenChange={setDetalleOpen} oportunidad={oportunidadSeleccionada} />

      <ConfirmDialog
        open={eliminarOpen}
        // No se limpia `eliminarTarget` aquí al cerrar — el diálogo de Radix sigue montado
        // durante la animación de salida, y si el texto se queda sin nombre a mitad de esa
        // animación, se alcanza a ver "...oportunidad undefined?" por un instante. El próximo
        // clic en eliminar sobreescribe el valor de todos modos, así que no hace falta limpiarlo.
        onOpenChange={(open) => { if (!open) setEliminarOpen(false); }}
        title="Eliminar oportunidad"
        description={`¿Estás seguro de eliminar la oportunidad "${eliminarTarget?.nombre}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={confirmEliminarOportunidad}
      />
    </div>
  );
}
