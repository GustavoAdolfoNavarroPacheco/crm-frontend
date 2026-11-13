// Lógica pura del Dashboard de Tech Leap: qué necesita atención, cómo se agrupan mis tareas y
// cómo se narra el historial. Sin Firestore, para poder probarla aislada.

import { AREA_APROBADORA_POR_TIPO, DocumentoFormalizacion } from './documentosFormalizacionData';
import { fechaSoloDiaALocal } from './fechaUtils';
import { esTareaSinVencimiento } from '../reglas/alertas';
import { ETAPAS_OPORTUNIDAD_ACTIVAS, DIAS_SIN_MOVIMIENTO_TECH_LEAP, OportunidadTechLeap } from './oportunidadesData';
import { ESTADOS_VACANTE_ACTIVOS, Vacante } from './vacantesData';
import { ESTADOS_POSTULACION_CON_AGENDA, Postulacion } from './postulacionesData';
import { Vinculacion } from './vinculacionesData';
import { TareaTechLeap, formatVencimientoRelativo } from './tareasTechLeapData';
import { EventoHistorialTechLeap } from './historialData';
import { DIAS_ALERTA_DOCUMENTO_PENDIENTE, ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS, horaLegible } from './alertasTechLeapData';

export type GrupoAtencion = 'Agenda' | 'Documentos' | 'Tareas del equipo' | 'Sin movimiento';

/** Orden en pantalla: lo que tiene hora primero, luego lo que bloquea a otra área. */
export const GRUPOS_ATENCION: GrupoAtencion[] = ['Agenda', 'Documentos', 'Tareas del equipo', 'Sin movimiento'];

export type TipoElementoTechLeap = 'Tarea' | 'Oportunidad' | 'Vacante' | 'Candidato' | 'Vinculación' | 'Documento' | 'Entrevista';

export interface ItemAtencion {
  id: string;
  grupo: GrupoAtencion;
  tipo: TipoElementoTechLeap;
  titulo: string;
  detalle: string;
  /** Dato corto a la derecha: "Hoy · 4:00 p. m.", "5 d"… */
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

function diasDesde(valor: Date | string | undefined, hoy: Date): number | null {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : diasEntre(fecha, hoy);
}

export function construirAtencionTechLeap(datos: {
  tareas: TareaTechLeap[];
  oportunidades: OportunidadTechLeap[];
  vacantes: Vacante[];
  postulaciones: Postulacion[];
  vinculaciones: Vinculacion[];
  documentos: DocumentoFormalizacion[];
  /** Correo de quien mira: sus tareas van en "Mis tareas", no aquí. */
  usuario: string;
  nombreDe: (email: string) => string;
  hoy: Date;
}): ItemAtencion[] {
  const { hoy } = datos;
  const usuario = datos.usuario.toLowerCase();
  const items: ItemAtencion[] = [];

  datos.postulaciones.forEach((p) => {
    if (!ESTADOS_POSTULACION_CON_AGENDA.has(p.estado) || !p.fechaEntrevista) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(p.fechaEntrevista));
    if (dias < 0 || dias > 1) return;
    const cuando = dias === 0 ? 'Hoy' : 'Mañana';
    items.push({
      id: `agenda-${p.id}`,
      grupo: 'Agenda',
      tipo: 'Entrevista',
      titulo: p.candidatoNombre,
      detalle: `${p.estado === 'En prueba técnica' ? 'Prueba técnica' : 'Entrevista'} · ${p.vacanteTitulo}`,
      meta: p.horaEntrevista ? `${cuando} · ${horaLegible(p.horaEntrevista)}` : cuando,
      urgente: dias === 0,
      // Hoy antes que mañana; dentro del día, la hora más temprana primero.
      peso: (1 - dias) * 10000 - Number((p.horaEntrevista || '23:59').replace(':', '')),
      href: '/tech-leap/vacantes',
    });
  });

  datos.documentos.forEach((doc) => {
    const ruta = doc.entidadTipo === 'Vinculacion' ? '/tech-leap/vinculaciones' : '/tech-leap/oportunidades';
    if (doc.estado === 'En revisión') {
      items.push({
        id: `doc-${doc.id}`,
        grupo: 'Documentos',
        tipo: 'Documento',
        titulo: doc.nombre,
        detalle: `${doc.tipo} · lo aprueba ${AREA_APROBADORA_POR_TIPO[doc.tipo]}`,
        meta: 'Por aprobar',
        urgente: false,
        peso: diasDesde(doc.updatedAt || doc.createdAt, hoy) ?? 0,
        href: ruta,
      });
    } else if (doc.estado === 'Pendiente de firma') {
      const dias = diasDesde(doc.updatedAt || doc.createdAt, hoy) ?? 0;
      items.push({
        id: `doc-${doc.id}`,
        grupo: 'Documentos',
        tipo: 'Documento',
        titulo: doc.nombre,
        detalle: `${doc.tipo} · pendiente de firma`,
        meta: dias > 0 ? `${dias} d` : 'Hoy',
        urgente: dias >= DIAS_ALERTA_DOCUMENTO_PENDIENTE,
        peso: dias,
        href: ruta,
      });
    }
  });

