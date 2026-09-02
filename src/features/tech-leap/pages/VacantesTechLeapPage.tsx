import { useMemo, useState } from 'react';
import { Briefcase, Plus, Search, Eye, Trash2, Building2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Vacante, EstadoVacante, ESTADOS_VACANTE, ESTADO_VACANTE_STYLES } from '../data/vacantesData';
import { useVacantesTechLeap, eliminarVacanteTechLeap } from '../data/vacantesStore';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { formatMonedaCop } from '../data/oportunidadesData';
import { VacanteDialog } from '../components/VacanteDialog';
import { PostulacionesVacanteDialog } from '../components/PostulacionesVacanteDialog';

const ITEMS_PER_PAGE = 15;

export default function VacantesTechLeapPage() {
  const vacantes = useVacantesTechLeap();
  const postulaciones = usePostulacionesTechLeap();

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [crearOpen, setCrearOpen] = useState(false);
  const [vacanteEditar, setVacanteEditar] = useState<Vacante | null>(null);
  const [vacantePostulaciones, setVacantePostulaciones] = useState<Vacante | null>(null);
  const [eliminarTarget, setEliminarTarget] = useState<{ id: string; titulo: string } | null>(null);
  const [eliminarOpen, setEliminarOpen] = useState(false);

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

  const totalPages = Math.max(1, Math.ceil(vacantesFiltradas.length / ITEMS_PER_PAGE));
  const currentPageClamped = Math.min(currentPage, totalPages);
  const startIndex = (currentPageClamped - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, vacantesFiltradas.length);
  const vacantesPaginadas = vacantesFiltradas.slice(startIndex, endIndex);

  const handleEliminar = (v: Vacante) => {
    setEliminarTarget({ id: v.id, titulo: v.titulo });
    setEliminarOpen(true);
  };

  const confirmEliminar = async () => {
    if (!eliminarTarget) return;
    try {
      await eliminarVacanteTechLeap(eliminarTarget.id);
      toast.success('Vacante eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar la vacante', { description: message });
      throw err;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={Briefcase}
        title="Vacantes"
        description="Requerimientos puntuales derivados de oportunidades ganadas"
        actions={
          <Button type="button" size="sm" onClick={() => setCrearOpen(true)} className="h-9 gap-1.5 text-xs shadow-sm">
            <Plus className="h-4 w-4" />
            Nueva Vacante
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0 rounded-lg border border-border bg-card/60 p-2 shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar vacante o empresa"
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setCurrentPage(1); }}
              className="h-8 pl-8 text-xs bg-background/50 border-border/80"
            />
          </div>
          <Select value={filtroEstado} onValueChange={(v) => { setFiltroEstado(v); setCurrentPage(1); }}>
            <SelectTrigger className="h-8 w-[220px] text-xs bg-background/50 border-border/80">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">Estado: Todos</SelectItem>
              {ESTADOS_VACANTE.map((e) => <SelectItem key={e} value={e} className="text-xs">{e}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {vacantesPaginadas.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
          No se encontraron vacantes con los filtros aplicados.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Vacante</th>
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Modalidad</th>
                  <th className="px-4 py-3">Cantidad</th>
                  <th className="px-4 py-3">Presupuesto</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Inicio esperado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {vacantesPaginadas.map((v) => {
                  const estilo = ESTADO_VACANTE_STYLES[v.estado];
                  return (
                    <tr key={v.id} onClick={() => setVacanteEditar(v)} className="cursor-pointer hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">{v.titulo}</p>
                        <p className="text-[11px] text-muted-foreground truncate max-w-[220px]">{v.perfilRequerido || '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 font-medium text-foreground">
                          <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span>{v.empresaNombre}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{v.modalidadTrabajo} · {v.tipoVinculacion}</td>
                      <td className="px-4 py-3 text-foreground font-medium text-center">{v.cantidadVacantes}</td>
                      <td className="px-4 py-3 text-foreground font-medium">{v.salarioPresupuesto ? formatMonedaCop(v.salarioPresupuesto) : '—'}</td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estilo.badge)}>
                          {v.estado}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{v.fechaEsperadaInicio || '—'}</td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" onClick={() => setVacantePostulaciones(v)} className="relative flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors" title="Ver candidatos postulados">
                            <Users className="h-3.5 w-3.5" />
                            {!!postulacionesPorVacante.get(v.id) && (
                              <span className="absolute -top-1 -right-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-primary px-0.5 text-[9px] font-bold text-primary-foreground">
                                {postulacionesPorVacante.get(v.id)}
                              </span>
                            )}
                          </button>
                          <button type="button" onClick={() => setVacanteEditar(v)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors" title="Ver / editar">
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => handleEliminar(v)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors" title="Eliminar vacante">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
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
        totalItems={vacantesFiltradas.length}
        startIndex={startIndex}
        endIndex={endIndex}
        onPageChange={setCurrentPage}
        itemLabel="vacantes"
        compact
        className="rounded-lg border border-border shadow-sm"
      />

      <VacanteDialog open={crearOpen} onOpenChange={setCrearOpen} />
      <VacanteDialog open={!!vacanteEditar} onOpenChange={(open) => { if (!open) setVacanteEditar(null); }} vacante={vacanteEditar} />
      <PostulacionesVacanteDialog open={!!vacantePostulaciones} onOpenChange={(open) => { if (!open) setVacantePostulaciones(null); }} vacante={vacantePostulaciones} />

      <ConfirmDialog
        open={eliminarOpen}
        onOpenChange={(open) => { if (!open) setEliminarOpen(false); }}
        title="Eliminar vacante"
        description={`¿Estás seguro de eliminar la vacante "${eliminarTarget?.titulo}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={confirmEliminar}
      />
    </div>
  );
}
