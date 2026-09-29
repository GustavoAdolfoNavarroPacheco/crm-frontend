// Alertas de Tech Leap (§6.4 del levantamiento): entrevistas/pruebas próximas, documentos
// pendientes, procesos sin movimiento (al responsable y a los líderes), empresas que no
// responden, facturas próximas a vencer o vencidas y finalización de vinculaciones próxima. Lógica pura, sin
// Firestore: NotificationContext.tsx la usa para crear las notificaciones mientras alguien
// navega el CRM, y functions/index.js (alertasTechLeap) la espeja en JS para la corrida
// diaria. Los ids son determinísticos e idénticos en ambos lados, así que no se duplican.

import { FuncionTechLeap } from '@/lib/permissions';
import type { AccionNotificacion, TipoNotificacion } from '@/types/notificacion';
import { fechaSoloDiaALocal } from './fechaUtils';
import { Postulacion, ESTADOS_POSTULACION_CON_AGENDA } from './postulacionesData';
import { Vacante, ESTADOS_VACANTE_ACTIVOS } from './vacantesData';
import { OportunidadTechLeap, ETAPAS_OPORTUNIDAD_ACTIVAS, DIAS_SIN_MOVIMIENTO_TECH_LEAP } from './oportunidadesData';
import { FacturaTechLeap } from './facturasTechLeapData';
import { Vinculacion, EstadoVinculacion } from './vinculacionesData';
import { AREA_APROBADORA_POR_TIPO, DocumentoFormalizacion } from './documentosFormalizacionData';

/** Aviso con la entrevista de hoy o de mañana. */
export const DIAS_ALERTA_ENTREVISTA = 1;
/** Días que un documento puede seguir pendiente de firma, o una vinculación esperando
 * documentos, antes de avisar. */
export const DIAS_ALERTA_DOCUMENTO_PENDIENTE = 3;

export const ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS = new Set<EstadoVinculacion>([
  'Pendiente de documentos',
  'Pendiente de acuerdo o contrato',
]);

export interface AlertaTechLeap {
  id: string;
  tipo: TipoNotificacion;
  mensaje: string;
  /** 'todos' o el correo (minúsculas) de quien debe verla. */
  visibilidad: string;
  accion: AccionNotificacion;
}

