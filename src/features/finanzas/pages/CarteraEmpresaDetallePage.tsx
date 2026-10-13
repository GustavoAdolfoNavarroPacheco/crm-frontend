import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, CheckCircle2, DollarSign, AlertCircle, Plus, Hash, Wallet, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, fmtPct, pct, plural } from '@/components/shared/metricas/formatos';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { ColumnConfig, CarteraFacturaDetalle, EstadoFinalCartera, Recaudo } from '@/types';
import { useCartera } from '@/features/finanzas/hooks/useCartera';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { RecaudoDialog } from '@/features/finanzas/components/RecaudoDialog';
import { formatCurrency } from '@/lib/utils';

const ESTADO_FINAL_BADGE: Record<EstadoFinalCartera, string> = {
  'Pagado': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'Al día': 'bg-primary/15 text-primary border-primary/30',
  'En mora': 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
};

const ESTADO_PAGO_BADGE: Record<CarteraFacturaDetalle['estadoPago'], string> = {
  'Pagado': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'Pendiente': 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
};

function normalizar(v?: string) {
  return String(v || '').trim().toUpperCase();
}

export default function CarteraEmpresaDetallePage() {
  const { empresaId } = useParams<{ empresaId: string }>();
  const navigate = useNavigate();
  const resumenPorEmpresa = useCartera();
  const { recaudos, facturas, empresas, updateRecaudo, deleteRecaudo } = useData();
  const { canModify } = useAuth();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecaudo, setEditingRecaudo] = useState<Recaudo | null>(null);
  const vistaFacturas = usePreferenciasTabla('cartera:tabla:facturas');
  const vistaRecaudos = usePreferenciasTabla('cartera:tabla:recaudos');

  const empresa = useMemo(
    () => resumenPorEmpresa.find(e => e.empresaId === empresaId),
    [resumenPorEmpresa, empresaId]
  );

  // Nombre de la ficha de la empresa (Empresas): las facturas y recaudos del bot pueden traer
  // variantes del nombre ("MPI" / razón social), así que no se toma el de la primera factura.
  const nombreEmpresa = empresas.find(e => e.id === empresaId)?.nombre || empresa?.empresaNombre || '';

  // Recaudos de esta empresa: los de cualquiera de sus números de factura (el mismo criterio con
  // el que Cartera los aplica a cada factura) más los registrados con cualquiera de los nombres
  // con que aparece la empresa en sus facturas. Antes se filtraba solo por el nombre de la
  // primera factura, y si el bot guardó el recaudo con otra variante del nombre la tabla quedaba
  // vacía aunque el recaudo sí estuviera aplicado arriba.
  const recaudosDeEstaEmpresa = useMemo(() => {
    if (!empresa) return [];
    const numeros = new Set(empresa.facturas.map(f => normalizar(String(f.numeroFactura))));
    const nombres = new Set(
      facturas.filter(f => f.empresaId === empresa.empresaId).map(f => normalizar(f.empresaNombre)).filter(Boolean),
    );
    if (nombreEmpresa) nombres.add(normalizar(nombreEmpresa));
    return recaudos
      .filter(r => numeros.has(normalizar(String(r.numeroFactura))) || nombres.has(normalizar(r.empresaNombre)))
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [recaudos, facturas, empresa, nombreEmpresa]);

  if (!empresa) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <p className="text-lg font-semibold text-muted-foreground">
          No hay facturas de esta empresa en Cartera
        </p>
        <Button variant="outline" onClick={() => navigate('/fullservice/cartera')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Volver a Cartera
        </Button>
      </div>
    );
  }

  const porcentajeRecaudado = pct(empresa.valorRecaudadoTotal, empresa.valorFacturadoTotal);
  const facturasVencidas = empresa.facturas.filter(f => f.diasMora > 0 && f.saldoPendiente > 0).length;

  const columnasFacturas: ColumnConfig<CarteraFacturaDetalle>[] = [
    { key: 'numeroFactura', header: '# Factura', headerLabel: '# Factura', format: (value) => String(value ?? '') },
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
        <span className={value > 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-muted-foreground'}>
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
      format: (value) => formatCurrency(value),
    },
    {
      key: 'recaudo',
      header: <span className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 opacity-70" />Recaudo</span>,
      headerLabel: 'Recaudo',
      type: 'number',
      format: (value) => formatCurrency(value),
      render: (value) => <span className="text-blue-700 dark:text-blue-400 font-medium">{formatCurrency(value)}</span>,
    },
    {
      key: 'saldoPendiente',
      header: <span className="flex items-center gap-2"><AlertCircle className="h-3.5 w-3.5 opacity-70" />Saldo Pendiente</span>,
      headerLabel: 'Saldo Pendiente',
      type: 'number',
      format: (value) => formatCurrency(value),
      render: (value: number) =>
        value < 0 ? (
          <span className="flex flex-col leading-tight">
            <span className="text-muted-foreground">{formatCurrency(0)}</span>
            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">a favor {formatCurrency(-value)}</span>
          </span>
        ) : (
          <span className={value > 0 ? 'text-blue-700 dark:text-blue-400 font-bold' : 'text-muted-foreground'}>
            {formatCurrency(value)}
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
      editable: canModify,
      format: (value) => String(value ?? ''),
    },
    {
      key: 'numeroFactura',
      header: <span className="flex items-center gap-2"><Hash className="h-3.5 w-3.5 opacity-70" /># Factura</span>,
      headerLabel: '# Factura',
      editable: canModify,
      format: (value) => String(value ?? ''),
    },
    {
      key: 'valor',
      header: <span className="flex items-center gap-2"><DollarSign className="h-3.5 w-3.5 opacity-70" />Valor</span>,
      headerLabel: 'Valor',
      type: 'number',
      editable: canModify,
      format: (value) => formatCurrency(value),
      render: (value) => <span className="font-bold text-blue-700 dark:text-blue-400">{formatCurrency(value)}</span>,
    },
  ];

  const handleEditRecaudo = (recaudo: Recaudo) => {
    setEditingRecaudo(recaudo);
    setDialogOpen(true);
  };

  const handleDeleteRecaudo = async (recaudo: Recaudo) => {
    await deleteRecaudo(recaudo.id);
  };

  const handleCellEditRecaudo = async (rowId: string, key: string, value: unknown) => {
    await updateRecaudo(rowId, { [key]: value });
  };

  const handleNuevoRecaudo = () => {
    setEditingRecaudo(null);
    setDialogOpen(true);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 shrink-0">
        <Button variant="ghost" size="sm" className="w-fit -ml-2 h-8 text-xs" onClick={() => navigate('/fullservice/cartera')}>
          <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
          Volver a Cartera
        </Button>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-3">
          <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3">
            <h2 className="text-xl md:text-2xl font-bold text-foreground">{nombreEmpresa}</h2>
            <Badge variant="outline" className={`w-fit ${ESTADO_FINAL_BADGE[empresa.estadoFinal]}`}>
              Estado Final: {empresa.estadoFinal}
            </Badge>
          </div>
          {canModify && (
            <Button size="sm" onClick={handleNuevoRecaudo} className="h-8 text-xs w-fit">
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Nuevo Recaudo
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Detalle de facturas de {new Date().getFullYear()} · Fecha de vencimiento estimada a 30 días de la emisión
        </p>
      </div>

      <KpiGrid>
        <KpiCard
          indice={0}
          icon={Receipt}
          label="Valor facturado"
          value={empresa.valorFacturadoTotal}
          formato={fmtCOP}
          contexto={`${plural(empresa.facturas.length, 'factura', 'facturas')} en ${new Date().getFullYear()}`}
        />
        <KpiCard
          indice={1}
          icon={CheckCircle2}
          label="Valor recaudado"
          value={empresa.valorRecaudadoTotal}
          formato={fmtCOP}
          progreso={{ porcentaje: porcentajeRecaudado, etiqueta: `${fmtPct(porcentajeRecaudado)} de lo facturado` }}
        />
        <KpiCard
          indice={2}
          icon={AlertCircle}
          label="Cartera pendiente"
          value={empresa.carteraPendienteTotal}
          formato={fmtCOP}
          contexto={facturasVencidas > 0 ? plural(facturasVencidas, 'factura vencida', 'facturas vencidas') : 'Sin facturas vencidas'}
        />
      </KpiGrid>

      <div className="shrink-0">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">Facturas</h3>
          <MenuVistaTabla columnas={columnasFacturas} preferencias={vistaFacturas} />
        </div>
        <ExcelTable data={empresa.facturas} columns={columnasFacturas} vista={vistaFacturas} />
      </div>

      <div className="shrink-0 pb-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Wallet className="h-3.5 w-3.5 opacity-70" />
            Recaudos registrados a nombre de esta empresa
          </h3>
          <MenuVistaTabla columnas={columnasRecaudos} preferencias={vistaRecaudos} />
        </div>
        <ExcelTable
          data={recaudosDeEstaEmpresa}
          columns={columnasRecaudos}
          vista={vistaRecaudos}
          onEdit={canModify ? handleEditRecaudo : undefined}
          onDelete={canModify ? handleDeleteRecaudo : undefined}
          deleteConfirmTitle="Eliminar recaudo"
          deleteConfirmDescription={(recaudo) => `¿Está seguro de eliminar el recaudo "${recaudo.numeroRecaudo}"?`}
          onCellEdit={canModify ? handleCellEditRecaudo : undefined}
        />
      </div>

      <RecaudoDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditingRecaudo(null); }}
        recaudo={editingRecaudo}
      />
    </div>
  );
}
