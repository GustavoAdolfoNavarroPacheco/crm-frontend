import { useMemo, useState } from 'react';
import { UserCheck, Building2 } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeVerValoresVinculacionTechLeap } from '@/lib/permissions';
import { ColumnConfig } from '@/types';
import { Vinculacion, ESTADOS_VINCULACION, ESTADO_VINCULACION_STYLES } from '../data/vinculacionesData';
import { useVinculacionesTechLeapConEstado } from '../data/vinculacionesStore';
import { useVacantesTechLeapConEstado } from '../data/vacantesStore';
import { formatMonedaCop } from '../data/oportunidadesData';
import { useNombreResponsable } from '../hooks/useNombreResponsable';
import { usePreferenciasTabla } from '../hooks/usePreferenciasTabla';
import { EtiquetaEstado } from '../components/pagina/EtiquetaEstado';
import { TablaTechLeap } from '../components/pagina/TablaTechLeap';
import { MenuVistaTabla } from '../components/pagina/MenuVistaTabla';
import { VinculacionDetalleDialog } from '../components/VinculacionDetalleDialog';
import { ResumenVinculaciones } from '../components/ResumenesTechLeap';
import { resumirVinculaciones } from '../data/resumenesTechLeap';
import { TechLeapPagina } from '../components/pagina/TechLeapPagina';
import { BuscadorTechLeap, CampoFiltroTechLeap, FiltroTechLeap, FiltrosDesplegableTechLeap } from '../components/pagina/ControlesTechLeap';

const TODOS_LOS_ESTADOS = 'todos';

