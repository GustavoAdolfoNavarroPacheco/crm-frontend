import { useMemo, useState } from 'react';
import { UserCheck, Search, Building2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { cn } from '@/lib/utils';
import { Vinculacion, ESTADOS_VINCULACION, ESTADO_VINCULACION_STYLES } from '../data/vinculacionesData';
import { useVinculacionesTechLeap } from '../data/vinculacionesStore';
import { VinculacionDetalleDialog } from '../components/VinculacionDetalleDialog';

const ITEMS_PER_PAGE = 15;
const TODOS_LOS_ESTADOS = 'todos';

export default function VinculacionesTechLeapPage() {
  const vinculaciones = useVinculacionesTechLeap();

  const [busqueda, setBusqueda] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<string>(TODOS_LOS_ESTADOS);
  const [currentPage, setCurrentPage] = useState(1);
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

  const totalPages = Math.max(1, Math.ceil(vinculacionesFiltradas.length / ITEMS_PER_PAGE));
  const currentPageClamped = Math.min(currentPage, totalPages);
  const startIndex = (currentPageClamped - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, vinculacionesFiltradas.length);
  const vinculacionesPaginadas = vinculacionesFiltradas.slice(startIndex, endIndex);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={UserCheck}
        title="Vinculaciones"
        description="Formalización final: empresa, vacante y candidato ganador"
      />

      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0 rounded-lg border border-border bg-card/60 p-2 shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar por candidato, empresa o vacante"
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setCurrentPage(1); }}
              className="h-8 pl-8 text-xs bg-background/50 border-border/80"
            />
          </div>
          <Select value={estadoFiltro} onValueChange={(v) => { setEstadoFiltro(v); setCurrentPage(1); }}>
            <SelectTrigger className="h-8 w-[210px] text-xs bg-background/50 border-border/80">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS_LOS_ESTADOS} className="text-xs">Todos los estados</SelectItem>
              {ESTADOS_VINCULACION.map((e) => <SelectItem key={e} value={e} className="text-xs">{e}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {vinculacionesPaginadas.length === 0 ? (
        <EmptyState
          icon={<UserCheck />}
          title="Todavía no hay procesos de vinculación"
          description='Se inician desde una Postulación en estado "Seleccionado" (Candidatos → Vacante → Postulados).'
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Candidato</th>
                  <th className="px-4 py-3">Empresa / Vacante</th>
                  <th className="px-4 py-3">Modalidad</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Última actualización</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {vinculacionesPaginadas.map((v) => {
                  const estilo = ESTADO_VINCULACION_STYLES[v.estado];
                  const ultimaFecha = v.updatedAt || v.createdAt;
                  return (
                    <tr key={v.id} onClick={() => setVinculacionAbierta(v)} className="cursor-pointer hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">{v.candidatoNombre}</p>
                        <p className="text-[11px] text-muted-foreground">Doc. {v.candidatoDocumento}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="flex items-center gap-1.5 font-medium text-foreground">
                          <Building2 className="h-3 w-3 shrink-0 text-muted-foreground" />
                          {v.empresaNombre}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate max-w-[220px]">{v.vacanteTitulo}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{v.modalidad}</td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estilo.badge)}>
                          {v.estado}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{new Date(ultimaFecha).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PaginationBar
        page={currentPageClamped}
        totalPages={totalPages}
        totalItems={vinculacionesFiltradas.length}
        startIndex={startIndex}
        endIndex={endIndex}
        onPageChange={setCurrentPage}
        itemLabel="vinculaciones"
        compact
        className="rounded-lg border border-border shadow-sm"
      />

      <VinculacionDetalleDialog open={!!vinculacionAbierta} onOpenChange={(o) => { if (!o) setVinculacionAbierta(null); }} vinculacion={vinculacionAbierta} />
    </div>
  );
}
