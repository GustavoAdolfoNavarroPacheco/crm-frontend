// Alertas de Tech Leap (§5.9, §6.4 y §10 del levantamiento). FUENTE ÚNICA: la web las calcula
// mientras alguien navega (NotificationContext.tsx) y la Cloud Function programada `alertasTechLeap`
// las calcula cada mañana aunque nadie tenga el CRM abierto (functions/reglasTechLeap.generado.js
// es este mismo código empaquetado). Los ids son determinísticos: corra primero quien corra, la
// otra parte no duplica.
//
// Funciones puras, sin Firestore. Las entradas usan tipos mínimos (solo los campos que se leen) y
// fechas `FechaEntrada` para aceptar tanto Date (navegador) como Timestamp (servidor).

import {
  comoFecha, cuandoTexto, diasEntre, fechaSoloDiaALocal, horaLegible, isoDate, marcaId, marcaInstante,
  type FechaEntrada,
} from './fechas';
import { AREA_APROBADORA_POR_TIPO, type FuncionTechLeap } from './permisos';

export type TipoAlertaTechLeap =
  | 'tech_leap_tarea_proxima'
  | 'tech_leap_tarea_vencida'
  | 'tech_leap_tarea_escalada'
  | 'tech_leap_vinculacion_inicio_proximo'
  | 'tech_leap_proceso_sin_movimiento'
  | 'tech_leap_entrevista_proxima'
  | 'tech_leap_documento_pendiente'
  | 'tech_leap_factura_proxima'
  | 'tech_leap_vinculacion_fin_proximo';

export interface AlertaTechLeap {
  id: string;
  tipo: TipoAlertaTechLeap;
  mensaje: string;
  /** 'todos' o el correo (minúsculas) de quien debe verla. */
  visibilidad: string;
  accion?: { label: string; tipo: 'ver'; ruta: string };
}

/** Usuario del área con su función (destinatarios por función). */
export interface UsuarioTechLeap {
  email: string;
  funcionTechLeap?: FuncionTechLeap | string;
}

// ---------- Umbrales ----------
export const DIAS_ALERTA_TAREA = 2;
/** Una tarea vencida hace MÁS de estos días se avisa también a los Líderes (G-11). Valor inicial a confirmar por el área. */
export const DIAS_ESCALAMIENTO_TAREA_VENCIDA = 3;
export const DIAS_ALERTA_INICIO_VINCULACION = 5;
export const DIAS_SIN_MOVIMIENTO_TECH_LEAP = 7;
export const DIAS_ALERTA_ENTREVISTA = 1;
export const DIAS_ALERTA_DOCUMENTO_PENDIENTE = 3;
export const DIAS_ALERTA_FACTURA_VENCIMIENTO = 3;
export const DIAS_ALERTA_FIN_VINCULACION = 5;

export const ETAPAS_OPORTUNIDAD_ACTIVAS = new Set(['Identificada', 'Requerimiento levantado', 'En gestión', 'Perfiles enviados', 'En entrevistas', 'En negociación']);
export const ESTADOS_VACANTE_ACTIVOS = new Set(['Abierta', 'En búsqueda de perfiles', 'Perfiles presentados', 'En evaluación por la empresa']);
export const ESTADOS_POSTULACION_CON_AGENDA = new Set(['En entrevista', 'En prueba técnica']);
export const ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS = new Set(['Pendiente de documentos', 'Pendiente de acuerdo o contrato']);
export const ESTADOS_VINCULACION_EN_CURSO = new Set(['Vinculado', 'En seguimiento']);

const VER = (ruta: string) => ({ label: 'Ver', tipo: 'ver' as const, ruta });

/** Correos únicos (minúsculas); si no hay ninguno, lo ve todo el equipo. */
function destinatarios(...correos: (string | undefined | null)[]): string[] {
  const unicos = new Set(correos.filter((c): c is string => !!c && String(c).trim() !== '').map((c) => String(c).trim().toLowerCase()));
  return unicos.size > 0 ? [...unicos] : ['todos'];
}

function correosDe(usuarios: UsuarioTechLeap[], funcion: FuncionTechLeap): string[] {
  return usuarios.filter((u) => u.funcionTechLeap === funcion).map((u) => u.email);
}