export default function VinculacionesTechLeapPage() {
  const { datos: vinculaciones, cargando: cargandoVinculaciones } = useVinculacionesTechLeapConEstado();
  const { datos: vacantes, cargando: cargandoVacantes } = useVacantesTechLeapConEstado();
  const nombreResponsable = useNombreResponsable();
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === (currentUser?.email || '').toLowerCase())?.funcionTechLeap;
  // Dinero de la vinculación: solo Comercial, Líderes, Financiera, Administrativa/Jurídica y acceso total.
  const puedeVerValoresVinculacion = puedeVerValoresVinculacionTechLeap(roles, miFuncion);
  const preferencias = usePreferenciasTabla('vinculaciones', ['fechaInicioFacturacion', 'valorAcordado']);
  // La vinculación no guarda responsable: es el de la vacante de la que nace.
  const responsablePorVacante = useMemo(() => new Map(vacantes.map((v) => [v.id, v.responsable])), [vacantes]);

  const [busqueda, setBusqueda] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<string>(TODOS_LOS_ESTADOS);
  const [vinculacionAbierta, setVinculacionAbierta] = useState<Vinculacion | null>(null);

  const vinculacionesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return vinculaciones.filter((v) => {
      const coincideEstado = estadoFiltro === TODOS_LOS_ESTADOS || v.estado === estadoFiltro;
      const coincideBusqueda =
        q === '' ||
        v.candidatoNombre.toLowerCase().includes(q) ||
        v.empresaNombre.toLowerCase().includes(q) ||
        v.vacanteTitulo.toLowerCase().includes(q);
      return coincideEstado && coincideBusqueda;
    });
  }, [vinculaciones, busqueda, estadoFiltro]);

  // Mismas columnas/filas que tenía la tabla nativa de este apartado, con el estilo de
  // ExcelTable (el mismo componente/diseño que usan Empresas y Clientes). Sin onEdit/onDelete:
  // una Vinculación es un registro de formalización, sin edición ni borrado desde aquí (igual
  // que antes, solo abría el detalle de solo lectura al hacer click).
  const columnas: ColumnConfig<Vinculacion>[] = [
    {
      key: 'candidatoNombre',
      header: 'Candidato',
      headerLabel: 'Candidato',
      render: (value: string, row) => (
        <div>
          <p className="font-semibold text-foreground">{value}</p>
          <p className="text-xs text-muted-foreground">Doc. {row.candidatoDocumento}</p>
        </div>
      ),
    },
    {
      key: 'empresaNombre',
      header: 'Empresa / Vacante',
      headerLabel: 'Empresa / Vacante',
      render: (value: string, row) => (
        <div>
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <Building2 className="h-3 w-3 shrink-0 text-muted-foreground" />
            {value}
          </p>
          <p className="text-xs text-muted-foreground truncate max-w-[220px]">{row.vacanteTitulo}</p>
        </div>
      ),
    },
    {
      key: 'modalidad',
      header: 'Modalidad',
      headerLabel: 'Modalidad',
    },
    {
      key: 'estado',
      header: 'Estado',
      headerLabel: 'Estado',
      render: (value: Vinculacion['estado']) => {
        const estilo = ESTADO_VINCULACION_STYLES[value];
        return <EtiquetaEstado estilo={estilo.badge}>{value}</EtiquetaEstado>;
      },
    },
    {
      key: 'vacanteId',
      header: 'Responsable',
      headerLabel: 'Responsable',
      className: 'whitespace-nowrap',
      render: (_value, row) => nombreResponsable(responsablePorVacante.get(row.vacanteId)),
    },
    {
      key: 'fechaInicioFacturacion',
      header: 'Inicio de facturación',
      headerLabel: 'Inicio de facturación',
      className: 'whitespace-nowrap',
      render: (value: string | undefined, row) => (row.modalidad === 'Staffing' && value ? value : '—'),
    },
    ...(puedeVerValoresVinculacion
      ? [{
        key: 'valorAcordado',
        header: 'Valor acordado',
        headerLabel: 'Valor acordado',
        className: 'whitespace-nowrap',
        render: (value: number | undefined, row: Vinculacion) => (row.modalidad === 'Staffing' && value ? formatMonedaCop(value) : '—'),
      }]
      : []),
    {
      key: 'updatedAt',
      header: 'Última actualización',
      headerLabel: 'Última actualización',
      render: (_value, row) => new Date(row.updatedAt || row.createdAt).toLocaleDateString('es-CO'),
    },
  ];

  const resumen = useMemo(() => resumirVinculaciones(vinculaciones), [vinculaciones]);

  return (
    <TechLeapPagina
      cargando={cargandoVinculaciones || cargandoVacantes}
      resumen={<ResumenVinculaciones resumen={resumen} />}
      filtros={(
        <FiltrosDesplegableTechLeap activos={(busqueda.trim() ? 1 : 0) + (estadoFiltro !== TODOS_LOS_ESTADOS ? 1 : 0)} onLimpiar={() => { setBusqueda(''); setEstadoFiltro(TODOS_LOS_ESTADOS); }}>
          <CampoFiltroTechLeap etiqueta="Buscar">
            <BuscadorTechLeap valor={busqueda} onChange={setBusqueda} placeholder="Candidato, empresa o vacante…" ancho="completo" />
          </CampoFiltroTechLeap>
          <CampoFiltroTechLeap etiqueta="Estado">
            <FiltroTechLeap
              valor={estadoFiltro}
              onChange={setEstadoFiltro}
              valorTodos={TODOS_LOS_ESTADOS}
              todos="Todos los estados"
              etiqueta="Filtrar por estado"
              opciones={ESTADOS_VINCULACION.map((e) => ({ value: e, label: e }))}
              ancho="w-full"
            />
          </CampoFiltroTechLeap>
        </FiltrosDesplegableTechLeap>
      )}
      acciones={<MenuVistaTabla columnas={columnas} preferencias={preferencias} />}
      extras={<VinculacionDetalleDialog open={!!vinculacionAbierta} onOpenChange={(o) => { if (!o) setVinculacionAbierta(null); }} vinculacion={vinculacionAbierta} />}
    >
      {vinculacionesFiltradas.length === 0 ? (
        <EmptyState
          icon={<UserCheck />}
          title={vinculaciones.length === 0 ? 'Todavía no hay procesos de vinculación' : 'Ninguna vinculación coincide con los filtros'}
          description={vinculaciones.length === 0
            ? 'Se inician desde una Postulación en estado "Seleccionado" (Candidatos → Vacante → Postulados).'
            : 'Prueba con otra búsqueda o quita el filtro de estado.'}
        />
      ) : (
        <TablaTechLeap
          data={vinculacionesFiltradas}
          columnas={columnas}
          preferencias={preferencias}
          onRowClick={(v) => setVinculacionAbierta(v)}
        />
      )}
    </TechLeapPagina>
  );
}
