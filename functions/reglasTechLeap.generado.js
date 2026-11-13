// ARCHIVO GENERADO — NO EDITAR A MANO.
// Origen: src/features/tech-leap/reglas/ (fuente única de permisos, requisitos y alertas de Tech Leap).
// Para cambiar una regla: edita el .ts de origen y corre `npm run reglas:generar` en crm/frontend.

var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/features/tech-leap/reglas/index.ts
var reglas_exports = {};
__export(reglas_exports, {
  AREA_APROBADORA_POR_TIPO: () => AREA_APROBADORA_POR_TIPO,
  CAMPOS_DATOS_PERSONALES_CANDIDATO: () => CAMPOS_DATOS_PERSONALES_CANDIDATO,
  DIAS_ALERTA_DOCUMENTO_PENDIENTE: () => DIAS_ALERTA_DOCUMENTO_PENDIENTE,
  DIAS_ALERTA_ENTREVISTA: () => DIAS_ALERTA_ENTREVISTA,
  DIAS_ALERTA_FACTURA_VENCIMIENTO: () => DIAS_ALERTA_FACTURA_VENCIMIENTO,
  DIAS_ALERTA_FIN_VINCULACION: () => DIAS_ALERTA_FIN_VINCULACION,
  DIAS_ALERTA_INICIO_VINCULACION: () => DIAS_ALERTA_INICIO_VINCULACION,
  DIAS_ALERTA_TAREA: () => DIAS_ALERTA_TAREA,
  DIAS_ESCALAMIENTO_TAREA_VENCIDA: () => DIAS_ESCALAMIENTO_TAREA_VENCIDA,
  DIAS_SIN_MOVIMIENTO_TECH_LEAP: () => DIAS_SIN_MOVIMIENTO_TECH_LEAP,
  ESTADOS_POSTULACION_CON_AGENDA: () => ESTADOS_POSTULACION_CON_AGENDA,
  ESTADOS_VACANTE_ACTIVOS: () => ESTADOS_VACANTE_ACTIVOS,
  ESTADOS_VINCULACION_EN_CURSO: () => ESTADOS_VINCULACION_EN_CURSO,
  ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS: () => ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS,
  ETAPAS_OPORTUNIDAD_ACTIVAS: () => ETAPAS_OPORTUNIDAD_ACTIVAS,
  FUNCIONES_ESCRITURA_TECH_LEAP: () => FUNCIONES_ESCRITURA_TECH_LEAP,
  FUNCIONES_TECH_LEAP: () => FUNCIONES_TECH_LEAP,
  MOTIVO_MINIMO_CARACTERES: () => MOTIVO_MINIMO_CARACTERES,
  REQUISITO_CLIENTE_FORMAL: () => REQUISITO_CLIENTE_FORMAL,
  ROLES_ACCESO_TOTAL: () => ROLES_ACCESO_TOTAL,
  TIPO_CONTRATO_APRENDIZAJE: () => TIPO_CONTRATO_APRENDIZAJE,
  alertasDocumentosTechLeap: () => alertasDocumentosTechLeap,
  alertasEntrevistasTechLeap: () => alertasEntrevistasTechLeap,
  alertasEscalamientoTareasTechLeap: () => alertasEscalamientoTareasTechLeap,
  alertasFacturasTechLeap: () => alertasFacturasTechLeap,
  alertasFinVinculacionTechLeap: () => alertasFinVinculacionTechLeap,
  alertasInicioVinculacionTechLeap: () => alertasInicioVinculacionTechLeap,
  alertasSinMovimientoTechLeap: () => alertasSinMovimientoTechLeap,
  alertasTareasTechLeap: () => alertasTareasTechLeap,
  calcularAlertasTechLeap: () => calcularAlertasTechLeap,
  clienteEsFormal: () => clienteEsFormal,
  comoFecha: () => comoFecha,
  cuandoTexto: () => cuandoTexto,
  diasEntre: () => diasEntre,
  esTareaSinVencimiento: () => esTareaSinVencimiento,
  faltaClienteFormal: () => faltaClienteFormal,
  fechaSoloDiaALocal: () => fechaSoloDiaALocal,
  formatearFechaLarga: () => formatearFechaLarga,
  horaLegible: () => horaLegible,
  inicioDelDia: () => inicioDelDia,
  isoDate: () => isoDate,
  marcaId: () => marcaId,
  marcaInstante: () => marcaInstante,
  motivoConExcepcion: () => motivoConExcepcion,
  motivoValido: () => motivoValido,
  normalizarDocumentoCandidato: () => normalizarDocumentoCandidato,
  puedeAprobarDocumentoTechLeap: () => puedeAprobarDocumentoTechLeap,
  puedeEliminarTechLeap: () => puedeEliminarTechLeap,
  puedeEscribirTechLeap: () => puedeEscribirTechLeap,
  puedeOmitirRequisitosTechLeap: () => puedeOmitirRequisitosTechLeap,
  puedeVerDatosPersonalesCandidatoTechLeap: () => puedeVerDatosPersonalesCandidatoTechLeap,
  puedeVerDocumentosFormalizacionTechLeap: () => puedeVerDocumentosFormalizacionTechLeap,
  puedeVerSalarioVacanteTechLeap: () => puedeVerSalarioVacanteTechLeap,
  puedeVerValoresComercialesTechLeap: () => puedeVerValoresComercialesTechLeap,
  puedeVerValoresVinculacionTechLeap: () => puedeVerValoresVinculacionTechLeap,
  requisitosOportunidad: () => requisitosOportunidad,
  requisitosPostulacion: () => requisitosPostulacion,
  requisitosVacante: () => requisitosVacante,
  requisitosVinculacion: () => requisitosVinculacion,
  tieneAccesoTotal: () => tieneAccesoTotal
});
module.exports = __toCommonJS(reglas_exports);

