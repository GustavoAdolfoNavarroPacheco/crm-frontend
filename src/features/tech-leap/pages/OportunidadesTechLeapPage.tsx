import { useMemo, useState } from 'react';
import { Kanban, Table as TableIcon, Plus, Download, Users, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeEliminarTechLeap } from '@/lib/permissions';
import {
  OportunidadTechLeap,
  EtapaOportunidadTechLeap,
  ETAPAS_OPORTUNIDAD_TECH_LEAP,
  calcularMetricasTechLeap,
  esOportunidadDe,
} from '../data/oportunidadesData';
import {
  useOportunidadesTechLeapConEstado,
  eliminarOportunidadTechLeap,
  exportarOportunidadesTechLeapCSV,
  cambiarEtapaOportunidadTechLeap,
} from '../data/oportunidadesStore';
import { TechLeapSummaryKpis } from '../components/TechLeapSummaryKpis';
import { TechLeapPipelineKanban } from '../components/TechLeapPipelineKanban';
import { TechLeapOportunidadesTable } from '../components/TechLeapOportunidadesTable';
import { columnasOportunidadesTechLeap } from '../components/columnasOportunidadesTechLeap';
import { CrearOportunidadTechLeapDialog } from '../components/CrearOportunidadTechLeapDialog';
import { MotivoCambioEstadoDialog } from '../components/MotivoCambioEstadoDialog';
import { DetalleOportunidadTechLeapDialog } from '../components/DetalleOportunidadTechLeapDialog';
import { useRequisitosPendientes } from '../hooks/useRequisitosPendientes';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
import { TechLeapPagina } from '../components/pagina/TechLeapPagina';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { useNombreResponsable } from '../hooks/useNombreResponsable';
import { useUsuariosAsignablesTechLeap } from '../hooks/useUsuariosAsignablesTechLeap';
import { BotonIconoTechLeap, BuscadorTechLeap, CampoFiltroTechLeap, ConmutadorVistaTechLeap, FiltroTechLeap, FiltrosDesplegableTechLeap } from '../components/pagina/ControlesTechLeap';
import { EsqueletoKanban } from '@/components/shared/esqueleto/Esqueletos';

type VistaOportunidades = 'kanban' | 'tabla';
type VistaComercial = 'todas' | 'mias';