// ---------- Tareas ----------
export interface TareaAlerta {
  id: string;
  titulo: string;
  estado: string;
  responsable?: string;
  fechaVencimiento?: string;
  entidadTipo?: string;
  entidadNombre?: string;
}

/** Una tarea cerrada o detenida a propósito (completada o pausada) no vence: no se marca en rojo, no cuenta como vencida y no genera alertas. Regla única para la app y las Cloud Functions. */
export const esTareaSinVencimiento = (estado: string): boolean => estado === 'Completada' || estado === 'Pausada';

/** Tarea vencida o que vence en los próximos días: solo a su responsable. */
export function alertasTareasTechLeap(tareas: TareaAlerta[], hoy: Date): AlertaTechLeap[] {
  const alertas: AlertaTechLeap[] = [];
  tareas.forEach((t) => {
    if (esTareaSinVencimiento(t.estado) || !t.fechaVencimiento || !t.responsable) return;
    const vencimiento = fechaSoloDiaALocal(t.fechaVencimiento);
    const dias = diasEntre(hoy, vencimiento);
    const origen = t.entidadNombre ? ` (${t.entidadTipo} · ${t.entidadNombre})` : '';
    const visibilidad = t.responsable.toLowerCase();
    if (dias < 0) {
      alertas.push({ id: `tl_tarea_vencida_${t.id}`, tipo: 'tech_leap_tarea_vencida', mensaje: `Tarea vencida: ${t.titulo}${origen}`, visibilidad });
    } else if (dias <= DIAS_ALERTA_TAREA) {
      alertas.push({
        id: `tl_tarea_proxima_${t.id}_${isoDate(vencimiento)}`,
        tipo: 'tech_leap_tarea_proxima',
        mensaje: `Tarea próxima a vencer ${cuandoTexto(dias)}: ${t.titulo}${origen}`,
        visibilidad,
      });
    }
  });
  return alertas;
}

/**
 * Escalamiento (G-11): una tarea vencida hace MÁS de `DIAS_ESCALAMIENTO_TAREA_VENCIDA` días y sin completar avisa a los Líderes, además de al
 * responsable (que ya recibe `alertasTareasTechLeap`). Un aviso por tarea y por Líder: el id no lleva fecha, así que no se repite cada día. Sin
 * Líderes registrados no hay a quién escalar y no se avisa a todo el equipo. Quien es Líder y además responsable no recibe un segundo aviso.
 */
export function alertasEscalamientoTareasTechLeap(tareas: TareaAlerta[], usuarios: UsuarioTechLeap[], hoy: Date): AlertaTechLeap[] {
  const lideres = [...new Set(correosDe(usuarios, 'Líderes').map((c) => c.trim().toLowerCase()))];
  const alertas: AlertaTechLeap[] = [];
  tareas.forEach((t) => {
    if (esTareaSinVencimiento(t.estado) || !t.fechaVencimiento || !t.responsable) return;
    const diasVencida = -diasEntre(hoy, fechaSoloDiaALocal(t.fechaVencimiento));
    if (!(diasVencida > DIAS_ESCALAMIENTO_TAREA_VENCIDA)) return;
    const origen = t.entidadNombre ? ` (${t.entidadTipo} · ${t.entidadNombre})` : '';
    const responsable = t.responsable.trim().toLowerCase();
    lideres.filter((lider) => lider !== responsable).forEach((lider) => alertas.push({
      id: `tl_tarea_escalada_${t.id}_${marcaId(lider)}`,
      tipo: 'tech_leap_tarea_escalada',
      mensaje: `Tarea vencida hace ${diasVencida} días sin resolver: ${t.titulo}${origen}. Responsable: ${t.responsable}`,
      visibilidad: lider,
      accion: VER('/tech-leap/tareas'),
    }));
  });
  return alertas;
}

// ---------- Inicio de vinculación ----------
export interface VinculacionAlerta {
  id: string;
  estado: string;
  candidatoNombre: string;
  empresaNombre: string;
  oportunidadId?: string;
  fechaInicioFacturacion?: string;
  fechaFin?: string;
  createdAt?: FechaEntrada;
  historialEstados?: { id?: string; fecha?: FechaEntrada }[];
}

/** Inicio de facturación de una vinculación en los próximos días: a todo el equipo. El aviso NO revela la fecha de
 * inicio (ni en el mensaje ni en el id, que también es visible a todos): solo cuánto falta. Ningún id de alerta lleva
 * una fecha, porque el id se vería igual y una fecha ahí se deduce. */
