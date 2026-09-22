import { useMemo, useState } from 'react';
import { UserCheck, Search, Building2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/shared/EmptyState';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { ColumnConfig } from '@/types';
import { Vinculacion, ESTADOS_VINCULACION, ESTADO_VINCULACION_STYLES } from '../data/vinculacionesData';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';
import { VinculacionDetalleDialog } from '../components/VinculacionDetalleDialog';
import { StickyToolbar } from '@/components/shared/StickyToolbar';

const TODOS_LOS_ESTADOS = 'todos';

export default function VinculacionesTechLeapPage() {
  const vinculaciones = useVinculacionesTechLeap();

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
  const columns: ColumnConfig<Vinculacion>[] = [
    {
      key: 'candidatoNombre',
      header: 'Candidato',
      headerLabel: 'Candidato',
      render: (value: string, row) => (
        <div>
          <p className="font-semibold text-foreground">{value}</p>
          <p className="text-[11px] text-muted-foreground">Doc. {row.candidatoDocumento}</p>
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
          <p className="text-[11px] text-muted-foreground truncate max-w-[220px]">{row.vacanteTitulo}</p>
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
        return (
          <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap', estilo.badge)}>
            {value}
          </span>
        );
      },
    },
    {
      key: 'updatedAt',
      header: 'Última actualización',
      headerLabel: 'Última actualización',
      render: (_value, row) => new Date(row.updatedAt || row.createdAt).toLocaleDateString('es-CO'),
    },
  ];

  return (
    <div className="flex flex-col h-full gap-4 min-w-fit">
      {/* El título "Vinculaciones" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). Buscador y desplegable, mismo patrón que Empresas: blancos, alto por
          defecto h-10. Se quitó el recuadro (bg-card/60) que envolvía la fila. */}
      <StickyToolbar>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative w-full sm:w-[340px] md:w-[380px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por candidato, empresa o vacante"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              maxLength={TEXT_LIMITS.busqueda}
              className="pl-9 bg-card"
            />
          </div>
          <Select value={estadoFiltro} onValueChange={setEstadoFiltro}>
            <SelectTrigger className="w-[210px] bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS_LOS_ESTADOS}>Todos los estados</SelectItem>
              {ESTADOS_VINCULACION.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </StickyToolbar>

      {vinculacionesFiltradas.length === 0 ? (
        <EmptyState
          icon={<UserCheck />}
          title="Todavía no hay procesos de vinculación"
          description='Se inician desde una Postulación en estado "Seleccionado" (Candidatos → Vacante → Postulados).'
        />
      ) : (
        <div className="flex-1 min-h-0">
          <ExcelTable
            data={vinculacionesFiltradas}
            columns={columns}
            onRowClick={(v) => setVinculacionAbierta(v)}
            headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
            headerInverted
          />
        </div>
      )}

      <VinculacionDetalleDialog open={!!vinculacionAbierta} onOpenChange={(o) => { if (!o) setVinculacionAbierta(null); }} vinculacion={vinculacionAbierta} />
    </div>
  );
}
