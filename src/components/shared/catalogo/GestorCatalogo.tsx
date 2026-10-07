import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertCircle, ArrowDownWideNarrow, Check, CircleSlash, Info, Layers, Loader2, Pencil, Plus, Search, Trash2, X,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { Aparecer, EsqueletoKpis, EsqueletoLista } from '@/components/shared/esqueleto/Esqueletos';
import { fmtCOP, fmtPct, pct, plural } from '@/components/shared/metricas/formatos';
import { cn } from '@/lib/utils';
import { nombreRepetido, normalizarNombre, type ItemCatalogo, type UsoCatalogo } from './usoCatalogo';

type Filtro = 'todos' | 'en-uso' | 'sin-uso';
type Orden = 'uso' | 'nombre';

/** Cuánto tarda en apagarse el resaltado del elemento recién creado. */
const RESALTADO_MS = 2400;

interface Textos {
  /** "categoría" */
  singular: string;
  /** "categorías" */
  plural: string;
  /** Texto del botón: "Nueva categoría" / "Nuevo comercial". */
  nuevo: string;
  /** Ejemplo en el campo de creación: "Ej: Desarrollo web". */
  ejemplo: string;
}

interface GestorCatalogoProps {
  items: ItemCatalogo[];
  /** Uso de cada elemento, por id. Los que no están se consideran sin uso. */
  uso: Map<string, UsoCatalogo>;
  /** Ícono del apartado (el mismo de la barra lateral). */
  icon: LucideIcon;
  textos: Textos;
  /** Qué registros cuentan como uso: ['proyecto', 'proyectos'], ['factura', 'facturas']… */
  unidadUso: [string, string];
  /** Muestra y suma el dinero de los registros (p. ej. lo facturado por cada comercial). */
  conValor?: boolean;
  /** Aviso al renombrar un elemento en uso (p. ej. las facturas guardan el nombre como texto). */
  avisoRenombrar?: (cantidadTexto: string) => string;
  /** Qué pasa con los registros al eliminar un elemento en uso. */
  consecuenciaEliminar: (cantidadTexto: string) => string;
  onAdd: (nombre: string) => Promise<void>;
  onUpdate: (id: string, nombre: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  soloLectura?: boolean;
  /** Mientras llegan los datos: se muestra el esqueleto de KPIs y de la lista en lugar de un estado vacío. */
  cargando?: boolean;
}

/**
 * Administrador estándar de un catálogo simple (id + nombre): franja de KPIs con el estado del
 * catálogo, barra de herramientas como la de Empresas (buscar, filtrar por uso, ordenar, crear) y
 * una lista donde cada elemento muestra cuánto se usa, con una barra relativa al más usado. Crear
 * y renombrar pasan en la misma fila (Enter guarda, Esc cancela) y avisan de nombres repetidos
 * antes de guardar. Lo recién creado se resalta y se desplaza a la vista.
 */
export function GestorCatalogo({
  items,
  uso,
  icon: Icon,
  textos,
  unidadUso,
  conValor = false,
  avisoRenombrar,
  consecuenciaEliminar,
  onAdd,
  onUpdate,
  onDelete,
  soloLectura = false,
  cargando = false,
}: GestorCatalogoProps) {
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [orden, setOrden] = useState<Orden>('uso');

  const [creando, setCreando] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [guardandoNuevo, setGuardandoNuevo] = useState(false);

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nombreEditado, setNombreEditado] = useState('');
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const [eliminar, setEliminar] = useState<ItemCatalogo | null>(null);
  const [resaltado, setResaltado] = useState<string | null>(null);

  const listaRef = useRef<HTMLUListElement>(null);
  const nuevoRef = useRef<HTMLInputElement>(null);

  const usoDe = (id: string) => uso.get(id) ?? { cantidad: 0, valor: 0 };
  const textoUso = (cantidad: number) => plural(cantidad, unidadUso[0], unidadUso[1]);

  const enUso = items.filter((i) => usoDe(i.id).cantidad > 0).length;
  const sinUso = items.length - enUso;
  const maxUso = Math.max(0, ...items.map((i) => usoDe(i.id).cantidad));
  const totalUsos = items.reduce((s, i) => s + usoDe(i.id).cantidad, 0);
  const valorTotal = conValor ? items.reduce((s, i) => s + (usoDe(i.id).valor ?? 0), 0) : 0;
  const lider = maxUso > 0 ? items.find((i) => usoDe(i.id).cantidad === maxUso) : undefined;

