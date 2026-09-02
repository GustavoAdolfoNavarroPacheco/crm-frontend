import { useMemo, useState } from 'react';
import { Users, Plus, Search, Eye, Trash2, Paperclip, Mail, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { Input } from '@/components/ui/input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { toast } from 'sonner';
import { Candidato } from '../data/candidatosData';
import { useCandidatosTechLeap, eliminarCandidatoTechLeap } from '../data/candidatosStore';
import { usePostulacionesTechLeap } from '../data/postulacionesStore';
import { CandidatoDialog } from '../components/CandidatoDialog';

const ITEMS_PER_PAGE = 15;

export default function CandidatosTechLeapPage() {
  const candidatos = useCandidatosTechLeap();
  const postulaciones = usePostulacionesTechLeap();

  const [busqueda, setBusqueda] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [crearOpen, setCrearOpen] = useState(false);
  const [candidatoEditar, setCandidatoEditar] = useState<Candidato | null>(null);
  const [eliminarTarget, setEliminarTarget] = useState<{ id: string; nombre: string; hojaVidaUrl?: string } | null>(null);
  const [eliminarOpen, setEliminarOpen] = useState(false);

  const postulacionesActivasPorCandidato = useMemo(() => {
    const map = new Map<string, number>();
    postulaciones.forEach((p) => {
      if (p.estado === 'Vinculado' || p.estado === 'No seleccionado' || p.estado === 'Retirado') return;
      map.set(p.candidatoId, (map.get(p.candidatoId) || 0) + 1);
    });
    return map;
  }, [postulaciones]);

  const candidatosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (q === '') return candidatos;
    return candidatos.filter(
      (c) => c.nombreCompleto.toLowerCase().includes(q) || c.documento.includes(q) || c.habilidadesTecnicas.toLowerCase().includes(q),
    );
  }, [candidatos, busqueda]);

  const totalPages = Math.max(1, Math.ceil(candidatosFiltrados.length / ITEMS_PER_PAGE));
  const currentPageClamped = Math.min(currentPage, totalPages);
  const startIndex = (currentPageClamped - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, candidatosFiltrados.length);
  const candidatosPaginados = candidatosFiltrados.slice(startIndex, endIndex);

  const handleEliminar = (c: Candidato) => {
    setEliminarTarget({ id: c.id, nombre: c.nombreCompleto, hojaVidaUrl: c.hojaVidaUrl });
    setEliminarOpen(true);
  };

  const confirmEliminar = async () => {
    if (!eliminarTarget) return;
    try {
      await eliminarCandidatoTechLeap(eliminarTarget.id, eliminarTarget.hojaVidaUrl);
      toast.success('Candidato eliminado');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar el candidato', { description: message });
      throw err;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={Users}
        title="Candidatos"
        description="Banco de talento tecnológico de Tech Leap"
        actions={
          <Button type="button" size="sm" onClick={() => setCrearOpen(true)} className="h-9 gap-1.5 text-xs shadow-sm">
            <Plus className="h-4 w-4" />
            Nuevo Candidato
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0 rounded-lg border border-border bg-card/60 p-2 shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre, documento o habilidades"
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setCurrentPage(1); }}
              className="h-8 pl-8 text-xs bg-background/50 border-border/80"
            />
          </div>
        </div>
      </div>

      {candidatosPaginados.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
          No se encontraron candidatos con los filtros aplicados.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Candidato</th>
                  <th className="px-4 py-3">Contacto</th>
                  <th className="px-4 py-3">Habilidades técnicas</th>
                  <th className="px-4 py-3">Disponibilidad</th>
                  <th className="px-4 py-3">Postulaciones activas</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {candidatosPaginados.map((c) => {
                  const activas = postulacionesActivasPorCandidato.get(c.id) || 0;
                  return (
                    <tr key={c.id} onClick={() => setCandidatoEditar(c)} className="cursor-pointer hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground flex items-center gap-1.5">
                          {c.nombreCompleto}
                          {c.hojaVidaUrl && <Paperclip className="h-3 w-3 text-muted-foreground shrink-0" />}
                        </p>
                        <p className="text-[11px] text-muted-foreground">Doc. {c.documento}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5 text-muted-foreground">
                          {c.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3 shrink-0" />{c.email}</span>}
                          {c.telefono && <span className="flex items-center gap-1"><Phone className="h-3 w-3 shrink-0" />{c.telefono}</span>}
                          {!c.email && !c.telefono && '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground truncate max-w-[240px]">{c.habilidadesTecnicas || '—'}</td>
                      <td className="px-4 py-3 text-foreground">{c.disponibilidad || '—'}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          {activas}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" onClick={() => setCandidatoEditar(c)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors" title="Ver / editar">
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => handleEliminar(c)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors" title="Eliminar candidato">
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
        totalItems={candidatosFiltrados.length}
        startIndex={startIndex}
        endIndex={endIndex}
        onPageChange={setCurrentPage}
        itemLabel="candidatos"
        compact
        className="rounded-lg border border-border shadow-sm"
      />

      <CandidatoDialog open={crearOpen} onOpenChange={setCrearOpen} />
      <CandidatoDialog open={!!candidatoEditar} onOpenChange={(open) => { if (!open) setCandidatoEditar(null); }} candidato={candidatoEditar} />

      <ConfirmDialog
        open={eliminarOpen}
        onOpenChange={(open) => { if (!open) setEliminarOpen(false); }}
        title="Eliminar candidato"
        description={`¿Estás seguro de eliminar a "${eliminarTarget?.nombre}" del banco de talento? Se eliminarán también todas sus postulaciones y su hoja de vida. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={confirmEliminar}
      />
    </div>
  );
}
