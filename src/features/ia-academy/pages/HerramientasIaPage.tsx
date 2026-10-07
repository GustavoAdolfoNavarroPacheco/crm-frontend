import { useMemo, useState } from 'react';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { IA_TOOLS_CATALOG, CATEGORIAS_IA_TOOLS, CATEGORIA_DESCRIPCION, type CategoriaIaTool, type IaTool } from '../data/iaToolsData';
import { IaToolListItem } from '../components/iatools/IaToolListItem';

const CHIP_NEUTRO = 'border-border bg-muted/40 text-muted-foreground';

/** Minúsculas y sin tildes: «automatizacion» encuentra «Automatización». */
const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Cada palabra escrita debe aparecer en algún campo de la herramienta (el orden no importa). */
function coincide(tool: IaTool, terminos: string[]): boolean {
  if (terminos.length === 0) return true;
  const campos = normalizar([tool.name, tool.provider, tool.objective, ...tool.keyFeatures].join(' '));
  return terminos.every((t) => campos.includes(t));
}

export default function HerramientasIaPage() {
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState<CategoriaIaTool | 'todas'>('todas');

  const terminos = useMemo(() => normalizar(busqueda).split(/\s+/).filter(Boolean), [busqueda]);

  const grupos = useMemo(
    () =>
      CATEGORIAS_IA_TOOLS.filter((c) => categoria === 'todas' || c === categoria)
        .map((c) => ({ categoria: c, herramientas: IA_TOOLS_CATALOG.filter((t) => t.category === c && coincide(t, terminos)) }))
        .filter((g) => g.herramientas.length > 0),
    [categoria, terminos],
  );

  const total = grupos.reduce((suma, g) => suma + g.herramientas.length, 0);
  const activos = (terminos.length > 0 ? 1 : 0) + (categoria !== 'todas' ? 1 : 0);
  const limpiar = () => {
    setBusqueda('');
    setCategoria('todas');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* La barra vive siempre en el mismo lugar (antes el buscador cambiaba de sitio al filtrar, se desmontaba y perdía el foco). */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FiltrosDesplegable activos={activos} onLimpiar={limpiar}>
          <CampoFiltro etiqueta="Buscar">
            <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Herramienta, proveedor o función…" ancho="completo" />
          </CampoFiltro>
          <CampoFiltro etiqueta="Categoría">
            <SelectorFiltro
              valor={categoria}
              onChange={setCategoria}
              valorTodos="todas"
              todos="Todas las categorías"
              etiqueta="Filtrar por categoría"
              opciones={CATEGORIAS_IA_TOOLS.map((c) => ({ value: c, label: c }))}
              ancho="w-full"
            />
          </CampoFiltro>
        </FiltrosDesplegable>

        <p className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
          {total} {total === 1 ? 'herramienta' : 'herramientas'}
        </p>
      </div>

      {grupos.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-xs">
          No se encontraron herramientas con los filtros actuales.
        </div>
      ) : (
        grupos.map(({ categoria: nombre, herramientas }) => (
          <section key={nombre} className="overflow-hidden rounded-lg border border-border bg-card shadow-xs">
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <h2 className="text-base font-medium text-foreground">{nombre}</h2>
                <p className="text-xs text-muted-foreground">{CATEGORIA_DESCRIPCION[nombre]}</p>
              </div>
              <EtiquetaEstado estilo={CHIP_NEUTRO} punto={false}>
                {herramientas.length} {herramientas.length === 1 ? 'herramienta' : 'herramientas'}
              </EtiquetaEstado>
            </header>

            <ul className="divide-y divide-border">
              {herramientas.map((tool) => (
                <li key={tool.id}>
                  <IaToolListItem tool={tool} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
