import { useMemo, useState } from 'react';
import { Sparkles, Search, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { IA_TOOLS_CATALOG, CATEGORIAS_IA_TOOLS, CATEGORIA_DESCRIPCION } from '../data/iaToolsData';
import { IaToolListItem } from '../components/iatools/IaToolListItem';
import { PromptStudioDialog } from '../components/iatools/PromptStudioDialog';

export default function HerramientasIaPage() {
  const [busqueda, setBusqueda] = useState('');
  const [promptStudioOpen, setPromptStudioOpen] = useState(false);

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
      {/* Header Principal */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight leading-tight text-foreground">
            <Sparkles className="h-6 w-6 text-primary" />
            Herramientas
          </h1>
          <p className="text-sm text-muted-foreground">Consulta las herramientas de IA disponibles para formación.</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar herramienta, proveedor o habilidad..."
              className="h-9 pl-9 text-xs bg-card border-border shadow-sm placeholder:text-muted-foreground focus-visible:ring-primary/20"
            />
          </div>

          <Button
            type="button"
            onClick={() => setPromptStudioOpen(true)}
            className="gap-1.5 text-xs shadow-sm shrink-0"
            size="sm"
          >
            <Wand2 className="h-4 w-4" />
            Prompt Studio (plantillas)
          </Button>
        </div>
      </header>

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

      <PromptStudioDialog open={promptStudioOpen} onOpenChange={setPromptStudioOpen} />
    </div>
  );
}