// src/features/tech-leap/reglas/fechas.ts
var MS_POR_DIA = 24 * 60 * 60 * 1e3;
function comoFecha(valor) {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : typeof valor === "object" && typeof valor.toDate === "function" ? valor.toDate() : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}
function inicioDelDia(fecha) {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}
function diasEntre(desde, hasta) {
  return Math.round((inicioDelDia(hasta).getTime() - inicioDelDia(desde).getTime()) / MS_POR_DIA);
}
function isoDate(fecha) {
  return inicioDelDia(fecha).toISOString().slice(0, 10);
}
function fechaSoloDiaALocal(fecha) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(anio, (mes || 1) - 1, dia || 1);
}
function cuandoTexto(dias) {
  if (dias === 0) return "hoy";
  if (dias === 1) return "ma\xF1ana";
  return `en ${dias} d\xEDas`;
}
function formatearFechaLarga(fecha) {
  return fecha.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
}
function horaLegible(hora) {
  const [h, m] = hora.split(":").map(Number);
  if (Number.isNaN(h)) return hora;
  return `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${h >= 12 ? "p. m." : "a. m."}`;
}
function marcaId(valor) {
  return String(valor || "inicial").replace(/[^0-9A-Za-z_-]/g, "");
}
function marcaInstante(valor) {
  const d = comoFecha(valor);
  return d ? marcaId(d.toISOString()) : "inicial";
}