export function alertasInicioVinculacionTechLeap(vinculaciones: VinculacionAlerta[], hoy: Date): AlertaTechLeap[] {
  const alertas: AlertaTechLeap[] = [];
  vinculaciones.forEach((v) => {
    if (!v.fechaInicioFacturacion) return;
    const inicio = fechaSoloDiaALocal(v.fechaInicioFacturacion);
    const dias = diasEntre(hoy, inicio);
    if (dias < 0 || dias > DIAS_ALERTA_INICIO_VINCULACION) return;
    alertas.push({
      id: `tl_vinc_inicio_${v.id}`,
      tipo: 'tech_leap_vinculacion_inicio_proximo',
      mensaje: `Inicia ${cuandoTexto(dias)} la vinculación de ${v.candidatoNombre} con ${v.empresaNombre}`,
      visibilidad: 'todos',
      accion: VER('/tech-leap/vinculaciones'),
    });
  });
  return alertas;
}

// ---------- Entrevistas ----------
export interface PostulacionAlerta {
  id: string;
  estado: string;
  vacanteId: string;
  candidatoNombre: string;
  vacanteTitulo: string;
  empresaNombre: string;
  fechaEntrevista?: string;
  horaEntrevista?: string | null;
  fechaPostulacion?: FechaEntrada;
  updatedAt?: FechaEntrada;
}

export interface VacanteAlerta {
  id: string;
  titulo: string;
  empresaNombre: string;
  estado: string;
  responsable?: string;
  createdAt?: FechaEntrada;
  updatedAt?: FechaEntrada;
}

/** Entrevistas y pruebas técnicas de hoy o mañana, para el responsable de la vacante. */
export function alertasEntrevistasTechLeap(postulaciones: PostulacionAlerta[], vacantes: Pick<VacanteAlerta, 'id' | 'responsable'>[], hoy: Date): AlertaTechLeap[] {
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
      mensaje: `${esPrueba ? 'Prueba técnica' : 'Entrevista'} ${dias === 0 ? 'hoy' : 'mañana'}${hora}: ${p.candidatoNombre} · "${p.vacanteTitulo}" (${p.empresaNombre})`,
      visibilidad: (responsablePorVacante.get(p.vacanteId) || 'todos').toLowerCase(),
      accion: VER('/tech-leap/vacantes'),
    });
  });
  return alertas;
}

// ---------- Documentos ----------
export interface DocumentoAlerta {
  id: string;
  estado: string;
  tipo: string;
  nombre: string;
  entidadTipo: string;
  entidadNombre: string;
  versiones?: unknown[];
  createdAt?: FechaEntrada;
  updatedAt?: FechaEntrada;
}

/**
 * - En revisión → a cada persona con la función que aprueba ese tipo (o a todos si nadie la tiene).
 *   Se repite si llega una versión nueva.
 * - Pendiente de firma por más de N días → a todos.
 * - Vinculación esperando documentos o contrato por más de N días → a todos.
 */
