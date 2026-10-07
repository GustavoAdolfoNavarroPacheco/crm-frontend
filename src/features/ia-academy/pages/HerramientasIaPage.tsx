import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { IA_TOOLS_CATALOG, CATEGORIAS_IA_TOOLS, CATEGORIA_DESCRIPCION } from '../data/iaToolsData';
import { IaToolListItem } from '../components/iatools/IaToolListItem';

function BuscadorHerramienta({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn('relative w-full sm:w-72', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Buscar herramienta"
        className="pl-9 bg-card"
      />
    </div>
  );
}

export default function HerramientasIaPage() {
  const [busqueda, setBusqueda] = useState('');

  const q = busqueda.trim().toLowerCase();

  const categoriasConHerramientas = useMemo(() => {
    return CATEGORIAS_IA_TOOLS.map((categoria) => {
      const herramientas = IA_TOOLS_CATALOG.filter((tool) => {
        if (tool.category !== categoria) return false;
        if (q === '') return true;
        return (
          tool.name.toLowerCase().includes(q) ||
          tool.provider.toLowerCase().includes(q) ||
          tool.objective.toLowerCase().includes(q) ||
          tool.keyFeatures.some((f) => f.toLowerCase().includes(q))
        );
      });
      return { categoria, herramientas };
    }).filter((grupo) => grupo.herramientas.length > 0);
  }, [q]);

  return (
    <div className="flex flex-col gap-5">
      {/* El título "Herramientas" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). El buscador vive junto al título de la primera categoría (alineado a la
          derecha de "Modelos de IA Conversacional...") en vez de en su propia fila arriba — pero
          si el filtro no deja ninguna categoría visible, se muestra suelto arriba del mensaje de
          "sin resultados" para que el usuario siempre pueda verlo y limpiarlo. */}
      {categoriasConHerramientas.length === 0 ? (
        <>
          <BuscadorHerramienta value={busqueda} onChange={setBusqueda} className="max-w-sm" />
          <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-xs">
            No se encontraron herramientas con los filtros actuales.
          </div>
        </>
      ) : (
        categoriasConHerramientas.map(({ categoria, herramientas }, index) => (
          <section key={categoria} className="flex flex-col gap-2.5">
            <div className={cn('flex flex-wrap items-start gap-3', index === 0 && 'justify-between')}>
              <div>
                <h2 className="text-lg font-bold text-foreground">{categoria}</h2>
                <p className="text-xs text-muted-foreground">{CATEGORIA_DESCRIPCION[categoria]}</p>
              </div>
              {index === 0 && <BuscadorHerramienta value={busqueda} onChange={setBusqueda} className="shrink-0" />}
            </div>

            <div className="flex flex-col gap-2">
              {herramientas.map((tool) => (
                <IaToolListItem key={tool.id} tool={tool} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
