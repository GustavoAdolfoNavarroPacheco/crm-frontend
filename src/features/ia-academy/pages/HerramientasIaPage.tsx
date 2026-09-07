import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { IA_TOOLS_CATALOG, CATEGORIAS_IA_TOOLS, CATEGORIA_DESCRIPCION } from '../data/iaToolsData';
import { IaToolListItem } from '../components/iatools/IaToolListItem';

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
          (TopNavbar). */}
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar herramienta"
          className="pl-9 bg-card"
        />
      </div>

      {/* Categorías con lista desplegable */}
      {categoriasConHerramientas.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
          No se encontraron herramientas con los filtros actuales.
        </div>
      ) : (
        categoriasConHerramientas.map(({ categoria, herramientas }) => (
          <section key={categoria} className="flex flex-col gap-2.5">
            <div>
              <h2 className="text-lg font-bold text-foreground">{categoria}</h2>
              <p className="text-xs text-muted-foreground">{CATEGORIA_DESCRIPCION[categoria]}</p>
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