export function alertasDocumentosTechLeap(documentos: DocumentoAlerta[], vinculaciones: VinculacionAlerta[], aprobadores: UsuarioTechLeap[], hoy: Date): AlertaTechLeap[] {
  const alertas: AlertaTechLeap[] = [];
  const rutaDe = (doc: DocumentoAlerta) => (doc.entidadTipo === 'Vinculacion' ? '/tech-leap/vinculaciones' : '/tech-leap/oportunidades');
  const origenDe = (doc: DocumentoAlerta) => `${doc.entidadTipo === 'Vinculacion' ? 'Vinculación' : 'Oportunidad'} · ${doc.entidadNombre}`;

  documentos.forEach((doc) => {
    if (doc.estado === 'En revisión') {
      const funcion = AREA_APROBADORA_POR_TIPO[doc.tipo];
      const lista = aprobadores.filter((a) => a.funcionTechLeap === funcion).map((a) => a.email.toLowerCase());
      const version = doc.versiones?.length || 1;
      (lista.length > 0 ? lista : ['todos']).forEach((visibilidad) => {
        alertas.push({
          id: `tl_doc_revision_${doc.id}_v${version}_${visibilidad}`,
          tipo: 'tech_leap_documento_pendiente',
          mensaje: `Documento por aprobar (${funcion}): ${doc.tipo} "${doc.nombre}" — ${origenDe(doc)}`,
          visibilidad,
          accion: VER(rutaDe(doc)),
        });
      });
      return;
    }
    if (doc.estado === 'Pendiente de firma') {
      const referencia = comoFecha(doc.updatedAt) || comoFecha(doc.createdAt);
      if (!referencia) return;
      const dias = diasEntre(referencia, hoy);
      if (dias < DIAS_ALERTA_DOCUMENTO_PENDIENTE) return;
      alertas.push({
        id: `tl_doc_firma_${doc.id}_${marcaId(typeof doc.updatedAt === 'string' ? doc.updatedAt : undefined)}`,
        tipo: 'tech_leap_documento_pendiente',
        mensaje: `${doc.tipo} "${doc.nombre}" lleva ${dias} días pendiente de firma — ${origenDe(doc)}`,
        visibilidad: 'todos',
        accion: VER(rutaDe(doc)),
      });
    }
  });

  vinculaciones.forEach((v) => {
    if (!ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS.has(v.estado)) return;
    // Desde cuándo está en el estado actual: el último evento (el más reciente va primero) o la creación.
    const ultimo = v.historialEstados?.[0];
    const referencia = comoFecha(ultimo?.fecha) || comoFecha(v.createdAt);
    if (!referencia) return;
    const dias = diasEntre(referencia, hoy);
    if (dias < DIAS_ALERTA_DOCUMENTO_PENDIENTE) return;
    const falta = v.estado === 'Pendiente de documentos' ? 'documentos' : 'el acuerdo o contrato';
    alertas.push({
      id: `tl_vinc_docs_${v.id}_${marcaId(ultimo?.id)}`,
      tipo: 'tech_leap_documento_pendiente',
      mensaje: `La vinculación de ${v.candidatoNombre} con ${v.empresaNombre} lleva ${dias} días esperando ${falta}`,
      visibilidad: 'todos',
      accion: VER('/tech-leap/vinculaciones'),
    });
  });

  return alertas;
}

// ---------- Procesos sin movimiento ----------
export interface OportunidadAlerta {
  id: string;
  nombre: string;
  empresaNombre: string;
  etapa: string;
  responsable?: string;
  createdAt?: FechaEntrada;
  updatedAt?: FechaEntrada;
}

/** Oportunidades y vacantes activas quietas, y candidatos «Presentado a empresa» sin respuesta:
 * al responsable del proceso Y a los líderes (un aviso por destinatario). */
