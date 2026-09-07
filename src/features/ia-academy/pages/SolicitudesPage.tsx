import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { ESTADOS_SOLICITUD, FORMACIONES_INTERES, HORARIOS_SOLICITUD, EstadoSolicitud } from '../data/solicitudesData';
import { useSolicitudesContacto, aprobarSolicitudContacto, rechazarSolicitudContacto } from '../data/solicitudesStore';
import { SolicitudCard } from '../components/solicitudes/SolicitudCard';
import { MasterclassDialog } from '../components/solicitudes/MasterclassDialog';

const PAGE_SIZE = 6;

const ESTADO_TAB_TEXT_CLASS: Record<EstadoSolicitud, string> = {
  Pendiente: 'text-amber-700 dark:text-amber-300',
  Aprobado: 'text-emerald-700 dark:text-emerald-300',
  Rechazado: 'text-rose-700 dark:text-rose-300',
};

const ESTADO_INDICATOR_CLASS: Record<EstadoSolicitud, string> = {
  Pendiente: 'border-amber-400/50 bg-amber-500/15',
  Aprobado: 'border-emerald-400/50 bg-emerald-500/15',
  Rechazado: 'border-rose-400/50 bg-rose-500/15',
};

export default function SolicitudesPage() {
  const solicitudes = useSolicitudesContacto();
  const [busqueda, setBusqueda] = useState('');
  const [formacionFiltro, setFormacionFiltro] = useState('all');
  const [horarioFiltro, setHorarioFiltro] = useState('all');
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoSolicitud>('Pendiente');
  const [page, setPage] = useState(1);
  const [masterclassOpen, setMasterclassOpen] = useState(false);
  const estadoSwitchRef = useRef<HTMLDivElement>(null);
  const estadoIndicator = useHorizontalSlidingIndicator(estadoSwitchRef, estadoFiltro);

  const filtered = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return solicitudes.filter((s) => {
      const matchEstado = s.estado === estadoFiltro;
      const matchFormacion = formacionFiltro === 'all' || s.formacionInteres === formacionFiltro;
      const matchHorario = horarioFiltro === 'all' || s.horario === horarioFiltro;
      const matchBusqueda = q === '' || s.nombre.toLowerCase().includes(q) || s.telefono.toLowerCase().includes(q);
      return matchEstado && matchFormacion && matchHorario && matchBusqueda;
    });
  }, [solicitudes, busqueda, formacionFiltro, horarioFiltro, estadoFiltro]);

  useEffect(() => setPage(1), [busqueda, formacionFiltro, horarioFiltro, estadoFiltro]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, filtered.length);
  const pageItems = filtered.slice(startIndex, endIndex);

  return (
    <div className="flex flex-col gap-4">
      {/* El título "Solicitudes de Contacto" ya no se repite aquí: lo muestra la barra
          superior (TopNavbar). "Masterclass" se bajó a la fila del toolbar (antes vivía
          aparte, en un PageHeader). */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
        <div className="relative min-w-[220px] max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o teléfono"
            className="h-9 pl-9 text-xs shadow-sm bg-card border-border"
          />
        </div>

        <Select value={formacionFiltro} onValueChange={setFormacionFiltro}>
          <SelectTrigger className="h-9 w-[190px] gap-1.5 border-border bg-card px-3 text-xs shadow-sm">
            <SelectValue placeholder="Formaciones" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Formaciones</SelectItem>
            {FORMACIONES_INTERES.map((f) => (
              <SelectItem key={f} value={f}>
                {f}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={horarioFiltro} onValueChange={setHorarioFiltro}>
          <SelectTrigger className="h-9 w-[140px] gap-1.5 border-border bg-card px-3 text-xs shadow-sm">
            <SelectValue placeholder="Horario" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Horario</SelectItem>
            {HORARIOS_SOLICITUD.map((h) => (
              <SelectItem key={h} value={h}>
                {h}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div
          ref={estadoSwitchRef}
          className="relative flex items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm"
        >
          <span
            aria-hidden="true"
            className={cn(
              'absolute top-1 bottom-1 rounded-md border transition-[left,width,background-color,border-color] duration-300 ease-out',
              ESTADO_INDICATOR_CLASS[estadoFiltro],
            )}
            style={{ left: estadoIndicator.style.left, width: estadoIndicator.style.width, opacity: estadoIndicator.style.opacity }}
          />
          {ESTADOS_SOLICITUD.map((estado) => (
            <button
              key={estado}
              type="button"
              ref={(el) => estadoIndicator.registerItem(estado, el)}
              onClick={() => setEstadoFiltro(estado)}
              aria-pressed={estadoFiltro === estado}
              className={cn(
                'relative z-10 rounded-md border border-transparent px-3 py-1 text-xs font-semibold transition-colors',
                estadoFiltro === estado ? ESTADO_TAB_TEXT_CLASS[estado] : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {estado}
            </button>
          ))}
        </div>
        </div>

        <Button className="gap-1.5 shrink-0" onClick={() => setMasterclassOpen(true)}>
          <Plus className="h-4 w-4" />
          Masterclass
        </Button>
      </div>

      {pageItems.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
          No hay solicitudes que coincidan con los filtros aplicados.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {pageItems.map((s) => (
            <SolicitudCard key={s.id} solicitud={s} onAprobar={aprobarSolicitudContacto} onRechazar={rechazarSolicitudContacto} />
          ))}
        </div>
      )}

      <PaginationBar
        page={currentPage}
        totalPages={totalPages}
        totalItems={filtered.length}
        startIndex={startIndex}
        endIndex={endIndex}
        onPageChange={setPage}
        itemLabel="solicitudes"
        className="rounded-lg border border-border shadow-sm"
      />

      <MasterclassDialog open={masterclassOpen} onOpenChange={setMasterclassOpen} />
    </div>
  );
}
