// Auditoría por campo del historial de Tech Leap (G-05). Compara el registro ANTES de guardar con los cambios que se van a guardar y genera un
// evento por cada campo auditado que cambió. Los eventos se escriben en el MISMO lote que el cambio (escribirLote): nunca queda un cambio sin su
// registro, ni un registro de un cambio que no se guardó.
//
// Los valores económicos (valor estimado, salario, condiciones de la vinculación) y los datos personales del candidato NO se copian al historial:
// éste lo lee todo el área, y esos datos están restringidos por función (G-01, G-04). El evento dice QUIÉN cambió el campo y CUÁNDO, con el
// texto «(valor restringido)» en lugar de las cifras.

import type { OperacionLote } from '@/services/firebaseService';
import {
  CAMPOS_DATOS_CANDIDATO, CAMPOS_SALARIO_VACANTE, CAMPOS_VALORES_OPORTUNIDAD, CAMPOS_VALORES_VINCULACION,
} from './coleccionesSensibles';
import type { EntidadHistorialTechLeap } from './historialData';

export const COLECCION_HISTORIAL = 'tech_leap_historial';
export const VALOR_RESTRINGIDO = '(valor restringido)';
export const SIN_DATO = '(sin dato)';
const LARGO_MAXIMO_VALOR = 200;

export interface CambioAuditado {
  campo: string;
  valorAnterior: string;
  valorNuevo: string;
}

/** Campos que se auditan por entidad. Candidato: todos los que se editan (los personales quedan restringidos). */
export const CAMPOS_AUDITADOS: Record<EntidadHistorialTechLeap, readonly string[] | 'todos'> = {
  Oportunidad: ['valorEstimado', 'modalidad', 'responsable', 'canalProspeccion', 'observaciones'],
  Vacante: ['responsable', 'titulo', 'salarioPresupuesto', 'cantidadVacantes', 'fechaEsperadaInicio'],
  Vinculacion: ['valorAcordado', 'periodicidadFacturacion', 'fechaInicioFacturacion', 'fechaFin', 'observaciones'],
  Postulacion: ['fechaEntrevista', 'horaEntrevista'],
  Candidato: 'todos',
  Documento: ['estado'],
};

const CAMPOS_RESTRINGIDOS = new Set<string>([
  ...CAMPOS_VALORES_OPORTUNIDAD, ...CAMPOS_SALARIO_VACANTE, ...CAMPOS_VALORES_VINCULACION, ...CAMPOS_DATOS_CANDIDATO,
]);
const CAMPOS_TECNICOS = new Set(['id', 'createdAt', 'updatedAt', 'documento']);

function comoTexto(valor: unknown): string {
  if (valor === undefined || valor === null || valor === '') return '';
  if (Array.isArray(valor)) return valor.map(String).join(', ');
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  if (typeof valor === 'object') return JSON.stringify(valor);
  return String(valor).trim();
}

const recortar = (texto: string) => (texto.length > LARGO_MAXIMO_VALOR ? `${texto.slice(0, LARGO_MAXIMO_VALOR - 1)}…` : texto);

/** Los campos auditados de `cambios` cuyo valor es distinto del que tenía `antes`. Un campo que no viene en `cambios` no se compara. */
export function diferenciasAuditadas(entidad: EntidadHistorialTechLeap, antes: object, cambios: object): CambioAuditado[] {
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

/** Un evento de historial por cambio, listo para el mismo lote que el cambio. Sin cambios, no hay operaciones. */
export function operacionesAuditoria(
  entidadTipo: EntidadHistorialTechLeap,
  entidadId: string,
  cambios: CambioAuditado[],
  responsable: string,
  opciones: { accion?: string; motivo?: string } = {},
): OperacionLote[] {
  return cambios.map((c) => ({
    tipo: 'crear',
    coleccion: COLECCION_HISTORIAL,
    data: {
      entidadTipo, entidadId, accion: opciones.accion ?? 'Edición de datos', campo: c.campo,
      valorAnterior: c.valorAnterior, valorNuevo: c.valorNuevo, responsable,
      ...(opciones.motivo?.trim() ? { motivo: opciones.motivo.trim() } : {}),
    },
  }));
}

/** Evento de un registro eliminado: queda quién lo borró, cuándo y sus datos clave (`resumen`), para que el borrado no sea invisible. */
export function operacionEliminacion(entidadTipo: EntidadHistorialTechLeap, entidadId: string, resumen: string, responsable: string): OperacionLote {
  return {
    tipo: 'crear',
    coleccion: COLECCION_HISTORIAL,
    data: { entidadTipo, entidadId, accion: 'Eliminación', valorAnterior: recortar(resumen.trim()) || SIN_DATO, responsable },
  };
}
