import { useMemo, useRef, useState } from 'react';
import { Kanban, Table as TableIcon, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import {
  OportunidadHubux,
  EtapaOportunidadHubux,
  ETAPAS_OPORTUNIDAD_HUBUX,
  calcularMetricasHubux,
} from '../data/oportunidadesHubuxData';
import {
  useOportunidadesHubux,
  eliminarOportunidadHubux,
  cambiarEtapaOportunidadHubux,
} from '../data/oportunidadesHubuxStore';
import { HubuxSummaryKpis } from '../components/HubuxSummaryKpis';
import { HubuxPipelineKanban } from '../components/HubuxPipelineKanban';
import { HubuxOportunidadesTable } from '../components/HubuxOportunidadesTable';
import { CrearOportunidadHubuxDialog } from '../components/CrearOportunidadHubuxDialog';
import { DetalleOportunidadHubuxDialog } from '../components/DetalleOportunidadHubuxDialog';
import { StickyToolbar } from '@/components/shared/StickyToolbar';

type VistaOportunidades = 'kanban' | 'tabla';

export default function OportunidadesHubuxPage() {
  const oportunidades = useOportunidadesHubux();

  const [vista, setVista] = useState<VistaOportunidades>('kanban');
  const vistaSwitchRef = useRef<HTMLDivElement>(null);
  const vistaIndicator = useHorizontalSlidingIndicator(vistaSwitchRef, vista);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState('all');

  const [crearOpen, setCrearOpen] = useState(false);
  const [detalleOpen, setDetalleOpen] = useState(false);
  // Se guarda solo el id, no el objeto — mismo motivo que en Tech Leap (OportunidadesTechLeapPage):
  // así el diálogo de detalle siempre lee la versión más reciente del listener en vivo en vez de
  // una copia congelada del momento en que se abrió.
  const [idSeleccionado, setIdSeleccionado] = useState<string | null>(null);
  const oportunidadSeleccionada = idSeleccionado ? oportunidades.find((o) => o.id === idSeleccionado) ?? null : null;

  const metricas = useMemo(() => calcularMetricasHubux(oportunidades), [oportunidades]);

  const oportunidadesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return oportunidades.filter((op) => {
      const matchEtapa = filtroEtapa === 'all' || op.etapa === filtroEtapa;
      const matchTexto =
        q === '' ||
        op.cliente.toLowerCase().includes(q) ||
        (op.contacto || '').toLowerCase().includes(q);
      return matchEtapa && matchTexto;
    });
  }, [oportunidades, busqueda, filtroEtapa]);

  const handleSelectOportunidad = (op: OportunidadHubux) => {
    setIdSeleccionado(op.id);
    setDetalleOpen(true);
  };

  // La confirmación ya la resuelve el propio ConfirmDialog integrado en ExcelTable (mismo
  // patrón que Empresas / Tech Leap) — este handler solo se llama después de confirmar ahí.
  const handleEliminarOportunidad = async (id: string, cliente: string) => {
    try {
      await eliminarOportunidadHubux(id);
      toast.success(`Oportunidad "${cliente}" eliminada`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la oportunidad', { description: message });
    }
  };

  const handleCambiarEtapaKanban = async (id: string, nuevaEtapa: EtapaOportunidadHubux) => {
    const oportunidad = oportunidades.find((o) => o.id === id);
    if (!oportunidad) return;
    try {
      await cambiarEtapaOportunidadHubux(oportunidad, nuevaEtapa);
      toast.success(`Movida a "${nuevaEtapa}"`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo mover la oportunidad', { description: message });
    }
  };

  return (
    <div className="flex flex-col gap-4 min-w-fit">
      {/* El título "Oportunidades" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar) — mismo patrón que Tech Leap. */}
      <HubuxSummaryKpis metricas={metricas} />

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
              <SelectTrigger className="h-9 w-[170px] text-xs bg-card border-border shadow-sm">
                <SelectValue placeholder="Etapa" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las etapas</SelectItem>
                {ETAPAS_OPORTUNIDAD_HUBUX.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
              </SelectContent>
            </Select>

            <div className="relative w-full sm:w-[260px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar cliente o contacto..."
                maxLength={TEXT_LIMITS.busqueda}
                className="h-9 pl-9 text-xs md:text-xs placeholder:text-xs bg-card border-border shadow-sm placeholder:text-muted-foreground focus-visible:ring-primary/20"
              />
            </div>

            <Button type="button" onClick={() => setCrearOpen(true)} className="h-9 gap-1.5 text-xs shadow-sm">
              <Plus className="h-4 w-4" />
              Nueva Oportunidad
            </Button>
          </div>
        </div>
      </StickyToolbar>

      {vista === 'kanban' ? (
        <HubuxPipelineKanban
          oportunidades={oportunidadesFiltradas}
          onSelectOportunidad={handleSelectOportunidad}
          onCambiarEtapa={handleCambiarEtapaKanban}
        />
      ) : (
        <HubuxOportunidadesTable
          oportunidades={oportunidadesFiltradas}
          onSelectOportunidad={handleSelectOportunidad}
          onEliminarOportunidad={handleEliminarOportunidad}
        />
      )}

      <CrearOportunidadHubuxDialog open={crearOpen} onOpenChange={setCrearOpen} />
      <DetalleOportunidadHubuxDialog open={detalleOpen} onOpenChange={setDetalleOpen} oportunidad={oportunidadSeleccionada} />
    </div>
  );
}
