import { useMemo, useRef, useState } from 'react';
import { Kanban, Table as TableIcon, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import {
  OportunidadHubux,
  EtapaOportunidadHubux,
  ETAPAS_OPORTUNIDAD_HUBUX,
  calcularMetricasHubux,
} from '../data/oportunidadesHubuxData';
import {
  useOportunidadesHubuxConEstado,
  eliminarOportunidadHubux,
  cambiarEtapaOportunidadHubux,
} from '../data/oportunidadesHubuxStore';
import { HubuxSummaryKpis } from '../components/HubuxSummaryKpis';
import { HubuxPipelineKanban } from '../components/HubuxPipelineKanban';
import { HubuxOportunidadesTable } from '../components/HubuxOportunidadesTable';
import { columnasHubuxOportunidades } from '../components/columnasHubuxOportunidades';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { CrearOportunidadHubuxDialog } from '../components/CrearOportunidadHubuxDialog';
import { DetalleOportunidadHubuxDialog } from '../components/DetalleOportunidadHubuxDialog';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { EsqueletoKanban, EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';

type VistaOportunidades = 'kanban' | 'tabla';

export default function OportunidadesHubuxPage() {
  const { datos: oportunidades, cargando } = useOportunidadesHubuxConEstado();

  const [vista, setVista] = useState<VistaOportunidades>('kanban');
  const vistaSwitchRef = useRef<HTMLDivElement>(null);
  const vistaIndicator = useHorizontalSlidingIndicator(vistaSwitchRef, vista);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState('all');
  // Columnas y densidad de la vista «Lista» (el Pipeline no es una tabla).
  const preferencias = usePreferenciasTabla('hubux:tabla:oportunidades');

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
          <div ref={vistaSwitchRef} className="relative flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs">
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
            <FiltrosDesplegable
              activos={(busqueda.trim() ? 1 : 0) + (filtroEtapa !== 'all' ? 1 : 0)}
              onLimpiar={() => { setBusqueda(''); setFiltroEtapa('all'); }}
            >
              <CampoFiltro etiqueta="Buscar">
                <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Cliente o contacto…" ancho="completo" />
              </CampoFiltro>
              <CampoFiltro etiqueta="Etapa">
                <SelectorFiltro
                  valor={filtroEtapa}
                  onChange={setFiltroEtapa}
                  valorTodos="all"
                  todos="Todas las etapas"
                  etiqueta="Filtrar por etapa"
                  opciones={ETAPAS_OPORTUNIDAD_HUBUX.map((et) => ({ value: et, label: et }))}
                  ancho="w-full"
                />
              </CampoFiltro>
            </FiltrosDesplegable>

            {vista === 'tabla' && <MenuVistaTabla columnas={columnasHubuxOportunidades} preferencias={preferencias} />}

            <Button type="button" onClick={() => setCrearOpen(true)} className="h-10 gap-1.5 text-sm shadow-xs">
              <Plus className="h-4 w-4" />
              Nueva Oportunidad
            </Button>
          </div>
        </div>
      </StickyToolbar>

      {cargando ? (
        vista === 'kanban' ? <EsqueletoKanban /> : <EsqueletoTabla filas={8} columnas={6} />
      ) : vista === 'kanban' ? (
        <HubuxPipelineKanban
          oportunidades={oportunidadesFiltradas}
          onSelectOportunidad={handleSelectOportunidad}
          onCambiarEtapa={handleCambiarEtapaKanban}
        />
      ) : (
        <HubuxOportunidadesTable
          vista={preferencias}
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
