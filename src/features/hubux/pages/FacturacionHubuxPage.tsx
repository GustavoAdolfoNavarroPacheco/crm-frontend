import { useMemo, useState } from 'react';
import { Download, FileCheck2, Undo2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import {
  OportunidadHubux,
  calcularMetricasHubux,
  formatMonedaCop,
} from '../data/oportunidadesHubuxData';
import { useOportunidadesHubux, cambiarEtapaOportunidadHubux } from '../data/oportunidadesHubuxStore';

/** Facturación de Hubux — NO tiene relación con la Facturación de FullService
 * (features/finanzas/pages/FacturacionPage.tsx, colección Firestore "facturas", bot de backend):
 * esa es un sistema real de facturas/cobranza de empresas. Esta es, tal como pide §07 del plan
 * (entregas/Hubux_Plan_Desarrollo.html), solo una vista filtrada de las propias oportunidades de
 * Hubux en etapa "Cerrado"/"Facturado", con el botón de una sola acción para avanzar/revertir y
 * exportar a Excel — reutiliza hubux_oportunidades, sin colección ni datos propios. */
export default function FacturacionHubuxPage() {
  const oportunidades = useOportunidadesHubux();
  const [cambiandoId, setCambiandoId] = useState<string | null>(null);

  const listasParaFacturar = useMemo(
    () => oportunidades.filter((op) => op.etapa === 'Cerrado' || op.etapa === 'Facturado'),
    [oportunidades],
  );

  const metricas = useMemo(() => calcularMetricasHubux(oportunidades), [oportunidades]);

  const handleCambiarEstado = async (oportunidad: OportunidadHubux, nuevaEtapa: 'Cerrado' | 'Facturado') => {
    try {
      setCambiandoId(oportunidad.id);
      await cambiarEtapaOportunidadHubux(oportunidad, nuevaEtapa);
      toast.success(nuevaEtapa === 'Facturado' ? `"${oportunidad.cliente}" marcada como facturada` : `"${oportunidad.cliente}" revertida a cerrado`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo actualizar el estado', { description: message });
    } finally {
      setCambiandoId(null);
    }
  };

  const handleExportExcel = () => {
    const dataToExport = listasParaFacturar.map((op) => ({
      Cliente: op.cliente,
      Espacio: op.tipoEspacio,
      'Fecha Evento': op.fechaEvento || '',
      Valor: op.valor,
      Estado: op.etapa,
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Facturación Hubux');
    XLSX.writeFile(wb, `Hubux_Facturacion_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const columns: ColumnConfig<OportunidadHubux>[] = [
    {
      key: 'cliente',
      header: 'Cliente',
      render: (value) => <span className="font-semibold text-foreground">{value}</span>,
    },
    { key: 'tipoEspacio', header: 'Espacio', headerLabel: 'Espacio' },
    { key: 'fechaEvento', header: 'Fecha Evento', render: (value) => value || '—' },
    {
      key: 'valor',
      header: 'Valor',
      type: 'number',
      render: (value) => <span className="font-bold text-foreground">{formatMonedaCop(value)}</span>,
    },
    {
      key: 'etapa',
      header: 'Estado',
      render: (value: OportunidadHubux['etapa']) => (
        <span
          className={
            value === 'Facturado'
              ? 'inline-flex items-center rounded-full border border-violet-400/40 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300'
              : 'inline-flex items-center rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300'
          }
        >
          {value}
        </span>
      ),
    },
    {
      key: 'id',
      header: '',
      headerLabel: 'Acción',
      render: (_value, row) =>
        row.etapa === 'Cerrado' ? (
          <Button
            type="button"
            size="sm"
            className="h-7 gap-1.5 text-[11px]"
            disabled={cambiandoId === row.id}
            onClick={() => handleCambiarEstado(row, 'Facturado')}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Marcar facturado
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-[11px] text-muted-foreground"
            disabled={cambiandoId === row.id}
            onClick={() => handleCambiarEstado(row, 'Cerrado')}
          >
            <Undo2 className="h-3.5 w-3.5" />
            Revertir a cerrado
          </Button>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* El título "Facturación" ya no se repite aquí: lo muestra la barra superior (TopNavbar). */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">
            Listas para facturar · {formatMonedaCop(metricas.totalPorFacturar)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Ya facturado: {formatMonedaCop(metricas.totalFacturado)}
          </p>
        </div>
        <Button type="button" variant="outline" className="gap-1.5 bg-card" onClick={handleExportExcel}>
          <Download className="h-4 w-4" />
          Exportar a Excel
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <ExcelTable
          data={listasParaFacturar}
          columns={columns}
          headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
          headerInverted
        />
      </div>
    </div>
  );
}
