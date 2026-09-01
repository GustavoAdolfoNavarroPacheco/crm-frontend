import React, { useMemo, useRef, useState } from 'react';
import {
  Kanban,
  Table as TableIcon,
  Users,
  Plus,
  Download,
  Search,
  Handshake,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import {
  OportunidadCrm,
  ContactoCrm,
  EtapaOportunidad,
  ETAPAS_OPORTUNIDAD,
  PROBABILIDADES_OPORTUNIDAD,
  calcularMetricasCrm,
} from '../data/crmOportunidadesData';
import {
  useOportunidadesCrm,
  useContactosCrm,
  eliminarOportunidad,
  eliminarContacto,
  exportarOportunidadesCSV,
  cambiarEtapaOportunidad,
} from '../data/crmOportunidadesStore';
import { CrmSummaryKpis } from '../components/crm/CrmSummaryKpis';
import { CrmPipelineKanban } from '../components/crm/CrmPipelineKanban';
import { CrmOportunidadesTable } from '../components/crm/CrmOportunidadesTable';
import { CrmContactosTable } from '../components/crm/CrmContactosTable';
import { CrearOportunidadDialog } from '../components/crm/CrearOportunidadDialog';
import { DetalleOportunidadDialog } from '../components/crm/DetalleOportunidadDialog';
import { CrearContactoDialog } from '../components/crm/CrearContactoDialog';

type VistaCrm = 'kanban' | 'tabla' | 'contactos';

export default function OportunidadesCrmPage() {
  const oportunidades = useOportunidadesCrm();
  const contactos = useContactosCrm();

  const [vista, setVista] = useState<VistaCrm>('kanban');
  const vistaSwitchRef = useRef<HTMLDivElement>(null);
  const vistaIndicator = useHorizontalSlidingIndicator(vistaSwitchRef, vista);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState('all');
  const [filtroProbabilidad, setFiltroProbabilidad] = useState('all');

  // Modales
  const [crearOportunidadOpen, setCrearOportunidadOpen] = useState(false);
  const [detalleOportunidadOpen, setDetalleOportunidadOpen] = useState(false);
  const [oportunidadSeleccionada, setOportunidadSeleccionada] = useState<OportunidadCrm | null>(null);

  const [crearContactoOpen, setCrearContactoOpen] = useState(false);
  const [contactoParaEditar, setContactoParaEditar] = useState<ContactoCrm | null>(null);

  // Métricas
  const metricas = useMemo(() => {
    return calcularMetricasCrm(oportunidades);
  }, [oportunidades]);

  // Filtrado de oportunidades
  const oportunidadesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return oportunidades.filter((op) => {
      const matchEtapa = filtroEtapa === 'all' || op.etapa === filtroEtapa;
      const matchProb = filtroProbabilidad === 'all' || op.probabilidad === filtroProbabilidad;
      const matchTexto =
        q === '' ||
        op.nombre.toLowerCase().includes(q) ||
        op.empresa.toLowerCase().includes(q) ||
        op.contactoNombre.toLowerCase().includes(q) ||
        (op.plan && op.plan.toLowerCase().includes(q));

      return matchEtapa && matchProb && matchTexto;
    });
  }, [oportunidades, busqueda, filtroEtapa, filtroProbabilidad]);

  // Filtrado de contactos
  const contactosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return contactos.filter((c) => {
      return (
        q === '' ||
        c.nombre.toLowerCase().includes(q) ||
        c.empresa.toLowerCase().includes(q) ||
        c.correo.toLowerCase().includes(q) ||
        (c.cargo && c.cargo.toLowerCase().includes(q))
      );
    });
  }, [contactos, busqueda]);

  const handleSelectOportunidad = (op: OportunidadCrm) => {
    setOportunidadSeleccionada(op);
    setDetalleOportunidadOpen(true);
  };

  const handleEliminarOportunidad = async (id: string, nombre: string) => {
    if (confirm(`¿Estás seguro de eliminar la oportunidad "${nombre}"?`)) {
      try {
        await eliminarOportunidad(id);
        toast.success('Oportunidad eliminada');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Error desconocido';
        toast.error('Error al eliminar la oportunidad', { description: message });
      }
    }
  };

  const handleCambiarEtapaKanban = async (id: string, nuevaEtapa: EtapaOportunidad) => {
    try {
      await cambiarEtapaOportunidad(id, nuevaEtapa);
      toast.success(`Movida a "${nuevaEtapa}"`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo mover la oportunidad', { description: message });
    }
  };

  const handleEditarContacto = (c: ContactoCrm) => {
    setContactoParaEditar(c);
    setCrearContactoOpen(true);
  };

  const handleEliminarContacto = async (id: string, nombre: string) => {
    if (confirm(`¿Estás seguro de eliminar al contacto "${nombre}"?`)) {
      try {
        await eliminarContacto(id);
        toast.success('Contacto comercial eliminado');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Error desconocido';
        toast.error('Error al eliminar contacto', { description: message });
      }
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header Principal */}
      <PageHeader
        icon={Handshake}
        title="CRM de Oportunidades"
        description="Pipeline comercial de programas corporativos, prospectos y tomadores de decisión"
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exportarOportunidadesCSV(oportunidadesFiltradas)}
              className="h-9 gap-1.5 text-xs shadow-sm"
            >
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setContactoParaEditar(null);
                setCrearContactoOpen(true);
              }}
              className="h-9 gap-1.5 text-xs shadow-sm"
            >
              <Users className="h-4 w-4" />
              Nuevo Contacto
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => setCrearOportunidadOpen(true)}
              className="h-9 gap-1.5 text-xs shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Nueva Oportunidad
            </Button>
          </>
        }
      />

      {/* Tarjetas KPI de Resumen */}
      <CrmSummaryKpis metricas={metricas} />

      {/* Barra de Herramientas */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Switcher de Vistas */}
        <div
          ref={vistaSwitchRef}
          className="relative flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm"
        >
          <span
            aria-hidden="true"
            className="absolute top-1 bottom-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
            style={{ left: vistaIndicator.style.left, width: vistaIndicator.style.width, opacity: vistaIndicator.style.opacity }}
          />
          <button
            type="button"
            ref={(el) => vistaIndicator.registerItem('kanban', el)}
            onClick={() => setVista('kanban')}
            className={cn(
              'relative z-10 flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors',
              vista === 'kanban' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Kanban className="h-3.5 w-3.5" />
            Pipeline (Kanban)
          </button>
          <button
            type="button"
            ref={(el) => vistaIndicator.registerItem('tabla', el)}
            onClick={() => setVista('tabla')}
            className={cn(
              'relative z-10 flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors',
              vista === 'tabla' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <TableIcon className="h-3.5 w-3.5" />
            Lista ({oportunidadesFiltradas.length})
          </button>
          <button
            type="button"
            ref={(el) => vistaIndicator.registerItem('contactos', el)}
            onClick={() => setVista('contactos')}
            className={cn(
              'relative z-10 flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors',
              vista === 'contactos' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Users className="h-3.5 w-3.5" />
            Contactos ({contactos.length})
          </button>
        </div>

        {/* Filtros y Buscador */}
        <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
          {vista !== 'contactos' && (
            <>
              <Select value={filtroEtapa} onValueChange={setFiltroEtapa}>
                <SelectTrigger className="h-9 w-[160px] text-xs bg-card border-border shadow-sm">
                  <SelectValue placeholder="Etapa" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las etapas</SelectItem>
                  {ETAPAS_OPORTUNIDAD.map((et) => (
                    <SelectItem key={et} value={et}>
                      {et}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filtroProbabilidad} onValueChange={setFiltroProbabilidad}>
                <SelectTrigger className="h-9 w-[150px] text-xs bg-card border-border shadow-sm">
                  <SelectValue placeholder="Probabilidad" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las prob.</SelectItem>
                  {PROBABILIDADES_OPORTUNIDAD.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}

          <div className="relative min-w-[200px] max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder={vista === 'contactos' ? 'Buscar contacto o empresa...' : 'Buscar oportunidad o empresa...'}
              className="h-9 pl-9 text-xs bg-card border-border shadow-sm placeholder:text-muted-foreground focus-visible:ring-primary/20"
            />
          </div>
        </div>
      </div>

      {/* Renderizado de Vistas */}
      {vista === 'kanban' && (
        <CrmPipelineKanban
          oportunidades={oportunidadesFiltradas}
          onSelectOportunidad={handleSelectOportunidad}
          onCambiarEtapa={handleCambiarEtapaKanban}
        />
      )}

      {vista === 'tabla' && (
        <CrmOportunidadesTable
          oportunidades={oportunidadesFiltradas}
          onSelectOportunidad={handleSelectOportunidad}
          onEliminarOportunidad={handleEliminarOportunidad}
        />
      )}

      {vista === 'contactos' && (
        <CrmContactosTable
          contactos={contactosFiltrados}
          onEditarContacto={handleEditarContacto}
          onEliminarContacto={handleEliminarContacto}
        />
      )}

      {/* Diálogos Modales */}
      <CrearOportunidadDialog
        open={crearOportunidadOpen}
        onOpenChange={setCrearOportunidadOpen}
        contactosExistentes={contactos}
      />

      <DetalleOportunidadDialog
        open={detalleOportunidadOpen}
        onOpenChange={setDetalleOportunidadOpen}
        oportunidad={oportunidadSeleccionada}
      />

      <CrearContactoDialog
        open={crearContactoOpen}
        onOpenChange={setCrearContactoOpen}
        contactoParaEditar={contactoParaEditar}
      />
    </div>
  );
}