// src/features/tech-leap/reglas/permisos.ts
var FUNCIONES_TECH_LEAP = ["Comercial", "Operativo", "L\xEDderes", "Administrativa/Jur\xEDdica", "Financiera"];
var ROLES_ACCESO_TOTAL = ["dev", "ceo", "coordinador-operaciones"];
var FUNCIONES_ESCRITURA_TECH_LEAP = {
  oportunidades: ["Comercial", "L\xEDderes"],
  vacantes: ["Comercial", "L\xEDderes"],
  candidatos: ["Operativo", "L\xEDderes"],
  postulaciones: ["Operativo", "L\xEDderes"],
  vinculaciones: ["Comercial", "L\xEDderes", "Administrativa/Jur\xEDdica"],
  facturacion: ["Financiera", "L\xEDderes"]
};
var AREA_APROBADORA_POR_TIPO = {
  Cotizaci\u00F3n: "Comercial",
  "Propuesta comercial": "Comercial",
  "Acuerdo comercial": "Administrativa/Jur\xEDdica",
  Contrato: "Administrativa/Jur\xEDdica",
  "Contrato de aprendizaje": "Administrativa/Jur\xEDdica",
  "Formato de vinculaci\xF3n": "Administrativa/Jur\xEDdica",
  Otro: "L\xEDderes"
};
function tieneAccesoTotal(roles) {
  return Array.isArray(roles) && roles.some((r) => ROLES_ACCESO_TOTAL.includes(r));
}
function puedeEscribirTechLeap(area, roles, funcion) {
  if (tieneAccesoTotal(roles)) return true;
  return !!funcion && FUNCIONES_ESCRITURA_TECH_LEAP[area].includes(funcion);
}
function puedeOmitirRequisitosTechLeap(roles, funcion) {
  return tieneAccesoTotal(roles) || funcion === "L\xEDderes";
}
function puedeEliminarTechLeap(roles, funcion) {
  return tieneAccesoTotal(roles) || funcion === "L\xEDderes";
}
function puedeAprobarDocumentoTechLeap(roles, funcion, funcionRequerida) {
  return tieneAccesoTotal(roles) || funcion === funcionRequerida;
}
function puedeVerValoresComercialesTechLeap(roles, funcion) {
  return tieneAccesoTotal(roles) || funcion === "Comercial" || funcion === "L\xEDderes";
}
function puedeVerValoresVinculacionTechLeap(roles, funcion) {
  return tieneAccesoTotal(roles) || funcion === "Comercial" || funcion === "L\xEDderes" || funcion === "Financiera" || funcion === "Administrativa/Jur\xEDdica";
}
function puedeVerSalarioVacanteTechLeap(roles, funcion) {
  return puedeVerValoresVinculacionTechLeap(roles, funcion);
}
function puedeVerDatosPersonalesCandidatoTechLeap(roles, funcion) {
  return tieneAccesoTotal(roles) || funcion === "Operativo" || funcion === "L\xEDderes";
}
function puedeVerDocumentosFormalizacionTechLeap(roles, funcion) {
  return tieneAccesoTotal(roles) || funcion === "Comercial" || funcion === "Administrativa/Jur\xEDdica" || funcion === "L\xEDderes";
}

// src/features/tech-leap/reglas/requisitos.ts
function requisitosOportunidad(op, etapaNueva) {
  if (etapaNueva !== "Ganada") return [];
  const faltan = [];
  if (!op.modalidad) faltan.push("definir la modalidad de vinculaci\xF3n");
  if (!(Number(op.valorEstimado) > 0)) faltan.push("registrar un valor estimado mayor a cero");
  if (!String(op.contactoNombre || "").trim() || !String(op.contactoEmail || "").trim()) faltan.push("completar el contacto (nombre y correo)");
  return faltan;
}
var ESTADOS_CON_ENTREVISTA = /* @__PURE__ */ new Set(["En entrevista", "En prueba t\xE9cnica"]);
function requisitosPostulacion(p, estadoNuevo) {
  if (estadoNuevo !== "Seleccionado") return [];
  const pasoPorEntrevista = ESTADOS_CON_ENTREVISTA.has(p.estado) || (p.historialEstados ?? []).some((e) => ESTADOS_CON_ENTREVISTA.has(e.estado));
  return pasoPorEntrevista ? [] : ["que el candidato haya pasado por entrevista o prueba t\xE9cnica"];
}
var ESTADOS_DOCUMENTO_OK = /* @__PURE__ */ new Set(["Aprobado", "Firmado"]);
var ESTADOS_QUE_EXIGEN_REQUISITOS = /* @__PURE__ */ new Set(["Listo para vinculaci\xF3n", "Vinculado"]);
var REQUISITO_CLIENTE_FORMAL = "que la empresa tenga un Cliente formal: un contacto registrado con su RUT y su C\xE1mara de Comercio adjuntos";
function clienteEsFormal(cliente) {
  const adjunto = (v) => typeof v === "string" && v.trim() !== "";
  return !!cliente && adjunto(cliente.rutArchivo) && adjunto(cliente.camaraComercioArchivo);
}
var faltaClienteFormal = (estadoNuevo, tieneClienteFormal) => estadoNuevo === "Listo para vinculaci\xF3n" && !tieneClienteFormal;
var TIPO_CONTRATO_APRENDIZAJE = "Contrato de aprendizaje";
function requisitosVinculacion(v, estadoNuevo, documentos) {
  if (!ESTADOS_QUE_EXIGEN_REQUISITOS.has(estadoNuevo)) return [];
  const faltan = [];
  if (documentos.length === 0) faltan.push("cargar los documentos de formalizaci\xF3n");
  else if (documentos.some((d) => !ESTADOS_DOCUMENTO_OK.has(d.estado))) faltan.push("que todos los documentos est\xE9n aprobados o firmados");
  if (faltaClienteFormal(estadoNuevo, v.tieneClienteFormal)) faltan.push(REQUISITO_CLIENTE_FORMAL);
  if (v.modalidad === "Aprendiz SENA" && !documentos.some((d) => d.tipo === TIPO_CONTRATO_APRENDIZAJE && ESTADOS_DOCUMENTO_OK.has(d.estado))) {
    faltan.push("que el contrato de aprendizaje est\xE9 aprobado o firmado");
  }
  if (v.modalidad === "Staffing") {
    if (!(Number(v.valorAcordado) > 0)) faltan.push("registrar el valor acordado");
    if (!v.periodicidadFacturacion) faltan.push("definir la periodicidad de facturaci\xF3n");
    if (!v.fechaInicioFacturacion) faltan.push("definir la fecha de inicio de facturaci\xF3n");
  }
  return faltan;
}
function requisitosVacante(estadoNuevo, postulaciones) {
  if (estadoNuevo !== "Cubierta") return [];
  return postulaciones.some((p) => p.estado === "Seleccionado" || p.estado === "Vinculado") ? [] : ["tener al menos un candidato seleccionado o vinculado"];
}
function motivoConExcepcion(motivo, faltantes) {
  const extra = motivo && String(motivo).trim() ? ` ${String(motivo).trim()}` : "";
  return `Excepci\xF3n a requisitos (${faltantes.join("; ")}).${extra}`;
}
var MOTIVO_MINIMO_CARACTERES = 3;
function motivoValido(motivo) {
  return typeof motivo === "string" && motivo.trim().length >= MOTIVO_MINIMO_CARACTERES;
}

