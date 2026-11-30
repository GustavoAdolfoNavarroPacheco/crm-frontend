// Reasignación general (Fase 2, preg. 19 y 23): pasar de una persona a otra, de una sola vez y con un solo motivo, todo lo que tiene a su cargo en Red
// Campus (aliados, oportunidades, compromisos, proyectos y actividades). Es la salida natural cuando alguien deja el área o cambia de cargo.
//
// NO escribe nada por su cuenta: cada elemento se reasigna con la misma función del almacén de su tipo que usa la edición individual, así queda con
// su evento de historial, su motivo y los ids que las reglas de Firestore comprueban. Y quien puede hacerlo lo deciden esas mismas reglas: solo el
// Líder y el acceso total pueden cambiar un responsable (el Gestor no lo puede ni en un elemento suelto), de modo que este módulo no abre nada nuevo.

import { fechaCorta } from '../components/comunes/formatoRedCampus';
import { CIERRES_INACTIVOS } from '../reglas/etapas';
import { ESTADOS_ABIERTOS_ACTIVIDAD } from '../reglas/actividades';
import { ESTADOS_CERRADOS_PROYECTO } from '../reglas/proyectos';
import { actualizarActividad } from './actividadesStore';
import { actualizarAliado } from './aliadosStore';
import { actualizarCompromiso } from './compromisosStore';
import { exigirMotivo } from './erroresRedCampus';
import { actualizarOportunidad } from './oportunidadesStore';
import { actualizarProyecto } from './proyectosStore';
import type { ActividadRedCampus, AliadoRedCampus, CompromisoRedCampus, OportunidadRedCampus, ProyectoRedCampus } from './redCampusData';

export type TipoReasignable = 'Actividad' | 'Proyecto' | 'Compromiso' | 'Oportunidad' | 'Aliado';

/**
 * El orden en que se reasignan: de lo más pequeño a lo más grande. Un compromiso hereda quién lo ve del aliado, y una actividad, del proyecto; si el
 * aliado o el proyecto se reasignaran primero, el hijo se calcularía con datos viejos. Al reasignar el padre al final, su propia función recalcula
 * a los hijos con lo que ya está guardado.
 */
export const ORDEN_REASIGNACION: readonly TipoReasignable[] = ['Actividad', 'Proyecto', 'Compromiso', 'Oportunidad', 'Aliado'];

export interface DatosReasignables {
  aliados: readonly AliadoRedCampus[];
  oportunidades: readonly OportunidadRedCampus[];
  compromisos: readonly CompromisoRedCampus[];
  proyectos: readonly ProyectoRedCampus[];
  actividades: readonly ActividadRedCampus[];
}

export type ElementoReasignable =
  | { tipo: 'Actividad'; clave: string; nombre: string; detalle: string; registro: ActividadRedCampus }
  | { tipo: 'Proyecto'; clave: string; nombre: string; detalle: string; registro: ProyectoRedCampus }
  | { tipo: 'Compromiso'; clave: string; nombre: string; detalle: string; registro: CompromisoRedCampus }
  | { tipo: 'Oportunidad'; clave: string; nombre: string; detalle: string; registro: OportunidadRedCampus }
  | { tipo: 'Aliado'; clave: string; nombre: string; detalle: string; registro: AliadoRedCampus };

const minusculas = (correo: string) => correo.trim().toLowerCase();

/**
 * Lo que una persona tiene a su cargo y todavía está en marcha, en el orden en que se reasigna. Una oportunidad pausada, rechazada, cancelada o
 * finalizada, un proyecto finalizado o cancelado, un compromiso cumplido o cancelado y una actividad completada o cancelada ya no se mueven: son
 * historia. Los aliados se incluyen todos, también los inactivos: son relaciones, no tareas.
 */
export function elementosAsignadosA(correo: string, datos: DatosReasignables): ElementoReasignable[] {
  const persona = minusculas(correo);
  if (!persona) return [];
  const suyo = (responsable: string) => minusculas(responsable) === persona;
  return [
    ...datos.actividades
      .filter((a) => suyo(a.responsable) && ESTADOS_ABIERTOS_ACTIVIDAD.includes(a.estado))
      .map((registro): ElementoReasignable => ({ tipo: 'Actividad', clave: `Actividad:${registro.id}`, nombre: registro.nombre, detalle: `${registro.proyectoNombre} · termina ${fechaCorta(registro.fechaFin)}`, registro })),
    ...datos.proyectos
      .filter((p) => suyo(p.responsable) && !ESTADOS_CERRADOS_PROYECTO.includes(p.estado))
      .map((registro): ElementoReasignable => ({ tipo: 'Proyecto', clave: `Proyecto:${registro.id}`, nombre: registro.nombre, detalle: `${registro.tipo} · ${registro.aliadoNombre} · ${registro.estado}`, registro })),
    ...datos.compromisos
      .filter((c) => suyo(c.responsable) && c.estado === 'Pendiente')
      .map((registro): ElementoReasignable => ({ tipo: 'Compromiso', clave: `Compromiso:${registro.id}`, nombre: registro.descripcion, detalle: `${registro.aliadoNombre} · vence ${fechaCorta(registro.fechaLimite)}`, registro })),
    ...datos.oportunidades
      .filter((o) => suyo(o.responsable) && !CIERRES_INACTIVOS.includes(o.estadoCierre) && o.etapa !== 'Finalizado')
      .map((registro): ElementoReasignable => ({ tipo: 'Oportunidad', clave: `Oportunidad:${registro.id}`, nombre: registro.nombre, detalle: `${registro.aliadoNombre} · ${registro.etapa}`, registro })),
    ...datos.aliados
      .filter((a) => suyo(a.responsable))
      .map((registro): ElementoReasignable => ({ tipo: 'Aliado', clave: `Aliado:${registro.id}`, nombre: registro.nombre, detalle: `${registro.tipoOrganizacion} · ${registro.estadoGestion}`, registro })),
  ];
}

