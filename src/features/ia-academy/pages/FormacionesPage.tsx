import { useEffect, useMemo, useState } from 'react';
import { Plus, GraduationCap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { FormacionesToolbar, FormacionesVista } from '../components/formaciones/FormacionesToolbar';
import { FormacionCard } from '../components/formaciones/FormacionCard';
import { FormacionesTable, FormacionSortKey, SortDirection } from '../components/formaciones/FormacionesTable';
import { useFormaciones } from '../data/formacionesStore';
import { useTrainerScope, filterFormacionesByScope } from '../data/trainerScope';

const PAGE_SIZE = 6;

function parseFecha(fecha: string | null): number | null {
  if (!fecha) return null;
  const [dia, mes, anio] = fecha.split('/').map(Number);
  return new Date(anio, mes - 1, dia).getTime();
}

export default function FormacionesPage() {
  const navigate = useNavigate();
  const formaciones = useFormaciones();
  const scope = useTrainerScope();

  const [vista, setVista] = useState<FormacionesVista>('cards');
  const [estado, setEstado] = useState('all');
  const [categoria, setCategoria] = useState('all');
  const [trainer, setTrainer] = useState('all');
  const [busqueda, setBusqueda] = useState('');
  const [sortKey, setSortKey] = useState<FormacionSortKey | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [page, setPage] = useState(1);

  // Formaciones según el alcance del trainer logueado
  const formacionesVisibles = useMemo(() => {
    return filterFormacionesByScope(formaciones, scope);
  }, [formaciones, scope]);

  const filtered = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const effectiveTrainer = scope.isRestrictedTrainer && scope.trainerName ? scope.trainerName : trainer;

    return formacionesVisibles.filter((f) => {
      const matchEstado = estado === 'all' || f.estado === estado;
      const matchCategoria = categoria === 'all' || f.tipoOrganizacion === categoria;
      const matchTrainer = effectiveTrainer === 'all' || f.trainer === effectiveTrainer;
      const matchBusqueda =
        q === '' ||
        f.nombre.toLowerCase().includes(q) ||
        (f.empresa?.toLowerCase().includes(q) ?? false) ||
        (f.trainer?.toLowerCase().includes(q) ?? false);
      return matchEstado && matchCategoria && matchTrainer && matchBusqueda;
    });
  }, [formacionesVisibles, estado, categoria, trainer, busqueda, scope]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortKey === 'dinero') return (a.dinero - b.dinero) * dir;
      if (sortKey === 'fechaInicio') {
        const av = parseFecha(a.fechaInicio);
        const bv = parseFecha(b.fechaInicio);
        if (av === null && bv === null) return 0;
        if (av === null) return 1;
        if (bv === null) return -1;
        return (av - bv) * dir;
      }
      return a.nombre.localeCompare(b.nombre) * dir;
    });
  }, [filtered, sortKey, sortDirection]);

  useEffect(() => {
    setPage(1);
  }, [estado, categoria, trainer, busqueda, vista]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, sorted.length);
  const pageItems = sorted.slice(startIndex, endIndex);

  const handleSort = (key: FormacionSortKey) => {
    if (sortKey === key) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={GraduationCap}
        title="Formaciones"
        description="Catálogo y seguimiento de formaciones ejecutadas y activas"
        actions={
          <Button
            type="button"
            size="sm"
            onClick={() => navigate('/ia-academy/formaciones/nueva')}
            className="h-9 gap-1.5 text-xs shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Nueva Formación
          </Button>
        }
      />

      <FormacionesToolbar
        vista={vista}
        onVistaChange={setVista}
        estado={estado}
        onEstadoChange={setEstado}
        categoria={categoria}
        onCategoriaChange={setCategoria}
        trainer={trainer}
        onTrainerChange={setTrainer}
        busqueda={busqueda}
        onBusquedaChange={setBusqueda}
        scope={scope}
      />

      {vista === 'cards' ? (
        pageItems.length === 0 ? (
          <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
            No se encontraron formaciones con estos filtros.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pageItems.map((f) => (
              <FormacionCard key={f.id} formacion={f} />
            ))}
          </div>
        )
      ) : (
        <FormacionesTable formaciones={pageItems} sortKey={sortKey} sortDirection={sortDirection} onSort={handleSort} />
      )}

      <PaginationBar
        page={currentPage}
        totalPages={totalPages}
        totalItems={sorted.length}
        startIndex={startIndex}
        endIndex={endIndex}
        onPageChange={setPage}
        itemLabel="formaciones"
        className="rounded-lg border border-border shadow-sm"
      />
    </div>
  );
}
