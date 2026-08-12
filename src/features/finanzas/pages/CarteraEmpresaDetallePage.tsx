import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, CheckCircle2, DollarSign, AlertCircle, Plus, Hash, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig, CarteraFacturaDetalle, EstadoFinalCartera, Recaudo } from '@/types';
import { useCartera } from '@/features/finanzas/hooks/useCartera';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { RecaudoDialog } from '@/features/finanzas/components/RecaudoDialog';

const ESTADO_FINAL_BADGE: Record<EstadoFinalCartera, string> = {
  'Pagado': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Al día': 'bg-sky-100 text-sky-800 border-sky-200',
  'En mora': 'bg-rose-100 text-rose-800 border-rose-200',
};

const ESTADO_PAGO_BADGE: Record<CarteraFacturaDetalle['estadoPago'], string> = {
  'Pagado': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Pendiente': 'bg-amber-100 text-amber-800 border-amber-200',
};

function normalizar(v?: string) {
  return String(v || '').trim().toUpperCase();
}

export default function CarteraEmpresaDetallePage() {
  const { empresaId } = useParams<{ empresaId: string }>();
  const navigate = useNavigate();
  const resumenPorEmpresa = useCartera();
  const { recaudos, updateRecaudo, deleteRecaudo } = useData();
  const { isMarianaOrHector } = useAuth();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecaudo, setEditingRecaudo] = useState<Recaudo | null>(null);

  const empresa = useMemo(
    () => resumenPorEmpresa.find(e => e.empresaId === empresaId),
    [resumenPorEmpresa, empresaId]
  );

  // Recaudos registrados manualmente/por el bot a nombre de esta empresa (por texto,
  // igual que funcionaba antes en la página "Recaudos" — no todos necesariamente
  // quedan atribuidos a una factura de esta empresa si el número no coincide).
  const recaudosDeEstaEmpresa = useMemo(() => {
    if (!empresa) return [];
    const nombreNormalizado = normalizar(empresa.empresaNombre);
    return recaudos
      .filter(r => normalizar(r.empresaNombre) === nombreNormalizado)
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [recaudos, empresa]);

  if (!empresa) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <p className="text-lg font-semibold text-muted-foreground">
          No hay facturas de esta empresa en Cartera
        </p>
        <Button variant="outline" onClick={() => navigate('/cartera')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Volver a Cartera
        </Button>
      </div>
    );
  }

  const columnasFacturas: ColumnConfig<CarteraFacturaDetalle>[] = [
    { key: 'numeroFactura', header: '# Factura', headerLabel: '# Factura' },
    {
      key: 'fechaEmision',
      header: <span className="flex items-center gap-2"><Calendar className="h-3.5 w-3.5 opacity-70" />Fecha de Emisión</span>,
      headerLabel: 'Fecha de Emisión',
      type: 'date',
      format: (value) => new Date(value).toLocaleDateString('es-CO'),
    },
    {
      key: 'fechaVencimiento',
      header: <span className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 opacity-70" />Fecha de Vencimiento</span>,
      headerLabel: 'Fecha de Vencimiento',
      type: 'date',
      format: (value) => new Date(value).toLocaleDateString('es-CO'),
    },
    {
      key: 'diasMora',
      header: 'Días de Mora',
      headerLabel: 'Días de Mora',
      type: 'number',
      render: (value: number) => (
        <span className={value > 0 ? 'text-rose-600 font-bold' : 'text-muted-foreground'}>
          {value > 0 ? `${value} días` : '—'}
        </span>
      ),
    },
    {
      key: 'estadoPago',
      header: 'Estado de Pago',
      headerLabel: 'Estado de Pago',
      render: (value: CarteraFacturaDetalle['estadoPago']) => (
        <Badge variant="outline" className={ESTADO_PAGO_BADGE[value]}>{value}</Badge>
      ),
    },
    {
      key: 'montoTotal',
      header: <span className="flex items-center gap-2"><DollarSign className="h-3.5 w-3.5 opacity-70" />Monto Total</span>,
      headerLabel: 'Monto Total',
      type: 'number',
      format: (value) => `$${(value || 0).toLocaleString('es-CO')}`,
    },
    {
      key: 'recaudo',
      header: <span className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 opacity-70" />Recaudo</span>,
      headerLabel: 'Recaudo',
      type: 'number',
      format: (value) => `$${(value || 0).toLocaleString('es-CO')}`,
      render: (value) => <span className="text-emerald-600 font-medium">${(value || 0).toLocaleString('es-CO')}</span>,
    },
    {
      key: 'saldoPendiente',
      header: <span className="flex items-center gap-2"><AlertCircle className="h-3.5 w-3.5 opacity-70" />Saldo Pendiente</span>,
      headerLabel: 'Saldo Pendiente',
      type: 'number',
      format: (value) => `$${(value || 0).toLocaleString('es-CO')}`,
      render: (value) => (
        <span className={value > 0 ? 'text-orange-600 font-bold' : 'text-muted-foreground'}>
          ${(value || 0).toLocaleString('es-CO')}
        </span>
      ),
    },
  ];

  const columnasRecaudos: ColumnConfig<Recaudo>[] = [
    {
      key: 'fecha',
      header: <span className="flex items-center gap-2"><Calendar className="h-3.5 w-3.5 opacity-70" />Fecha</span>,
      headerLabel: 'Fecha',
      type: 'date',
      format: (value) => new Date(value).toLocaleDateString('es-CO'),
    },
    {
      key: 'numeroRecaudo',
      header: <span className="flex items-center gap-2"><Hash className="h-3.5 w-3.5 opacity-70" /># Recaudo</span>,
      headerLabel: '# Recaudo',
      editable: !isMarianaOrHector,
    },
    {
      key: 'numeroFactura',
      header: <span className="flex items-center gap-2"><Hash className="h-3.5 w-3.5 opacity-70" /># Factura</span>,
      headerLabel: '# Factura',
      editable: !isMarianaOrHector,
    },
    {
      key: 'valor',
      header: <span className="flex items-center gap-2"><DollarSign className="h-3.5 w-3.5 opacity-70" />Valor</span>,
      headerLabel: 'Valor',
      type: 'number',
      editable: !isMarianaOrHector,
      format: (value) => `$${(value || 0).toLocaleString('es-CO')}`,
      render: (value) => <span className="font-bold text-emerald-600">${(value || 0).toLocaleString('es-CO')}</span>,
    },
  ];

  const handleEditRecaudo = (recaudo: Recaudo) => {
    setEditingRecaudo(recaudo);
    setDialogOpen(true);
  };

  const handleDeleteRecaudo = async (recaudo: Recaudo) => {
    if (confirm(`¿Está seguro de eliminar el recaudo "${recaudo.numeroRecaudo}"?`)) {
      await deleteRecaudo(recaudo.id);
    }
  };

  const handleCellEditRecaudo = async (rowId: string, key: string, value: unknown) => {
    await updateRecaudo(rowId, { [key]: value });
  };

  const handleNuevoRecaudo = () => {
    setEditingRecaudo(null);
    setDialogOpen(true);
  };

  return (
    <div className="flex flex-col h-full gap-4 overflow-y-auto">
      <div className="flex flex-col gap-2 shrink-0">
        <Button variant="ghost" size="sm" className="w-fit -ml-2 h-8 text-xs" onClick={() => navigate('/cartera')}>
          <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
          Volver a Cartera
        </Button>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-3">
          <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3">
            <h2 className="text-xl md:text-2xl font-bold text-foreground">{empresa.empresaNombre}</h2>
            <Badge variant="outline" className={`w-fit ${ESTADO_FINAL_BADGE[empresa.estadoFinal]}`}>
              Estado Final: {empresa.estadoFinal}
            </Badge>
          </div>
          {!isMarianaOrHector && (
            <Button size="sm" onClick={handleNuevoRecaudo} className="h-8 text-xs w-fit">
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Nuevo Recaudo
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Detalle de facturas · Fecha de vencimiento estimada a 30 días de la emisión
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 shrink-0">
        <Card className="border shadow-sm border-blue-100 bg-blue-50/10">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Valor Facturado</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <p className="text-lg font-black text-blue-900">${(empresa.valorFacturadoTotal || 0).toLocaleString('es-CO')}</p>
          </CardContent>
        </Card>
        <Card className="border shadow-sm border-green-100 bg-green-50/10">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Valor Recaudado</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <p className="text-lg font-black text-green-700">${(empresa.valorRecaudadoTotal || 0).toLocaleString('es-CO')}</p>
          </CardContent>
        </Card>
        <Card className="border shadow-sm border-orange-100 bg-orange-50/10">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Cartera Pendiente</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <p className="text-lg font-black text-orange-600">${(empresa.carteraPendienteTotal || 0).toLocaleString('es-CO')}</p>
          </CardContent>
        </Card>
      </div>

      <div className="shrink-0">
        <h3 className="text-sm font-semibold text-foreground mb-2">Facturas</h3>
        <div className="rounded-lg bg-card border border-border overflow-hidden" style={{ maxHeight: '45vh' }}>
          <ExcelTable data={empresa.facturas} columns={columnasFacturas} />
        </div>
      </div>

      <div className="shrink-0 pb-4">
        <h3 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
          <Wallet className="h-3.5 w-3.5 opacity-70" />
          Recaudos registrados a nombre de esta empresa
        </h3>
        <div className="rounded-lg bg-card border border-border overflow-hidden" style={{ maxHeight: '35vh' }}>
          <ExcelTable
            data={recaudosDeEstaEmpresa}
            columns={columnasRecaudos}
            onEdit={!isMarianaOrHector ? handleEditRecaudo : undefined}
            onDelete={!isMarianaOrHector ? handleDeleteRecaudo : undefined}
            onCellEdit={!isMarianaOrHector ? handleCellEditRecaudo : undefined}
          />
        </div>
      </div>

      <RecaudoDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditingRecaudo(null); }}
        recaudo={editingRecaudo}
      />
    </div>
  );
}