/** Las personas que tienen a su cargo algo en marcha, con cuántos elementos: de ahí sale quién puede ser el «de» (incluso alguien que ya no tiene el rol). */
export function responsablesConElementos(datos: DatosReasignables): Map<string, number> {
  const cuenta = new Map<string, number>();
  const sumar = (responsable: string) => { const c = minusculas(responsable); if (c) cuenta.set(c, (cuenta.get(c) ?? 0) + 1); };
  for (const a of datos.actividades) if (ESTADOS_ABIERTOS_ACTIVIDAD.includes(a.estado)) sumar(a.responsable);
  for (const p of datos.proyectos) if (!ESTADOS_CERRADOS_PROYECTO.includes(p.estado)) sumar(p.responsable);
  for (const c of datos.compromisos) if (c.estado === 'Pendiente') sumar(c.responsable);
  for (const o of datos.oportunidades) if (!CIERRES_INACTIVOS.includes(o.estadoCierre) && o.etapa !== 'Finalizado') sumar(o.responsable);
  for (const a of datos.aliados) sumar(a.responsable);
  return cuenta;
}

export interface FalloReasignacion {
  elemento: ElementoReasignable;
  error: string;
}

export interface ResultadoReasignacion {
  /** Los que se intentaron (los que ya eran de la persona nueva no cuentan). */
  intentados: number;
  reasignados: ElementoReasignable[];
  fallos: FalloReasignacion[];
}

const mensajeDe = (error: unknown) => (error instanceof Error && error.message ? error.message : 'Error desconocido');

/**
 * Reasigna los elementos a `nuevoResponsable`, uno por uno y en el orden de ORDEN_REASIGNACION, con el mismo motivo para todos. Cada elemento es
 * atómico (su cambio y su evento van en un solo lote), pero el conjunto no: si uno falla se sigue con los demás y se devuelve qué falló, para
 * reintentar solo eso. Nunca lanza por un elemento; sí lanza, sin tocar nada, si falta el motivo o la persona nueva.
 */
export async function reasignarElementos(
  elementos: readonly ElementoReasignable[],
  nuevoResponsable: string,
  usuario: string,
  motivo: string,
  datos: Pick<DatosReasignables, 'aliados' | 'proyectos'>,
): Promise<ResultadoReasignacion> {
  exigirMotivo(motivo);
  const destino = minusculas(nuevoResponsable);
  if (!destino) throw new Error('Elige a quién se reasigna.');

  const pendientes = ORDEN_REASIGNACION.flatMap((tipo) => elementos.filter((e) => e.tipo === tipo && minusculas(e.registro.responsable) !== destino));
  const reasignados: ElementoReasignable[] = [];
  const fallos: FalloReasignacion[] = [];

  for (const elemento of pendientes) {
    try {
      switch (elemento.tipo) {
        case 'Actividad': {
          const proyecto = datos.proyectos.find((p) => p.id === elemento.registro.proyectoId);
          if (!proyecto) throw new Error('No se encontró su proyecto.');
          await actualizarActividad(elemento.registro, { responsable: destino }, usuario, { motivo, visibleProyecto: proyecto.visiblePara });
          break;
        }
        case 'Proyecto':
          await actualizarProyecto(elemento.registro, { responsable: destino }, usuario, motivo);
          break;
        case 'Compromiso': {
          const aliado = datos.aliados.find((a) => a.id === elemento.registro.aliadoId);
          if (!aliado) throw new Error('No se encontró su aliado.');
          await actualizarCompromiso(elemento.registro, { responsable: destino }, usuario, { motivo, visibleAliado: aliado.visiblePara });
          break;
        }
        case 'Oportunidad':
          await actualizarOportunidad(elemento.registro, { responsable: destino }, usuario, motivo);
          break;
        case 'Aliado':
          await actualizarAliado(elemento.registro, { responsable: destino }, usuario, motivo);
          break;
      }
      reasignados.push(elemento);
    } catch (error) {
      fallos.push({ elemento, error: mensajeDe(error) });
    }
  }
  return { intentados: pendientes.length, reasignados, fallos };
}
