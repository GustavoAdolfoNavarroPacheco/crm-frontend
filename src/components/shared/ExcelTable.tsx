import { useState, useMemo, useEffect, useRef, useLayoutEffect, type CSSProperties } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table';
import {
  Popover, PopoverContent, PopoverTrigger
} from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Badge } from '@/components/ui/badge';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

import { ArrowUpDown, ArrowUp, ArrowDown, Filter, Pencil, Trash2, CheckCircle2, MoreVertical, Settings } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ColumnConfig } from '@/types';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS, clampNumber } from '@/lib/validation';
import { textoDeNodo } from '@/lib/textoDeNodo';
import { ESPACIADO_COMPACTO_VISTA, columnasVisibles } from '@/lib/preferenciasTabla';
import type { PreferenciasTablaControl } from '@/hooks/usePreferenciasTabla';

const PAGE_SIZE = 20;

export interface ExcelTableProps<T extends { id: string }> {
  data: T[];
  columns: ColumnConfig<T>[];
  onRowClick?: (row: T) => void;
  onEdit?: (row: T) => void;
  /** Se invoca solo después de que el usuario confirma en el ConfirmDialog integrado. */
  onDelete?: (row: T) => void;
  /** Descripción mostrada en el ConfirmDialog antes de eliminar. Si se omite, usa un mensaje genérico. */
  deleteConfirmDescription?: (row: T) => string;
  deleteConfirmTitle?: string;
  onCellEdit?: (rowId: string, key: string, value: unknown) => void;
  getRowIndicatorColor?: (row: T) => string;
  headerClassName?: string;
  /** Cuando `headerClassName` pone un fondo de color/oscuro (p. ej. el azul de marca), este
   * flag pone en blanco los elementos interactivos del encabezado que de otro modo quedan fijos
   * en tonos oscuros (`text-popover-foreground`): el ícono de filtro por columna y el badge de
   * "N seleccionados". Por defecto (sin `headerClassName`, o con uno claro como en Proyección)
   * no cambia nada. */
  headerInverted?: boolean;
  stickyColumnCount?: number;
  /** La vista que eligió la persona con el botón «Vista» (`usePreferenciasTabla` + `MenuVistaTabla`): qué columnas se muestran —la
   * primera, que identifica la fila, siempre— y la densidad de las filas. Con `vista`, manda sobre `compact`; el relleno de la densidad
   * compacta es `espaciadoCompacto` si la tabla lo declara, o el de la vista por defecto. Sin `vista`, la tabla se ve como la declara su
   * página. `columns` debe traer TODAS las columnas: es la tabla la que oculta las que la persona quitó. */
  vista?: PreferenciasTablaControl;
  compact?: boolean;
  /** Relleno de celdas y encabezados en modo `compact` (por defecto `py-1 px-1` y `h-8 px-1`).
   * Permite a una tabla densa dar más aire a sus textos sin cambiar las demás tablas compactas. */
  espaciadoCompacto?: { celda?: string; encabezado?: string };
  /** Filas que representan un resumen (p. ej. "TOTAL GENERAL"): se excluyen del conteo/paginación
   *  y se renderizan siempre visibles, fijas al fondo del área de scroll de la tabla. */
  isSummaryRow?: (row: T) => boolean;
  /** Por defecto (false), la tabla NO crea su propio contenedor de scroll: fluye con su alto
   * natural y deja que el encabezado (`sticky top-0`) se pegue al scroll real de la página (el
   * div de MainLayout), sin doble barra de scroll. Poner esto en `true` solo cuando la propia
   * página necesita un área acotada y auto-scrollable (hoy: Proyección, para fijar su fila de
   * TOTAL con `isSummaryRow` dentro de un dashboard de una sola pantalla) — en ese caso la tabla
   * vuelve a tener su propio `overflow-auto` interno, como antes. */
  boundedHeight?: boolean;
  /** Menú de acciones (tres puntos) sin texto: solo los íconos de Editar/Eliminar, en fila, con
   * el nombre de la acción como tooltip nativo al pasar el mouse (`title`). Por defecto (false)
   * mantiene el menú vertical con ícono + texto siempre visible. */
  iconOnlyActions?: boolean;
  /** Ítems adicionales del menú de acciones (tres puntos), entre Editar y Eliminar — para
   * acciones por-fila que no encajan en el molde binario editar/eliminar (p. ej. "Activar/
   * Desactivar" en Usuarios). Se renderizan como `DropdownMenuItem` propios: el emisor decide
   * ícono, texto y `onClick` (recuerda hacer `e.stopPropagation()` si la fila también es
   * clickeable). No aparece con `iconOnlyActions` salvo que el propio contenido lo maneje. */
  renderExtraActions?: (row: T) => React.ReactNode;
}

