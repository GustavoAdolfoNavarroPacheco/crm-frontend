import { useState, useMemo } from 'react';
import { Plus, Download, Calendar, User, Hash, Building2, FileText, Package, DollarSign, X } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { FacturaDialog } from '@/features/finanzas/components/FacturaDialog';
import { useData } from '@/contexts/DataContext';
import { Factura, ColumnConfig } from '@/types';
import * as XLSX from 'xlsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';

const meses = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const availableYears = ['2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030'];

export default function FacturacionPage() {
  const { facturas, deleteFactura, comerciales, lineas } = useData();
  const { canModify } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingFactura, setEditingFactura] = useState<Factura | null>(null);

  // Estados de filtro
  const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString());
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('');

  const filteredFacturas = useMemo(() => {
    return facturas.filter(factura => {
      const fDate = new Date(factura.fecha);
      const fYear = fDate.getFullYear().toString();
      const fMonth = fDate.getMonth().toString(); // 0-11
      const fDateString = fDate.toISOString().split('T')[0];

      const matchYear = selectedYear === 'all' || fYear === selectedYear;
      const matchMonth = selectedMonth === 'all' || fMonth === selectedMonth;
      const matchDate = !selectedDate || fDateString === selectedDate;

      return matchYear && matchMonth && matchDate;
    });
  }, [facturas, selectedYear, selectedMonth, selectedDate]);

  const columns: ColumnConfig<Factura>[] = [
    {
      key: 'fecha',
      header: (
        <span className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 opacity-70" />
          Fecha
        </span>
      ),
      headerLabel: 'Fecha',
      type: 'date',
      format: (value) => new Date(value).toLocaleDateString('es-CO'),
    },
    {
      key: 'comercial',
      header: (
        <span className="flex items-center gap-2">
          <User className="h-3.5 w-3.5 opacity-70" />
          Comercial
        </span>
      ),
      headerLabel: 'Comercial',
      type: 'select',
      options: comerciales.map(c => ({ value: c.nombre, label: c.nombre }))
    },
    { 
      key: 'linea',
      header: 'Línea',
      type: 'select',
      options: lineas.map(l => ({ value: l.nombre, label: l.nombre }))
    },
    {
      key: 'nit',
      header: (
        <span className="flex items-center gap-2">
          <Hash className="h-3.5 w-3.5 opacity-70" />
          NIT
        </span>
      ),
      headerLabel: 'NIT',
    },
    {
      key: 'empresaNombre',
      header: (
        <span className="flex items-center gap-2">
          <Building2 className="h-3.5 w-3.5 opacity-70" />
          Empresa
        </span>
      ),
      headerLabel: 'Empresa',
    },
    {
      key: 'descripcion',
      header: (
        <span className="flex items-center gap-2">
          <FileText className="h-3.5 w-3.5 opacity-70" />
          Descripción
        </span>
      ),
      headerLabel: 'Descripción',
    },
    {
      key: 'cantidad',
      header: (
        <span className="flex items-center gap-2">
          <Package className="h-3.5 w-3.5 opacity-70" />
          Cant.
        </span>
      ),
      headerLabel: 'Cantidad',
      type: 'number',
    },
    {
      key: 'precioUnitario',
      header: 'P. Unitario',
      format: (value) => formatCurrency(value),
      type: 'number',
    },
    {
      key: 'valorTotal',
      header: (
        <span className="flex items-center gap-2">
          <DollarSign className="h-3.5 w-3.5 opacity-70" />
          Valor Total
        </span>
      ),
      headerLabel: 'Valor Total',
      format: (value) => formatCurrency(value),
      render: (value) => <span className="font-bold text-foreground">{formatCurrency(value)}</span>
    },
    {
      key: 'numeroFactura',
      header: (
        <span className="flex items-center gap-2">
          <Hash className="h-3.5 w-3.5 opacity-70" />
          # Factura
        </span>
      ),
      headerLabel: '# Factura',
    },
  ];

  const handleEdit = (factura: Factura) => {
    setEditingFactura(factura);
    setDialogOpen(true);
  };

  const handleDelete = (factura: Factura) => {
    deleteFactura(factura.id);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingFactura(null);
  };

  const handleExportExcel = () => {
    const dataToExport = filteredFacturas.map(factura => ({
      'Fecha': new Date(factura.fecha).toLocaleDateString('es-CO'),
      'Comercial': factura.comercial,
      'Línea': factura.linea,
      'NIT': factura.nit,
      'Empresa': factura.empresaNombre,
      'Descripción': factura.descripcion,
      'Cantidad': factura.cantidad,
      'Precio Unitario': factura.precioUnitario,
      'Valor Total': factura.valorTotal,
      '# Factura': factura.numeroFactura,
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Facturación");

    XLSX.writeFile(wb, `Reporte_Facturacion_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const clearFilters = () => {
    setSelectedYear(new Date().getFullYear().toString());
    setSelectedMonth('all');
    setSelectedDate('');
  };

  const totalFacturado = filteredFacturas.reduce((sum, f) => sum + f.valorTotal, 0);

  return (
    <div className="flex flex-col h-full gap-3 md:gap-4 overflow-hidden">
      {/* El título "Facturación" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). Toolbar unificada en una sola fila, mismo patrón que Empresas: filtros a
          la izquierda (blancos, alto por defecto h-10), acciones a la derecha. Se quitó el
          recuadro que envolvía los filtros. */}
      <div className="shrink-0">
        <Card className="border shadow-sm border-border bg-card w-full sm:w-56">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Total Facturado
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <p className="text-lg font-black text-primary">{formatCurrency(totalFacturado)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Año</label>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-[100px] bg-card">
                <SelectValue placeholder="Año" />
              </SelectTrigger>
              <SelectContent>
                {availableYears.map(year => (
                  <SelectItem key={year} value={year}>{year}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Mes</label>
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-[120px] bg-card">
                <SelectValue placeholder="Mes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {meses.map((mes, index) => (
                  <SelectItem key={index} value={index.toString()}>{mes}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Fecha</label>
            <div className="relative">
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className={cn(
                  // Ancho e text-xs calibrados junto con el ícono nativo de calendario (ver
                  // comentario en index.css) — si el texto crece de tamaño sin dar más ancho,
                  // el ícono queda cortado (mismo bug ya corregido en Reportes de Tech Leap).
                  'w-[190px] text-xs bg-card px-2.5 py-1',
                  selectedDate ? 'pr-7' : 'pr-2',
                )}
              />
              {selectedDate && (
                <button
                  onClick={() => setSelectedDate('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  title="Limpiar fecha"
                  aria-label="Limpiar fecha"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {(selectedYear !== new Date().getFullYear().toString() || selectedMonth !== 'all' || selectedDate) && (
            <Button variant="ghost" onClick={clearFilters} className="text-muted-foreground">
              Limpiar
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" className="bg-card" onClick={handleExportExcel}>
            <Download className="h-4 w-4 mr-2" />
            Exportar
          </Button>
          {canModify && (
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Nueva Factura
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 bg-card rounded-lg border border-border overflow-hidden">
        <ExcelTable
          data={filteredFacturas}
          columns={columns}
          onEdit={canModify ? handleEdit : undefined}
          onDelete={canModify ? handleDelete : undefined}
          deleteConfirmTitle="Eliminar factura"
          deleteConfirmDescription={(factura) => `¿Está seguro de eliminar la factura "${factura.numeroFactura}"?`}
          headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
          headerInverted
        />
      </div>

      <div className="shrink-0 pt-1 text-[10px] md:text-xs text-muted-foreground">
        Mostrando <span className="font-medium text-foreground">{filteredFacturas.length}</span> de <span className="font-medium text-foreground">{facturas.length}</span> facturas
      </div>

      <FacturaDialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        factura={editingFactura}
      />
    </div>
  );
}