/** Quién puede aprobar documentos: usuarios con rol Tech Leap y su función dentro del área. */
export interface AprobadorTechLeap {
  email: string;
  funcionTechLeap?: FuncionTechLeap;
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;

function inicioDelDia(fecha: Date): Date {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Parte del id que identifica "esta vez" que la entidad entró en el estado pendiente. Usa el
 * valor guardado tal cual (no una fecha recalculada): el cliente corre en hora de Colombia y la
 * función programada en UTC, y una fecha derivada podría diferir y duplicar la alerta. */
function marcaId(valor: string | undefined): string {
  return (valor || 'inicial').replace(/[^0-9A-Za-z_-]/g, '');
}

function diasEntre(desde: Date, hasta: Date): number {
  return Math.round((inicioDelDia(hasta).getTime() - inicioDelDia(desde).getTime()) / MS_POR_DIA);
}

/** "14:30" → "2:30 p. m." */
export function horaLegible(hora: string): string {
  const [h, m] = hora.split(':').map(Number);
  if (Number.isNaN(h)) return hora;
  const sufijo = h >= 12 ? 'p. m.' : 'a. m.';
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${sufijo}`;
}

function cuando(dias: number): string {
  return dias === 0 ? 'hoy' : 'mañana';
}

/** Entrevistas y pruebas técnicas de hoy o mañana, para el responsable de la vacante. */
export function alertasEntrevistasTechLeap(postulaciones: Postulacion[], vacantes: Vacante[], hoy: Date): AlertaTechLeap[] {
  const responsablePorVacante = new Map(vacantes.map((v) => [v.id, v.responsable]));
  const alertas: AlertaTechLeap[] = [];

  postulaciones.forEach((p) => {
    if (!ESTADOS_POSTULACION_CON_AGENDA.has(p.estado) || !p.fechaEntrevista) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(p.fechaEntrevista));
    if (dias < 0 || dias > DIAS_ALERTA_ENTREVISTA) return;

    const esPrueba = p.estado === 'En prueba técnica';
    const hora = p.horaEntrevista ? ` a las ${horaLegible(p.horaEntrevista)}` : '';
    alertas.push({
      id: `tl_entrevista_${p.id}_${p.fechaEntrevista}_${esPrueba ? 'prueba' : 'entrevista'}`,
      tipo: 'tech_leap_entrevista_proxima',
      mensaje: `${esPrueba ? 'Prueba técnica' : 'Entrevista'} ${cuando(dias)}${hora}: ${p.candidatoNombre} · "${p.vacanteTitulo}" (${p.empresaNombre})`,
      visibilidad: (responsablePorVacante.get(p.vacanteId) || 'todos').toLowerCase(),
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
    });
  });

  return alertas;
}

function fechaDe(valor: Date | string | undefined): Date | null {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/**
 * Documentos pendientes:
 * - En revisión → a cada persona con la función que debe aprobar ese tipo (o a todos si nadie
 *   la tiene asignada, para que no quede sin aviso). Se repite si llega una versión nueva.
 * - Pendiente de firma por más de N días → a todos.
 * - Vinculación esperando documentos o contrato por más de N días → a todos.
 */
export function alertasDocumentosTechLeap(
  documentos: DocumentoFormalizacion[],
  vinculaciones: Vinculacion[],
  aprobadores: AprobadorTechLeap[],
  hoy: Date,
): AlertaTechLeap[] {
  const alertas: AlertaTechLeap[] = [];
  const rutaDe = (doc: DocumentoFormalizacion) => (doc.entidadTipo === 'Vinculacion' ? '/tech-leap/vinculaciones' : '/tech-leap/oportunidades');
  const origenDe = (doc: DocumentoFormalizacion) => `${doc.entidadTipo === 'Vinculacion' ? 'Vinculación' : 'Oportunidad'} · ${doc.entidadNombre}`;

  documentos.forEach((doc) => {
    if (doc.estado === 'En revisión') {
      const funcion = AREA_APROBADORA_POR_TIPO[doc.tipo];
      const destinatarios = aprobadores.filter((a) => a.funcionTechLeap === funcion).map((a) => a.email.toLowerCase());
      const version = doc.versiones?.length || 1;
      (destinatarios.length > 0 ? destinatarios : ['todos']).forEach((visibilidad) => {
        alertas.push({
          id: `tl_doc_revision_${doc.id}_v${version}_${visibilidad}`,
          tipo: 'tech_leap_documento_pendiente',
          mensaje: `Documento por aprobar (${funcion}): ${doc.tipo} "${doc.nombre}" — ${origenDe(doc)}`,
          visibilidad,
          accion: { label: 'Ver', tipo: 'ver', ruta: rutaDe(doc) },
        });
      });
      return;
    }

    if (doc.estado === 'Pendiente de firma') {
      const referencia = fechaDe(doc.updatedAt) || fechaDe(doc.createdAt);
      if (!referencia) return;
      const dias = diasEntre(referencia, hoy);
      if (dias < DIAS_ALERTA_DOCUMENTO_PENDIENTE) return;
      alertas.push({
        id: `tl_doc_firma_${doc.id}_${marcaId(doc.updatedAt)}`,
        tipo: 'tech_leap_documento_pendiente',
        mensaje: `${doc.tipo} "${doc.nombre}" lleva ${dias} días pendiente de firma — ${origenDe(doc)}`,
        visibilidad: 'todos',
        accion: { label: 'Ver', tipo: 'ver', ruta: rutaDe(doc) },
      });
    }
  });

  vinculaciones.forEach((v) => {
    if (!ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS.has(v.estado)) return;
    // Desde cuándo está en el estado actual: el último evento de estado (el más reciente va
    // primero), o la creación si no hay historial.
    const referencia = fechaDe(v.historialEstados?.[0]?.fecha) || fechaDe(v.createdAt);
    if (!referencia) return;
    const dias = diasEntre(referencia, hoy);
    if (dias < DIAS_ALERTA_DOCUMENTO_PENDIENTE) return;
    const falta = v.estado === 'Pendiente de documentos' ? 'documentos' : 'el acuerdo o contrato';
    alertas.push({
      id: `tl_vinc_docs_${v.id}_${marcaId(v.historialEstados?.[0]?.id)}`,
      tipo: 'tech_leap_documento_pendiente',
      mensaje: `La vinculación de ${v.candidatoNombre} con ${v.empresaNombre} lleva ${dias} días esperando ${falta}`,
      visibilidad: 'todos',
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
    });
  });

  return alertas;
}

/** Días antes del vencimiento de una factura para avisar. */
export const DIAS_ALERTA_FACTURA_VENCIMIENTO = 3;
/** Días antes de la fecha de finalización de una vinculación para avisar. */
export const DIAS_ALERTA_FIN_VINCULACION = 5;

const ESTADOS_VINCULACION_EN_CURSO = new Set<EstadoVinculacion>(['Vinculado', 'En seguimiento']);

/** Correos únicos (minúsculas) que deben recibir un aviso; si no hay ninguno, lo ve todo el equipo. */
function destinatarios(...correos: (string | undefined)[]): string[] {
  const unicos = new Set(correos.filter((c): c is string => !!c && c.trim() !== '').map((c) => c.trim().toLowerCase()));
  return unicos.size > 0 ? [...unicos] : ['todos'];
}

function correosDe(usuarios: AprobadorTechLeap[], funcion: FuncionTechLeap): string[] {
  return usuarios.filter((u) => u.funcionTechLeap === funcion).map((u) => u.email);
}

/** Instante de referencia como ISO: idéntico en cliente y servidor aunque uno traiga string y
 * el otro Timestamp — así el id determinístico coincide y no se duplica. */
function marcaInstante(valor: string | undefined): string {
  const d = new Date(valor || '');
  return Number.isNaN(d.getTime()) ? 'inicial' : marcaId(d.toISOString());
}

function cuandoDias(dias: number): string {
  return dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`;
}

/** Procesos sin movimiento (oportunidades, vacantes) y empresas que no responden (candidato
 * "Presentado a empresa" sin cambios): el aviso llega al responsable del proceso Y a los líderes
 * del área — antes llegaba a todo el equipo. Un mismo proceso genera un aviso por destinatario. */
export function alertasSinMovimientoTechLeap(
  oportunidades: OportunidadTechLeap[],
  vacantes: Vacante[],
  postulaciones: Postulacion[],
  usuarios: AprobadorTechLeap[],
  hoy: Date,
): AlertaTechLeap[] {
  const lideres = correosDe(usuarios, 'Líderes');
  const responsablePorVacante = new Map(vacantes.map((v) => [v.id, v.responsable]));
  const alertas: AlertaTechLeap[] = [];

  oportunidades.forEach((op) => {
    if (!ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa)) return;
    const referencia = op.updatedAt || op.createdAt;
    const dias = diasEntre(new Date(referencia), hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(op.responsable, ...lideres).forEach((dest) => alertas.push({
      id: `tl_op_sin_mov_${op.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `La oportunidad "${op.nombre}" (${op.empresaNombre}) lleva ${dias} días sin movimiento en "${op.etapa}"`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/oportunidades' },
    }));
  });

  vacantes.forEach((v) => {
    if (!ESTADOS_VACANTE_ACTIVOS.has(v.estado)) return;
    const referencia = v.updatedAt || v.createdAt;
    const dias = diasEntre(new Date(referencia), hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(v.responsable, ...lideres).forEach((dest) => alertas.push({
      id: `tl_vac_sin_mov_${v.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `La vacante "${v.titulo}" (${v.empresaNombre}) lleva ${dias} días sin movimiento en "${v.estado}"`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
    }));
  });

  postulaciones.forEach((p) => {
    if (p.estado !== 'Presentado a empresa') return;
    const referencia = p.updatedAt || p.fechaPostulacion;
    const dias = diasEntre(new Date(referencia), hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(responsablePorVacante.get(p.vacanteId), ...lideres).forEach((dest) => alertas.push({
      id: `tl_post_sin_resp_${p.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `${p.empresaNombre} lleva ${dias} días sin responder por ${p.candidatoNombre} ("${p.vacanteTitulo}")`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vacantes' },
    }));
  });

  return alertas;
}

/** Facturas sin pagar próximas a vencer (o ya vencidas): llegan al área Financiera y al
 * responsable Comercial de la oportunidad de origen. Una vencida avisa una sola vez. */
export function alertasFacturasTechLeap(
  facturas: FacturaTechLeap[],
  vinculaciones: Vinculacion[],
  oportunidades: OportunidadTechLeap[],
  usuarios: AprobadorTechLeap[],
  hoy: Date,
): AlertaTechLeap[] {
  const financieros = correosDe(usuarios, 'Financiera');
  const alertas: AlertaTechLeap[] = [];

  facturas.forEach((f) => {
    if (f.estado === 'Pagado' || !f.fechaVencimiento) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(f.fechaVencimiento));
    if (dias > DIAS_ALERTA_FACTURA_VENCIMIENTO) return;
    const vinculacion = vinculaciones.find((v) => v.id === f.vinculacionId);
    const oportunidad = oportunidades.find((o) => o.id === vinculacion?.oportunidadId);
    const vencida = dias < 0;
    destinatarios(...financieros, oportunidad?.responsable).forEach((dest) => alertas.push({
      id: `tl_factura_${vencida ? 'vencida' : 'proxima'}_${f.id}_${f.fechaVencimiento}_${marcaId(dest)}`,
      tipo: 'tech_leap_factura_proxima',
      mensaje: vencida
        ? `La factura de ${f.candidatoNombre} con ${f.empresaNombre} está vencida (venció hace ${-dias} ${-dias === 1 ? 'día' : 'días'}) y sigue sin pagarse`
        : `La factura de ${f.candidatoNombre} con ${f.empresaNombre} vence ${cuandoDias(dias)}`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
    }));
  });

  return alertas;
}

/** Vinculaciones en curso próximas a terminar: Comercial (responsable de la oportunidad),
 * líderes y el área Administrativa/Jurídica. */
export function alertasFinVinculacionTechLeap(
  vinculaciones: Vinculacion[],
  oportunidades: OportunidadTechLeap[],
  usuarios: AprobadorTechLeap[],
  hoy: Date,
): AlertaTechLeap[] {
  const fijos = [...correosDe(usuarios, 'Líderes'), ...correosDe(usuarios, 'Administrativa/Jurídica')];
  const alertas: AlertaTechLeap[] = [];

  vinculaciones.forEach((v) => {
    if (!v.fechaFin || !ESTADOS_VINCULACION_EN_CURSO.has(v.estado)) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(v.fechaFin));
    if (dias < 0 || dias > DIAS_ALERTA_FIN_VINCULACION) return;
    const oportunidad = oportunidades.find((o) => o.id === v.oportunidadId);
    destinatarios(oportunidad?.responsable, ...fijos).forEach((dest) => alertas.push({
      id: `tl_vinc_fin_${v.id}_${v.fechaFin}_${marcaId(dest)}`,
      tipo: 'tech_leap_vinculacion_fin_proximo',
      mensaje: `La vinculación de ${v.candidatoNombre} con ${v.empresaNombre} termina ${cuandoDias(dias)}`,
      visibilidad: dest,
      accion: { label: 'Ver', tipo: 'ver', ruta: '/tech-leap/vinculaciones' },
    }));
  });

  return alertas;
}