export default function OportunidadesTechLeapPage() {
  const { datos: oportunidades, cargando: cargandoOportunidades } = useOportunidadesTechLeapConEstado();
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const responsable = currentUser?.email || 'Sistema';
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === responsable.toLowerCase())?.funcionTechLeap;
  const puedeEliminar = puedeEliminarTechLeap(roles, miFuncion);
  const { valoresComerciales: puedeVerValores } = usePermisosSensiblesTechLeap();

  const [vista, setVista] = useState<VistaOportunidades>('kanban');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState('all');
  // «Vista comercial»: «Todas», todas las oportunidades; «Mías», solo las que están a cargo de quien mira.
  const [vistaComercial, setVistaComercial] = useState<VistaComercial>('todas');
  // Filtro «Comercial» (dentro de Filtros): las oportunidades de una persona en concreto.
  const [filtroComercial, setFiltroComercial] = useState('all');
  const asignables = useUsuariosAsignablesTechLeap();

  const [crearOpen, setCrearOpen] = useState(false);
  const [detalleOpen, setDetalleOpen] = useState(false);
  // Se guarda solo el id, no el objeto — así el diálogo de detalle siempre lee la versión más
  // reciente del listener en vivo (`oportunidades`) en vez de una copia congelada del momento
  // en que se abrió. Sin esto, marcar un checklist o mover de etapa DESDE DENTRO del diálogo
  // guardaba bien en Firestore pero el diálogo seguía mostrando el estado viejo hasta cerrarlo
  // y volver a abrirlo (bug real, encontrado al probar el flujo).
  const [idSeleccionado, setIdSeleccionado] = useState<string | null>(null);
  const oportunidadSeleccionada = idSeleccionado ? oportunidades.find((o) => o.id === idSeleccionado) ?? null : null;

  const filtrosActivos = (busqueda.trim() ? 1 : 0) + (filtroEtapa !== 'all' ? 1 : 0) + (filtroComercial !== 'all' ? 1 : 0);
  // Las cifras de arriba y la lista parten del mismo conjunto: con la vista comercial encendida, todo habla solo de lo mío.
  const visibles = useMemo(
    () => (vistaComercial === 'mias' ? oportunidades.filter((op) => esOportunidadDe(op, currentUser?.email)) : oportunidades),
    [oportunidades, vistaComercial, currentUser?.email],
  );
  const metricas = useMemo(() => calcularMetricasTechLeap(visibles), [visibles]);

  const oportunidadesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return visibles.filter((op) => {
      const matchEtapa = filtroEtapa === 'all' || op.etapa === filtroEtapa;
      const matchTexto =
        q === '' ||
        op.nombre.toLowerCase().includes(q) ||
        op.empresaNombre.toLowerCase().includes(q) ||
        op.contactoNombre.toLowerCase().includes(q);
      const matchComercial = filtroComercial === 'all' || esOportunidadDe(op, filtroComercial);
      return matchEtapa && matchTexto && matchComercial;
    });
  }, [visibles, busqueda, filtroEtapa, filtroComercial]);

  const handleSelectOportunidad = (op: OportunidadTechLeap) => {
    setIdSeleccionado(op.id);
    setDetalleOpen(true);
  };

  // La confirmación ya la resuelve el propio ConfirmDialog integrado en ExcelTable (mismo
  // patrón que Empresas) — este handler solo se llama después de que el usuario confirma ahí,
  // así que no necesita su propio diálogo ni estado aparte.
  const handleEliminarOportunidad = async (id: string, nombre: string) => {
    try {
      const eliminada = oportunidades.find((o) => o.id === id);
      if (!eliminada) throw new Error('La oportunidad ya no existe.');
      await eliminarOportunidadTechLeap(eliminada, responsable);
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
  const preferencias = usePreferenciasTabla('tech-leap:tabla:oportunidades', ['canalProspeccion']);
  const nombreResponsable = useNombreResponsable();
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
    <TechLeapPagina
      cargando={cargandoOportunidades}
      esqueletoContenido={vista === 'kanban' ? <EsqueletoKanban columnas={5} /> : undefined}
      variante="libre"
      resumen={<TechLeapSummaryKpis metricas={metricas} puedeVerValores={puedeVerValores} />}
      filtros={(
        <>
          <ConmutadorVistaTechLeap
            valor={vista}
            onChange={setVista}
            opciones={[
              { clave: 'kanban', etiqueta: 'Pipeline', icono: Kanban },
              { clave: 'tabla', etiqueta: 'Lista', icono: TableIcon },
            ]}
          />
          <ConmutadorVistaTechLeap
            valor={vistaComercial}
            onChange={setVistaComercial}
            opciones={[
              { clave: 'todas', etiqueta: 'Todas', icono: Users },
              { clave: 'mias', etiqueta: 'Mías', icono: UserCheck },
            ]}
          />
          <FiltrosDesplegableTechLeap activos={filtrosActivos} onLimpiar={() => { setBusqueda(''); setFiltroEtapa('all'); setFiltroComercial('all'); }}>
            <CampoFiltroTechLeap etiqueta="Buscar">
              <BuscadorTechLeap valor={busqueda} onChange={setBusqueda} placeholder="Oportunidad, empresa o contacto…" ancho="completo" />
            </CampoFiltroTechLeap>
            <CampoFiltroTechLeap etiqueta="Etapa">
              <FiltroTechLeap
                valor={filtroEtapa}
                onChange={setFiltroEtapa}
                valorTodos="all"
                todos="Todas las etapas"
                etiqueta="Filtrar por etapa"
                opciones={ETAPAS_OPORTUNIDAD_TECH_LEAP.map((et) => ({ value: et, label: et }))}
                ancho="w-full"
              />
            </CampoFiltroTechLeap>
            <CampoFiltroTechLeap etiqueta="Comercial">
              <FiltroTechLeap
                valor={filtroComercial}
                onChange={setFiltroComercial}
                valorTodos="all"
                todos="Todos los comerciales"
                etiqueta="Filtrar por comercial"
                opciones={asignables.map((u) => ({ value: u.email.toLowerCase(), label: u.nombre || u.email }))}
                ancho="w-full"
              />
            </CampoFiltroTechLeap>
          </FiltrosDesplegableTechLeap>
        </>
      )}
      acciones={(
        <>
          {vista === 'tabla' && <MenuVistaTabla columnas={columnasOportunidadesTechLeap(puedeVerValores, nombreResponsable)} preferencias={preferencias} />}
          <BotonIconoTechLeap icono={Download} etiqueta="Exportar CSV" onClick={() => exportarOportunidadesTechLeapCSV(oportunidadesFiltradas, puedeVerValores)} />
          <Button type="button" onClick={() => setCrearOpen(true)} disabled={!permisos.oportunidades} title={permisos.oportunidades ? undefined : textoSoloLectura('oportunidades', permisos.funcion)} className="h-10 gap-1.5 text-sm shadow-xs">
            <Plus className="h-4 w-4" />
            Nueva Oportunidad
          </Button>
        </>
      )}
      extras={(
        <>
          {dialogoRequisitos}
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
        </>
      )}
    >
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
          preferencias={preferencias}
        />
      )}

    </TechLeapPagina>
  );
}