type SortDirection = 'asc' | 'desc' | null;

interface SortConfig {
  key: string;
  direction: SortDirection;
}

interface FilterConfig {
  [key: string]: string[];
}

/** El encabezado es fijo (sticky): al pasar el cursor, un fondo translúcido ("hover:bg-primary/90")
 * dejaba ver las filas que pasan por detrás al hacer scroll. Se reemplaza por un fondo opaco
 * (`bg-card`) con el mismo color al mismo porcentaje encima: se ve igual, pero no transparenta.
 * Las clases van escritas completas para que Tailwind las genere. */
const HOVER_ENCABEZADO_OPACO: Record<string, string> = {
  'hover:bg-primary/90': 'hover:bg-card hover:bg-[linear-gradient(hsl(var(--primary)/0.9),hsl(var(--primary)/0.9))]',
  'hover:bg-popover/90': 'hover:bg-card hover:bg-[linear-gradient(hsl(var(--popover)/0.9),hsl(var(--popover)/0.9))]',
};

function encabezadoOpaco(clases: string): string {
  return clases
    .split(/\s+/)
    .map((clase) => HOVER_ENCABEZADO_OPACO[clase] ?? clase)
    .join(' ');
}

// Funciones puras de lectura y formato de celdas: no dependen del estado del componente, por eso viven fuera de él
// (así su identidad no cambia en cada render y los useMemo que las usan no necesitan listarlas como dependencias).
const getCellValue = <T,>(row: T, key: string): unknown =>
  key.split('.').reduce<unknown>((valor, k) => (valor as Record<string, unknown> | null | undefined)?.[k], row);

const formatCellValue = <T,>(value: unknown, column: ColumnConfig<T>): string => {
  if (value === null || value === undefined) return '';
  if (column.format) return column.format(value);
  if (value instanceof Date) return value.toLocaleDateString('es-CO');
  if (typeof value === 'number') return value.toLocaleString('es-CO');
  return String(value);
};

const getDisplayValue = <T,>(row: T, column: ColumnConfig<T>): string => {
  const rawVal = getCellValue(row, String(column.key));

  if (column.render) {
    const rendered = column.render(rawVal, row);
    return textoDeNodo(rendered);
  }

  return formatCellValue(rawVal, column);
};