export function alertasSinMovimientoTechLeap(
  oportunidades: OportunidadAlerta[],
  vacantes: VacanteAlerta[],
  postulaciones: PostulacionAlerta[],
  usuarios: UsuarioTechLeap[],
  hoy: Date,
): AlertaTechLeap[] {
  const lideres = correosDe(usuarios, 'Líderes');
  const responsablePorVacante = new Map(vacantes.map((v) => [v.id, v.responsable]));
  const alertas: AlertaTechLeap[] = [];

  oportunidades.forEach((op) => {
    if (!ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa)) return;
    const referencia = op.updatedAt || op.createdAt;
    const fecha = comoFecha(referencia);
    if (!fecha) return;
    const dias = diasEntre(fecha, hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(op.responsable, ...lideres).forEach((dest) => alertas.push({
      id: `tl_op_sin_mov_${op.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `La oportunidad "${op.nombre}" (${op.empresaNombre}) lleva ${dias} días sin movimiento en "${op.etapa}"`,
      visibilidad: dest,
      accion: VER('/tech-leap/oportunidades'),
    }));
  });

  vacantes.forEach((v) => {
    if (!ESTADOS_VACANTE_ACTIVOS.has(v.estado)) return;
    const referencia = v.updatedAt || v.createdAt;
    const fecha = comoFecha(referencia);
    if (!fecha) return;
    const dias = diasEntre(fecha, hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(v.responsable, ...lideres).forEach((dest) => alertas.push({
      id: `tl_vac_sin_mov_${v.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `La vacante "${v.titulo}" (${v.empresaNombre}) lleva ${dias} días sin movimiento en "${v.estado}"`,
      visibilidad: dest,
      accion: VER('/tech-leap/vacantes'),
    }));
  });

  postulaciones.forEach((p) => {
    if (p.estado !== 'Presentado a empresa') return;
    const referencia = p.updatedAt || p.fechaPostulacion;
    const fecha = comoFecha(referencia);
    if (!fecha) return;
    const dias = diasEntre(fecha, hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(responsablePorVacante.get(p.vacanteId), ...lideres).forEach((dest) => alertas.push({
      id: `tl_post_sin_resp_${p.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: 'tech_leap_proceso_sin_movimiento',
      mensaje: `${p.empresaNombre} lleva ${dias} días sin responder por ${p.candidatoNombre} ("${p.vacanteTitulo}")`,
      visibilidad: dest,
      accion: VER('/tech-leap/vacantes'),
    }));
  });

  return alertas;
}

// ---------- Facturas ----------
export interface FacturaAlerta {
  id: string;
  estado: string;
  vinculacionId: string;
  candidatoNombre: string;
  empresaNombre: string;
  fechaVencimiento?: string;
}

/** Facturas sin pagar próximas a vencer o vencidas: a Financiera y al responsable Comercial. */
export function alertasFacturasTechLeap(
  facturas: FacturaAlerta[],
  vinculaciones: VinculacionAlerta[],
  oportunidades: Pick<OportunidadAlerta, 'id' | 'responsable'>[],
  usuarios: UsuarioTechLeap[],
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
      id: `tl_factura_${vencida ? 'vencida' : 'proxima'}_${f.id}_${marcaId(dest)}`,
      tipo: 'tech_leap_factura_proxima',
      mensaje: vencida
        ? `La factura de ${f.candidatoNombre} con ${f.empresaNombre} está vencida (venció hace ${-dias} ${-dias === 1 ? 'día' : 'días'}) y sigue sin pagarse`
        : `La factura de ${f.candidatoNombre} con ${f.empresaNombre} vence ${cuandoTexto(dias)}`,
      visibilidad: dest,
      accion: VER('/tech-leap/vinculaciones'),
    }));
  });
  return alertas;
}

// ---------- Fin de vinculación ----------
/** Vinculaciones en curso próximas a terminar: responsable Comercial, líderes y Administrativa/Jurídica. */
export function alertasFinVinculacionTechLeap(
  vinculaciones: VinculacionAlerta[],
  oportunidades: Pick<OportunidadAlerta, 'id' | 'responsable'>[],
  usuarios: UsuarioTechLeap[],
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
      id: `tl_vinc_fin_${v.id}_${marcaId(dest)}`,
      tipo: 'tech_leap_vinculacion_fin_proximo',
      mensaje: `La vinculación de ${v.candidatoNombre} con ${v.empresaNombre} termina ${cuandoTexto(dias)}`,
      visibilidad: dest,
      accion: VER('/tech-leap/vinculaciones'),
    }));
  });
  return alertas;
}

export interface DatosAlertasTechLeap {
  tareas: TareaAlerta[];
  oportunidades: OportunidadAlerta[];
  vacantes: VacanteAlerta[];
  postulaciones: PostulacionAlerta[];
  vinculaciones: VinculacionAlerta[];
  facturas: FacturaAlerta[];
  documentos: DocumentoAlerta[];
  usuarios: UsuarioTechLeap[];
}

/** Todas las alertas del área de una vez (lo que corre la función programada y la web). */
export function calcularAlertasTechLeap(d: DatosAlertasTechLeap, hoy: Date): AlertaTechLeap[] {
  const conFuncion = d.usuarios.filter((u) => !!u.funcionTechLeap);
  return [
    ...alertasTareasTechLeap(d.tareas, hoy),
    ...alertasEscalamientoTareasTechLeap(d.tareas, conFuncion, hoy),
    ...alertasInicioVinculacionTechLeap(d.vinculaciones, hoy),
    ...alertasEntrevistasTechLeap(d.postulaciones, d.vacantes, hoy),
    ...alertasDocumentosTechLeap(d.documentos, d.vinculaciones, conFuncion, hoy),
    ...alertasSinMovimientoTechLeap(d.oportunidades, d.vacantes, d.postulaciones, conFuncion, hoy),
    ...alertasFacturasTechLeap(d.facturas, d.vinculaciones, d.oportunidades, conFuncion, hoy),
    ...alertasFinVinculacionTechLeap(d.vinculaciones, d.oportunidades, conFuncion, hoy),
  ];
}
