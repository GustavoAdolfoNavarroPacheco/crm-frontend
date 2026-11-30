// Formatos cortos y legibles de Red Campus: fechas como «12 nov», plazos como «Vence en 3 días», personas como «Gabriela G.».
// Las pantallas muestran esto en lugar de fechas ISO y correos completos: lo preciso queda en el título (tooltip) y en el detalle.

import { diasRestantes } from '../../reglas/compromisos';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «2026-11-12» → «12 nov»; si el año no es el de `hoy`, se agrega («12 nov 2027»). Un valor que no es fecha se devuelve igual. */
export function fechaCorta(fecha: string | undefined | null, hoy?: string): string {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}/.test(fecha)) return fecha || '—';
  const [anio, mes, dia] = fecha.slice(0, 10).split('-').map(Number);
  const texto = `${dia} ${MESES[mes - 1] ?? ''}`;
  const anioHoy = hoy ? Number(hoy.slice(0, 4)) : new Date().getFullYear();
  return anio === anioHoy ? texto : `${texto} ${anio}`;
}

export type TonoPlazo = 'vencido' | 'urgente' | 'normal';

export interface PlazoLegible {
  texto: string;
  tono: TonoPlazo;
}

const plural = (n: number) => (n === 1 ? 'día' : 'días');

/** Cuánto falta (o cuánto lleva vencido) para una fecha límite: «Venció hace 3 días», «Vence hoy», «Mañana», «En 10 días». */
export function plazoLegible(fechaLimite: string, hoy: string): PlazoLegible {
  const d = diasRestantes(fechaLimite, hoy);
  if (d < 0) return { texto: `Venció hace ${-d} ${plural(-d)}`, tono: 'vencido' };
  if (d === 0) return { texto: 'Vence hoy', tono: 'urgente' };
  if (d === 1) return { texto: 'Mañana', tono: 'urgente' };
  if (d <= 7) return { texto: `En ${d} días`, tono: 'urgente' };
  return { texto: `En ${d} días`, tono: 'normal' };
}

/** «Gabriela Gestora Pérez» → «Gabriela G.»; de un correo se muestra su parte local legible («gestor.prueba@…» → «Gestor prueba»). */
export function nombreCorto(nombre: string): string {
  if (nombre.includes('@')) {
    const local = nombre.split('@')[0].replace(/[._-]+/g, ' ').trim();
    return local ? local[0].toUpperCase() + local.slice(1) : nombre;
  }
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length < 2) return nombre;
  return `${partes[0]} ${partes[1][0].toUpperCase()}.`;
}

/** Las dos primeras iniciales en mayúscula; para un correo, las de su parte local. */
export function iniciales(nombre: string): string {
  const base = nombre.includes('@') ? nombre.split('@')[0].replace(/[._-]+/g, ' ') : nombre;
  const letras = base.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return letras || '?';
}

/** Cuánto hace que ocurrió algo: «hace 5 min», «hace 3 h», «ayer», «hace 4 días»; pasada una semana, la fecha corta («12 nov»). */
export function haceTiempo(fecha: Date, ahora: Date = new Date()): string {
  const minutos = Math.max(0, Math.round((ahora.getTime() - fecha.getTime()) / 60_000));
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias === 1) return 'ayer';
  if (dias < 8) return `hace ${dias} días`;
  const aISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return fechaCorta(aISO(fecha), aISO(ahora));
}
