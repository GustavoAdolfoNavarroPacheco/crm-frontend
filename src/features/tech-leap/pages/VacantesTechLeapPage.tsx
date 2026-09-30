import { useMemo, useState } from 'react';
import { Plus, Search, Building2, ChevronRight, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { ColumnConfig } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeEliminarTechLeap } from '@/lib/permissions';
import { Vacante, EstadoVacante, ESTADOS_VACANTE, ESTADO_VACANTE_STYLES } from '../data/vacantesData';
import { useVacantesTechLeap, eliminarVacanteTechLeap } from '../data/vacantesStore';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { resumirPostulados, type ResumenPostulados } from '../data/postulacionesData';
import { formatMonedaCop } from '../data/oportunidadesData';
import { VacanteDialog } from '../components/VacanteDialog';
import { PostulacionesVacanteDialog } from '../components/PostulacionesVacanteDialog';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';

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
      <span className="flex -space-x-1.5" aria-hidden="true">
        {resumen.iniciales.map((ini, i) => (
          <span key={i} className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary ring-2 ring-card">
            {ini}
          </span>
        ))}
        {extra > 0 && (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground ring-2 ring-card">
            +{extra}
          </span>
        )}
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-xs font-semibold text-foreground">
          {resumen.total} {resumen.total === 1 ? 'postulado' : 'postulados'}
        </span>
        <span className="text-[11px] text-muted-foreground">{resumen.avance}</span>
      </span>
      <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
    </button>
  );
}

export default function VacantesTechLeapPage() {
  const permisos = usePermisosEscrituraTechLeap();
  const vacantes = useVacantesTechLeap();
  const postulaciones = usePostulacionesTechLeap();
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
      await eliminarVacanteTechLeap(v.id);
      toast.success('Vacante eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la vacante', { description: message });
    }
  };

  // Mismas columnas/filas que tenía la tabla nativa de este apartado, con el estilo de
  // ExcelTable (el mismo componente/diseño que usan Empresas y Clientes).
  const columns: ColumnConfig<FilaVacante>[] = [
    {
      key: 'titulo',
      header: 'Vacante',
      headerLabel: 'Vacante',
      render: (value: string, row) => (
        <div>
          <p className="font-semibold text-foreground">{value}</p>
          {row.perfilRequerido && (
            <p className="text-[11px] text-muted-foreground truncate max-w-[220px]">{row.perfilRequerido}</p>
          )}
        </div>
      ),
    },
    {
      key: 'empresaNombre',
      header: 'Empresa',
      headerLabel: 'Empresa',
      render: (value: string) => (
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          {value}
        </span>
      ),
    },
    {
      key: 'modalidadTrabajo',
      header: 'Modalidad',
      headerLabel: 'Modalidad',
      render: (_value, row) => `${row.modalidadTrabajo} · ${row.tipoVinculacion}`,
    },
    {
      key: 'cantidadVacantes',
      header: 'Cantidad',
      headerLabel: 'Cantidad',
      type: 'number',
    },
    {
      key: 'salarioPresupuesto',
      header: 'Presupuesto',
      headerLabel: 'Presupuesto',
      type: 'number',
      render: (value: number) => value ? formatMonedaCop(value) : '—',
    },
    {
      key: 'estado',
      header: 'Estado',
      headerLabel: 'Estado',
      render: (value: EstadoVacante) => {
        const estilo = ESTADO_VACANTE_STYLES[value];
        return (
          <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap', estilo.badge)}>
            {value}
          </span>
        );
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

  return (
    <div className="flex flex-col h-full gap-4 min-w-fit">
      {/* El título "Vacantes" ya no se repite aquí: lo muestra la barra superior (TopNavbar).
          Buscador, desplegable y acción quedan en una sola fila, mismo patrón que Empresas:
          buscador/desplegable a la izquierda (blancos, alto por defecto h-10), botón a la
          derecha. Se quitó el recuadro (bg-card/60) que envolvía la fila. */}
      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-[280px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar vacante o empresa"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                maxLength={TEXT_LIMITS.busqueda}
                className="pl-9 bg-card"
              />
            </div>
            <Select value={filtroEstado} onValueChange={setFiltroEstado}>
              <SelectTrigger className="w-[220px] bg-card">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Estado: Todos</SelectItem>
                {ESTADOS_VACANTE.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <Button type="button" onClick={() => setCrearOpen(true)} disabled={!permisos.vacantes} title={permisos.vacantes ? undefined : textoSoloLectura('vacantes', permisos.funcion)}>
            <Plus className="h-4 w-4 mr-2" />
            Nueva Vacante
          </Button>
        </div>
      </StickyToolbar>

      <div className="flex-1 min-h-0">
        <ExcelTable
          data={filas}
          columns={columns}
          onRowClick={(v) => setVacanteEditar(vacanteDe(v))}
          onEdit={(v) => setVacanteEditar(vacanteDe(v))}
          onDelete={puedeEliminar ? (v) => handleEliminarVacante(vacanteDe(v)) : undefined}
          deleteConfirmTitle="Eliminar vacante"
          deleteConfirmDescription={(v) => `¿Está seguro de eliminar la vacante "${v.titulo}"? Esta acción no se puede deshacer.`}
          headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
          headerInverted
        />
      </div>

      <VacanteDialog open={crearOpen} onOpenChange={setCrearOpen} />
      <VacanteDialog open={!!vacanteEditar} onOpenChange={(open) => { if (!open) setVacanteEditar(null); }} vacante={vacanteEditar} />
      <PostulacionesVacanteDialog open={!!vacantePostulaciones} onOpenChange={(open) => { if (!open) setVacantePostulaciones(null); }} vacante={vacantePostulaciones} />
    </div>
  );
}
