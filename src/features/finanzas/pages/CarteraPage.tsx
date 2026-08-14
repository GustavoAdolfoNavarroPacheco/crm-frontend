import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig, CarteraEmpresaResumen, EstadoFinalCartera } from '@/types';
import { Hash, DollarSign, CheckCircle2, AlertCircle, Building2 } from 'lucide-react';
import { useCartera } from '@/features/finanzas/hooks/useCartera';

interface CarteraRow extends CarteraEmpresaResumen {
  id: string;
}

const ESTADO_BADGE: Record<EstadoFinalCartera, string> = {
  'Pagado': 'bg-blue-500/20 text-blue-900 dark:text-blue-100 border-blue-400/40',
  'Al día': 'bg-blue-300/20 text-blue-900 dark:text-blue-200 border-blue-300/40',
  'En mora': 'bg-black-300/20 text-black-400 dark:text-black-100 border-black-300/40',
};

export default function CarteraPage() {
  const navigate = useNavigate();
  const resumenPorEmpresa = useCartera();

  const rows: CarteraRow[] = useMemo(
    () => resumenPorEmpresa.map(r => ({ ...r, id: r.empresaId })),
    [resumenPorEmpresa]
  );

  const totales = useMemo(() => ({
    valorFacturadoTotal: rows.reduce((sum, r) => sum + r.valorFacturadoTotal, 0),
    valorRecaudadoTotal: rows.reduce((sum, r) => sum + r.valorRecaudadoTotal, 0),
    carteraPendienteTotal: rows.reduce((sum, r) => sum + r.carteraPendienteTotal, 0),
  }), [rows]);

  const columns: ColumnConfig<CarteraRow>[] = [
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
      key: 'valorFacturadoTotal',
      header: (
        <span className="flex items-center gap-2">
          <Hash className="h-3.5 w-3.5 opacity-70" />
          Valor Facturado
        </span>
      ),
      headerLabel: 'Valor Facturado',
      type: 'number',
      format: (value) => `$${(value || 0).toLocaleString('es-CO')}`,
    },
    {
      key: 'valorRecaudadoTotal',
      header: (
        <span className="flex items-center gap-2">
          <CheckCircle2 className="h-3.5 w-3.5 opacity-70" />
          Valor Recaudado
        </span>
      ),
      headerLabel: 'Valor Recaudado',
      type: 'number',
      format: (value) => `$${(value || 0).toLocaleString('es-CO')}`,
      render: (value) => <span className="text-blue-500 font-medium">${(value || 0).toLocaleString('es-CO')}</span>
    },
    {
      key: 'carteraPendienteTotal',
      header: (
        <span className="flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5 opacity-70" />
          Cartera Pendiente
        </span>
      ),
      headerLabel: 'Cartera Pendiente',
      type: 'number',
      format: (value) => `$${(value || 0).toLocaleString('es-CO')}`,
      render: (value) => (
        <span className={value > 0 ? 'text-blue-400 font-bold' : 'text-muted-foreground'}>
          ${(value || 0).toLocaleString('es-CO')}
        </span>
      )
    },
    {
      key: 'estadoFinal',
      header: (
        <span className="flex items-center gap-2">
          <DollarSign className="h-3.5 w-3.5 opacity-70" />
          Estado Final
        </span>
      ),
      headerLabel: 'Estado Final',
      render: (value: EstadoFinalCartera) => (
        <Badge variant="outline" className={ESTADO_BADGE[value]}>{value}</Badge>
      ),
    },
  ];

  return (
    <div className="flex flex-col h-full gap-4 overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4 shrink-0">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-foreground">Cartera</h2>
          <p className="text-sm text-muted-foreground">
            Vista por empresa. Haga clic en una fila para ver el detalle de sus facturas.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 shrink-0">
        <Card className="border shadow-sm border-border bg-card">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Total Facturado
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <p className="text-lg font-black text-primary">${(totales.valorFacturadoTotal || 0).toLocaleString('es-CO')}</p>
          </CardContent>
        </Card>
        <Card className="border shadow-sm border-border bg-card">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Total Recaudado
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <p className="text-lg font-black text-blue-500">${(totales.valorRecaudadoTotal || 0).toLocaleString('es-CO')}</p>
          </CardContent>
        </Card>
        <Card className="border shadow-sm border-border bg-card">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Cartera Pendiente
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <p className="text-lg font-black text-blue-400">${(totales.carteraPendienteTotal || 0).toLocaleString('es-CO')}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex-1 min-h-0 rounded-lg bg-card border border-border overflow-hidden">
        <ExcelTable
          data={rows}
          columns={columns}
          onRowClick={(row) => navigate(`/cartera/${row.empresaId}`)}
        />
      </div>
    </div>
  );
}
