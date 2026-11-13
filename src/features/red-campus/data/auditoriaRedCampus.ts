// Auditoría por campo del historial de Red Campus. Mismo diseño que la de Tech Leap (G-05): compara el registro ANTES de guardar con los
// cambios y genera un evento por cada campo auditado que cambió. Los eventos se escriben en el MISMO lote que el cambio (escribirLote): nunca
// queda un cambio sin su registro ni un registro de un cambio que no se guardó. El historial no se puede editar ni borrar (firestore.rules).
//
// Los datos personales de contacto (correo, teléfono) NO se copian al historial: el evento dice QUE cambiaron, no a qué.

import type { OperacionLote } from '@/services/firebaseService';
import { COLECCIONES_RED_CAMPUS, type EntidadHistorialRedCampus } from './redCampusData';

export const VALOR_RESTRINGIDO = '(valor restringido)';
export const SIN_DATO = '(sin dato)';
const LARGO_MAXIMO_VALOR = 200;

export interface CambioAuditado {
  campo: string;
  valorAnterior: string;
  valorNuevo: string;
}

/** Campos que se auditan por entidad (preg. 43: datos institucionales, responsables, contactos, estados, fechas críticas). */
export const CAMPOS_AUDITADOS: Record<EntidadHistorialRedCampus, readonly string[] | 'todos'> = {
  Aliado: ['nombre', 'tipoOrganizacion', 'sector', 'pais', 'region', 'ciudad', 'sitioWeb', 'tipoAlianza', 'intereses', 'estadoGestion', 'responsable', 'equipo', 'notas'],
  Contacto: ['nombre', 'cargo', 'correo', 'telefono', 'esDecisor', 'principal'],
  Oportunidad: ['nombre', 'descripcion', 'tipoAlianza', 'etapa', 'estadoCierre', 'motivoCierre', 'responsable', 'equipo', 'fechaEnvioPropuesta', 'aprobacionesVerificadas'],
  Interaccion: ['tipo', 'fecha', 'resumen', 'participantes', 'formal', 'proximaInteraccion'],
  Compromiso: ['descripcion', 'origen', 'oportunidadId', 'responsable', 'fechaLimite', 'estado'],
  Financiero: ['presupuestoTotal', 'aporteCampuslands', 'aporteAliado', 'aporteTerceros', 'estadoValidacion', 'notas'],
  Movimiento: ['tipo', 'monto', 'fecha', 'concepto'],
  Actividad: ['nombre', 'descripcion', 'responsable', 'fechaInicio', 'fechaFin', 'estado'],
  Proyecto: ['nombre', 'descripcion', 'tipo', 'estado', 'avance', 'vigenciaInicio', 'vigenciaFin', 'pais', 'region', 'ciudad', 'fuenteFinanciacion', 'oportunidadId', 'responsable', 'equipo'],
  // Las versiones no se comparan campo a campo: cada una deja su propio evento «Nueva versión».
  Documento: ['nombre', 'descripcion', 'estado', 'proyectoId'],
};

/**
 * Campos cuyo cambio EXIGE motivo y lo comprueban las reglas de Firestore (cambioConMotivo en firestore.rules): su evento lleva un id que las
 * reglas calculan igual, para poder verificar en el mismo lote que existe y trae el motivo. Cambiar la lista exige cambiar las reglas.
 */
export const CAMPOS_CON_MOTIVO_EXIGIDO: readonly string[] = ['etapa', 'estadoCierre', 'responsable', 'equipo', 'estado', 'fechaLimite', 'vigenciaInicio', 'vigenciaFin', 'fechaFin',
  'presupuestoTotal', 'aporteCampuslands', 'aporteAliado', 'aporteTerceros', 'estadoValidacion', 'monto'];

/** Id del evento de un cambio con motivo exigido: `<id>__<campo>__<updatedAt del cambio>` (el mismo `updatedAt` que se escribe en el documento). */
export const idEventoDeCambio = (entidadId: string, campo: string, marca: string): string => `${entidadId}__${campo}__${marca}`;

/** Id del evento de una eliminación: `<id>__eliminacion`. Las reglas no dejan borrar sin él. */
export const idEventoDeEliminacion = (entidadId: string): string => `${entidadId}__eliminacion`;

const CAMPOS_RESTRINGIDOS = new Set(['correo', 'telefono']);
const CAMPOS_TECNICOS = new Set(['id', 'createdAt', 'updatedAt', 'visiblePara', 'creadoPor', 'autor']);

function comoTexto(valor: unknown): string {
  if (valor === undefined || valor === null || valor === '') return '';
  if (Array.isArray(valor)) return valor.map(String).join(', ');
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  if (typeof valor === 'object') return JSON.stringify(valor);
  return String(valor).trim();
}

