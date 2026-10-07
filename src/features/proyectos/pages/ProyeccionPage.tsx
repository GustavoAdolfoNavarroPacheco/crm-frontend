import { useMemo, useRef } from 'react';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import {
    Download,
    Layers,
    Package,
    Plus,
    ChevronRight,
    ChevronDown,
    ChevronLeft,
    Settings2,
    LayoutGrid,
    Sparkles,
    RotateCcw,
} from 'lucide-react';
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { ProbabilityLegend } from '@/features/proyectos/components/ProbabilityLegend';
import { PROBABILITIES } from '@/features/proyectos/data/probabilidadesData';
import { ProbabilitySelect } from '@/features/proyectos/components/ProbabilitySelect';
import { useProyeccion, ProyeccionRow, ProductoRow } from '@/features/proyectos/hooks/useProyeccion';
import { NuevoProductoProyeccionDialog } from '@/features/proyectos/components/NuevoProductoProyeccionDialog';

const meses = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const availableYears = ['2025', '2026', '2027', '2028', '2029', '2030'];

// Selector de probabilidad, visible dentro del popover de edición de celda (no solo al hacer
// hover), con los mismos 5 colores que la leyenda para que sea reconocible de inmediato.
function ProbabilityEditPicker({
    probabilidad,
    isFacturado,
    onChange,
}: {
    probabilidad: number | undefined;
    isFacturado: boolean;
    onChange: (value: number) => void;
}) {
    if (isFacturado) {
        return <span className="text-[10px] text-primary font-semibold">Facturado (100% automático)</span>;
    }
    return (
        <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground font-medium shrink-0">Probabilidad:</span>
            <div className="flex items-center gap-1">
                {PROBABILITIES.map(p => (
                    <button
                        key={p.value}
                        type="button"
                        title={p.label}
                        onClick={() => onChange(p.value)}
                        className={cn(
                            "w-4 h-4 rounded-full shrink-0 transition-transform hover:scale-110",
                            p.color,
                            probabilidad === p.value && "ring-2 ring-offset-1 ring-foreground"
                        )}
                    />
                ))}
            </div>
        </div>
    );
}

const formatoCOP = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
// En las celdas de mes el valor va sin "$" (la tabla indica "Valores en COP"): ahorra ancho en
// las 12 columnas para que la matriz quepa sin scroll horizontal.
const formatoNumero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/** Tinte suave por probabilidad (el color pleno de la leyenda saturaba la tabla). */
const TINTE_PROBABILIDAD: Record<number, string> = {
    100: 'bg-green-500/15',
    80: 'bg-lime-500/15',
    50: 'bg-yellow-400/20',
    20: 'bg-orange-500/15',
    0: 'bg-red-500/10',
};

/** Relleno de celdas de esta tabla (ver `espaciadoCompacto` de ExcelTable): más aire que el
 * compacto por defecto para que los textos no queden pegados a los bordes. */
const ESPACIADO_CELDAS = { celda: 'px-3 py-2', encabezado: 'h-10 px-2' };

/**
 * Celda de un mes: una sola línea con el punto de probabilidad (que abre su selector) a la
 * izquierda y el valor a la derecha, con un tinte suave según la probabilidad. Un mes en cero se
 * muestra como "—" para que resalte lo que sí tiene valor. El tinte ocupa toda la celda (los
 * márgenes negativos compensan el relleno de ESPACIADO_CELDAS).
 */