  const visibles = useMemo(() => {
    const termino = normalizarNombre(busqueda);
    return items
      .filter((i) => !termino || normalizarNombre(i.nombre).includes(termino))
      .filter((i) => {
        const cantidad = uso.get(i.id)?.cantidad ?? 0;
        return filtro === 'todos' || (filtro === 'en-uso' ? cantidad > 0 : cantidad === 0);
      })
      .sort((a, b) =>
        orden === 'nombre'
          ? a.nombre.localeCompare(b.nombre, 'es')
          : (uso.get(b.id)?.cantidad ?? 0) - (uso.get(a.id)?.cantidad ?? 0) || a.nombre.localeCompare(b.nombre, 'es'),
      );
  }, [items, uso, busqueda, filtro, orden]);

  const repetidoNuevo = nombreRepetido(items, nuevoNombre);
  const repetidoEdicion = editandoId ? nombreRepetido(items, nombreEditado, editandoId) : undefined;

  // Lo recién creado: se desplaza a la vista (con orden por uso queda al final) y el resaltado
  // se apaga solo.
  useEffect(() => {
    if (!resaltado) return;
    const fila = listaRef.current?.querySelector<HTMLElement>(`[data-nombre="${CSS.escape(resaltado)}"]`);
    fila?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const t = setTimeout(() => setResaltado(null), RESALTADO_MS);
    return () => clearTimeout(t);
  }, [resaltado, items]);

  const abrirCreacion = () => {
    setEditandoId(null);
    setCreando(true);
    // El campo aparece con animación: se enfoca en el siguiente frame, ya montado.
    requestAnimationFrame(() => nuevoRef.current?.focus());
  };

  const cerrarCreacion = () => {
    setCreando(false);
    setNuevoNombre('');
  };

  const crear = async () => {
    const nombre = nuevoNombre.trim().replace(/\s+/g, ' ');
    if (!nombre || repetidoNuevo || guardandoNuevo) return;
    setGuardandoNuevo(true);
    try {
      await onAdd(nombre);
      setNuevoNombre('');
      // Si el filtro o la búsqueda lo esconderían, se limpian para que se vea lo creado.
      setBusqueda('');
      setFiltro((f) => (f === 'en-uso' ? 'todos' : f));
      setResaltado(normalizarNombre(nombre));
      nuevoRef.current?.focus();
    } finally {
      setGuardandoNuevo(false);
    }
  };

  const guardarEdicion = async () => {
    const nombre = nombreEditado.trim().replace(/\s+/g, ' ');
    if (!editandoId || !nombre || repetidoEdicion || guardandoEdicion) return;
    const original = items.find((i) => i.id === editandoId);
    if (original?.nombre === nombre) {
      setEditandoId(null);
      return;
    }
    setGuardandoEdicion(true);
    try {
      await onUpdate(editandoId, nombre);
      setEditandoId(null);
      setResaltado(normalizarNombre(nombre));
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const teclasNuevo = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      crear();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      cerrarCreacion();
    }
  };

