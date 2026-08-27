import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Settings2, Users as UsersIcon, Plus, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { SesionCard } from '../components/formaciones/SesionCard';
import { useFormaciones } from '../data/formacionesStore';
import { useSesiones } from '../data/sesionesStore';

const PAGE_SIZE = 6;

const notifyProximamente = (accion: string) =>
  toast.info('Próximamente', { description: `${accion} estará disponible pronto.` });

export default function FormacionDetallePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const formaciones = useFormaciones();
  const formacion = useMemo(() => formaciones.find((f) => f.id === id), [formaciones, id]);

  const todasLasSesiones = useSesiones();
  const sesiones = useMemo(() => todasLasSesiones.filter((s) => s.formacionId === id), [todasLasSesiones, id]);

  const handleCopyRegistroLink = async () => {
    if (!formacion) return;
    const url = `${window.location.origin}/registro/${formacion.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Enlace copiado', {
        description: 'Compártelo con los asistentes para que se registren en la formación.',
      });
    } catch {
      toast.error('No se pudo copiar el enlace', { description: url });
    }
  };
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);

  useEffect(() => {
    setSelected(new Set());
    setPage(1);
  }, [id]);

  const totalPages = Math.max(1, Math.ceil(sesiones.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, sesiones.length);
  const pageItems = sesiones.slice(startIndex, endIndex);

  const allSelected = sesiones.length > 0 && selected.size === sesiones.length;

  const toggleAll = (checked: boolean) => {
    setSelected(checked ? new Set(sesiones.map((s) => s.id)) : new Set());
  };

  const toggleOne = (sesionId: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(sesionId);
      else next.delete(sesionId);
      return next;
    });
  };

  if (!formacion) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">No se encontró la formación solicitada.</p>
        <button
          type="button"
          onClick={() => navigate('/formaciones')}
          className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          aria-label="Volver a Formaciones"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate('/formaciones')}
            aria-label="Volver a Formaciones"
            title="Volver a Formaciones"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight leading-tight text-foreground">{formacion.nombre}</h1>
              <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                <Star className="h-3 w-3" />
                Sin calificación
              </span>
            </div>
            <p className="text-muted-foreground text-sm">{formacion.descripcion}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => notifyProximamente('Gestión de la formación')}
            aria-label="Gestión de la formación"
            title="Gestión de la formación"
            className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          >
            <Settings2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleCopyRegistroLink}
            aria-label="Copiar enlace de registro de asistentes"
            title="Copiar enlace de registro de asistentes"
            className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
          >
            <UsersIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => notifyProximamente('Nueva sesión')}
            aria-label="Nueva sesión"
            title="Nueva sesión"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-4 py-2.5 shadow-sm">
        <Checkbox
          checked={allSelected}
          onCheckedChange={(checked) => toggleAll(checked === true)}
          aria-label="Seleccionar todo"
          disabled={sesiones.length === 0}
        />
        <span className="text-sm font-medium text-foreground">Seleccionar todo</span>
        <span className="ml-auto text-xs text-muted-foreground">
          {selected.size} / {sesiones.length}
        </span>
      </div>

      {sesiones.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
          Esta formación aún no tiene sesiones programadas.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {pageItems.map((s) => (
            <SesionCard
              key={s.id}
              sesion={s}
              selected={selected.has(s.id)}
              onToggle={(checked) => toggleOne(s.id, checked)}
            />
          ))}
        </div>
      )}

      <PaginationBar
        page={currentPage}
        totalPages={totalPages}
        totalItems={sesiones.length}
        startIndex={startIndex}
        endIndex={endIndex}
        onPageChange={setPage}
        itemLabel="sesiones"
        className="rounded-lg border border-border shadow-sm"
      />
    </div>
  );
}