function CeldaMes({
    valor,
    probabilidad,
    facturado = false,
    esTotal = false,
    esOverride = false,
    onProbabilidad,
}: {
    valor: number;
    probabilidad: number | undefined;
    facturado?: boolean;
    esTotal?: boolean;
    esOverride?: boolean;
    onProbabilidad?: (valor: number) => void;
}) {
    const tinte = esTotal ? '' : facturado ? 'bg-primary/10' : probabilidad !== undefined ? TINTE_PROBABILIDAD[probabilidad] ?? '' : '';
    const conMarca = facturado || probabilidad !== undefined;
    return (
        <div className={cn('group/celda -mx-3 -my-2 flex min-h-[40px] items-center justify-between gap-0.5 px-2 py-2 transition-colors', tinte)}>
            {!esTotal && onProbabilidad ? (
                <span
                    className={cn('shrink-0 transition-opacity', !conMarca && 'opacity-0 group-hover/celda:opacity-100')}
                    onClick={(e) => e.stopPropagation()}
                    title={facturado ? 'Facturado (100 % automático)' : 'Probabilidad'}
                >
                    <ProbabilitySelect value={probabilidad} onChange={onProbabilidad} isFacturado={facturado} />
                </span>
            ) : (
                <span className="w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span
                className={cn(
                    'min-w-0 truncate text-right text-xs tabular-nums',
                    valor === 0
                        ? 'text-muted-foreground/40'
                        : facturado
                            ? 'font-semibold text-primary'
                            : esTotal
                                ? 'font-semibold text-foreground'
                                : 'font-medium text-foreground',
                    esTotal && esOverride && valor !== 0 && 'text-primary underline decoration-dotted underline-offset-4',
                )}
                title={valor === 0 ? undefined : formatoCOP.format(valor)}
            >
                {valor === 0 ? '—' : formatoNumero.format(valor)}
            </span>
        </div>
    );
}

export default function ProyeccionPage() {
    const {
        selectedYear, setSelectedYear,
        selectedColorFilter, setSelectedColorFilter,
        viewMode, setViewMode,
        expandedMonth,
        isCreateOpen, setIsCreateOpen,
        newProduct, setNewProduct,
        hiddenColumns,
        toggleMonth,
        toggleColumnVisibility,
        tableData,
        productTableData,
        handleProjectCellEdit,
        handleProductCellEdit,
        handleSaveProduct,
        handleExportExcel,
        setHiddenColumns
    } = useProyeccion();

    // Mismo patrón de switch con indicador deslizante que "Tablero/Lista" en Tareas (Tech Leap):
    // un fondo animado que se desliza al ítem activo en vez del estilo estático de ToggleGroup.
    const viewModeSwitchRef = useRef<HTMLDivElement>(null);
    const viewModeIndicator = useHorizontalSlidingIndicator(viewModeSwitchRef, viewMode);

    const columns: ColumnConfig<ProyeccionRow>[] = useMemo(() => {
        const mesesVisibles = meses.filter(m => !hiddenColumns.includes(m));
        const all = [
            {
                key: 'empresa',
                header: 'Empresa',
                width: '220px',
                sticky: true,
                // Nombres largos pasan a 2 líneas en vez de ensanchar la columna (sin scroll horizontal).
                render: (value: unknown, row: ProyeccionRow) => (
                    row.isTotal ? (
                        <span className="text-xs font-semibold uppercase tracking-wide text-primary">Total general</span>
                    ) : (
                        <span className="line-clamp-2 block min-w-[170px] wrap-break-word text-[13px] font-medium leading-snug text-foreground" title={String(value)}>
                            {value == null ? '' : String(value)}
                        </span>
                    )
                )
            },
            {
                key: 'proyecto',
                header: 'Proyecto',
                width: '180px',
                sticky: true,
                render: (value: unknown) => (
                    <span className="line-clamp-2 block min-w-[140px] wrap-break-word text-[13px] leading-snug text-muted-foreground" title={String(value ?? '')}>{String(value ?? "")}</span>
                )
            },
            ...meses.map((mes): ColumnConfig<ProyeccionRow> => ({
                key: mes,
                header: mes.substring(0, 3),
                width: '104px',
                editable: true,
                type: 'number' as const,
                editExtra: (row: ProyeccionRow) => (
                    <ProbabilityEditPicker
                        probabilidad={row[mes + '_probabilidad'] as number | undefined}
                        isFacturado={(row[mes + '_facturado'] as number) > 0}
                        onChange={(val) => handleProjectCellEdit(row.id as string, `PROB_${mes}`, val)}
                    />
                ),
                render: (value: unknown, row: ProyeccionRow) => (
                    <CeldaMes
                        valor={Number(value) || 0}
                        probabilidad={row[mes + '_probabilidad'] as number | undefined}
                        facturado={(row[mes + '_facturado'] as number) > 0}
                        esTotal={!!row.isTotal}
                        esOverride={!!row[mes + '_is_override']}
                        onProbabilidad={row.isTotal ? undefined : (val) => handleProjectCellEdit(row.id as string, `PROB_${mes}`, val)}
                    />
                )
            })),
            {
                key: 'total',
                // Suma solo los meses visibles: al ocultar un mes en "Columnas", el total baja (y
                // sube al volver a mostrarlo). El encabezado dice cuántos meses suma si no son 12.
                header: mesesVisibles.length === meses.length
                    ? 'Total'
                    : (
                        <span title={`Suma de ${mesesVisibles.length} de 12 meses`}>
                            Total <span className="font-normal opacity-80">· {mesesVisibles.length} {mesesVisibles.length === 1 ? 'mes' : 'meses'}</span>
                        </span>
                    ),
                headerLabel: 'Total',
                width: '132px',
                className: 'text-right',
                render: (_: unknown, row: ProyeccionRow) => {
                    const total = mesesVisibles.reduce((acc, mes) => acc + (Number(row[mes]) || 0), 0);
                    return (
                        <span className={cn('block text-right tabular-nums', row.isTotal ? 'text-sm font-bold text-primary' : 'text-xs font-semibold text-foreground')}>
                            {formatoCOP.format(total)}
                        </span>
                    );
                }
            }
        ];
        return all.filter(c => !hiddenColumns.includes(String(c.key)));
    }, [hiddenColumns, handleProjectCellEdit]);

    const productColumns: ColumnConfig<ProductoRow>[] = useMemo(() => {
        const base = [
            {
                key: 'nombre',
                header: 'Producto',
                width: '190px',
                editable: true,
                render: (value: unknown, row: ProductoRow) => (
                    row.isTotal ? (
                        <span className="text-xs font-semibold uppercase tracking-wide text-primary">Total general</span>
                    ) : (
                        <span className="line-clamp-2 block min-w-[130px] cursor-text wrap-break-word text-[13px] font-medium leading-snug text-foreground" title={String(value)}>{String(value ?? "")}</span>
                    )
                ),
            },
            {
                key: 'ticketPromedio',
                header: 'Ticket',
                width: '116px',
                editable: true,
                type: 'number' as const,
                render: (val: unknown, row: ProductoRow) => (
                    row.isTotal ? null : (
                        <span className="block cursor-text text-right text-xs tabular-nums text-muted-foreground">{formatoCOP.format(Number(val) || 0)}</span>
                    )
                ),
            }
        ];

        const monthCols = (() => {
            const visibleMonths = meses.filter(m => !hiddenColumns.includes(m));
            const sortedMonths = expandedMonth
                ? [expandedMonth, ...visibleMonths.filter(m => m !== expandedMonth)]
                : visibleMonths;

            return sortedMonths.flatMap((mes): ColumnConfig<ProductoRow>[] => {
                const isExpanded = expandedMonth === mes;
                const shortMes = mes.substring(0, 3);

                if (!isExpanded) {
                    return [{
                        key: `${mes}_total`,
                        header: (
                            <div
                                className="flex items-center gap-1 cursor-pointer hover:text-primary-foreground/80 transition-colors"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    toggleMonth(mes);
                                }}
                            >
                                <ChevronRight className="h-4 w-4" />
                                {shortMes}
                            </div>
                        ),
                        width: '100px',
                        editable: true,
                        type: 'number' as const,
                        editExtra: (row: ProductoRow) => (
                            <ProbabilityEditPicker
                                probabilidad={row[`${mes}_probabilidad`] as number | undefined}
                                isFacturado={false}
                                onChange={(val) => handleProductCellEdit(row.id, `${mes}_probabilidad`, val)}
                            />
                        ),
                        render: (val: unknown, row: ProductoRow) => (
                            <CeldaMes
                                valor={Number(val) || 0}
                                probabilidad={row[`${mes}_probabilidad`] as number | undefined}
                                esTotal={!!row.isTotal}
                                esOverride={!!row[`${mes}_is_override`]}
                                onProbabilidad={row.isTotal ? undefined : (newProb) => handleProductCellEdit(row.id, `${mes}_probabilidad`, newProb)}
                            />
                        ),
                        className: 'cursor-pointer',
                    }];
                }

                return [
                    {
                        key: `${mes}_cantidad`,
                        header: (
                            <div
                                className="flex items-center gap-1 cursor-pointer hover:text-primary-foreground/80 transition-colors font-bold"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    toggleMonth(mes);
                                }}
                            >
                                <ChevronDown className="h-4 w-4" />
                                {shortMes} #
                            </div>
                        ),
                        width: '70px',
                        editable: true,
                        type: 'number' as const,
                        className: 'bg-primary/5 border-l-2 border-primary/20 text-center tabular-nums'
                    },
                    {
                        key: `${mes}_real`,
                        header: `${shortMes} R`,
                        width: '70px',
                        editable: true,
                        type: 'number' as const,
                        className: 'bg-primary/10 text-primary text-center tabular-nums'
                    },
                    {
                        key: `${mes}_total`,
                        header: (
                            <div
                                className="flex items-center gap-1 cursor-pointer hover:text-primary-foreground/80 transition-colors font-bold text-center"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    toggleMonth(mes);
                                }}
                            >
                                <ChevronDown className="h-4 w-4" />
                                {shortMes} $
                            </div>
                        ),
                        width: '110px',
                        editable: true,
                        type: 'number' as const,
                        editExtra: (row: ProductoRow) => (
                            <ProbabilityEditPicker
                                probabilidad={row[`${mes}_probabilidad`] as number | undefined}
                                isFacturado={false}
                                onChange={(val) => handleProductCellEdit(row.id, `${mes}_probabilidad`, val)}
                            />
                        ),
                        render: (val: unknown, row: ProductoRow) => (
                            <CeldaMes
                                valor={Number(val) || 0}
                                probabilidad={row[`${mes}_probabilidad`] as number | undefined}
                                esTotal={!!row.isTotal}
                                esOverride={!!row[`${mes}_is_override`]}
                                onProbabilidad={row.isTotal ? undefined : (newProb) => handleProductCellEdit(row.id, `${mes}_probabilidad`, newProb)}
                            />
                        ),
                        className: 'border-r-2 border-primary/20'
                    },
                ];
            });
        })();

        const final = [
            ...base.filter(c => !hiddenColumns.includes(String(c.key))),
            ...monthCols,
            {
                key: 'total_anual',
                header: 'Total anual',
                width: '132px',
                className: 'text-right',
                render: (_: unknown, row: ProductoRow) => {
                    let total = 0;
                    meses.forEach(mes => {
                        const val = row[`${mes}_total`];
                        if (typeof val === 'number') total += val;
                    });

                    return (
                        <span className={cn('block text-right tabular-nums', row.isTotal ? 'text-sm font-bold text-primary' : 'text-xs font-semibold text-foreground')}>
                            {formatoCOP.format(total)}
                        </span>
                    );
                }
            }
        ];
        
        return final.filter(c => !hiddenColumns.includes(String(c.key)));
    }, [expandedMonth, hiddenColumns, handleProductCellEdit, toggleMonth]);

    const activeItemCount = (viewMode === 'project' ? tableData : productTableData).filter(r => !r.isTotal).length;

    return (
        <div className="flex flex-col h-full gap-3.5 overflow-hidden">
            {/* El título "Proyección Anual" ya no se repite aquí: lo muestra la barra superior
                (TopNavbar). Toolbar minimizada y estandarizada al mismo patrón que Empresas/
                Facturación: controles blancos (bg-card), alto por defecto h-10, sin badges
                redundantes ni etiquetas decorativas ("Filtros:") — antes duplicaban el estado
                del ToggleGroup y sobrecargaban la fila. */}
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                {/* Modo de vista + Filtros */}
                <div className="flex items-center gap-2 flex-wrap">
                    <div ref={viewModeSwitchRef} className="relative flex h-10 shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1">
                        <span
                            aria-hidden="true"
                            className="absolute top-1 bottom-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
                            style={{ left: viewModeIndicator.style.left, width: viewModeIndicator.style.width, opacity: viewModeIndicator.style.opacity }}
                        />
                        <button
                            type="button"
                            ref={(el) => viewModeIndicator.registerItem('project', el)}
                            onClick={() => setViewMode('project')}
                            className={cn(
                                'relative z-10 flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
                                viewMode === 'project' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            <Layers className="h-3.5 w-3.5" />
                            Proyectos
                        </button>
                        <button
                            type="button"
                            ref={(el) => viewModeIndicator.registerItem('product', el)}
                            onClick={() => setViewMode('product')}
                            className={cn(
                                'relative z-10 flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
                                viewMode === 'product' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            <Package className="h-3.5 w-3.5" />
                            Productos
                        </button>
                    </div>

                    {/* Año: flechas, mismo control que Metas y la fase Proyección. */}
                    <div className="flex h-10 items-center rounded-lg border border-border bg-card p-1" role="group" aria-label="Año">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setSelectedYear(availableYears[availableYears.indexOf(selectedYear) - 1])}
                            disabled={availableYears.indexOf(selectedYear) <= 0}
                            aria-label="Año anterior"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <span key={selectedYear} className="w-12 text-center text-sm font-semibold tabular-nums text-foreground animate-in fade-in-0 zoom-in-95 duration-200" aria-live="polite">
                            {selectedYear}
                        </span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setSelectedYear(availableYears[availableYears.indexOf(selectedYear) + 1])}
                            disabled={availableYears.indexOf(selectedYear) === -1 || availableYears.indexOf(selectedYear) >= availableYears.length - 1}
                            aria-label="Año siguiente"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>

                    {/* Personalización de Columnas Visibles */}
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className="h-10 gap-2 bg-card">
                                <LayoutGrid className="h-4 w-4 text-muted-foreground" />
                                Columnas
                                {hiddenColumns.length > 0 && (
                                    <span className="rounded-full bg-primary/10 px-1.5 text-[11px] font-semibold tabular-nums text-primary" title="Columnas ocultas">
                                        {hiddenColumns.length} ocultas
                                    </span>
                                )}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-60 p-4 shadow-xl border-border" align="start">
                            <div className="space-y-4">
                                <div className="flex items-center justify-between border-b pb-2">
                                    <h4 className="font-bold text-xs text-foreground">Gestionar Columnas</h4>
                                    <Settings2 className="h-3.5 w-3.5 text-muted-foreground" />
                                </div>
                                <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1.5 custom-scrollbar">
                                    <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Generales</div>
                                    {[
                                        { key: 'empresa', label: 'Empresa' },
                                        { key: 'proyecto', label: 'Proyecto' },
                                    ].map(col => (
                                        <div key={col.key} className="flex items-center gap-2 hover:bg-muted/50 p-1.5 rounded-md transition-colors">
                                            <Checkbox
                                                id={`col-${col.key}`}
                                                checked={!hiddenColumns.includes(col.key)}
                                                onCheckedChange={() => toggleColumnVisibility(col.key)}
                                            />
                                            <Label htmlFor={`col-${col.key}`} className="text-xs cursor-pointer flex-1 font-normal">{col.label}</Label>
                                        </div>
                                    ))}

                                    <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-3 mb-1">Filas de resumen</div>
                                    <div className="flex items-center gap-2 hover:bg-muted/50 p-1.5 rounded-md transition-colors">
                                        <Checkbox
                                            id="col-total"
                                            checked={!hiddenColumns.includes('total')}
                                            onCheckedChange={() => toggleColumnVisibility('total')}
                                        />
                                        <Label htmlFor="col-total" className="text-xs cursor-pointer flex-1 font-normal">Fila "Total General"</Label>
                                    </div>

                                    <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-3 mb-1">Meses</div>
                                    {meses.map(mes => (
                                        <div key={mes} className="flex items-center gap-2 hover:bg-muted/50 p-1.5 rounded-md transition-colors">
                                            <Checkbox
                                                id={`col-${mes}`}
                                                checked={!hiddenColumns.includes(mes)}
                                                onCheckedChange={() => toggleColumnVisibility(mes)}
                                            />
                                            <Label htmlFor={`col-${mes}`} className="text-xs cursor-pointer flex-1 font-normal">{mes}</Label>
                                        </div>
                                    ))}

                                    {viewMode === 'product' && (
                                        <>
                                            <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-3 mb-1">Producto</div>
                                            <div className="flex items-center gap-2 hover:bg-muted/50 p-1.5 rounded-md transition-colors">
                                                <Checkbox
                                                    id="col-ticketPromedio"
                                                    checked={!hiddenColumns.includes('ticketPromedio')}
                                                    onCheckedChange={() => toggleColumnVisibility('ticketPromedio')}
                                                />
                                                <Label htmlFor="col-ticketPromedio" className="text-xs cursor-pointer flex-1 font-normal">Ticket Promedio</Label>
                                            </div>
                                        </>
                                    )}
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-full text-xs h-7.5 text-primary hover:text-primary hover:bg-primary/10 font-medium"
                                    onClick={() => setHiddenColumns([])}
                                >
                                    <RotateCcw className="h-3 w-3 mr-1.5" />
                                    Restablecer columnas
                                </Button>
                            </div>
                        </PopoverContent>
                    </Popover>
                </div>

                {/* Leyenda de Probabilidades (funciona también como filtro) + Acciones */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <ProbabilityLegend selectedValue={selectedColorFilter} onSelect={setSelectedColorFilter} />
                    <Button variant="outline" className="h-10 shrink-0 gap-2 bg-card" onClick={handleExportExcel}>
                        <Download className="h-4 w-4" />
                        Exportar Excel
                    </Button>
                    {viewMode === 'product' && (
                        <Button onClick={() => setIsCreateOpen(true)} className="h-10 shrink-0 gap-2 animate-in fade-in-0 zoom-in-95 duration-200">
                            <Plus className="h-4 w-4" />
                            Agregar producto
                        </Button>
                    )}
                </div>
            </div>

            {/* 3. Contenedor de la Tabla Principal */}
            <Card className="flex-1 min-h-0 border border-border/70 shadow-xs bg-card overflow-hidden flex flex-col rounded-xl">
                <CardHeader className="flex shrink-0 flex-row items-center justify-between gap-4 space-y-0 border-b border-border/60 px-5 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            {viewMode === 'project' ? <Layers className="h-4 w-4" aria-hidden="true" /> : <Package className="h-4 w-4" aria-hidden="true" />}
                        </span>
                        <div className="min-w-0">
                            <CardTitle className="text-sm font-semibold leading-tight">
                                {viewMode === 'project' ? 'Proyección por proyecto' : 'Proyección por producto'}
                            </CardTitle>
                            <p className="text-xs text-muted-foreground">
                                {activeItemCount} {activeItemCount === 1 ? 'registro' : 'registros'} · {selectedYear} · valores en COP
                            </p>
                        </div>
                    </div>
                    <span className="hidden items-center gap-1.5 text-xs text-muted-foreground md:inline-flex">
                        <Sparkles className="h-3.5 w-3.5 text-primary/70" aria-hidden="true" />
                        Clic en un valor para editarlo · el punto de color cambia la probabilidad
                    </span>
                </CardHeader>
                <CardContent className="flex-1 min-h-0 p-0 overflow-hidden">
                    {/* Dos tablas con su propio tipo de fila (proyectos / productos) según la vista. */}
                    {viewMode === 'project' ? (
                        <ExcelTable
                            data={tableData}
                            columns={columns}
                            onCellEdit={handleProjectCellEdit}
                            getRowIndicatorColor={(row) => row.isTotal ? 'bg-primary' : 'bg-transparent'}
                            headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
                            headerInverted
                            stickyColumnCount={2}
                            compact={true}
                            espaciadoCompacto={ESPACIADO_CELDAS}
                            isSummaryRow={(row) => !!row.isTotal}
                            boundedHeight
                        />
                    ) : (
                        <ExcelTable
                            data={productTableData}
                            columns={productColumns}
                            onCellEdit={handleProductCellEdit}
                            getRowIndicatorColor={(row) => row.isTotal ? 'bg-primary' : 'bg-transparent'}
                            headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
                            headerInverted
                            stickyColumnCount={2}
                            compact={true}
                            espaciadoCompacto={ESPACIADO_CELDAS}
                            isSummaryRow={(row) => !!row.isTotal}
                            boundedHeight
                        />
                    )}
                </CardContent>
            </Card>

            {/* 4. Modal para Crear Nuevo Producto */}
            <NuevoProductoProyeccionDialog
                open={isCreateOpen}
                onOpenChange={setIsCreateOpen}
                producto={newProduct}
                onChange={setNewProduct}
                onGuardar={handleSaveProduct}
            />
        </div>
    );
}