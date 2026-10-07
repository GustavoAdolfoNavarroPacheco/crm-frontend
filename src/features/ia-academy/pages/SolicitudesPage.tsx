import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { ESTADOS_SOLICITUD, FORMACIONES_INTERES, HORARIOS_SOLICITUD, EstadoSolicitud } from '../data/solicitudesData';
import { useSolicitudesContactoConEstado, aprobarSolicitudContacto, rechazarSolicitudContacto } from '../data/solicitudesStore';
import { SolicitudCard } from '../components/solicitudes/SolicitudCard';
import { MasterclassDialog } from '../components/solicitudes/MasterclassDialog';
import { EsqueletoTarjetas } from '@/components/shared/esqueleto/Esqueletos';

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
  const { datos: solicitudes, cargando } = useSolicitudesContactoConEstado();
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
        <FiltrosDesplegable
          activos={(busqueda.trim() ? 1 : 0) + (formacionFiltro !== 'all' ? 1 : 0) + (horarioFiltro !== 'all' ? 1 : 0)}
          onLimpiar={() => { setBusqueda(''); setFormacionFiltro('all'); setHorarioFiltro('all'); }}
        >
          <CampoFiltro etiqueta="Buscar">
            <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Nombre o teléfono…" ancho="completo" />
          </CampoFiltro>
          <CampoFiltro etiqueta="Formación">
            <SelectorFiltro
              valor={formacionFiltro}
              onChange={setFormacionFiltro}
              valorTodos="all"
              todos="Todas las formaciones"
              etiqueta="Filtrar por formación"
              opciones={FORMACIONES_INTERES.map((f) => ({ value: f, label: f }))}
              ancho="w-full"
            />
          </CampoFiltro>
          <CampoFiltro etiqueta="Horario">
            <SelectorFiltro
              valor={horarioFiltro}
              onChange={setHorarioFiltro}
              valorTodos="all"
              todos="Todos los horarios"
              etiqueta="Filtrar por horario"
              opciones={HORARIOS_SOLICITUD.map((h) => ({ value: h, label: h }))}
              ancho="w-full"
            />
          </CampoFiltro>
        </FiltrosDesplegable>

        <div
          ref={estadoSwitchRef}
          className="relative flex h-10 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs"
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
                'relative z-10 flex h-full items-center rounded-md border border-transparent px-3 text-sm font-medium transition-colors',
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

      {cargando ? (
        <EsqueletoTarjetas cantidad={PAGE_SIZE} />
      ) : pageItems.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-xs">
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
        className="rounded-lg border border-border shadow-xs"
      />

      <MasterclassDialog open={masterclassOpen} onOpenChange={setMasterclassOpen} />
    </div>
  );
}
