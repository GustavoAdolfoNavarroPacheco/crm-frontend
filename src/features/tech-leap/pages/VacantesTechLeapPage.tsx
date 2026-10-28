import { useMemo, useState } from 'react';
import { Plus, Building2, ChevronRight, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { ColumnConfig } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeEliminarTechLeap } from '@/lib/permissions';
import { Vacante, EstadoVacante, ESTADOS_VACANTE, ESTADO_VACANTE_STYLES } from '../data/vacantesData';
import { useVacantesTechLeapConEstado, eliminarVacanteTechLeap } from '../data/vacantesStore';
import { usePostulacionesTechLeapConEstado } from '../data/postulacionesStore';
import { resumirPostulados, type ResumenPostulados } from '../data/postulacionesData';
import { formatMonedaCop } from '../data/oportunidadesData';
import { VacanteDialog } from '../components/VacanteDialog';
import { PostulacionesVacanteDialog } from '../components/PostulacionesVacanteDialog';
import { ResumenVacantes } from '../components/ResumenesTechLeap';
import { resumirVacantes } from '../data/resumenesTechLeap';
import { TechLeapPagina } from '../components/pagina/TechLeapPagina';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';
import { useNombreResponsable } from '../hooks/useNombreResponsable';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { EtiquetaEstado } from '../components/pagina/EtiquetaEstado';
import { TablaTechLeap } from '../components/pagina/TablaTechLeap';
import { BuscadorTechLeap, CampoFiltroTechLeap, FiltroTechLeap, FiltrosDesplegableTechLeap } from '../components/pagina/ControlesTechLeap';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';

/** Fila de la tabla: la vacante más el número de postulados, para que esa columna se pueda
 * ordenar y filtrar como cualquier otra. */
type FilaVacante = Vacante & { postulados: number };

/** Celda "Postulados": iniciales de los candidatos, total y el avance más relevante. */
function CeldaPostulados({ resumen, onAbrir }: { resumen: ResumenPostulados | undefined; onAbrir: () => void }) {
  if (!resumen || resumen.total === 0) {
    return (
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onAbrir(); }}
        className="flex w-full min-w-[220px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-dashed border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
      >
        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
        Postular candidato
      </button>
    );
  }

  const extra = resumen.total - resumen.iniciales.length;
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onAbrir(); }}
      title="Ver candidatos postulados"
      className="group flex w-full min-w-[220px] items-center gap-2.5 whitespace-nowrap rounded-lg border border-border bg-card py-1.5 pl-1.5 pr-2 text-left transition-colors hover:border-primary/40 hover:bg-primary/5"
    >
      <span className="flex -space-x-1" aria-hidden="true">
        {resumen.iniciales.map((ini, i) => (
          <span key={i} className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary ring-2 ring-card">
            {ini}
          </span>
        ))}
        {extra > 0 && (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground ring-2 ring-card">
            +{extra}
          </span>
        )}
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-semibold text-foreground">
          {resumen.total} {resumen.total === 1 ? 'postulado' : 'postulados'}
        </span>
        <span className="text-xs text-muted-foreground">{resumen.avance}</span>
      </span>
      <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
    </button>
  );
}

