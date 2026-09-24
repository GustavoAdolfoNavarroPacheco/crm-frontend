// Lógica pura del Dashboard de FullService: qué requiere atención (reuniones con empresas y
// cartera), cómo va el mes frente a las metas y la actividad reciente. Sin Firestore, para poder
// probarla aislada. Los criterios son los mismos de las alertas de FullService
// (NotificationContext) y de Cartera (computeCartera).

import { computeCartera } from '@/features/finanzas/hooks/useCartera';
import { fmtCOP } from '@/components/shared/metricas/formatos';
import type { Empresa, Factura, Meta, Proyecto, Recaudo } from '@/types';

/** Reuniones con empresas de hoy a esta cantidad de días (igual que la alerta reunion_cercana). */
export const DIAS_ALERTA_REUNION = 3;
/** Facturas con saldo que vencen de hoy a esta cantidad de días (igual que factura_cercana). */
export const DIAS_ALERTA_FACTURA = 5;

export type GrupoAtencionFullService = 'Reuniones' | 'Cartera vencida' | 'Por vencer';
export const GRUPOS_ATENCION_FULLSERVICE: GrupoAtencionFullService[] = ['Reuniones', 'Cartera vencida', 'Por vencer'];

export interface ItemAtencionFullService {
  id: string;
  grupo: GrupoAtencionFullService;
  tipo: 'Reunión' | 'Factura';
  titulo: string;
  detalle: string;
  /** Dato corto a la derecha: "Hoy · 3:00 p. m.", "12 d", "Vence en 2 d"… */
  meta: string;
  urgente: boolean;
  /** Para ordenar dentro del grupo (mayor = más arriba). */
  peso: number;
  href: string;
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;

function inicioDelDia(fecha: Date): number {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function diasEntre(desde: Date, hasta: Date): number {
  return Math.round((inicioDelDia(hasta) - inicioDelDia(desde)) / MS_POR_DIA);
}

function comoFecha(valor: Date | string | undefined): Date | null {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function tieneHora(fecha: Date): boolean {
  return fecha.getHours() !== 0 || fecha.getMinutes() !== 0;
}

export function construirAtencionFullService(datos: {
  empresas: Empresa[];
  facturas: Factura[];
  recaudos: Recaudo[];
  hoy: Date;
}): ItemAtencionFullService[] {
  const { hoy } = datos;
  const items: ItemAtencionFullService[] = [];

  datos.empresas.forEach((empresa) => {
    const fecha = empresa.reunion ? comoFecha(empresa.fechaReunion) : null;
    if (!fecha) return;
    const dias = diasEntre(hoy, fecha);
    if (dias < 0 || dias > DIAS_ALERTA_REUNION) return;
    const cuando = dias === 0 ? 'Hoy' : dias === 1 ? 'Mañana' : `En ${dias} días`;
    const hora = tieneHora(fecha) ? ` · ${fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}` : '';
    items.push({
      id: `reunion-${empresa.id}`,
      grupo: 'Reuniones',
      tipo: 'Reunión',
      titulo: empresa.nombre,
      detalle: 'Reunión con la empresa',
      meta: `${cuando}${hora}`,
      urgente: dias === 0,
      peso: -fecha.getTime(),
      href: `/empresas/${empresa.id}`,
    });
  });

  computeCartera(datos.facturas, datos.recaudos, hoy).forEach((empresa) => {
    empresa.facturas.forEach((f) => {
      if (f.saldoPendiente <= 0) return;
      const href = `/fullservice/cartera/${empresa.empresaId}`;
      const detalle = `Factura N° ${f.numeroFactura} · saldo ${fmtCOP(f.saldoPendiente)}`;
      if (f.diasMora > 0) {
        items.push({
          id: `mora-${f.id}`,
          grupo: 'Cartera vencida',
          tipo: 'Factura',
          titulo: empresa.empresaNombre,
          detalle,
          meta: `${f.diasMora} d`,
          urgente: true,
          peso: f.diasMora,
          href,
        });
        return;
      }
      const dias = diasEntre(hoy, f.fechaVencimiento);
      if (dias < 0 || dias > DIAS_ALERTA_FACTURA) return;
      items.push({
        id: `vence-${f.id}`,
        grupo: 'Por vencer',
        tipo: 'Factura',
        titulo: empresa.empresaNombre,
        detalle,
        meta: dias === 0 ? 'Vence hoy' : `Vence en ${dias} d`,
        urgente: false,
        peso: -dias,
        href,
      });
    });
  });

  return items.sort(
    (a, b) =>
      GRUPOS_ATENCION_FULLSERVICE.indexOf(a.grupo) - GRUPOS_ATENCION_FULLSERVICE.indexOf(b.grupo) ||
      Number(b.urgente) - Number(a.urgente) ||
      b.peso - a.peso,
  );
}

export interface AvanceMeta {
  /** Lo logrado en el mes. */
  valor: number;
  /** Meta del mes, o null si no se definió. */
  meta: number | null;
  /** 0–100 (o más si se superó), null si no hay meta. */
  porcentaje: number | null;
}

export interface ResumenMesFullService {
  facturacion: AvanceMeta;
  recaudo: AvanceMeta;
  proyectosActivos: number;
  /** Proyectos activos en cada etapa (START = comercial, DEVELOP = ejecución). */
  porEtapa: { START: number; DEVELOP: number };
  /** Saldo de las facturas ya vencidas (misma regla que Cartera) y cuántas son. */
  carteraVencida: { saldo: number; facturas: number };
}

function avance(valor: number, meta: number | undefined): AvanceMeta {
  const m = meta && meta > 0 ? meta : null;
  return { valor, meta: m, porcentaje: m ? Math.round((valor / m) * 100) : null };
}

/** Facturación y recaudo del mes en curso frente a sus metas, proyectos activos por etapa y
 * cartera vencida. */
export function resumirMesFullService(datos: {
  facturas: Factura[];
  recaudos: Recaudo[];
  metas: Meta[];
  proyectos: Proyecto[];
  hoy: Date;
}): ResumenMesFullService {
  const { hoy } = datos;
  const delMes = (valor: Date | string | undefined) => {
    const f = comoFecha(valor);
    return !!f && f.getFullYear() === hoy.getFullYear() && f.getMonth() === hoy.getMonth();
  };
  const meta = (tipo: Meta['tipo']) =>
    datos.metas.find((m) => m.tipo === tipo && Number(m.mes) === hoy.getMonth() && Number(m.anio) === hoy.getFullYear())?.valor;

  const facturado = datos.facturas.filter((f) => delMes(f.fecha)).reduce((s, f) => s + (f.valorTotal || 0), 0);
  const recaudado = datos.recaudos.filter((r) => delMes(r.fecha)).reduce((s, r) => s + (r.valor || 0), 0);
  const activos = datos.proyectos.filter((p) => p.estado === 'activo');
  const vencidas = computeCartera(datos.facturas, datos.recaudos, hoy)
    .flatMap((e) => e.facturas)
    .filter((f) => f.diasMora > 0 && f.saldoPendiente > 0);

  return {
    facturacion: avance(facturado, meta('facturacion')),
    recaudo: avance(recaudado, meta('recaudo')),
    proyectosActivos: activos.length,
    porEtapa: {
      START: activos.filter((p) => p.etapaActual === 'START').length,
      DEVELOP: activos.filter((p) => p.etapaActual === 'DEVELOP').length,
    },
    carteraVencida: { saldo: vencidas.reduce((s, f) => s + f.saldoPendiente, 0), facturas: vencidas.length },
  };
}

export interface EventoActividadFullService {
  id: string;
  tipo: 'Proyecto' | 'Factura' | 'Recaudo';
  titulo: string;
  detalle: string;
  fecha: Date;
  href: string;
}

/** Lo último que se registró: proyectos creados, facturas emitidas y recaudos, del más nuevo al
 * más viejo. Usa `createdAt` (cuándo se registró en el CRM), no la fecha contable. */
export function actividadRecienteFullService(
  datos: { proyectos: Proyecto[]; facturas: Factura[]; recaudos: Recaudo[] },
  cantidad: number,
): EventoActividadFullService[] {
  const eventos: EventoActividadFullService[] = [];
  datos.proyectos.forEach((p) => {
    const fecha = comoFecha(p.createdAt);
    if (fecha) eventos.push({ id: `p-${p.id}`, tipo: 'Proyecto', titulo: p.nombre, detalle: `Proyecto creado${p.empresaNombre ? ` · ${p.empresaNombre}` : ''}`, fecha, href: `/fullservice/proyectos/${p.id}/seguimiento` });
  });
  datos.facturas.forEach((f) => {
    const fecha = comoFecha(f.createdAt);
    if (fecha) eventos.push({ id: `f-${f.id}`, tipo: 'Factura', titulo: f.empresaNombre, detalle: `Factura N° ${f.numeroFactura} · ${fmtCOP(f.valorTotal || 0)}`, fecha, href: '/fullservice/facturacion' });
  });
  datos.recaudos.forEach((r) => {
    const fecha = comoFecha(r.createdAt);
    if (fecha) eventos.push({ id: `r-${r.id}`, tipo: 'Recaudo', titulo: r.empresaNombre, detalle: `Recaudo de la factura N° ${r.numeroFactura} · ${fmtCOP(r.valor || 0)}`, fecha, href: '/fullservice/cartera' });
  });
  return eventos.sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, cantidad);
}

/** "Hoy", "Ayer" o la fecha corta ("22 sept"). */
export function etiquetaDia(fecha: Date, hoy: Date): string {
  const dias = diasEntre(fecha, hoy);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}