  const teclasEdicion = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      guardarEdicion();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setEditandoId(null);
    }
  };

  const usoEliminar = eliminar ? usoDe(eliminar.id).cantidad : 0;
  const hayFiltros = !!busqueda || filtro !== 'todos';

  return (
    <div className="flex flex-col gap-4">
      {cargando ? (
        <EsqueletoKpis cantidad={conValor ? 4 : 3} />
      ) : (
      <Aparecer>
        <KpiGrid>
          <KpiCard
            indice={0}
            icon={Icon}
            label={`Total de ${textos.plural}`}
            value={items.length}
            contexto={items.length === 0 ? `Aún no hay ${textos.plural}` : lider ? `Mayor uso: ${lider.nombre}` : 'Ninguno tiene uso todavía'}
          />
          <KpiCard
            indice={1}
            icon={Layers}
            label="En uso"
            value={enUso}
            progreso={items.length > 0 ? { porcentaje: pct(enUso, items.length), etiqueta: `${fmtPct(pct(enUso, items.length))} del catálogo` } : undefined}
            contexto={items.length > 0 ? undefined : 'Sin registros asociados'}
          />
          <KpiCard
            indice={2}
            icon={CircleSlash}
            label="Sin uso"
            value={sinUso}
            contexto={sinUso > 0 ? `Ningún ${unidadUso[0]} los usa todavía` : `Todos tienen ${unidadUso[1]} asociados`}
          />
          {conValor && (
            <KpiCard
              indice={3}
              icon={ArrowDownWideNarrow}
              label="Total facturado"
              value={valorTotal}
              formato={fmtCOP}
              contexto={totalUsos > 0 ? plural(totalUsos, unidadUso[0], unidadUso[1]) : 'Sin facturas asociadas'}
            />
          )}
        </KpiGrid>
      </Aparecer>
      )}

      {/* Barra de herramientas: filtros a la izquierda, acción principal a la derecha. */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:w-72 sm:flex-none">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={`Buscar ${textos.plural}…`}
            aria-label={`Buscar ${textos.plural}`}
            className="h-10 bg-card pl-9 pr-9"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground animate-in fade-in-0 zoom-in-95 duration-150"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <FiltroUso valor={filtro} onChange={setFiltro} />

        <Select value={orden} onValueChange={(v) => setOrden(v as Orden)}>
          <SelectTrigger className="h-10 w-auto min-w-[150px] gap-2 bg-card" aria-label="Ordenar">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="uso">Más usados primero</SelectItem>
            <SelectItem value="nombre">Nombre (A-Z)</SelectItem>
          </SelectContent>
        </Select>

        {!soloLectura && (
          <Button type="button" onClick={abrirCreacion} disabled={creando} className="ml-auto h-10 gap-2">
            <Plus className="h-4 w-4" />
            {textos.nuevo}
          </Button>
        )}
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-xs" aria-label={textos.plural}>
        {/* Fila de creación: se despliega sobre la lista. */}
        {!soloLectura && (
          <div
            className="grid transition-[grid-template-rows] duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
            style={{ gridTemplateRows: creando ? '1fr' : '0fr' }}
          >
            <div className="overflow-hidden">
              <div className="flex flex-col gap-1.5 border-b border-border bg-primary/3 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Input
                    ref={nuevoRef}
                    value={nuevoNombre}
                    onChange={(e) => setNuevoNombre(e.target.value)}
                    onKeyDown={teclasNuevo}
                    placeholder={textos.ejemplo}
                    aria-label={textos.nuevo}
                    aria-invalid={!!repetidoNuevo}
                    tabIndex={creando ? 0 : -1}
                    maxLength={80}
                    className="h-10 flex-1 bg-card focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0 aria-invalid:border-destructive"
                  />
                  <Button
                    type="button"
                    onClick={crear}
                    disabled={!nuevoNombre.trim() || !!repetidoNuevo || guardandoNuevo}
                    tabIndex={creando ? 0 : -1}
                    className="h-10 min-w-[96px] gap-2"
                  >
                    {guardandoNuevo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    Crear
                  </Button>
                  <Button type="button" variant="ghost" size="icon" onClick={cerrarCreacion} tabIndex={creando ? 0 : -1} className="h-10 w-10 shrink-0" aria-label="Cerrar">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <p className={cn('text-xs', repetidoNuevo ? 'text-destructive' : 'text-muted-foreground')} role={repetidoNuevo ? 'alert' : undefined}>
                  {repetidoNuevo
                    ? `Ya existe «${repetidoNuevo.nombre}».`
                    : 'Enter para crear y seguir agregando · Esc para cerrar'}
                </p>
              </div>
            </div>
          </div>
        )}

        {cargando ? (
          <EsqueletoLista filas={6} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Icon />}
            title={`Aún no hay ${textos.plural}`}
            description={soloLectura ? undefined : `Usa «${textos.nuevo}» para empezar.`}
            className="py-14"
          />
        ) : visibles.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center animate-in fade-in-0 duration-300">
            <Search className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              Ningún resultado{busqueda ? ` para «${busqueda}»` : ''}{filtro !== 'todos' ? (filtro === 'en-uso' ? ' en uso' : ' sin uso') : ''}.
            </p>
            {hayFiltros && (
              <Button type="button" variant="outline" size="sm" className="bg-card" onClick={() => { setBusqueda(''); setFiltro('todos'); }}>
                Limpiar filtros
              </Button>
            )}
          </div>
        ) : (
          <ul ref={listaRef} className="divide-y divide-border/70">
            {visibles.map((item, indice) => {
              const { cantidad, valor } = usoDe(item.id);
              const editando = editandoId === item.id;
              const esLider = cantidad > 0 && cantidad === maxUso;
              const ancho = maxUso > 0 ? Math.max((cantidad / maxUso) * 100, cantidad > 0 ? 4 : 0) : 0;
              const esResaltado = resaltado === normalizarNombre(item.nombre);
              return (
                <li
                  key={item.id}
                  data-nombre={normalizarNombre(item.nombre)}
                  className={cn(
                    'group relative flex flex-col gap-2 px-4 py-3 transition-colors duration-500 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards motion-reduce:animate-none sm:flex-row sm:items-center sm:gap-4',
                    esResaltado ? 'bg-primary/[0.07]' : 'hover:bg-muted/40',
                  )}
                  style={{ animationDelay: `${Math.min(indice, 12) * 25}ms`, animationDuration: '350ms' }}
                >
                  {/* Marca lateral del elemento recién creado o renombrado. */}
                  <span
                    aria-hidden="true"
                    className={cn('absolute inset-y-0 left-0 w-0.5 bg-primary transition-opacity duration-500', esResaltado ? 'opacity-100' : 'opacity-0')}
                  />

                  {editando ? (
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5 animate-in fade-in-0 duration-200">
                      <div className="flex items-center gap-2">
                        <Input
                          value={nombreEditado}
                          onChange={(e) => setNombreEditado(e.target.value)}
                          onKeyDown={teclasEdicion}
                          aria-label={`Nuevo nombre de ${item.nombre}`}
                          aria-invalid={!!repetidoEdicion}
                          autoFocus
                          maxLength={80}
                          disabled={guardandoEdicion}
                          className="h-9 flex-1 bg-card focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0 aria-invalid:border-destructive"
                        />
                        <Button
                          type="button"
                          size="icon"
                          onClick={guardarEdicion}
                          disabled={!nombreEditado.trim() || !!repetidoEdicion || guardandoEdicion}
                          className="h-9 w-9 shrink-0"
                          aria-label="Guardar nombre"
                          title="Guardar (Enter)"
                        >
                          {guardandoEdicion ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => setEditandoId(null)}
                          disabled={guardandoEdicion}
                          className="h-9 w-9 shrink-0"
                          aria-label="Cancelar"
                          title="Cancelar (Esc)"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      {repetidoEdicion ? (
                        <p role="alert" className="flex items-center gap-1.5 text-xs text-destructive">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Ya existe «{repetidoEdicion.nombre}».
                        </p>
                      ) : (
                        cantidad > 0 && avisoRenombrar && (
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {avisoRenombrar(textoUso(cantidad))}
                          </p>
                        )
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex min-w-0 flex-1 items-center">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground" title={item.nombre}>{item.nombre}</p>
                          <p className="text-xs text-muted-foreground">
                            {cantidad > 0 ? textoUso(cantidad) : `Sin ${unidadUso[1]}`}
                            {conValor && cantidad > 0 && <span className="tabular-nums"> · {fmtCOP(valor ?? 0)}</span>}
                          </p>
                        </div>
                      </div>

                      {/* Uso relativo al elemento más usado: solo el líder va en azul pleno. */}
                      <div className="flex items-center gap-3 sm:w-56" aria-hidden="true">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn('h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none', esLider ? 'bg-primary' : 'bg-primary/35')}
                            style={{ width: `${ancho}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{cantidad}</span>
                      </div>

                      {!soloLectura && (
                        <div className="absolute right-3 top-3 flex items-center gap-0.5 opacity-100 transition-opacity duration-200 sm:static sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            onClick={() => {
                              setCreando(false);
                              setEditandoId(item.id);
                              setNombreEditado(item.nombre);
                            }}
                            title="Renombrar"
                            aria-label={`Renombrar ${item.nombre}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setEliminar(item)}
                            title="Eliminar"
                            aria-label={`Eliminar ${item.nombre}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {visibles.length > 0 && (
          <footer className="border-t border-border bg-muted/20 px-4 py-2 text-xs text-muted-foreground">
            {visibles.length === items.length
              ? plural(items.length, textos.singular, textos.plural)
              : `${visibles.length} de ${plural(items.length, textos.singular, textos.plural)}`}
          </footer>
        )}
      </section>

      <ConfirmDialog
        open={!!eliminar}
        onOpenChange={(open) => { if (!open) setEliminar(null); }}
        title={`Eliminar ${textos.singular}`}
        description={
          eliminar
            ? usoEliminar > 0
              ? `«${eliminar.nombre}» tiene ${textoUso(usoEliminar)}. ${consecuenciaEliminar(textoUso(usoEliminar))}`
              : `¿Eliminar «${eliminar.nombre}»? No tiene ${unidadUso[1]} asociados.`
            : ''
        }
        confirmLabel="Eliminar"
        onConfirm={() => { if (eliminar) onDelete(eliminar.id); }}
      />
    </div>
  );
}

/** Filtro por uso en forma de control segmentado. El fondo del segmento activo se desliza entre opciones. */
function FiltroUso({ valor, onChange }: { valor: Filtro; onChange: (f: Filtro) => void }) {
  const opciones: { valor: Filtro; etiqueta: string }[] = [
    { valor: 'todos', etiqueta: 'Todos' },
    { valor: 'en-uso', etiqueta: 'En uso' },
    { valor: 'sin-uso', etiqueta: 'Sin uso' },
  ];
  const activo = opciones.findIndex((o) => o.valor === valor);
  return (
    <div role="radiogroup" aria-label="Filtrar por uso" className="relative grid h-10 grid-cols-3 rounded-lg border border-border bg-card p-1">
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-md bg-primary/10 transition-transform duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
        style={{ width: 'calc((100% - 0.5rem) / 3)', transform: `translateX(${activo * 100}%)` }}
      />
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          onClick={() => onChange(o.valor)}
          className={cn(
            'relative z-10 flex items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
            valor === o.valor ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}