export default function VacantesTechLeapPage() {
  const permisos = usePermisosEscrituraTechLeap();
  const sensibles = usePermisosSensiblesTechLeap();
  const nombreResponsable = useNombreResponsable();
  const preferencias = usePreferenciasTabla('tech-leap:tabla:vacantes', ['duracionEstimada']);
  const { datos: vacantes, cargando: cargandoVacantes } = useVacantesTechLeapConEstado();
  const { datos: postulaciones, cargando: cargandoPostulaciones } = usePostulacionesTechLeapConEstado();
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === (currentUser?.email || '').toLowerCase())?.funcionTechLeap;
  const puedeEliminar = puedeEliminarTechLeap(roles, miFuncion);

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('all');

  const [crearOpen, setCrearOpen] = useState(false);
  const [vacanteEditar, setVacanteEditar] = useState<Vacante | null>(null);
  const [vacantePostulaciones, setVacantePostulaciones] = useState<Vacante | null>(null);

  const resumenPorVacante = useMemo(() => resumirPostulados(postulaciones), [postulaciones]);

  const vacantesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return vacantes.filter((v) => {
      const matchEstado = filtroEstado === 'all' || v.estado === filtroEstado;
      const matchTexto =
        q === '' || v.titulo.toLowerCase().includes(q) || v.empresaNombre.toLowerCase().includes(q);
      return matchEstado && matchTexto;
    });
  }, [vacantes, busqueda, filtroEstado]);

  const filas = useMemo<FilaVacante[]>(
    () => vacantesFiltradas.map((v) => ({ ...v, postulados: resumenPorVacante.get(v.id)?.total ?? 0 })),
    [vacantesFiltradas, resumenPorVacante],
  );

  // La tabla trabaja con FilaVacante; al editar o eliminar se entrega la vacante original, sin el
  // campo calculado `postulados`, para que nunca termine guardado en Firestore.
  const vacanteDe = (fila: FilaVacante): Vacante => {
    const { postulados: _postulados, ...vacante } = fila;
    return vacante;
  };

  const handleEliminarVacante = async (v: Vacante) => {
    try {
      await eliminarVacanteTechLeap(v, currentUser?.email || 'Sistema');
      toast.success('Vacante eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la vacante', { description: message });
    }
  };

  // Mismas columnas/filas que tenía la tabla nativa de este apartado, con el estilo de
  // ExcelTable (el mismo componente/diseño que usan Empresas y Clientes).
  const columnas: ColumnConfig<FilaVacante>[] = [
    {
      key: 'titulo',
      header: 'Vacante',
      headerLabel: 'Vacante',
      render: (value: string, row) => (
        <div>
          <p className="font-semibold text-foreground">{value}</p>
          {row.perfilRequerido && (
            <p className="text-xs text-muted-foreground truncate max-w-[220px]">{row.perfilRequerido}</p>
          )}
        </div>
      ),
    },
    {
      key: 'empresaNombre',
      header: 'Empresa',
      headerLabel: 'Empresa',
      className: 'whitespace-nowrap',
      render: (value: string) => (
        <span className="flex items-center gap-1.5 whitespace-nowrap font-medium text-foreground">
          <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          {value}
        </span>
      ),
    },
    {
      key: 'modalidadTrabajo',
      header: 'Modalidad',
      headerLabel: 'Modalidad',
      className: 'whitespace-nowrap',
      render: (_value, row) => `${row.modalidadTrabajo} · ${row.tipoVinculacion}`,
    },
    {
      key: 'responsable',
      header: 'Responsable',
      headerLabel: 'Responsable',
      className: 'whitespace-nowrap',
      render: (value: string) => nombreResponsable(value),
    },
    {
      key: 'duracionEstimada',
      header: 'Duración',
      headerLabel: 'Duración',
      className: 'whitespace-nowrap',
      render: (value: string) => value || '—',
    },
    {
      key: 'cantidadVacantes',
      header: 'Cantidad',
      headerLabel: 'Cantidad',
      type: 'number',
    },
    ...(sensibles.salarioVacante
      ? [{
        key: 'salarioPresupuesto',
        header: 'Presupuesto',
        headerLabel: 'Presupuesto',
        type: 'number' as const,
        render: (value: number) => value ? formatMonedaCop(value) : '—',
      }]
      : []),
    {
      key: 'estado',
      header: 'Estado',
      headerLabel: 'Estado',
      render: (value: EstadoVacante) => {
        const estilo = ESTADO_VACANTE_STYLES[value];
        return <EtiquetaEstado estilo={estilo.badge}>{value}</EtiquetaEstado>;
      },
    },
    {
      key: 'fechaEsperadaInicio',
      header: 'Inicio esperado',
      headerLabel: 'Inicio esperado',
      render: (value: string) => value || '—',
    },
    {
      key: 'postulados',
      header: 'Postulados',
      headerLabel: 'Postulados',
      type: 'number',
      render: (_value, row) => (
        <CeldaPostulados resumen={resumenPorVacante.get(row.id)} onAbrir={() => setVacantePostulaciones(vacanteDe(row))} />
      ),
    },
  ];

  const resumen = useMemo(() => resumirVacantes(vacantes, resumenPorVacante), [vacantes, resumenPorVacante]);

  return (
    <TechLeapPagina
      cargando={cargandoVacantes || cargandoPostulaciones}
      resumen={<ResumenVacantes resumen={resumen} />}
      filtros={(
        <FiltrosDesplegableTechLeap activos={(busqueda.trim() ? 1 : 0) + (filtroEstado !== 'all' ? 1 : 0)} onLimpiar={() => { setBusqueda(''); setFiltroEstado('all'); }}>
          <CampoFiltroTechLeap etiqueta="Buscar">
            <BuscadorTechLeap valor={busqueda} onChange={setBusqueda} placeholder="Vacante o empresa…" ancho="completo" />
          </CampoFiltroTechLeap>
          <CampoFiltroTechLeap etiqueta="Estado">
            <FiltroTechLeap
              valor={filtroEstado}
              onChange={setFiltroEstado}
              valorTodos="all"
              todos="Todos los estados"
              etiqueta="Filtrar por estado"
              opciones={ESTADOS_VACANTE.map((e) => ({ value: e, label: e }))}
              ancho="w-full"
            />
          </CampoFiltroTechLeap>
        </FiltrosDesplegableTechLeap>
      )}
      acciones={(
        <>
        <MenuVistaTabla columnas={columnas} preferencias={preferencias} />
        <Button type="button" className="h-10 text-sm" onClick={() => setCrearOpen(true)} disabled={!permisos.vacantes} title={permisos.vacantes ? undefined : textoSoloLectura('vacantes', permisos.funcion)}>
          <Plus className="mr-2 h-4 w-4" />
          Nueva Vacante
        </Button>
        </>
      )}
      extras={(
        <>
          <VacanteDialog open={crearOpen} onOpenChange={setCrearOpen} />
          <VacanteDialog open={!!vacanteEditar} onOpenChange={(open) => { if (!open) setVacanteEditar(null); }} vacante={vacanteEditar} />
          <PostulacionesVacanteDialog open={!!vacantePostulaciones} onOpenChange={(open) => { if (!open) setVacantePostulaciones(null); }} vacante={vacantePostulaciones} />
        </>
      )}
    >
      <TablaTechLeap
        data={filas}
        columnas={columnas}
        preferencias={preferencias}
        onRowClick={(v) => setVacanteEditar(vacanteDe(v))}
        onEdit={(v) => setVacanteEditar(vacanteDe(v))}
        onDelete={puedeEliminar ? (v) => handleEliminarVacante(vacanteDe(v)) : undefined}
        deleteConfirmTitle="Eliminar vacante"
        deleteConfirmDescription={(v) => `¿Está seguro de eliminar la vacante "${v.titulo}"? Esta acción no se puede deshacer.`}
      />
    </TechLeapPagina>
  );
}