  datos.vinculaciones.forEach((v) => {
    if (!ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS.has(v.estado)) return;
    const dias = diasDesde(v.historialEstados?.[0]?.fecha || v.createdAt, hoy);
    if (dias === null || dias < DIAS_ALERTA_DOCUMENTO_PENDIENTE) return;
    items.push({
      id: `vinc-${v.id}`,
      grupo: 'Documentos',
      tipo: 'Vinculación',
      titulo: v.candidatoNombre,
      detalle: `${v.empresaNombre} · esperando ${v.estado === 'Pendiente de documentos' ? 'documentos' : 'acuerdo o contrato'}`,
      meta: `${dias} d`,
      urgente: true,
      peso: dias,
      href: '/tech-leap/vinculaciones',
    });
  });

  datos.tareas.forEach((t) => {
    if (esTareaSinVencimiento(t.estado) || t.responsable.toLowerCase() === usuario) return;
    const dias = diasEntre(fechaSoloDiaALocal(t.fechaVencimiento), hoy);
    if (dias <= 0) return;
    items.push({
      id: `tarea-${t.id}`,
      grupo: 'Tareas del equipo',
      tipo: 'Tarea',
      titulo: t.titulo,
      detalle: `${formatVencimientoRelativo(t)} · ${datos.nombreDe(t.responsable)}`,
      meta: `${dias} d`,
      urgente: true,
      peso: dias,
      href: '/tech-leap/tareas',
    });
  });

  const sinMovimiento = (id: string, tipo: TipoElementoTechLeap, titulo: string, detalle: string, fecha: string | undefined, href: string) => {
    const dias = diasDesde(fecha, hoy);
    if (dias === null || dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    items.push({ id, grupo: 'Sin movimiento', tipo, titulo, detalle, meta: `${dias} d`, urgente: false, peso: dias, href });
  };
  datos.oportunidades.forEach((op) => {
    if (!ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa)) return;
    sinMovimiento(`op-${op.id}`, 'Oportunidad', op.nombre, `${op.empresaNombre} · ${op.etapa}`, op.updatedAt || op.createdAt, '/tech-leap/oportunidades');
  });
  datos.vacantes.forEach((v) => {
    if (!ESTADOS_VACANTE_ACTIVOS.has(v.estado)) return;
    sinMovimiento(`vac-${v.id}`, 'Vacante', v.titulo, `${v.empresaNombre} · ${v.estado}`, v.updatedAt || v.createdAt, '/tech-leap/vacantes');
  });
  datos.postulaciones.forEach((p) => {
    if (p.estado !== 'Presentado a empresa') return;
    sinMovimiento(`post-${p.id}`, 'Candidato', p.candidatoNombre, `${p.empresaNombre} no responde · ${p.vacanteTitulo}`, p.updatedAt || p.fechaPostulacion, '/tech-leap/vacantes');
  });

  return items.sort(
    (a, b) => GRUPOS_ATENCION.indexOf(a.grupo) - GRUPOS_ATENCION.indexOf(b.grupo) || Number(b.urgente) - Number(a.urgente) || b.peso - a.peso,
  );
}

export type GrupoMisTareas = 'Vencidas' | 'Hoy' | 'Próximas';

/** Mis tareas abiertas, por urgencia; cada grupo ordenado por vencimiento. */
export function agruparMisTareas(tareas: TareaTechLeap[], usuario: string, hoy: Date): { grupo: GrupoMisTareas; tareas: TareaTechLeap[] }[] {
  const mias = tareas
    .filter((t) => t.estado !== 'Completada' && t.responsable.toLowerCase() === usuario.toLowerCase())
    .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));
  const grupos: Record<GrupoMisTareas, TareaTechLeap[]> = { Vencidas: [], Hoy: [], Próximas: [] };
  mias.forEach((t) => {
    const dias = diasEntre(hoy, fechaSoloDiaALocal(t.fechaVencimiento));
    grupos[dias < 0 ? 'Vencidas' : dias === 0 ? 'Hoy' : 'Próximas'].push(t);
  });
  return (Object.keys(grupos) as GrupoMisTareas[]).filter((g) => grupos[g].length > 0).map((grupo) => ({ grupo, tareas: grupos[grupo] }));
}

const ARTICULO: Record<string, string> = { Oportunidad: 'la oportunidad', Vacante: 'la vacante', Candidato: 'al candidato' };

/** Frase legible de un evento del historial ("Creó la vacante", "Movió la etapa: A → B"). */
export function describirEventoHistorial(evento: Pick<EventoHistorialTechLeap, 'accion' | 'entidadTipo' | 'campo' | 'valorAnterior' | 'valorNuevo'>): string {
  if (evento.accion === 'Creación') return `Creó ${ARTICULO[evento.entidadTipo] ?? 'el registro'}`;
  if (evento.campo && evento.valorAnterior && evento.valorNuevo) return `${evento.accion}: ${evento.valorAnterior} → ${evento.valorNuevo}`;
  return evento.accion;
}

/** "Hoy", "Ayer" o la fecha corta ("22 sept"). */
export function etiquetaDia(fecha: Date, hoy: Date): string {
  const dias = diasEntre(fecha, hoy);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}
