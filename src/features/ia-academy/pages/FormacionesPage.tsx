import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { Button } from '@/components/ui/button';
import { FormacionesToolbar, FormacionesVista } from '../components/formaciones/FormacionesToolbar';
import { FormacionCard } from '../components/formaciones/FormacionCard';
import { FormacionesTable } from '../components/formaciones/FormacionesTable';
import { columnasFormaciones } from '../components/formaciones/columnasFormaciones';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { useFormacionesConEstado } from '../data/formacionesStore';
import { useTrainerScope, filterFormacionesByScope } from '../data/trainerScope';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { EsqueletoTabla, EsqueletoTarjetas } from '@/components/shared/esqueleto/Esqueletos';

/** 3 × 3: la cuadrícula llena la ventana (ver `needsFixedHeight` en MainLayout) y cada tarjeta se adapta al alto que le toca. */
const PAGE_SIZE = 9;

export default function FormacionesPage() {
  const navigate = useNavigate();
  const { datos: formaciones, cargando } = useFormacionesConEstado();
  const scope = useTrainerScope();

  const [vista, setVista] = useState<FormacionesVista>('cards');
  // Columnas y densidad de la vista «Lista» (la de «Cards» no es una tabla).
  const preferencias = usePreferenciasTabla('ia-academy:tabla:formaciones');
  const [estado, setEstado] = useState('all');
  const [categoria, setCategoria] = useState('all');
  const [trainer, setTrainer] = useState('all');
  const [busqueda, setBusqueda] = useState('');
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

  useEffect(() => {
    setPage(1);
  }, [estado, categoria, trainer, busqueda, vista]);

  // La vista "lista" usa ExcelTable, que trae su propio orden/paginación por columna (igual
  // que Empresas) — la paginación de aquí abajo solo aplica a la vista "cards".
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, filtered.length);
  const pageItems = filtered.slice(startIndex, endIndex);

  return (
    <div className="flex flex-col h-full gap-4 min-w-fit">
      {/* El título "Formaciones" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). "Nueva Formación" se bajó a la fila del toolbar (antes vivía aparte, en
          un PageHeader). h-full (igual que Empresas): la vista "lista" usa ExcelTable, que
          necesita un alto acotado para su scroll interno y paginación fija abajo. */}
      <StickyToolbar>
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
          actions={
            <>
              {vista === 'lista' && <MenuVistaTabla columnas={columnasFormaciones} preferencias={preferencias} />}
              <Button
                type="button"
                onClick={() => navigate('/ia-academy/formaciones/nueva')}
                className="gap-1.5 shadow-xs"
              >
                <Plus className="h-4 w-4" />
                Nueva Formación
              </Button>
            </>
          }
        />
      </StickyToolbar>

      {cargando ? (vista === 'cards' ? (
        <EsqueletoTarjetas cantidad={PAGE_SIZE} />
      ) : (
        <EsqueletoTabla filas={8} columnas={5} />
      )) : vista === 'cards' ? (
        <>
          {pageItems.length === 0 ? (
            <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-xs">
              No se encontraron formaciones con estos filtros.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-cols-3 lg:grid-rows-[repeat(3,minmax(0,1fr))]">
              {pageItems.map((f) => (
                <FormacionCard key={f.id} formacion={f} />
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
            itemLabel="formaciones"
            className="rounded-lg border border-border shadow-xs"
          />
        </>
      ) : (
        <FormacionesTable formaciones={filtered} vista={preferencias} />
      )}
    </div>
  );
}
