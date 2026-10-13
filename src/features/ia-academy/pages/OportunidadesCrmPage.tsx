import { useMemo, useRef, useState } from 'react';
import {
  Kanban,
  Table as TableIcon,
  Users,
  Plus,
  Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { toast } from '@/lib/toast';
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
import { EsqueletoKanban, EsqueletoKpis, EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';
import { CrmPipelineKanban } from '../components/crm/CrmPipelineKanban';
import { CrmOportunidadesTable } from '../components/crm/CrmOportunidadesTable';
import { CrmContactosTable } from '../components/crm/CrmContactosTable';
import { columnasCrmContactos, columnasCrmOportunidades } from '../components/crm/columnasCrm';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { CrearOportunidadDialog } from '../components/crm/CrearOportunidadDialog';
import { DetalleOportunidadDialog } from '../components/crm/DetalleOportunidadDialog';
import { CrearContactoDialog } from '../components/crm/CrearContactoDialog';
import { StickyToolbar } from '@/components/shared/StickyToolbar';

type VistaCrm = 'kanban' | 'tabla' | 'contactos';

export default function OportunidadesCrmPage() {
  const { datos: oportunidades, cargando: cargandoOportunidades } = useOportunidadesCrm();
  const { datos: contactos, cargando: cargandoContactos } = useContactosCrm();

  const [vista, setVista] = useState<VistaCrm>('kanban');
  const vistaSwitchRef = useRef<HTMLDivElement>(null);
  const vistaIndicator = useHorizontalSlidingIndicator(vistaSwitchRef, vista);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState('all');
  const [filtroProbabilidad, setFiltroProbabilidad] = useState('all');
  // Cada lista con tabla (Lista y Contactos) recuerda su propia vista.
  const preferenciasOportunidades = usePreferenciasTabla('ia-academy:tabla:oportunidades');
  const preferenciasContactos = usePreferenciasTabla('ia-academy:tabla:contactos');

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

  // La confirmación ya la muestra ExcelTable (ConfirmDialog integrado) antes de llamar esto —
  // por eso ya no envuelve la eliminación en un confirm() nativo del navegador.
  const handleEliminarOportunidad = async (id: string) => {
    try {
      await eliminarOportunidad(id);
      toast.success('Oportunidad eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la oportunidad', { description: message });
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

  const handleEliminarContacto = async (id: string) => {
    try {
      await eliminarContacto(id);
      toast.success('Contacto comercial eliminado');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar contacto', { description: message });
    }
  };

  return (
    <div className="flex flex-col h-full gap-4 min-w-fit">
      {/* El título "CRM de Oportunidades" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). Switch, filtros y acciones (antes en un PageHeader aparte) quedan en una
          sola fila, mismo patrón que Oportunidades de Tech Leap. h-full (igual que Empresas):
          las vistas "tabla"/"contactos" usan ExcelTable, que necesita un alto acotado para su
          scroll interno y paginación fija abajo. */}
      {cargandoOportunidades ? <EsqueletoKpis cantidad={4} /> : <CrmSummaryKpis metricas={metricas} />}

      {/* Barra de Herramientas */}
      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Switcher de Vistas */}
          <div
            ref={vistaSwitchRef}
            className="relative grid h-10 w-full shrink-0 grid-cols-3 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs sm:w-auto"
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
                'relative z-10 flex h-full items-center justify-center gap-1.5 rounded-md px-2 text-sm font-semibold transition-colors sm:px-3',
                vista === 'kanban' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Kanban className="h-4 w-4" />
              Pipeline
            </button>
            <button
              type="button"
              ref={(el) => vistaIndicator.registerItem('tabla', el)}
              onClick={() => setVista('tabla')}
              className={cn(
                'relative z-10 flex h-full items-center justify-center gap-1.5 rounded-md px-2 text-sm font-semibold transition-colors sm:px-3',
                vista === 'tabla' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <TableIcon className="h-4 w-4" />
              Lista
            </button>
            <button
              type="button"
              ref={(el) => vistaIndicator.registerItem('contactos', el)}
              onClick={() => setVista('contactos')}
              className={cn(
                'relative z-10 flex h-full items-center justify-center gap-1.5 rounded-md px-2 text-sm font-semibold transition-colors sm:px-3',
                vista === 'contactos' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Users className="h-4 w-4" />
              Contactos
            </button>
          </div>

          {/* Filtros y Buscador */}
          {/* En móvil: cuadrícula de 2 columnas (cada botón ocupa su celda). Desde sm: fila alineada a la derecha. */}
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-1 sm:flex-wrap sm:items-center sm:justify-end">
            <FiltrosDesplegable
              className="w-full justify-center sm:w-auto"
              activos={(busqueda.trim() ? 1 : 0) + (vista !== 'contactos' ? (filtroEtapa !== 'all' ? 1 : 0) + (filtroProbabilidad !== 'all' ? 1 : 0) : 0)}
              onLimpiar={() => { setBusqueda(''); setFiltroEtapa('all'); setFiltroProbabilidad('all'); }}
            >
              <CampoFiltro etiqueta="Buscar">
                <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder={vista === 'contactos' ? 'Contacto o empresa…' : 'Oportunidad o empresa…'} ancho="completo" />
              </CampoFiltro>
              {vista !== 'contactos' && (
                <>
                  <CampoFiltro etiqueta="Etapa">
                    <SelectorFiltro
                      valor={filtroEtapa}
                      onChange={setFiltroEtapa}
                      valorTodos="all"
                      todos="Todas las etapas"
                      etiqueta="Filtrar por etapa"
                      opciones={ETAPAS_OPORTUNIDAD.map((et) => ({ value: et, label: et }))}
                      ancho="w-full"
                    />
                  </CampoFiltro>
                  <CampoFiltro etiqueta="Probabilidad">
                    <SelectorFiltro
                      valor={filtroProbabilidad}
                      onChange={setFiltroProbabilidad}
                      valorTodos="all"
                      todos="Todas las probabilidades"
                      etiqueta="Filtrar por probabilidad"
                      opciones={PROBABILIDADES_OPORTUNIDAD.map((p) => ({ value: p, label: p }))}
                      ancho="w-full"
                    />
                  </CampoFiltro>
                </>
              )}
            </FiltrosDesplegable>

            {vista === 'tabla' && <MenuVistaTabla columnas={columnasCrmOportunidades} preferencias={preferenciasOportunidades} className="w-full justify-center px-2 sm:w-auto sm:px-4" />}
            {vista === 'contactos' && <MenuVistaTabla columnas={columnasCrmContactos} preferencias={preferenciasContactos} className="w-full justify-center px-2 sm:w-auto sm:px-4" />}

            <Button
              type="button"
              variant="outline"
              onClick={() => exportarOportunidadesCSV(oportunidadesFiltradas)}
              className="w-full gap-1.5 px-2 shadow-xs bg-card sm:w-auto sm:px-4"
            >
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setContactoParaEditar(null);
                setCrearContactoOpen(true);
              }}
              className="w-full gap-1.5 px-2 shadow-xs bg-card sm:w-auto sm:px-4"
            >
              <Users className="h-4 w-4" />
              Nuevo Contacto
            </Button>

            <Button
              type="button"
              onClick={() => setCrearOportunidadOpen(true)}
              className="w-full gap-1.5 px-2 shadow-xs sm:w-auto sm:px-4"
            >
              <Plus className="h-4 w-4" />
              Nueva Oportunidad
            </Button>
          </div>
        </div>
      </StickyToolbar>

      {/* Renderizado de Vistas */}
      {vista === 'kanban' && (cargandoOportunidades ? (
        <EsqueletoKanban />
      ) : (
        <CrmPipelineKanban
          oportunidades={oportunidadesFiltradas}
          onSelectOportunidad={handleSelectOportunidad}
          onCambiarEtapa={handleCambiarEtapaKanban}
        />
      ))}

      {vista === 'tabla' && (cargandoOportunidades ? (
        <EsqueletoTabla filas={8} columnas={6} />
      ) : (
        <CrmOportunidadesTable
          vista={preferenciasOportunidades}
          oportunidades={oportunidadesFiltradas}
          onSelectOportunidad={handleSelectOportunidad}
          onEliminarOportunidad={handleEliminarOportunidad}
        />
      ))}

      {vista === 'contactos' && (cargandoContactos ? (
        <EsqueletoTabla filas={8} columnas={4} />
      ) : (
        <CrmContactosTable
          vista={preferenciasContactos}
          contactos={contactosFiltrados}
          onEditarContacto={handleEditarContacto}
          onEliminarContacto={handleEliminarContacto}
        />
      ))}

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
