import { construirHojaEstilizada, descargarLibroEstilizado } from '@/lib/excelExport';
import { formatHora12h } from './agendamientosHubuxData';
import { ReporteOcupacionHubux, horasAgendamiento } from './ocupacionHubuxData';

const formatoDiaCorto = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: '2-digit', month: '2-digit' });
const formatoDiaSemana = new Intl.DateTimeFormat('es-CO', { weekday: 'long' });
const formatoFecha = new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });

function aFecha(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Descarga el Excel de ocupación del rango: resumen por espacio, ocupación diaria (espacio × día)
 * y el detalle de cada agendamiento. `nombreOportunidad` resuelve el cliente de la oportunidad
 * relacionada, si la hay.
 */
export function exportarOcupacionHubuxExcel(reporte: ReporteOcupacionHubux, nombreOportunidad: (id: string) => string | undefined): void {
  const { dias, porEspacio, total, diario, agendamientos } = reporte;
  if (dias.length === 0) return;
  const desde = dias[0];
  const hasta = dias[dias.length - 1];
  const nombreEspacio = new Map(porEspacio.map((f) => [f.espacio.id, f.espacio.nombre]));

  const wsResumen = construirHojaEstilizada([
    {
      titulo: `Ocupación del ${formatoFecha.format(aFecha(desde))} al ${formatoFecha.format(aFecha(hasta))} (${dias.length} días)`,
      headers: ['Espacio', 'Tipo', 'Capacidad', 'Horas disponibles', 'Horas ocupadas', 'Horas bloqueadas', '% Ocupación', 'Agendamientos'],
      rows: [
        ...porEspacio.map((f) => [
          f.espacio.activo ? f.espacio.nombre : `${f.espacio.nombre} (inactivo)`,
          f.espacio.tipo,
          f.espacio.capacidad,
          f.horasDisponibles,
          f.horasOcupadas,
          f.horasBloqueadas,
          `${f.porcentaje}%`,
          f.agendamientos,
        ]),
        ['Total', '', '', total.horasDisponibles, total.horasOcupadas, total.horasBloqueadas, `${total.porcentaje}%`, total.agendamientos],
      ],
      aligns: ['left', 'left', 'center', 'center', 'center', 'center', 'center', 'center'],
    },
  ]);

  const wsDiario = construirHojaEstilizada([
    {
      titulo: 'Ocupación diaria (%) — horas reservadas o confirmadas sobre las horas de la grilla',
      headers: ['Espacio', ...dias.map((d) => formatoDiaCorto.format(aFecha(d))), 'Promedio'],
      rows: diario.map(({ espacio, porcentajes }) => [
        espacio.nombre,
        ...porcentajes,
        Math.round(porcentajes.reduce((s, p) => s + p, 0) / (porcentajes.length || 1)),
      ]),
      aligns: ['left', ...dias.map(() => 'center' as const), 'center'],
    },
  ]);

  const wsDetalle = construirHojaEstilizada([
    {
      headers: ['Fecha', 'Día', 'Espacio', 'Inicio', 'Fin', 'Horas', 'Estado', 'Cliente', 'Oportunidad', 'Observaciones', 'Creado en lote'],
      rows:
        agendamientos.length > 0
          ? agendamientos.map((a) => [
              formatoFecha.format(aFecha(a.fecha)),
              formatoDiaSemana.format(aFecha(a.fecha)),
              nombreEspacio.get(a.espacioId) ?? 'Espacio eliminado',
              formatHora12h(a.horaInicio),
              formatHora12h(a.horaFin),
              horasAgendamiento(a),
              a.estado,
              a.cliente || '—',
              (a.oportunidadId && nombreOportunidad(a.oportunidadId)) || '—',
              a.observaciones || '—',
              a.serieId ? 'Sí' : 'No',
            ])
          : [['Sin agendamientos en el rango', '', '', '', '', '', '', '', '', '', '']],
      aligns: ['center', 'left', 'left', 'center', 'center', 'center', 'center', 'left', 'left', 'left', 'center'],
    },
  ]);

  descargarLibroEstilizado(`Hubux_Ocupacion_${desde}_a_${hasta}.xlsx`, [
    { nombre: 'Resumen', ws: wsResumen },
    { nombre: 'Ocupación diaria', ws: wsDiario },
    { nombre: 'Agendamientos', ws: wsDetalle },
  ]);
}
