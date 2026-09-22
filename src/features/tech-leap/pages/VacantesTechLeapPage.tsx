import { useMemo, useState } from 'react';
import { Plus, Search, Building2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { ColumnConfig } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeEliminarTechLeap } from '@/lib/permissions';
import { Vacante, EstadoVacante, ESTADOS_VACANTE, ESTADO_VACANTE_STYLES } from '../data/vacantesData';
import { useVacantesTechLeap, eliminarVacanteTechLeap } from '../data/vacantesStore';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { formatMonedaCop } from '../data/oportunidadesData';
import { VacanteDialog } from '../components/VacanteDialog';
import { PostulacionesVacanteDialog } from '../components/PostulacionesVacanteDialog';
import { StickyToolbar } from '@/components/shared/StickyToolbar';

export default function VacantesTechLeapPage() {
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

  const postulacionesPorVacante = useMemo(() => {
    const map = new Map<string, number>();
    postulaciones.forEach((p) => map.set(p.vacanteId, (map.get(p.vacanteId) || 0) + 1));
    return map;
  }, [postulaciones]);

  const vacantesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return vacantes.filter((v) => {
      const matchEstado = filtroEstado === 'all' || v.estado === filtroEstado;
      const matchTexto =
        q === '' || v.titulo.toLowerCase().includes(q) || v.empresaNombre.toLowerCase().includes(q);
      return matchEstado && matchTexto;
    });
  }, [vacantes, busqueda, filtroEstado]);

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
  const columns: ColumnConfig<Vacante>[] = [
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
      render: (_value, row) => {
        const count = postulacionesPorVacante.get(row.id) || 0;
        return (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setVacantePostulaciones(row); }}
            className="relative flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            title="Ver candidatos postulados"
          >
            <Users className="h-3.5 w-3.5" />
            {!!count && (
              <span className="absolute -top-1 -right-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-primary px-0.5 text-[9px] font-bold text-primary-foreground">
                {count}
              </span>
            )}
          </button>
        );
      },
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

          <Button type="button" onClick={() => setCrearOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nueva Vacante
          </Button>
        </div>
      </StickyToolbar>

      <div className="flex-1 min-h-0">
        <ExcelTable
          data={vacantesFiltradas}
          columns={columns}
          onRowClick={(v) => setVacanteEditar(v)}
          onEdit={(v) => setVacanteEditar(v)}
          onDelete={puedeEliminar ? handleEliminarVacante : undefined}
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