// src/features/tech-leap/reglas/alertas.ts
var DIAS_ALERTA_TAREA = 2;
var DIAS_ESCALAMIENTO_TAREA_VENCIDA = 3;
var DIAS_ALERTA_INICIO_VINCULACION = 5;
var DIAS_SIN_MOVIMIENTO_TECH_LEAP = 7;
var DIAS_ALERTA_ENTREVISTA = 1;
var DIAS_ALERTA_DOCUMENTO_PENDIENTE = 3;
var DIAS_ALERTA_FACTURA_VENCIMIENTO = 3;
var DIAS_ALERTA_FIN_VINCULACION = 5;
var ETAPAS_OPORTUNIDAD_ACTIVAS = /* @__PURE__ */ new Set(["Identificada", "Requerimiento levantado", "En gesti\xF3n", "Perfiles enviados", "En entrevistas", "En negociaci\xF3n"]);
var ESTADOS_VACANTE_ACTIVOS = /* @__PURE__ */ new Set(["Abierta", "En b\xFAsqueda de perfiles", "Perfiles presentados", "En evaluaci\xF3n por la empresa"]);
var ESTADOS_POSTULACION_CON_AGENDA = /* @__PURE__ */ new Set(["En entrevista", "En prueba t\xE9cnica"]);
var ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS = /* @__PURE__ */ new Set(["Pendiente de documentos", "Pendiente de acuerdo o contrato"]);
var ESTADOS_VINCULACION_EN_CURSO = /* @__PURE__ */ new Set(["Vinculado", "En seguimiento"]);
var VER = (ruta) => ({ label: "Ver", tipo: "ver", ruta });
function destinatarios(...correos) {
  const unicos = new Set(correos.filter((c) => !!c && String(c).trim() !== "").map((c) => String(c).trim().toLowerCase()));
  return unicos.size > 0 ? [...unicos] : ["todos"];
}
function correosDe(usuarios, funcion) {
  return usuarios.filter((u) => u.funcionTechLeap === funcion).map((u) => u.email);
}
var esTareaSinVencimiento = (estado) => estado === "Completada" || estado === "Pausada";
function alertasTareasTechLeap(tareas, hoy) {
  const alertas = [];
  tareas.forEach((t) => {
    if (esTareaSinVencimiento(t.estado) || !t.fechaVencimiento || !t.responsable) return;
    const vencimiento = fechaSoloDiaALocal(t.fechaVencimiento);
    const dias = diasEntre(hoy, vencimiento);
    const origen = t.entidadNombre ? ` (${t.entidadTipo} \xB7 ${t.entidadNombre})` : "";
    const visibilidad = t.responsable.toLowerCase();
    if (dias < 0) {
      alertas.push({ id: `tl_tarea_vencida_${t.id}`, tipo: "tech_leap_tarea_vencida", mensaje: `Tarea vencida: ${t.titulo}${origen}`, visibilidad });
    } else if (dias <= DIAS_ALERTA_TAREA) {
      alertas.push({
        id: `tl_tarea_proxima_${t.id}_${isoDate(vencimiento)}`,
        tipo: "tech_leap_tarea_proxima",
        mensaje: `Tarea pr\xF3xima a vencer ${cuandoTexto(dias)}: ${t.titulo}${origen}`,
        visibilidad
      });
    }
  });
  return alertas;
}
function alertasEscalamientoTareasTechLeap(tareas, usuarios, hoy) {
  const lideres = [...new Set(correosDe(usuarios, "L\xEDderes").map((c) => c.trim().toLowerCase()))];
  const alertas = [];
  tareas.forEach((t) => {
    if (esTareaSinVencimiento(t.estado) || !t.fechaVencimiento || !t.responsable) return;
    const diasVencida = -diasEntre(hoy, fechaSoloDiaALocal(t.fechaVencimiento));
    if (!(diasVencida > DIAS_ESCALAMIENTO_TAREA_VENCIDA)) return;
    const origen = t.entidadNombre ? ` (${t.entidadTipo} \xB7 ${t.entidadNombre})` : "";
    const responsable = t.responsable.trim().toLowerCase();
    lideres.filter((lider) => lider !== responsable).forEach((lider) => alertas.push({
      id: `tl_tarea_escalada_${t.id}_${marcaId(lider)}`,
      tipo: "tech_leap_tarea_escalada",
      mensaje: `Tarea vencida hace ${diasVencida} d\xEDas sin resolver: ${t.titulo}${origen}. Responsable: ${t.responsable}`,
      visibilidad: lider,
      accion: VER("/tech-leap/tareas")
    }));
  });
  return alertas;
}
function alertasInicioVinculacionTechLeap(vinculaciones, hoy) {
  const alertas = [];
  vinculaciones.forEach((v) => {
    if (!v.fechaInicioFacturacion) return;
    const inicio = fechaSoloDiaALocal(v.fechaInicioFacturacion);
    const dias = diasEntre(hoy, inicio);
    if (dias < 0 || dias > DIAS_ALERTA_INICIO_VINCULACION) return;
    alertas.push({
      id: `tl_vinc_inicio_${v.id}`,
      tipo: "tech_leap_vinculacion_inicio_proximo",
      mensaje: `Inicia ${cuandoTexto(dias)} la vinculaci\xF3n de ${v.candidatoNombre} con ${v.empresaNombre}`,
      visibilidad: "todos",
      accion: VER("/tech-leap/vinculaciones")
    });
  });
  return alertas;
}
function alertasEntrevistasTechLeap(postulaciones, vacantes, hoy) {
  const responsablePorVacante = new Map(vacantes.map((v) => [v.id, v.responsable]));
  const alertas = [];
  postulaciones.forEach((p) => {
    if (!ESTADOS_POSTULACION_CON_AGENDA.has(p.estado) || !p.fechaEntrevista) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(p.fechaEntrevista));
    if (dias < 0 || dias > DIAS_ALERTA_ENTREVISTA) return;
    const esPrueba = p.estado === "En prueba t\xE9cnica";
    const hora = p.horaEntrevista ? ` a las ${horaLegible(p.horaEntrevista)}` : "";
    alertas.push({
      id: `tl_entrevista_${p.id}_${p.fechaEntrevista}_${esPrueba ? "prueba" : "entrevista"}`,
      tipo: "tech_leap_entrevista_proxima",
      mensaje: `${esPrueba ? "Prueba t\xE9cnica" : "Entrevista"} ${dias === 0 ? "hoy" : "ma\xF1ana"}${hora}: ${p.candidatoNombre} \xB7 "${p.vacanteTitulo}" (${p.empresaNombre})`,
      visibilidad: (responsablePorVacante.get(p.vacanteId) || "todos").toLowerCase(),
      accion: VER("/tech-leap/vacantes")
    });
  });
  return alertas;
}
function alertasDocumentosTechLeap(documentos, vinculaciones, aprobadores, hoy) {
  const alertas = [];
  const rutaDe = (doc) => doc.entidadTipo === "Vinculacion" ? "/tech-leap/vinculaciones" : "/tech-leap/oportunidades";
  const origenDe = (doc) => `${doc.entidadTipo === "Vinculacion" ? "Vinculaci\xF3n" : "Oportunidad"} \xB7 ${doc.entidadNombre}`;
  documentos.forEach((doc) => {
    if (doc.estado === "En revisi\xF3n") {
      const funcion = AREA_APROBADORA_POR_TIPO[doc.tipo];
      const lista = aprobadores.filter((a) => a.funcionTechLeap === funcion).map((a) => a.email.toLowerCase());
      const version = doc.versiones?.length || 1;
      (lista.length > 0 ? lista : ["todos"]).forEach((visibilidad) => {
        alertas.push({
          id: `tl_doc_revision_${doc.id}_v${version}_${visibilidad}`,
          tipo: "tech_leap_documento_pendiente",
          mensaje: `Documento por aprobar (${funcion}): ${doc.tipo} "${doc.nombre}" \u2014 ${origenDe(doc)}`,
          visibilidad,
          accion: VER(rutaDe(doc))
        });
      });
      return;
    }
    if (doc.estado === "Pendiente de firma") {
      const referencia = comoFecha(doc.updatedAt) || comoFecha(doc.createdAt);
      if (!referencia) return;
      const dias = diasEntre(referencia, hoy);
      if (dias < DIAS_ALERTA_DOCUMENTO_PENDIENTE) return;
      alertas.push({
        id: `tl_doc_firma_${doc.id}_${marcaId(typeof doc.updatedAt === "string" ? doc.updatedAt : void 0)}`,
        tipo: "tech_leap_documento_pendiente",
        mensaje: `${doc.tipo} "${doc.nombre}" lleva ${dias} d\xEDas pendiente de firma \u2014 ${origenDe(doc)}`,
        visibilidad: "todos",
        accion: VER(rutaDe(doc))
      });
    }
  });
  vinculaciones.forEach((v) => {
    if (!ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS.has(v.estado)) return;
    const ultimo = v.historialEstados?.[0];
    const referencia = comoFecha(ultimo?.fecha) || comoFecha(v.createdAt);
    if (!referencia) return;
    const dias = diasEntre(referencia, hoy);
    if (dias < DIAS_ALERTA_DOCUMENTO_PENDIENTE) return;
    const falta = v.estado === "Pendiente de documentos" ? "documentos" : "el acuerdo o contrato";
    alertas.push({
      id: `tl_vinc_docs_${v.id}_${marcaId(ultimo?.id)}`,
      tipo: "tech_leap_documento_pendiente",
      mensaje: `La vinculaci\xF3n de ${v.candidatoNombre} con ${v.empresaNombre} lleva ${dias} d\xEDas esperando ${falta}`,
      visibilidad: "todos",
      accion: VER("/tech-leap/vinculaciones")
    });
  });
  return alertas;
}
function alertasSinMovimientoTechLeap(oportunidades, vacantes, postulaciones, usuarios, hoy) {
  const lideres = correosDe(usuarios, "L\xEDderes");
  const responsablePorVacante = new Map(vacantes.map((v) => [v.id, v.responsable]));
  const alertas = [];
  oportunidades.forEach((op) => {
    if (!ETAPAS_OPORTUNIDAD_ACTIVAS.has(op.etapa)) return;
    const referencia = op.updatedAt || op.createdAt;
    const fecha = comoFecha(referencia);
    if (!fecha) return;
    const dias = diasEntre(fecha, hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(op.responsable, ...lideres).forEach((dest) => alertas.push({
      id: `tl_op_sin_mov_${op.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: "tech_leap_proceso_sin_movimiento",
      mensaje: `La oportunidad "${op.nombre}" (${op.empresaNombre}) lleva ${dias} d\xEDas sin movimiento en "${op.etapa}"`,
      visibilidad: dest,
      accion: VER("/tech-leap/oportunidades")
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
      tipo: "tech_leap_proceso_sin_movimiento",
      mensaje: `La vacante "${v.titulo}" (${v.empresaNombre}) lleva ${dias} d\xEDas sin movimiento en "${v.estado}"`,
      visibilidad: dest,
      accion: VER("/tech-leap/vacantes")
    }));
  });
  postulaciones.forEach((p) => {
    if (p.estado !== "Presentado a empresa") return;
    const referencia = p.updatedAt || p.fechaPostulacion;
    const fecha = comoFecha(referencia);
    if (!fecha) return;
    const dias = diasEntre(fecha, hoy);
    if (dias < DIAS_SIN_MOVIMIENTO_TECH_LEAP) return;
    destinatarios(responsablePorVacante.get(p.vacanteId), ...lideres).forEach((dest) => alertas.push({
      id: `tl_post_sin_resp_${p.id}_${marcaInstante(referencia)}_${marcaId(dest)}`,
      tipo: "tech_leap_proceso_sin_movimiento",
      mensaje: `${p.empresaNombre} lleva ${dias} d\xEDas sin responder por ${p.candidatoNombre} ("${p.vacanteTitulo}")`,
      visibilidad: dest,
      accion: VER("/tech-leap/vacantes")
    }));
  });
  return alertas;
}
function alertasFacturasTechLeap(facturas, vinculaciones, oportunidades, usuarios, hoy) {
  const financieros = correosDe(usuarios, "Financiera");
  const alertas = [];
  facturas.forEach((f) => {
    if (f.estado === "Pagado" || !f.fechaVencimiento) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(f.fechaVencimiento));
    if (dias > DIAS_ALERTA_FACTURA_VENCIMIENTO) return;
    const vinculacion = vinculaciones.find((v) => v.id === f.vinculacionId);
    const oportunidad = oportunidades.find((o) => o.id === vinculacion?.oportunidadId);
    const vencida = dias < 0;
    destinatarios(...financieros, oportunidad?.responsable).forEach((dest) => alertas.push({
      id: `tl_factura_${vencida ? "vencida" : "proxima"}_${f.id}_${marcaId(dest)}`,
      tipo: "tech_leap_factura_proxima",
      mensaje: vencida ? `La factura de ${f.candidatoNombre} con ${f.empresaNombre} est\xE1 vencida (venci\xF3 hace ${-dias} ${-dias === 1 ? "d\xEDa" : "d\xEDas"}) y sigue sin pagarse` : `La factura de ${f.candidatoNombre} con ${f.empresaNombre} vence ${cuandoTexto(dias)}`,
      visibilidad: dest,
      accion: VER("/tech-leap/vinculaciones")
    }));
  });
  return alertas;
}
function alertasFinVinculacionTechLeap(vinculaciones, oportunidades, usuarios, hoy) {
  const fijos = [...correosDe(usuarios, "L\xEDderes"), ...correosDe(usuarios, "Administrativa/Jur\xEDdica")];
  const alertas = [];
  vinculaciones.forEach((v) => {
    if (!v.fechaFin || !ESTADOS_VINCULACION_EN_CURSO.has(v.estado)) return;
    const dias = diasEntre(hoy, fechaSoloDiaALocal(v.fechaFin));
    if (dias < 0 || dias > DIAS_ALERTA_FIN_VINCULACION) return;
    const oportunidad = oportunidades.find((o) => o.id === v.oportunidadId);
    destinatarios(oportunidad?.responsable, ...fijos).forEach((dest) => alertas.push({
      id: `tl_vinc_fin_${v.id}_${marcaId(dest)}`,
      tipo: "tech_leap_vinculacion_fin_proximo",
      mensaje: `La vinculaci\xF3n de ${v.candidatoNombre} con ${v.empresaNombre} termina ${cuandoTexto(dias)}`,
      visibilidad: dest,
      accion: VER("/tech-leap/vinculaciones")
    }));
  });
  return alertas;
}
function calcularAlertasTechLeap(d, hoy) {
  const conFuncion = d.usuarios.filter((u) => !!u.funcionTechLeap);
  return [
    ...alertasTareasTechLeap(d.tareas, hoy),
    ...alertasEscalamientoTareasTechLeap(d.tareas, conFuncion, hoy),
    ...alertasInicioVinculacionTechLeap(d.vinculaciones, hoy),
    ...alertasEntrevistasTechLeap(d.postulaciones, d.vacantes, hoy),
    ...alertasDocumentosTechLeap(d.documentos, d.vinculaciones, conFuncion, hoy),
    ...alertasSinMovimientoTechLeap(d.oportunidades, d.vacantes, d.postulaciones, conFuncion, hoy),
    ...alertasFacturasTechLeap(d.facturas, d.vinculaciones, d.oportunidades, conFuncion, hoy),
    ...alertasFinVinculacionTechLeap(d.vinculaciones, d.oportunidades, conFuncion, hoy)
  ];
}

// src/features/tech-leap/reglas/candidatos.ts
function normalizarDocumentoCandidato(documento) {
  return documento.replace(/\s+/g, "").trim();
}
var CAMPOS_DATOS_PERSONALES_CANDIDATO = [
  "documento",
  "email",
  "telefono",
  "hojaVidaUrl",
  "hojaVidaNombre",
  "soportes",
  "resultadosEvaluacion",
  "observaciones"
];
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AREA_APROBADORA_POR_TIPO,
  CAMPOS_DATOS_PERSONALES_CANDIDATO,
  DIAS_ALERTA_DOCUMENTO_PENDIENTE,
  DIAS_ALERTA_ENTREVISTA,
  DIAS_ALERTA_FACTURA_VENCIMIENTO,
  DIAS_ALERTA_FIN_VINCULACION,
  DIAS_ALERTA_INICIO_VINCULACION,
  DIAS_ALERTA_TAREA,
  DIAS_ESCALAMIENTO_TAREA_VENCIDA,
  DIAS_SIN_MOVIMIENTO_TECH_LEAP,
  ESTADOS_POSTULACION_CON_AGENDA,
  ESTADOS_VACANTE_ACTIVOS,
  ESTADOS_VINCULACION_EN_CURSO,
  ESTADOS_VINCULACION_ESPERANDO_DOCUMENTOS,
  ETAPAS_OPORTUNIDAD_ACTIVAS,
  FUNCIONES_ESCRITURA_TECH_LEAP,
  FUNCIONES_TECH_LEAP,
  MOTIVO_MINIMO_CARACTERES,
  REQUISITO_CLIENTE_FORMAL,
  ROLES_ACCESO_TOTAL,
  TIPO_CONTRATO_APRENDIZAJE,
  alertasDocumentosTechLeap,
  alertasEntrevistasTechLeap,
  alertasEscalamientoTareasTechLeap,
  alertasFacturasTechLeap,
  alertasFinVinculacionTechLeap,
  alertasInicioVinculacionTechLeap,
  alertasSinMovimientoTechLeap,
  alertasTareasTechLeap,
  calcularAlertasTechLeap,
  clienteEsFormal,
  comoFecha,
  cuandoTexto,
  diasEntre,
  esTareaSinVencimiento,
  faltaClienteFormal,
  fechaSoloDiaALocal,
  formatearFechaLarga,
  horaLegible,
  inicioDelDia,
  isoDate,
  marcaId,
  marcaInstante,
  motivoConExcepcion,
  motivoValido,
  normalizarDocumentoCandidato,
  puedeAprobarDocumentoTechLeap,
  puedeEliminarTechLeap,
  puedeEscribirTechLeap,
  puedeOmitirRequisitosTechLeap,
  puedeVerDatosPersonalesCandidatoTechLeap,
  puedeVerDocumentosFormalizacionTechLeap,
  puedeVerSalarioVacanteTechLeap,
  puedeVerValoresComercialesTechLeap,
  puedeVerValoresVinculacionTechLeap,
  requisitosOportunidad,
  requisitosPostulacion,
  requisitosVacante,
  requisitosVinculacion,
  tieneAccesoTotal
});