export function ExcelTable<T extends { id: string }>({
  data,
  columns: todasLasColumnas,
  vista,
  onRowClick,
  onEdit,
  onDelete,
  deleteConfirmDescription,
  deleteConfirmTitle = 'Eliminar',
  onCellEdit,
  getRowIndicatorColor,
  headerClassName,
  headerInverted = false,
  stickyColumnCount = 1,
  compact: compactoDeLaPagina = false,
  espaciadoCompacto: espaciadoCompactoDeLaPagina,
  isSummaryRow,
  boundedHeight = false,
  iconOnlyActions = false,
  renderExtraActions,
}: ExcelTableProps<T>) {
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: '', direction: null });
  const [deleteTarget, setDeleteTarget] = useState<T | null>(null);

  // La vista de la persona (botón «Vista»): columnas visibles y densidad. Sin ella, la tabla es la que declara su página.
  const ocultasPorVista = vista?.ocultas;
  const columns = useMemo(
    () => (ocultasPorVista ? columnasVisibles(todasLasColumnas, ocultasPorVista) : todasLasColumnas),
    [todasLasColumnas, ocultasPorVista],
  );
  const compact = vista ? vista.densidad === 'compacta' : compactoDeLaPagina;
  const espaciadoCompacto = vista
    ? (compact ? (espaciadoCompactoDeLaPagina ?? ESPACIADO_COMPACTO_VISTA) : undefined)
    : espaciadoCompactoDeLaPagina;

  // Si la columna por la que se ordenaba deja de verse (la ocultó la persona), el orden se quita: sin su flecha en el encabezado nadie
  // sabría por qué las filas están en ese orden.
  useEffect(() => {
    if (sortConfig.key && !columns.some((c) => String(c.key) === sortConfig.key)) setSortConfig({ key: '', direction: null });
  }, [columns, sortConfig.key]);

  // Las filas de resumen (p. ej. "TOTAL GENERAL") no participan del filtrado/orden/paginación
  // de la tabla: siempre se muestran, fijas al final del área visible.
  const { bodyData, summaryData } = useMemo(() => {
    if (!isSummaryRow) return { bodyData: data, summaryData: [] as T[] };
    const body: T[] = [];
    const summary: T[] = [];
    data.forEach(row => (isSummaryRow(row) ? summary : body).push(row));
    return { bodyData: body, summaryData: summary };
  }, [data, isSummaryRow]);

  const getPixelWidth = (width: string | number | undefined) => {
    if (!width) return 0;
    if (typeof width === 'number') return width;
    if (width.endsWith('px')) return parseInt(width, 10);
    return 0;
  };

  // Offsets declarados (usados como valor inicial, antes de poder medir el DOM real).
  const fallbackStickyOffsets = useMemo(() => {
    let currentOffset = 0;
    return columns.map(col => {
      const offset = currentOffset;
      if (col.width) {
        currentOffset += getPixelWidth(col.width);
      }
      return offset;
    });
  }, [columns]);

  // Offsets reales de las columnas fijas (sticky), medidos en el DOM: el ancho declarado
  // (column.width) es solo una sugerencia para <table> (table-layout: auto), así que si el
  // contenido de una columna es más ancho que su valor declarado, el offset de la siguiente
  // columna fija queda desalineado y su contenido se solapa durante el scroll horizontal.
  const headerCellRefs = useRef<Array<HTMLTableCellElement | null>>([]);
  const [measuredStickyOffsets, setMeasuredStickyOffsets] = useState<number[] | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      let currentOffset = 0;
      const next = columns.map((col, index) => {
        const offset = currentOffset;
        if (index < stickyColumnCount) {
          const el = headerCellRefs.current[index];
          currentOffset += el ? el.getBoundingClientRect().width : getPixelWidth(col.width);
        }
        return offset;
      });
      // Evita renders redundantes cuando los props padre cambian de referencia (p. ej. un
      // callback de edición no memoizado) pero los anchos reales no cambiaron.
      setMeasuredStickyOffsets(prev =>
        prev && prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [columns, stickyColumnCount, bodyData, summaryData]);

  const stickyOffsets = measuredStickyOffsets && measuredStickyOffsets.length === columns.length
    ? measuredStickyOffsets
    : fallbackStickyOffsets;

  // Sin boundedHeight el scroll horizontal es el de la PÁGINA (MainLayout): las columnas fijas
  // se anclan al margen del contenido (--main-content-left + 1px del borde del contenedor), la
  // misma línea en la que quedan fijas la barra de acciones y la paginación, en vez de pegarse
  // al borde del área de scroll (16px más a la izquierda). Con boundedHeight la tabla tiene su
  // propio scroll y se anclan a su borde, como siempre.
  const contentLeft = "var(--main-content-left,0px)";
  const stickyLeft = (offset: number) =>
    boundedHeight ? `${offset}px` : `calc(${contentLeft} + 1px + ${offset}px)`;
  // Franja a la izquierda de la primera columna fija (::before): borde de la tabla (1px) +
  // fondo de la página hasta el borde del área de scroll. Tapa lo que pasa por su izquierda al
  // desplazarse en horizontal; en reposo coincide exactamente con el borde del contenedor y el
  // padding de la página, así que no cambia nada. Pseudo-elemento y no box-shadow: Chrome no
  // pinta box-shadow en celdas de tablas con border-collapse.
  const firstColEdgeClass = boundedHeight
    ? undefined
    : "before:pointer-events-none before:absolute before:-bottom-px before:-top-px before:right-full before:w-[calc(var(--main-content-left,0px)+1px)] before:border-r before:border-border before:bg-surface-accent before:content-['']";
  // Relleno de las esquinas superiores redondeadas del encabezado (::after, 5px = radio
  // interior del contenedor): fondo de la página fuera de la curva + anillo de 1px con el color
  // del borde, concéntrico con el borde redondeado del contenedor. En reposo reproduce ese
  // mismo borde; con el encabezado fijo (scroll vertical u horizontal) evita que se vea la tabla
  // pasando por detrás del hueco de la esquina.
  const cornerFill = (at: string) =>
    `radial-gradient(circle at ${at}, transparent 5px, hsl(var(--border)) 5px, hsl(var(--border)) 6px, hsl(var(--surface-accent)) 6px)`;
  const cornerClass = "after:pointer-events-none after:absolute after:top-0 after:h-[5px] after:w-[5px] after:content-['']";
  const firstHeaderCornerClass = boundedHeight ? undefined : cn(cornerClass, "after:left-0 after:[background:var(--table-corner-tl)]");
  const lastHeaderCornerClass = boundedHeight ? undefined : cn(cornerClass, "after:right-0 after:[background:var(--table-corner-tr)]");
  const cornerVars = boundedHeight
    ? undefined
    : ({ "--table-corner-tl": cornerFill("100% 100%"), "--table-corner-tr": cornerFill("0% 100%") } as CSSProperties);

  const [filters, setFilters] = useState<FilterConfig>({});
  const [editingCell, setEditingCell] = useState<{ rowId: string; key: string } | null>(null);
  const [editValue, setEditValue] = useState<string>('');

  const handleSort = (key: string) => {
    setSortConfig(prev => {
      if (prev.key !== key) return { key, direction: 'asc' };
      if (prev.direction === 'asc') return { key, direction: 'desc' };
      if (prev.direction === 'desc') return { key: '', direction: null };
      return { key, direction: 'asc' };
    });
  };

  const columnUniqueValues = useMemo(() => {
    const values: Record<string, Set<string>> = {};
    columns.forEach(col => {
      const colKey = String(col.key);
      values[colKey] = new Set();
      bodyData.forEach(row => {
        const displayVal = getDisplayValue(row, col);
        if (displayVal !== '') {
          values[colKey].add(displayVal);
        }
      });
    });
    return values;
  }, [bodyData, columns]);

  const toggleFilter = (key: string, value: string) => {
    setFilters(prev => {
      const currentFilters = prev[key] || [];
      const isSelected = currentFilters.includes(value);
      let newFilters;
      if (isSelected) {
        newFilters = currentFilters.filter(v => v !== value);
      } else {
        newFilters = [...currentFilters, value];
      }

      if (newFilters.length === 0) {
        const { [key]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [key]: newFilters };
    });
  };

  const clearFilter = (key: string) => {
    setFilters(prev => {
      const { [key]: _, ...rest } = prev;
      return rest;
    });
  };

  const selectAllFilter = (key: string) => {
    const allValues = Array.from(columnUniqueValues[key] || []);
    setFilters(prev => ({
      ...prev,
      [key]: allValues
    }));
  }

  const filteredAndSortedData = useMemo(() => {
    let result = [...bodyData];

    Object.entries(filters).forEach(([key, selectedValues]) => {
      if (selectedValues && selectedValues.length > 0) {
        result = result.filter(row => {
          const column = columns.find(c => String(c.key) === key);
          if (!column) return true;
          const cellDisplayValue = getDisplayValue(row, column);
          return selectedValues.includes(cellDisplayValue);
        });
      }
    });

    if (sortConfig.key && sortConfig.direction) {
      result.sort((a, b) => {
        const aValue = getCellValue(a, sortConfig.key);
        const bValue = getCellValue(b, sortConfig.key);

        if (aValue === null || aValue === undefined) return 1;
        if (bValue === null || bValue === undefined) return -1;

        let comparison = 0;
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          comparison = aValue.localeCompare(bValue);
        } else if (aValue instanceof Date && bValue instanceof Date) {
          comparison = aValue.getTime() - bValue.getTime();
        } else {
          comparison = aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
        }

        return sortConfig.direction === 'desc' ? -comparison : comparison;
      });
    }

    return result;
  }, [bodyData, filters, sortConfig, columns]);

  const [page, setPage] = useState(1);

  // Cada vez que cambia un filtro, el orden, o el tamaño del set filtrado
  // (nueva búsqueda desde la página padre), volvemos a la página 1 para
  // evitar quedar "varado" en una página que ya no existe.
  useEffect(() => {
    setPage(1);
  }, [filters, sortConfig, filteredAndSortedData.length]);

  const totalItems = filteredAndSortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = totalItems === 0 ? 0 : (currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, totalItems);
  const paginatedData = useMemo(
    () => filteredAndSortedData.slice(startIndex, endIndex),
    [filteredAndSortedData, startIndex, endIndex],
  );

  const startEditing = (rowId: string, key: string, value: unknown) => {
    setEditingCell({ rowId, key });
    setEditValue(value instanceof Date ? value.toISOString().split('T')[0] : String(value ?? ''));
  };

  const saveEdit = () => {
    if (editingCell && onCellEdit) {
      const column = columns.find(c => c.key === editingCell.key);
      let finalValue: unknown = editValue;

      if (column?.type === 'percentage') {
        // El input nativo solo bloquea las flechitas; sin este clamp se podía guardar
        // cualquier número tecleado directamente (ej. 9999), rompiendo columnas como
        // "% Cierre" que asumen un rango 0-100.
        finalValue = clampNumber(parseFloat(editValue) || 0, 0, 100);
      } else if (column?.type === 'number') {
        finalValue = parseFloat(editValue) || 0;
      } else if (column?.type === 'date') {
        finalValue = new Date(editValue);
      }

      onCellEdit(editingCell.rowId, editingCell.key, finalValue);
    }
    setEditingCell(null);
    setEditValue('');
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setEditValue('');
  };

  const isFiltered = (key: string) => {
    return filters[key] && filters[key].length > 0;
  };

  const renderSortIcon = (key: string) => {
    if (sortConfig.key !== key) {
      return <ArrowUpDown className="h-4 w-4 opacity-50" />;
    }
    return sortConfig.direction === 'asc'
      ? <ArrowUp className="h-4 w-4" />
      : <ArrowDown className="h-4 w-4" />;
  };

  const renderDataRow = (row: T, isSummary: boolean) => (
    <TableRow
      key={row.id}
      className={cn(
        "hover:bg-module/5 transition-colors border-b border-border/50 group relative",
        onRowClick && !isSummary && "cursor-pointer",
        isSummary && "hover:bg-transparent"
      )}
      onClick={() => !isSummary && onRowClick?.(row)}
    >
      {columns.map((column, colIndex) => {
        const cellValue = getCellValue(row, String(column.key));
        const isEditing = editingCell?.rowId === row.id && editingCell?.key === column.key;

        const isSticky = colIndex < stickyColumnCount;
        const zIndex = isSummary ? (isSticky ? 6 : 4) : (isSticky ? 1 : undefined);
        const stickyStyle: CSSProperties = {
          ...(isSticky ? { left: stickyLeft(stickyOffsets[colIndex]) } : {}),
          ...(zIndex !== undefined ? { zIndex } : {}),
        };

        const cellShadow = isSummary && isSticky
          ? "shadow-[2px_-2px_5px_-2px_rgba(0,0,0,0.15)]"
          : isSummary
          ? "shadow-[0_-2px_5px_-2px_rgba(0,0,0,0.15)]"
          : isSticky
          ? "shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]"
          : undefined;

        return (
          <TableCell
            key={`${row.id}-${String(column.key)}`}
            style={stickyStyle}
            className={cn(
              "border-r border-border last:border-r-0",
              colIndex === 0 && getRowIndicatorColor && "pl-4 relative",
              (isSticky || isSummary) && "sticky bg-card",
              // La columna fija necesita fondo opaco (las demás celdas pasan por debajo al desplazar en horizontal),
              // así que no hereda el rayado ni el hover de la fila: se les superpone el mismo velo sobre el opaco.
              isSticky && !isSummary && "group-even:bg-[linear-gradient(hsl(var(--muted)/0.3),hsl(var(--muted)/0.3))] group-hover:bg-[linear-gradient(hsl(var(--module)/0.05),hsl(var(--module)/0.05))]",
              isSticky && colIndex === 0 && firstColEdgeClass,
              isSummary && "bottom-0",
              cellShadow,
              column.className,
              compact ? (espaciadoCompacto?.celda ?? "py-1 px-1") : "p-4",
              isEditing && !isSticky && "relative"
            )}
            onClick={(e) => {
              if (column.editable && onCellEdit) {
                e.stopPropagation();
                startEditing(row.id, String(column.key), cellValue);
              }
            }}
          >
            {colIndex === 0 && getRowIndicatorColor && (
              <div
                className={cn(
                  "absolute left-0 top-0 bottom-0 w-1 transition-all group-hover:w-1.5",
                  getRowIndicatorColor(row) || "bg-transparent"
                )}
              />
            )}
            {isEditing ? (
              <div
                className="absolute z-30 top-1/2 left-0 -translate-y-1/2 flex flex-col gap-1.5 min-w-[210px] bg-card border border-border rounded-md shadow-lg p-1.5"
                onClick={e => e.stopPropagation()}
              >
                <div className="flex items-center gap-1">
                  {column.type === 'number' ? (
                    <CurrencyInput
                      value={parseFloat(editValue) || 0}
                      onChange={(val) => setEditValue(String(val))}
                      className="h-7 text-sm"
                      autoFocus
                    />
                  ) : column.type === 'percentage' ? (
                    <Input
                      type="number"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit();
                        if (e.key === 'Escape') cancelEdit();
                      }}
                      className="h-7 text-sm"
                      autoFocus
                      min={0}
                      max={100}
                      placeholder="%"
                    />
                  ) : (
                    <Input
                      type={column.type === 'date' ? 'date' : 'text'}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit();
                        if (e.key === 'Escape') cancelEdit();
                      }}
                      // Sin tope, la edición inline de texto (ej. "Nombre" en Proyectos) no
                      // tenía ningún límite de longitud, a diferencia del mismo campo en su
                      // diálogo de creación/edición. `maxLength` en ColumnConfig permite que
                      // cada tabla ajuste el límite según el campo real; nombreLargo (150) es
                      // el techo genérico razonable cuando no se especifica.
                      maxLength={column.type === 'date' ? undefined : (column.maxLength ?? TEXT_LIMITS.nombreLargo)}
                      className="h-7 text-sm"
                      autoFocus
                    />
                  )}
                  <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={saveEdit} title="Guardar" aria-label="Guardar">
                    ✓
                  </Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={cancelEdit} title="Cancelar" aria-label="Cancelar">
                    ✕
                  </Button>
                </div>
                {column.editExtra && (
                  <div className="flex items-center gap-1.5 pt-1 border-t border-border/60">
                    {column.editExtra(row)}
                  </div>
                )}
              </div>
            ) : column.render ? (
              column.render(cellValue, row)
            ) : (
              <span
                className={cn(
                  "block truncate max-w-[320px]",
                  column.editable && "cursor-text hover:bg-muted/50 px-1 -mx-1 rounded"
                )}
                title={formatCellValue(cellValue, column)}
              >
                {formatCellValue(cellValue, column)}
              </span>
            )}
          </TableCell>
        );
      })}
      {(onEdit || onDelete || renderExtraActions) && (
        <TableCell
          className={cn(
            "text-center w-12",
            compact ? "py-1 px-1" : "p-2",
            isSummary && "sticky bottom-0 bg-card shadow-[0_-2px_5px_-2px_rgba(0,0,0,0.15)]"
          )}
          onClick={e => e.stopPropagation()}
        >
          {!isSummary && (
            <div className="flex items-center justify-center">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
                    title="Acciones"
                    aria-label="Acciones"
                    onClick={e => e.stopPropagation()}
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className={iconOnlyActions ? "flex w-auto min-w-0 items-center gap-1 p-1" : "w-36"}
                >
                  {onEdit && (
                    <DropdownMenuItem
                      className={iconOnlyActions ? "cursor-pointer justify-center p-2" : "cursor-pointer gap-2"}
                      title={iconOnlyActions ? "Editar" : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(row);
                      }}
                    >
                      <Pencil className="h-4 w-4 text-primary" />
                      {!iconOnlyActions && <span>Editar</span>}
                    </DropdownMenuItem>
                  )}
                  {renderExtraActions?.(row)}
                  {onDelete && (
                    <DropdownMenuItem
                      className={cn(
                        iconOnlyActions ? "cursor-pointer justify-center p-2" : "cursor-pointer gap-2",
                        "text-destructive focus:text-destructive focus:bg-destructive/10",
                      )}
                      title={iconOnlyActions ? "Eliminar" : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(row);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      {!iconOnlyActions && <span>Eliminar</span>}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </TableCell>
      )}
    </TableRow>
  );

  // Encabezado fijo: con boundedHeight se pega al tope de su propio contenedor de scroll; si no,
  // al scroll de la página, justo DEBAJO de la barra de filtros/acciones (StickyToolbar publica
  // su alto en --table-sticky-top; sin barra fija vale 0). Esquinas superiores redondeadas en
  // la primera/última celda (radio interior = rounded-md del contenedor menos su borde de 1px):
  // el contenedor no puede recortarlas con overflow-hidden porque eso anularía el sticky.
  const headerStickyTop = boundedHeight ? "top-0" : "top-(--table-sticky-top,0px)";
  const headerCorners = "first:rounded-tl-[calc(var(--radius)-3px)] last:rounded-tr-[calc(var(--radius)-3px)]";

  return (
    <div
      className={cn(
        "rounded-md border border-border bg-card shadow-xs relative",
        boundedHeight ? "flex h-full flex-col overflow-hidden" : "flex flex-col",
      )}
    >
    <div className={boundedHeight ? "flex-1 overflow-auto min-h-0" : undefined}>
      <table className={cn("w-full caption-bottom", compact ? "text-xs" : "text-sm")}>
        <TableHeader className={cn("sticky z-5", headerStickyTop)} style={cornerVars}>
          {/* Sin fondo en thead/tr (ni en hover): Chrome los pinta bajo cada celda con esquinas
              cuadradas, que asomarían detrás de las celdas redondeadas. El fondo va en cada th. */}
          <TableRow className="border-b-0 bg-transparent hover:bg-transparent">
            {columns.map((column, index) => {
              const isSticky = index < stickyColumnCount;
              const isLastHeader = index === columns.length - 1 && !(onEdit || onDelete || renderExtraActions);
              const stickyStyle: CSSProperties = isSticky ? { left: stickyLeft(stickyOffsets[index]), zIndex: 10 } : {};
              const colKey = String(column.key);
              const uniqueValues = Array.from(columnUniqueValues[colKey] || []).sort();
              const selectedValues = filters[colKey] || [];

              return (
                <TableHead
                  key={colKey}
                  ref={(el) => { headerCellRefs.current[index] = el; }}
                  style={{
                    width: column.width,
                    ...stickyStyle
                  }}
                  className={cn(
                    column.className,
                    "border-r border-border last:border-r-0 font-bold sticky",
                    headerStickyTop,
                    headerCorners,
                    compact ? (espaciadoCompacto?.encabezado ?? "h-8 px-1") : "h-14 p-4",
                    index === 0 && isSticky && firstColEdgeClass,
                    index === 0 && firstHeaderCornerClass,
                    isLastHeader && lastHeaderCornerClass,
                    encabezadoOpaco(headerClassName || "bg-popover hover:bg-popover/90 text-popover-foreground"),
                    isSticky && "shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] outline-solid outline-1 outline-border/50"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 group">
                    <button
                      className={cn(
                        "flex flex-1 items-center gap-1 font-semibold transition-colors text-left",
                        headerInverted ? "hover:text-primary-foreground/80" : "hover:text-primary",
                      )}
                      onClick={() => handleSort(colKey)}
                    >
                      {column.header}
                      {renderSortIcon(colKey)}
                    </button>

                    <FilterPopover
                      column={column}
                      uniqueValues={uniqueValues}
                      selectedValues={selectedValues}
                      onSelectAll={() => selectAllFilter(colKey)}
                      onClear={() => clearFilter(colKey)}
                      onToggle={(val) => toggleFilter(colKey, val)}
                      headerInverted={headerInverted}
                    />
                  </div>
                  {isFiltered(colKey) && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "px-1 py-0 text-xs h-4 border-none",
                          headerInverted ? "bg-primary-foreground/15 text-primary-foreground" : "bg-popover-foreground/10 text-popover-foreground",
                        )}
                      >
                        {filters[colKey].length} seleccionados
                      </Badge>
                    </div>
                  )}

                </TableHead>
              );
            })}

            {(onEdit || onDelete || renderExtraActions) && (
              <TableHead
                className={cn(
                  "w-12 text-center font-semibold sticky",
                  headerStickyTop,
                  headerCorners,
                  lastHeaderCornerClass,
                  compact ? "h-8 px-1" : "h-14 p-2",
                  headerClassName || "bg-popover hover:bg-popover/90 text-popover-foreground"
                )}
                title="Acciones"
              >
                <div className="flex items-center justify-center" aria-label="Acciones">
                  <Settings className="h-4 w-4 opacity-70" />
                </div>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {paginatedData.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length + (onEdit || onDelete || renderExtraActions ? 1 : 0)}
                className="text-center text-muted-foreground py-8"
              >
                No hay datos disponibles
              </TableCell>
            </TableRow>
          ) : (
            paginatedData.map(row => renderDataRow(row, false))
          )}
          {summaryData.map(row => renderDataRow(row, true))}
        </TableBody>
      </table>
    </div>
      {/* Sin boundedHeight, la página entera hace scroll horizontal cuando la tabla es más ancha
          que la vista: la paginación queda fija a la izquierda y del ancho visible (menos el
          borde de 1px del contenedor) para que sus botones sigan siempre a la mano. `min()`
          evita que se salga cuando la tabla vive en una columna más angosta que la página. */}
      <div
        className={cn(
          !boundedHeight &&
            "sticky left-[calc(var(--main-content-left,0px)+1px)] w-[min(100%,calc(var(--main-content-width,100%)-2px))]",
          !boundedHeight &&
            "rounded-bl-[calc(var(--radius)-3px)] [box-shadow:-1px_0_0_0_hsl(var(--border)),calc(-1px-var(--main-content-left,0px))_0_0_0_hsl(var(--surface-accent))]",
        )}
      >
        <PaginationBar
          page={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          startIndex={startIndex}
          endIndex={endIndex}
          onPageChange={setPage}
          compact={compact}
        />
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title={deleteConfirmTitle}
        description={
          deleteTarget
            ? (deleteConfirmDescription?.(deleteTarget) ?? '¿Está seguro de eliminar este elemento? Esta acción no se puede deshacer.')
            : ''
        }
        confirmLabel="Eliminar"
        onConfirm={() => {
          if (deleteTarget) onDelete?.(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}


interface FilterPopoverProps<T> {
  column: ColumnConfig<T>;
  uniqueValues: string[];
  selectedValues: string[];
  onSelectAll: () => void;
  onClear: () => void;
  onToggle: (value: string) => void;
  headerInverted?: boolean;
}

function FilterPopover<T>({
  column,
  uniqueValues,
  selectedValues,
  onSelectAll,
  onClear,
  onToggle,
  headerInverted = false,
}: FilterPopoverProps<T>) {
  const isFiltered = selectedValues.length > 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "h-8 p-0 shrink-0 overflow-hidden transition-all duration-150",
            "w-0 opacity-0 group-hover:w-8 group-hover:opacity-100 focus-visible:w-8 focus-visible:opacity-100 data-[state=open]:w-8 data-[state=open]:opacity-100",
            isFiltered && "w-8 opacity-100",
            headerInverted
              ? "data-[state=open]:bg-primary-foreground/15 text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/15"
              : "data-[state=open]:bg-popover-foreground/10 text-popover-foreground/70 hover:text-popover-foreground hover:bg-popover-foreground/10",
            isFiltered && (headerInverted
              ? "text-primary-foreground bg-primary-foreground/20 hover:bg-primary-foreground/30"
              : "text-popover-foreground bg-popover-foreground/15 hover:bg-popover-foreground/25")
          )}
        >
          <Filter className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0" align="start">
        <Command>
          <CommandInput
            placeholder={`Buscar ${typeof column.header === "string" ? column.header : column.headerLabel || "..."}...`}
          />
          <CommandList>
            <CommandEmpty>No se encontraron resultados.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                onSelect={onSelectAll}
                className="justify-center text-center font-medium text-primary cursor-pointer"
              >
                Seleccionar Todo
              </CommandItem>
              <CommandItem
                onSelect={onClear}
                className="justify-center text-center text-muted-foreground cursor-pointer"
              >
                Limpiar Filtros
              </CommandItem>
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup className="max-h-[200px] overflow-auto">
              {uniqueValues.map((value) => {
                const isSelected = selectedValues.includes(value);
                return (
                  <CommandItem key={value} value={value} onSelect={() => onToggle(value)}>
                    <div
                      className={cn(
                        "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                        isSelected ? "bg-primary text-primary-foreground" : "opacity-50 [&_svg]:invisible",
                      )}
                    >
                      <CheckCircle2 className={cn("h-4 w-4")} />
                    </div>
                    <span className="truncate">{value}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
