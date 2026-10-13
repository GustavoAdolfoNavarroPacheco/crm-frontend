import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, fmtPct, pct, plural } from '@/components/shared/metricas/formatos';
import { Badge } from '@/components/ui/badge';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { ColumnConfig, CarteraEmpresaResumen, EstadoFinalCartera } from '@/types';
import { Hash, DollarSign, CheckCircle2, AlertCircle, Building2, Wallet, Receipt } from 'lucide-react';
import { useCartera } from '@/features/finanzas/hooks/useCartera';
import { useData } from '@/contexts/DataContext';
import { EsqueletoKpis, EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';
import { formatCurrency } from '@/lib/utils';
import { PageHeader } from '@/components/shared/PageHeader';

interface CarteraRow extends CarteraEmpresaResumen {
  id: string;
}

const ESTADO_BADGE: Record<EstadoFinalCartera, string> = {
  'Pagado': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'Al día': 'bg-primary/15 text-primary border-primary/30',
  'En mora': 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
};

export default function CarteraPage() {
  const navigate = useNavigate();
  const resumenPorEmpresa = useCartera();
  const { estaCargada } = useData();
  const cargando = !estaCargada('facturas') || !estaCargada('recaudos');
  const vista = usePreferenciasTabla('cartera:tabla:empresas');

  const rows: CarteraRow[] = useMemo(
    () => resumenPorEmpresa.map(r => ({ ...r, id: r.empresaId })),
    [resumenPorEmpresa]
  );

  const totales = useMemo(() => ({
    valorFacturadoTotal: rows.reduce((sum, r) => sum + r.valorFacturadoTotal, 0),
    valorRecaudadoTotal: rows.reduce((sum, r) => sum + r.valorRecaudadoTotal, 0),
    carteraPendienteTotal: rows.reduce((sum, r) => sum + r.carteraPendienteTotal, 0),
  }), [rows]);

  const porcentajeRecaudado = pct(totales.valorRecaudadoTotal, totales.valorFacturadoTotal);
  const empresasEnMora = rows.filter(r => r.estadoFinal === 'En mora').length;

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
      format: (value) => formatCurrency(value),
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
      format: (value) => formatCurrency(value),
      render: (value) => <span className="text-blue-700 dark:text-blue-400 font-medium">{formatCurrency(value)}</span>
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
      format: (value) => formatCurrency(value),
      render: (value) => (
        <span className={value > 0 ? 'text-blue-700 dark:text-blue-400 font-bold' : 'text-muted-foreground'}>
          {formatCurrency(value)}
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
    <div className="flex flex-col h-full gap-4 min-w-fit">
      <PageHeader
        icon={Wallet}
        title="Cartera"
        description={`Vista por empresa. Haga clic en una fila para ver el detalle de sus facturas. Solo incluye facturas de ${new Date().getFullYear()}.`}
      />

      {cargando ? (
        <EsqueletoKpis cantidad={3} />
      ) : (
        <KpiGrid>
          <KpiCard
            indice={0}
            icon={Receipt}
            label="Total facturado"
            value={totales.valorFacturadoTotal}
            formato={fmtCOP}
            contexto={plural(rows.length, 'empresa', 'empresas')}
          />
          <KpiCard
            indice={1}
            icon={CheckCircle2}
            label="Total recaudado"
            value={totales.valorRecaudadoTotal}
            formato={fmtCOP}
            progreso={{ porcentaje: porcentajeRecaudado, etiqueta: `${fmtPct(porcentajeRecaudado)} de lo facturado` }}
          />
          <KpiCard
            indice={2}
            icon={AlertCircle}
            label="Cartera pendiente"
            value={totales.carteraPendienteTotal}
            formato={fmtCOP}
            contexto={empresasEnMora > 0 ? plural(empresasEnMora, 'empresa en mora', 'empresas en mora') : 'Sin empresas en mora'}
          />
        </KpiGrid>
      )}

      <StickyToolbar>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <MenuVistaTabla columnas={columns} preferencias={vista} />
        </div>
      </StickyToolbar>

      <div className="flex-1 min-h-0">
        {cargando ? (
          <EsqueletoTabla filas={10} columnas={6} />
        ) : (
          <div className="h-full animate-in fade-in-0 duration-500">
            <ExcelTable
              data={rows}
              columns={columns}
              vista={vista}
              onRowClick={(row) => navigate(`/fullservice/cartera/${row.empresaId}`)}
              headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
              headerInverted
            />
          </div>
        )}
      </div>
    </div>
  );
}
