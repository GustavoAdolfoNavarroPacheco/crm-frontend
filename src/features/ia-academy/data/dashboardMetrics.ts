// Métricas reales del Dashboard de IA Academy — reemplaza al antiguo mockData.ts: todo se calcula en
// vivo a partir de Formaciones, Sesiones y Estudiantes (Firestore), no de valores fijos.
//
// Dos adaptaciones honestas frente al mock anterior (documentadas para no sorprender):
// - "ROL TOP" (rol de estudiante) no existe en el modelo real de Estudiante — se reemplazó
//   por "MODALIDAD TOP" (Presencial/Virtual/Híbrida), calculable de verdad desde Sesion.
// - "Estados de clientes" usa los 5 estados reales de Estudiante (Sin iniciar/Inscrito/En
//   formación/Formado/Retirado) en vez de los 6 inventados del mock ("Interesados"/"Desertó"
//   no existen en el modelo real).
import { useMemo } from 'react';
import { CHART_COLORS } from '@/lib/chartColors';
import { useFormaciones } from './formacionesStore';
import { useSesiones } from './sesionesStore';
import { useEstudiantes } from './estudiantesStore';
import { Estudiante } from './estudiantesData';
import { useDashboardPeriod } from './dashboardPeriodContext';

const MES_ABREV = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// "1 sept 2026" -> timestamp; Infinity si no matchea (para que quede al final al ordenar).
function parseFechaCortaAMs(fecha: string): number {
  const match = fecha.match(/^(\d{1,2})\s+([a-zéí]+)\.?\s+(\d{4})$/i);
  if (!match) return Infinity;
  const [, dd, mesRaw, yyyy] = match;
  const mes = MES_ABREV.indexOf(mesRaw.toLowerCase().slice(0, 3));
  if (mes === -1) return Infinity;
  return new Date(Number(yyyy), mes, Number(dd)).getTime();
}

// "1 sept 2026" -> { month, year } para comparar contra el período del filtro del dashboard.
function mesAnioFechaCorta(fecha: string): { month: number; year: number } | null {
  const match = fecha.match(/^(\d{1,2})\s+([a-zéí]+)\.?\s+(\d{4})$/i);
  if (!match) return null;
  const [, , mesRaw, yyyy] = match;
  const mes = MES_ABREV.indexOf(mesRaw.toLowerCase().slice(0, 3));
  if (mes === -1) return null;
  return { month: mes, year: Number(yyyy) };
}

// "5/8/2026" (inscritoDesde) -> { month, year }.
function mesAnioFechaDMY(fecha: string): { month: number; year: number } | null {
  const match = fecha.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const [, , mm, yyyy] = match;
  return { month: Number(mm) - 1, year: Number(yyyy) };
}

function enPeriodo(
  fecha: string | null | undefined,
  parser: (f: string) => { month: number; year: number } | null,
  month: number,
  year: number,
): boolean {
  if (!fecha) return false;
  const parsed = parser(fecha);
  return parsed !== null && parsed.month === month && parsed.year === year;
}

