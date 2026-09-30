import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Sheet } from 'lucide-react';
import { toast } from '@/lib/toast';
import {
  CampoFormulario,
  ChipOpcion,
  FilaFormulario,
  FormularioDialogo,
  SeccionFormulario,
} from '@/components/shared/formulario/FormularioDialogo';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { AgendamientoHubux, sumarDiasISO } from '../data/agendamientosHubuxData';
import { MAX_DIAS_EXPORTACION_OCUPACION, calcularReporteOcupacionHubux } from '../data/ocupacionHubuxData';
import { exportarOcupacionHubuxExcel } from '../data/exportarOcupacionHubux';
import { useOportunidadesHubux } from '../data/oportunidadesHubuxStore';

interface ExportarOcupacionHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Todos los espacios (el reporte incluye inactivos que tuvieron uso en el rango). */
  espacios: EspacioHubux[];
  agendamientos: AgendamientoHubux[];
  /** Día que se está viendo en la grilla: referencia de "Esta semana" / "Este mes". */
  fechaReferencia: string;
}

type Rango = { desde: string; hasta: string };

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function aFecha(fecha: string): Date {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Rangos rápidos, relativos al día que se está viendo en la grilla. */
function rangosRapidos(referencia: string): { id: string; etiqueta: string; rango: Rango }[] {
  const ref = aFecha(referencia);
  const lunes = sumarDiasISO(referencia, -((ref.getDay() + 6) % 7));
  const inicioMes = iso(new Date(ref.getFullYear(), ref.getMonth(), 1));
  const finMes = iso(new Date(ref.getFullYear(), ref.getMonth() + 1, 0));
  const inicioMesAnterior = iso(new Date(ref.getFullYear(), ref.getMonth() - 1, 1));
  const finMesAnterior = iso(new Date(ref.getFullYear(), ref.getMonth(), 0));
  return [
    { id: 'semana', etiqueta: 'Esta semana', rango: { desde: lunes, hasta: sumarDiasISO(lunes, 6) } },
    { id: 'mes', etiqueta: 'Este mes', rango: { desde: inicioMes, hasta: finMes } },
    { id: 'mes-anterior', etiqueta: 'Mes anterior', rango: { desde: inicioMesAnterior, hasta: finMesAnterior } },
    { id: 'proximos-30', etiqueta: 'Próximos 30 días', rango: { desde: referencia, hasta: sumarDiasISO(referencia, 29) } },
  ];
}

/**
 * Excel de ocupación detallado (pedido en la encuesta del área: "Excel de oportunidades y
 * ocupación"): resumen por espacio, ocupación diaria espacio × día y el detalle de cada
 * agendamiento del rango elegido. Antes de descargar muestra qué va a contener.
 */
export function ExportarOcupacionHubuxDialog({ open, onOpenChange, espacios, agendamientos, fechaReferencia }: ExportarOcupacionHubuxDialogProps) {
  const oportunidades = useOportunidadesHubux();
  const rapidos = useMemo(() => rangosRapidos(fechaReferencia), [fechaReferencia]);
  const [rango, setRango] = useState<Rango>(rapidos[1].rango);
  const [intentado, setIntentado] = useState(false);

  useEffect(() => {
    if (open) {
      setRango(rapidos[1].rango);
      setIntentado(false);
    }
  }, [open, rapidos]);

  const invertido = !!rango.desde && !!rango.hasta && rango.desde > rango.hasta;
  const dias = !rango.desde || !rango.hasta || invertido
    ? 0
    : Math.round((aFecha(rango.hasta).getTime() - aFecha(rango.desde).getTime()) / 86_400_000) + 1;
  const demasiadoLargo = dias > MAX_DIAS_EXPORTACION_OCUPACION;

  const reporte = useMemo(
    () => (dias > 0 && !demasiadoLargo ? calcularReporteOcupacionHubux(agendamientos, espacios, rango.desde, rango.hasta) : null),
    [agendamientos, espacios, rango, dias, demasiadoLargo],
  );

  const errores = {
    desde: intentado && !rango.desde && 'Elige la fecha inicial.',
    hasta:
      (intentado && !rango.hasta && 'Elige la fecha final.') ||
      (invertido && 'Debe ser igual o posterior a la fecha inicial.') ||
      (demasiadoLargo && `El rango máximo es de ${MAX_DIAS_EXPORTACION_OCUPACION} días.`),
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!reporte) return;
    const nombreOportunidad = (id: string) => oportunidades.find((o) => o.id === id)?.cliente;
    exportarOcupacionHubuxExcel(reporte, nombreOportunidad);
    toast.success('Excel de ocupación descargado', {
      description: `${reporte.dias.length} días · ${reporte.total.agendamientos} agendamientos`,
    });
    onOpenChange(false);
  };

  const rapidoActivo = rapidos.find((r) => r.rango.desde === rango.desde && r.rango.hasta === rango.hasta)?.id;

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={FileSpreadsheet}
      titulo="Exportar ocupación"
      descripcion="Descarga un Excel con la ocupación de cada espacio y el detalle de los agendamientos."
      tamano="sm"
      onSubmit={handleSubmit}
      textoEnviar="Descargar Excel"
      deshabilitado={invertido || demasiadoLargo}
    >
      <SeccionFormulario titulo="Periodo">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Rangos rápidos">
          {rapidos.map((r) => (
            <ChipOpcion key={r.id} activo={rapidoActivo === r.id} onClick={() => setRango(r.rango)}>
              {r.etiqueta}
            </ChipOpcion>
          ))}
        </div>
        <FilaFormulario>
          <CampoFormulario id="exp-desde" label="Desde" requerido error={errores.desde}>
            <InputFecha
              id="exp-desde"
              value={rango.desde}
              onChange={(e) => setRango((r) => ({ ...r, desde: e.target.value }))}
              aria-invalid={!!errores.desde}
            />
          </CampoFormulario>
          <CampoFormulario id="exp-hasta" label="Hasta" requerido error={errores.hasta}>
            <InputFecha
              id="exp-hasta"
              value={rango.hasta}
              min={rango.desde || undefined}
              onChange={(e) => setRango((r) => ({ ...r, hasta: e.target.value }))}
              aria-invalid={!!errores.hasta}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      {reporte && (
        <SeccionFormulario titulo="El archivo tendrá">
          <dl className="grid grid-cols-3 gap-2" aria-live="polite">
            {[
              { etiqueta: 'Días', valor: reporte.dias.length },
              { etiqueta: 'Agendamientos', valor: reporte.total.agendamientos },
              { etiqueta: 'Ocupación', valor: `${reporte.total.porcentaje}%` },
            ].map((d) => (
              <div key={d.etiqueta} className="rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                <dt className="text-xs text-muted-foreground">{d.etiqueta}</dt>
                <dd className="text-lg font-semibold tabular-nums text-foreground">{d.valor}</dd>
              </div>
            ))}
          </dl>
          <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
            {[
              `Resumen: horas disponibles, ocupadas y bloqueadas de ${reporte.porEspacio.length} espacios`,
              'Ocupación diaria: % de cada espacio en cada día',
              'Agendamientos: fecha, horario, estado, cliente y oportunidad de cada uno',
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <Sheet className="mt-px h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </SeccionFormulario>
      )}
    </FormularioDialogo>
  );
}
