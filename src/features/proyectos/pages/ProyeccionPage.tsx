import React, { useMemo } from 'react';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    Download,
    Layers,
    Package,
    Plus,
    ChevronRight,
    ChevronDown,
    Settings2,
    LayoutGrid,
    TrendingUp,
    Calendar,
    SlidersHorizontal,
    Sparkles,
    RotateCcw
} from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { ProbabilityLegend, getProbabilityStyle, PROBABILITIES } from '@/features/proyectos/components/ProbabilityLegend';
import { ProbabilitySelect } from '@/features/proyectos/components/ProbabilitySelect';
import { useProyeccion, ProyeccionRow, ProductoRow } from '@/features/proyectos/hooks/useProyeccion';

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

    const columns: ColumnConfig<ProyeccionRow>[] = useMemo(() => {
        const all = [
            {
                key: 'empresa',
                header: 'Empresa',
                width: '120px',
                sticky: true,
                render: (value: any, row: ProyeccionRow) => (
                    <span className={row.isTotal ? "font-black text-primary text-base uppercase" : "font-semibold truncate block"}>
                        {value}
                    </span>
                )
            },
            {
                key: 'proyecto',
                header: 'Proyecto',
                width: '150px',
                sticky: true,
                render: (value: any, row: ProyeccionRow) => (
                    <span className={cn("truncate block", row.isTotal ? "font-bold" : "")}>{value}</span>
                )
            },
            ...meses.map((mes): ColumnConfig<ProyeccionRow> => ({
                key: mes,
                header: mes.substring(0, 3),
                width: '100px',
                editable: true,
                type: 'number' as const,
                editExtra: (row: ProyeccionRow) => (
                    <ProbabilityEditPicker
                        probabilidad={row[mes + '_probabilidad'] as number | undefined}
                        isFacturado={(row[mes + '_facturado'] as number) > 0}
                        onChange={(val) => handleProjectCellEdit(row.id as string, `PROB_${mes}`, val)}
                    />
                ),
                render: (value: any, row: ProyeccionRow) => {
                    const facturado = row[mes + '_facturado'] as number;
                    const isMatch = facturado > 0;
                    const isOverride = row[mes + '_is_override'];
                    const probabilidad = row[mes + '_probabilidad'] as number | undefined;
                    const probStyle = getProbabilityStyle(probabilidad, isMatch);

                    const formatted = new Intl.NumberFormat('es-CO', {
                        style: 'currency',
                        currency: 'COP',
                        maximumFractionDigits: 0
                    }).format(value || 0);

                    return (
                        <div className={cn(
                            "flex flex-col h-full w-full p-2 min-h-[48px] justify-between group transition-colors",
                            row.isTotal ? "" : (probStyle?.color || "bg-transparent"),
                            isMatch ? "bg-primary/20" : ""
                        )}>
                            <span className={cn(
                                "text-[10px] leading-tight",
                                row.isTotal ? "font-bold text-[11px]" : "font-semibold tracking-tight",
                                row.isTotal && isOverride ? "text-primary underline decoration-dotted underline-offset-4" : row.isTotal ? "text-foreground" : "",
                                isMatch ? "text-primary font-black" : (probStyle?.textColor || "")
                            )}>
                                {formatted}
                            </span>
                            
                            {!row.isTotal && (
                                <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                                    <ProbabilitySelect 
                                        value={probabilidad} 
                                        onChange={(val) => handleProjectCellEdit(row.id as string, `PROB_${mes}`, val)}
                                        isFacturado={isMatch}
                                    />
                                </div>
                            )}
                        </div>
                    );
                }
            })),
            {
                key: 'total',
                header: 'Total',
                width: '110px',
                className: 'font-bold text-primary',
                render: (_: any, row: ProyeccionRow) => {
                    const total = meses.reduce((acc, mes) => acc + (row[mes] as number), 0);
                    return (
                        <span className={row.isTotal ? "font-black text-lg border-t-2 border-primary pt-1" : ""}>
                            {new Intl.NumberFormat('es-CO', {
                                style: 'currency',
                                currency: 'COP',
                                maximumFractionDigits: 0
                            }).format(total)}
                        </span>
                    );
                }
            }
        ];
        return all.filter(c => !hiddenColumns.includes(String(c.key)));
    }, [selectedYear, hiddenColumns, handleProjectCellEdit]);

    const productColumns: ColumnConfig<ProductoRow>[] = useMemo(() => {
        const base = [
            {
                key: 'nombre',
                header: 'Producto',
                width: '150px',
                editable: true,
                className: 'font-semibold',
            },
            {
                key: 'ticketPromedio',
                header: 'Ticket $',
                width: '110px',
                editable: true,
                type: 'number' as const,
                format: (val: any) => `$ ${val?.toLocaleString('es-CO') || 0}`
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
                                className="flex items-center gap-1 cursor-pointer hover:text-primary transition-colors"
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
                        render: (val: any, row: ProductoRow) => {
                            const isOverride = row[`${mes}_is_override`];
                            return (
                                <span className={cn(
                                    "font-bold",
                                    row.isTotal && isOverride ? "text-primary underline decoration-dotted underline-offset-4" : "text-foreground"
                                )}>
                                    $ {Number(val)?.toLocaleString('es-CO') || 0}
                                </span>
                            );
                        },
                        className: 'font-bold text-foreground bg-muted cursor-pointer',
                    }];
                }

                return [
                    {
                        key: `${mes}_cantidad`,
                        header: (
                            <div
                                className="flex items-center gap-1 cursor-pointer hover:text-primary transition-colors font-bold"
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
                        className: 'bg-primary/5 border-l-2 border-primary/20 font-medium text-center'
                    },
                    {
                        key: `${mes}_real`,
                        header: `${shortMes} R`,
                        width: '70px',
                        editable: true,
                        type: 'number' as const,
                        className: 'bg-primary/10 text-primary font-medium text-center'
                    },
                    {
                        key: `${mes}_total`,
                        header: (
                            <div
                                className="flex items-center gap-1 cursor-pointer hover:text-primary transition-colors font-bold text-center"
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
                        render: (val: any, row: ProductoRow) => {
                            const isOverride = row[`${mes}_is_override`];
                            const probabilidad = row[`${mes}_probabilidad`] as number | undefined;
                            const probStyle = getProbabilityStyle(probabilidad);

                            return (
                                <div className={cn(
                                    "flex flex-col h-full w-full p-2 min-h-[48px] justify-between group transition-colors",
                                    row.isTotal ? "bg-primary/5" : (probStyle?.color || "bg-transparent")
                                )}>
                                    <span className={cn(
                                        "font-bold text-[10px] leading-tight",
                                        row.isTotal && isOverride ? "text-primary underline decoration-dotted underline-offset-4" : "text-foreground",
                                        !row.isTotal && (probStyle?.textColor || "")
                                    )}>
                                        $ {Number(val)?.toLocaleString('es-CO') || 0}
                                    </span>

                                    {!row.isTotal && (
                                        <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                                            <ProbabilitySelect 
                                                value={probabilidad} 
                                                onChange={(newProb) => handleProductCellEdit(row.id, `${mes}_probabilidad`, newProb)}
                                            />
                                        </div>
                                    )}
                                </div>
                            );
                        },
                        className: 'font-bold text-foreground border-r-2 border-primary/20'
                    },
                ];
            });
        })();

        const final = [
            ...base.filter(c => !hiddenColumns.includes(String(c.key))),
            ...monthCols,
            {
                key: 'total_anual',
                header: 'Sumatoria Anual',
                width: '120px',
                className: 'font-bold text-primary border-l-2 text-right',
                render: (_: any, row: ProductoRow) => {
                    let total = 0;
                    meses.forEach(mes => {
                        const val = row[`${mes}_total`];
                        if (typeof val === 'number') total += val;
                    });

                    return (
                        <span className={row.isTotal ? "font-black text-lg" : ""}>
                            {new Intl.NumberFormat('es-CO', {
                                style: 'currency',
                                currency: 'COP',
                                maximumFractionDigits: 0
                            }).format(total)}
                        </span>
                    );
                }
            }
        ];
        
        return final.filter(c => !hiddenColumns.includes(String(c.key)));
    }, [selectedYear, expandedMonth, hiddenColumns, handleProductCellEdit, toggleMonth]);

    const activeItemCount = (viewMode === 'project' ? tableData : productTableData).filter(r => !r.isTotal).length;

    return (
        <div className="flex flex-col h-full gap-3.5 overflow-hidden">
            {/* 1. Nivel Superior: Identificación, Título, Modo de Vista y Exportar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
                <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <div className="p-1.5 rounded-lg bg-primary/10 text-primary border border-primary/20 shadow-xs">
                            <TrendingUp className="h-5 w-5" />
                        </div>
                        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-foreground">
                            Proyección Anual
                        </h2>
                        <Badge variant="outline" className="text-[11px] font-medium bg-muted/50 border-border/80 px-2.5 py-0.5">
                            {viewMode === 'project' ? 'Por Proyectos' : 'Por Productos'}
                        </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Resumen y planificación mensual de ingresos proyectados por cliente y producto para el año {selectedYear}.
                    </p>
                </div>

                {/* Controles Principales de Vista y Acción */}
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {viewMode === 'product' && (
                        <Button size="sm" onClick={() => setIsCreateOpen(true)} className="h-8 text-xs shrink-0 shadow-xs">
                            <Plus className="h-3.5 w-3.5 mr-1.5" />
                            Agregar Producto
                        </Button>
                    )}

                    <ToggleGroup
                        type="single"
                        value={viewMode}
                        onValueChange={(v) => v && setViewMode(v as any)}
                        className="h-8 bg-muted/70 p-0.5 rounded-lg border border-border/60 shrink-0"
                    >
                        <ToggleGroupItem
                            value="project"
                            aria-label="Por Proyecto"
                            className="text-xs h-full px-2.5 data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs font-medium"
                        >
                            <Layers className="h-3.5 w-3.5 mr-1.5" />
                            Proyectos
                        </ToggleGroupItem>
                        <ToggleGroupItem
                            value="product"
                            aria-label="Por Producto"
                            className="text-xs h-full px-2.5 data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs font-medium"
                        >
                            <Package className="h-3.5 w-3.5 mr-1.5" />
                            Productos
                        </ToggleGroupItem>
                    </ToggleGroup>

                    <Button variant="outline" size="sm" onClick={handleExportExcel} className="h-8 text-xs shrink-0 shadow-xs">
                        <Download className="h-3.5 w-3.5 mr-1.5" />
                        Exportar Excel
                    </Button>
                </div>
            </div>

            {/* 2. Nivel Secundario: Barra de Filtros + Leyenda de Probabilidades */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 p-2 px-3 rounded-xl border border-border/70 bg-card/60 backdrop-blur-xs shadow-xs shrink-0">
                {/* Filtros de Datos */}
                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-muted-foreground mr-1">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span className="text-[11px] font-bold uppercase tracking-wider">Filtros:</span>
                    </div>

                    {/* Selector de Año */}
                    <Select value={selectedYear} onValueChange={setSelectedYear}>
                        <SelectTrigger className="w-[100px] h-8 text-xs bg-background/80 border-border/80 shadow-xs">
                            <Calendar className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
                            <SelectValue placeholder="Año" />
                        </SelectTrigger>
                        <SelectContent>
                            {availableYears.map(y => (
                                <SelectItem key={y} value={y} className="text-xs">{y}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {/* Personalización de Columnas Visibles */}
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" size="sm" className="h-8 text-xs bg-background/80 border-border/80 shadow-xs">
                                <LayoutGrid className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                                Columnas
                                {hiddenColumns.length > 0 && (
                                    <span className="ml-1.5 px-1.5 py-0.2 text-[9px] font-bold bg-primary/15 text-primary rounded-full">
                                        -{hiddenColumns.length}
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

                {/* Leyenda de Probabilidades (funciona también como filtro) */}
                <div className="pt-2 lg:pt-0 border-t lg:border-t-0 border-border/40 shrink-0">
                    <ProbabilityLegend selectedValue={selectedColorFilter} onSelect={setSelectedColorFilter} />
                </div>
            </div>

            {/* 3. Contenedor de la Tabla Principal */}
            <Card className="flex-1 min-h-0 border border-border/70 shadow-sm bg-card overflow-hidden flex flex-col rounded-xl">
                <CardHeader className="py-2.5 px-4 shrink-0 border-b border-border/60 bg-muted/20 flex flex-row items-center justify-between">
                    <CardTitle className="text-xs md:text-sm font-semibold flex items-center gap-2">
                        <span>{viewMode === 'project' ? 'Matriz de Proyecciones por Proyecto' : 'Matriz de Proyecciones por Producto'}</span>
                        <span className="text-muted-foreground font-normal text-xs">
                            ({activeItemCount} {activeItemCount === 1 ? 'registro' : 'registros'})
                        </span>
                    </CardTitle>
                    <span className="text-[11px] text-muted-foreground hidden sm:inline-flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-primary/70" />
                        Haz clic en celdas numéricas para editar valor o probabilidad
                    </span>
                </CardHeader>
                <CardContent className="flex-1 min-h-0 p-0 overflow-hidden">
                    <ExcelTable<any>
                        data={viewMode === 'project' ? tableData : productTableData}
                        columns={viewMode === 'project' ? columns : productColumns}
                        onCellEdit={viewMode === 'project' ? handleProjectCellEdit : handleProductCellEdit}
                        getRowIndicatorColor={(row) => row.isTotal ? 'bg-primary' : 'bg-transparent'}
                        headerClassName={viewMode === 'product' ? "bg-popover text-popover-foreground hover:bg-popover/90" : undefined}
                        stickyColumnCount={2}
                        compact={true}
                        isSummaryRow={(row) => !!row.isTotal}
                    />
                </CardContent>
            </Card>

            {/* 4. Modal para Crear Nuevo Producto */}
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Crear Nuevo Producto</DialogTitle>
                        <DialogDescription>
                            Ingrese los detalles del nuevo producto para la matriz de proyección.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-3">
                        <div className="grid grid-cols-4 items-center gap-3">
                            <Label htmlFor="name" className="text-right text-xs font-medium">
                                Nombre
                            </Label>
                            <Input
                                id="name"
                                value={newProduct.nombre}
                                onChange={(e) => setNewProduct({ ...newProduct, nombre: e.target.value })}
                                className="col-span-3 h-8 text-xs"
                                placeholder="Ej. Licencias Cloud"
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-3">
                            <Label htmlFor="ticket" className="text-right text-xs font-medium">
                                Ticket Promedio
                            </Label>
                            <Input
                                id="ticket"
                                type="number"
                                value={newProduct.ticketPromedio}
                                onChange={(e) => setNewProduct({ ...newProduct, ticketPromedio: Number(e.target.value) })}
                                className="col-span-3 h-8 text-xs"
                                placeholder="0"
                            />
                        </div>
                    </div>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button variant="outline" size="sm" onClick={() => setIsCreateOpen(false)} className="h-8 text-xs">
                            Cancelar
                        </Button>
                        <Button type="submit" size="sm" onClick={handleSaveProduct} className="h-8 text-xs">
                            Guardar Producto
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}