const recortar = (texto: string) => (texto.length > LARGO_MAXIMO_VALOR ? `${texto.slice(0, LARGO_MAXIMO_VALOR - 1)}…` : texto);

/** Los campos auditados de `cambios` cuyo valor es distinto del que tenía `antes`. Un campo que no viene en `cambios` no se compara. */
export function diferenciasAuditadas(entidad: EntidadHistorialRedCampus, antes: object, cambios: object): CambioAuditado[] {
  const auditados = CAMPOS_AUDITADOS[entidad];
  const previo = antes as Record<string, unknown>;
  const nuevo = cambios as Record<string, unknown>;
  const resultado: CambioAuditado[] = [];
  for (const campo of Object.keys(nuevo)) {
    if (CAMPOS_TECNICOS.has(campo)) continue;
    if (auditados !== 'todos' && !auditados.includes(campo)) continue;
    const valorAnterior = comoTexto(previo[campo]);
    const valorNuevo = comoTexto(nuevo[campo]);
    if (valorAnterior === valorNuevo) continue;
    const restringido = CAMPOS_RESTRINGIDOS.has(campo);
    resultado.push({
      campo,
      valorAnterior: restringido ? VALOR_RESTRINGIDO : recortar(valorAnterior) || SIN_DATO,
      valorNuevo: restringido ? VALOR_RESTRINGIDO : recortar(valorNuevo) || SIN_DATO,
    });
  }
  return resultado;
}

export interface ContextoEvento {
  entidadTipo: EntidadHistorialRedCampus;
  entidadId: string;
  aliadoId: string;
  visiblePara: string[];
  responsable: string;
}

/**
 * Un evento de historial por cambio, listo para el mismo lote que el cambio. Sin cambios, no hay operaciones. `marca` es el `updatedAt` que el
 * lote escribe en el documento: con él, los campos de CAMPOS_CON_MOTIVO_EXIGIDO reciben el id que piden las reglas.
 */
export function operacionesAuditoria(
  contexto: ContextoEvento,
  cambios: CambioAuditado[],
  opciones: { accion?: string; motivo?: string; marca?: string } = {},
): OperacionLote[] {
  return cambios.map((c) => ({
    tipo: 'crear',
    coleccion: COLECCIONES_RED_CAMPUS.historial,
    ...(opciones.marca && CAMPOS_CON_MOTIVO_EXIGIDO.includes(c.campo) ? { id: idEventoDeCambio(contexto.entidadId, c.campo, opciones.marca) } : {}),
    data: {
      entidadTipo: contexto.entidadTipo, entidadId: contexto.entidadId, aliadoId: contexto.aliadoId,
      accion: opciones.accion ?? 'Edición de datos', campo: c.campo, valorAnterior: c.valorAnterior, valorNuevo: c.valorNuevo,
      responsable: contexto.responsable, visiblePara: contexto.visiblePara,
      ...(opciones.motivo?.trim() ? { motivo: opciones.motivo.trim() } : {}),
    },
  }));
}

/** Un evento sin cambio de valor puntual (creación, eliminación, registro de una interacción). */
export function operacionEvento(contexto: ContextoEvento, accion: string, detalle?: string, motivo?: string): OperacionLote {
  return {
    tipo: 'crear',
    coleccion: COLECCIONES_RED_CAMPUS.historial,
    data: {
      entidadTipo: contexto.entidadTipo, entidadId: contexto.entidadId, aliadoId: contexto.aliadoId, accion,
      ...(detalle?.trim() ? { valorNuevo: recortar(detalle.trim()) } : {}),
      responsable: contexto.responsable, visiblePara: contexto.visiblePara,
      ...(motivo?.trim() ? { motivo: motivo.trim() } : {}),
    },
  };
}

/** Evento de un registro eliminado: queda quién lo borró, cuándo, por qué y sus datos clave (`resumen`). */
export function operacionEliminacion(contexto: ContextoEvento, resumen: string, motivo: string): OperacionLote {
  return {
    tipo: 'crear',
    coleccion: COLECCIONES_RED_CAMPUS.historial,
    id: idEventoDeEliminacion(contexto.entidadId),
    data: {
      entidadTipo: contexto.entidadTipo, entidadId: contexto.entidadId, aliadoId: contexto.aliadoId, accion: 'Eliminación',
      valorAnterior: recortar(resumen.trim()) || SIN_DATO, responsable: contexto.responsable, visiblePara: contexto.visiblePara,
      motivo: motivo.trim(),
    },
  };
}