function toMinutes(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export interface FormacionActivaMetric {
  nombre: string;
  sesionesCompletadas: number;
  sesionesTotales: number;
  proximaSesion: string;
}

/** División segura: 0% en vez de NaN/Infinity cuando sesionesTotales es 0. */
export function getFormacionAvance(f: FormacionActivaMetric): number {
  return f.sesionesTotales > 0 ? (f.sesionesCompletadas / f.sesionesTotales) * 100 : 0;
}

export function useDashboardMetrics() {
  const formaciones = useFormaciones();
  const sesiones = useSesiones();
  const estudiantes = useEstudiantes();
  const { month, year } = useDashboardPeriod();

  return useMemo(() => {
    // --- Filtro de período: el mes/año elegido en el DashboardHeader acota las métricas de
    // ACTIVIDAD del período (sesiones dictadas, ingresos y matrículas de ese mes). El Performance
    // Hub (formacionesActivas) es deliberadamente la EXCEPCIÓN: muestra el estado actual real de
    // las formaciones activas, no un corte histórico — no existe snapshot histórico de estado
    // por formación, así que filtrarlo por período daría una foto falsa de "cómo iba" en el
    // pasado en vez de cómo va ahora.
    const sesionesPeriodo = sesiones.filter((s) => enPeriodo(s.fecha, mesAnioFechaCorta, month, year));
    const formacionesPeriodo = formaciones.filter((f) => enPeriodo(f.fechaInicio, mesAnioFechaCorta, month, year));
    const estudiantesPeriodo = estudiantes.filter((e) =>
      enPeriodo(e.inscritoDesde, mesAnioFechaDMY, month, year),
    );

    // --- Horas por Trainer: horas dictadas en el período (repartidas si hay varios
    // responsables) + estudiantes vinculados a las formaciones que dirige (roster total, no
    // acotado al período: es un conteo de "a quién forma", no de actividad del mes). ---
    const porTrainer = new Map<string, { horas: number; estudiantes: Set<string> }>();
    sesionesPeriodo.forEach((s) => {
      if (!s.responsable || s.responsable === 'Sin asignar') return;
      const nombres = s.responsable.split(',').map((n) => n.trim()).filter(Boolean);
      if (nombres.length === 0) return;
      const minutos = Math.max(0, toMinutes(s.horaFin) - toMinutes(s.horaInicio));
      nombres.forEach((nombre) => {
        const entry = porTrainer.get(nombre) ?? { horas: 0, estudiantes: new Set<string>() };
        entry.horas += minutos / 60 / nombres.length;
        porTrainer.set(nombre, entry);
      });
    });
    formaciones.forEach((f) => {
      if (!f.trainer) return;
      const entry = porTrainer.get(f.trainer) ?? { horas: 0, estudiantes: new Set<string>() };
      estudiantes.filter((e) => e.formacionNombre === f.nombre).forEach((e) => entry.estudiantes.add(e.id));
      porTrainer.set(f.trainer, entry);
    });
    const totalHoras = Array.from(porTrainer.values()).reduce((acc, v) => acc + v.horas, 0);
    const trainersHoras = Array.from(porTrainer.entries())
      .map(([nombre, v], idx) => ({
        nombre,
        horas: Math.round(v.horas * 10) / 10,
        estudiantes: v.estudiantes.size,
        porcentaje: totalHoras > 0 ? Math.round((v.horas / totalHoras) * 100) : 0,
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }))
      .sort((a, b) => b.horas - a.horas);

    // --- Performance Hub: formaciones "activas" = no Finalizada/Cancelada ---
    const activas = formaciones.filter((f) => f.estado !== 'Finalizada' && f.estado !== 'Cancelada');
    const formacionesActivas: FormacionActivaMetric[] = activas.map((f) => {
      const sesionesForm = sesiones.filter((s) => s.formacionId === f.id);
      const completadas = sesionesForm.filter((s) => s.estado === 'Realizada').length;
      const proximas = sesionesForm
        .filter((s) => s.estado === 'Programada')
        .sort((a, b) => parseFechaCortaAMs(a.fecha) - parseFechaCortaAMs(b.fecha));
      return {
        nombre: f.nombre,
        sesionesCompletadas: completadas,
        sesionesTotales: f.sesionesTotales || sesionesForm.length,
        proximaSesion: proximas[0]?.fecha ?? 'Sin programar',
      };
    });

    const avancePromedio =
      formacionesActivas.length > 0
        ? formacionesActivas.reduce((acc, f) => acc + getFormacionAvance(f), 0) / formacionesActivas.length
        : 0;

    const performanceSummary = {
      avancePromedio: Math.round(avancePromedio * 10) / 10,
      activos: activas.length,
      sesionesRealizadas: sesiones.filter((s) => s.estado === 'Realizada').length,
      sesionesTotales: sesiones.length,
      ingresos: formaciones.reduce((acc, f) => acc + (f.dinero || 0), 0),
      clientes: estudiantes.length,
      // No hay todavía un dato real de calificación/satisfacción capturado en ninguna
      // parte del flujo — se deja en 0 en vez de inventar un promedio.
      promedio: 0,
    };

    // --- Ingresos: Natural (individual) vs Empresa — acotado a las formaciones que
    // iniciaron en el período seleccionado. ---
    const formsNatural = formacionesPeriodo.filter((f) => f.tipoOrganizacion === 'Natural');
    const formsEmpresa = formacionesPeriodo.filter((f) => f.tipoOrganizacion === 'Empresa');
    const ingresosNatural = formsNatural.reduce((acc, f) => acc + (f.dinero || 0), 0);
    const ingresosEmpresa = formsEmpresa.reduce((acc, f) => acc + (f.dinero || 0), 0);
    const ingresosData = [{ periodo: 'Total', individual: ingresosNatural, empresa: ingresosEmpresa }];

    const participantesNatural = formsNatural.reduce((acc, f) => acc + f.personasActuales, 0);
    const participantesEmpresa = formsEmpresa.reduce((acc, f) => acc + f.personasActuales, 0);
    const totalIngresos = ingresosNatural + ingresosEmpresa;
    const ingresosDetalle = {
      individual: {
        monto: ingresosNatural,
        porcentaje: totalIngresos > 0 ? (ingresosNatural / totalIngresos) * 100 : 0,
        costoPorParticipante: participantesNatural > 0 ? ingresosNatural / participantesNatural : 0,
        participantes: participantesNatural,
      },
      empresa: {
        monto: ingresosEmpresa,
        porcentaje: totalIngresos > 0 ? (ingresosEmpresa / totalIngresos) * 100 : 0,
        costoPorParticipante: participantesEmpresa > 0 ? ingresosEmpresa / participantesEmpresa : 0,
        participantes: participantesEmpresa,
      },
    };

    // --- En Foco: modalidad top (por sesiones del período), plan top y gratuitas (por
    // formaciones iniciadas en el período) ---
    const totalFormaciones = formacionesPeriodo.length;
    const porModalidad = new Map<string, number>();
    sesionesPeriodo.forEach((s) => porModalidad.set(s.modalidad, (porModalidad.get(s.modalidad) ?? 0) + 1));
    const modalidadTop = Array.from(porModalidad.entries()).sort((a, b) => b[1] - a[1])[0] ?? null;
    const totalSesiones = sesionesPeriodo.length;

    const odyssey = formacionesPeriodo.filter((f) => f.plan === 'Odyssey').length;
    const booster = formacionesPeriodo.filter((f) => f.plan === 'Booster').length;
    const planTop = odyssey >= booster ? { nombre: 'Odyssey', cantidad: odyssey } : { nombre: 'Booster', cantidad: booster };
    const gratuitas = formacionesPeriodo.filter((f) => f.estado === 'Gratuito' || f.dinero === 0).length;

    const focusMetrics = [
      {
        key: 'modalidad-top',
        label: 'MODALIDAD TOP',
        nombre: modalidadTop ? modalidadTop[0] : 'Sin datos',
        valor: modalidadTop ? modalidadTop[1] : 0,
        detalle:
          modalidadTop && totalSesiones > 0 ? `${Math.round((modalidadTop[1] / totalSesiones) * 100)}% de las sesiones` : 'Sin sesiones registradas',
        progreso: modalidadTop && totalSesiones > 0 ? Math.round((modalidadTop[1] / totalSesiones) * 100) : 0,
      },
      {
        key: 'tipo-plan',
        label: 'TIPO DE PLAN',
        nombre: planTop.nombre,
        valor: planTop.cantidad,
        detalle: totalFormaciones > 0 ? `${Math.round((planTop.cantidad / totalFormaciones) * 100)}% del total` : 'Sin formaciones registradas',
        progreso: totalFormaciones > 0 ? Math.round((planTop.cantidad / totalFormaciones) * 100) : 0,
      },
      {
        key: 'gratuitas',
        label: 'GRATUITAS',
        nombre: `${gratuitas} formaciones`,
        valor: gratuitas,
        detalle: totalFormaciones > 0 ? `${Math.round((gratuitas / totalFormaciones) * 100)}% sobre la base disponible` : 'Sin formaciones registradas',
        progreso: totalFormaciones > 0 ? Math.round((gratuitas / totalFormaciones) * 100) : 0,
      },
    ];

    const planesDistribucion = [
      { nombre: 'Odyssey', formaciones: odyssey },
      { nombre: 'Booster', formaciones: booster },
    ];

    // --- Resumen: estados reales de Estudiante, acotado a quienes se inscribieron en el
    // período seleccionado (el estado mostrado es el ACTUAL de ese estudiante, no un snapshot
    // histórico de cómo estaba en ese mes — no existe ese historial). ---
    const contarEstado = (estado: Estudiante['estado']) =>
      estudiantesPeriodo.filter((e) => e.estado === estado).length;
    const clientesEstados = [
      { key: 'sin-iniciar', nombre: 'Sin iniciar', cantidad: contarEstado('Sin iniciar'), color: CHART_COLORS[7] },
      { key: 'inscrito', nombre: 'Inscrito', cantidad: contarEstado('Inscrito'), color: CHART_COLORS[0] },
      { key: 'en-formacion', nombre: 'En formación', cantidad: contarEstado('En formación'), color: CHART_COLORS[3] },
      { key: 'formado', nombre: 'Formado', cantidad: contarEstado('Formado'), color: CHART_COLORS[1] },
      { key: 'retirado', nombre: 'Retirado', cantidad: contarEstado('Retirado'), color: CHART_COLORS[6] },
    ];

    const totalEstudiantes = estudiantesPeriodo.length;
    const conversion = totalEstudiantes > 0 ? (contarEstado('Formado') / totalEstudiantes) * 100 : 0;
    // "Accionables": ya avanzaron más allá de "Sin iniciar" (equivalente real al viejo
    // "interesados" del mock, que no existe como estado real de Estudiante).
    const accionables = totalEstudiantes - contarEstado('Sin iniciar');
    const finalizacion = accionables > 0 ? (contarEstado('Formado') / accionables) * 100 : 0;
    const perdida = accionables > 0 ? (contarEstado('Retirado') / accionables) * 100 : 0;

    const resumenSummary = {
      conversion: Math.round(conversion * 10) / 10,
      conversionLabel: 'Estudiantes formados vs total',
      modalidad: modalidadTop ? modalidadTop[0] : 'Sin datos',
      modalidadLabel: 'Modalidad principal',
      sesiones: `${sesionesPeriodo.length} sesiones`,
    };

    return {
      trainersHoras,
      formacionesActivas,
      performanceSummary,
      ingresosData,
      ingresosDetalle,
      focusMetrics,
      planesDistribucion,
      clientesEstados,
      resumenSummary,
      totalEstudiantes,
      conversion,
      finalizacion,
      perdida,
      period: { month, year },
    };
  }, [formaciones, sesiones, estudiantes, month, year]);
}
