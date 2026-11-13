import { escribirLote, nuevoIdDocumento } from '@/services/firebaseService';
import { fechaDeCalendarioValida } from '../reglas/compromisos';
import { ESTADOS_VALIDACION, montoDeMovimientoValido, montoValido, TIPOS_MOVIMIENTO, type EstadoValidacion, type TipoMovimiento } from '../reglas/finanzas';
import { diferenciasAuditadas, operacionEliminacion, operacionEvento, operacionesAuditoria } from './auditoriaRedCampus';
import { leerPorProyecto } from './consultasRedCampus';
import { exigirMotivo } from './erroresRedCampus';
import {
  COLECCIONES_RED_CAMPUS as COL,
  type FinancieroProyectoRedCampus, type MovimientoFinancieroRedCampus, type ProyectoRedCampus,
} from './redCampusData';

// Todo evento de historial de lo financiero lleva `visiblePara` VACÍO: el Gestor lee el historial de lo suyo, y así nunca ve una cifra. Lo leen
// el Líder, Dirección Financiera y el acceso total (firestore.rules).
const SIN_VISIBLES: string[] = [];

const ahora = () => new Date().toISOString();
const CAMPOS_MONTO = ['presupuestoTotal', 'aporteCampuslands', 'aporteAliado', 'aporteTerceros'] as const;
const NOMBRE_CAMPO: Record<(typeof CAMPOS_MONTO)[number], string> = {
  presupuestoTotal: 'El presupuesto total', aporteCampuslands: 'El aporte de Campuslands', aporteAliado: 'El aporte del aliado', aporteTerceros: 'El aporte de terceros',
};
const LARGO_MAXIMO_CONCEPTO = 300;

export interface DatosPresupuesto {
  presupuestoTotal: number;
  aporteCampuslands: number;
  aporteAliado: number;
  aporteTerceros: number;
  notas?: string;
}

function validarMontos(datos: Partial<Record<(typeof CAMPOS_MONTO)[number], number>>): void {
  for (const campo of CAMPOS_MONTO) {
    if (datos[campo] !== undefined && !montoValido(datos[campo])) throw new Error(`${NOMBRE_CAMPO[campo]} es un número entero de pesos, de 0 en adelante.`);
  }
}

/**
 * Crea o actualiza el presupuesto de un proyecto (el documento tiene el id del proyecto). Nace «En elaboración». Mientras está en elaboración se
 * edita libremente; una vez validado, cambiar una cifra exige motivo. Lo escribe Dirección Financiera (reglas).
 */
export async function guardarPresupuesto(
  proyecto: Pick<ProyectoRedCampus, 'id' | 'nombre' | 'aliadoId' | 'aliadoNombre'>,
  anterior: FinancieroProyectoRedCampus | null,
  datos: DatosPresupuesto,
  usuario: string,
  motivo?: string,
): Promise<void> {
  validarMontos(datos);
  const contexto = { entidadTipo: 'Financiero' as const, entidadId: proyecto.id, aliadoId: proyecto.aliadoId, visiblePara: SIN_VISIBLES, responsable: usuario };
  const marca = ahora();
  const notas = datos.notas?.trim() ?? '';

  if (!anterior) {
    const nuevo: Omit<FinancieroProyectoRedCampus, 'id' | 'createdAt'> = {
      proyectoId: proyecto.id, proyectoNombre: proyecto.nombre, aliadoId: proyecto.aliadoId, aliadoNombre: proyecto.aliadoNombre,
      presupuestoTotal: datos.presupuestoTotal, aporteCampuslands: datos.aporteCampuslands, aporteAliado: datos.aporteAliado, aporteTerceros: datos.aporteTerceros,
      estadoValidacion: 'En elaboración', notas: notas || undefined, creadoPor: usuario.toLowerCase(), updatedAt: marca,
    };
    await escribirLote([
      { tipo: 'crear', coleccion: COL.financiero, id: proyecto.id, data: nuevo as unknown as Record<string, unknown> },
      operacionEvento(contexto, 'Creación del presupuesto', proyecto.nombre),
    ]);
    return;
  }

  const cambios: Record<string, unknown> = { ...datos, notas };
  const cambiaMonto = CAMPOS_MONTO.some((c) => datos[c] !== anterior[c]);
  if (cambiaMonto && anterior.estadoValidacion === 'Validado') exigirMotivo(motivo);
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.financiero, id: proyecto.id, data: { ...cambios, updatedAt: marca } },
    ...operacionesAuditoria(contexto, diferenciasAuditadas('Financiero', anterior, cambios), { motivo: cambiaMonto ? motivo : undefined, marca }),
  ]);
}

/**
 * Valida el presupuesto o lo devuelve a elaboración (para poder corregirlo). Siempre con motivo; queda en el historial. Al validar se anota quién.
 */
export async function cambiarValidacionPresupuesto(financiero: FinancieroProyectoRedCampus, nuevoEstado: EstadoValidacion, usuario: string, motivo: string): Promise<void> {
  if (!ESTADOS_VALIDACION.includes(nuevoEstado)) throw new Error('Elige el estado del presupuesto.');
  if (financiero.estadoValidacion === nuevoEstado) return;
  exigirMotivo(motivo);
  const marca = ahora();
  const contexto = { entidadTipo: 'Financiero' as const, entidadId: financiero.id, aliadoId: financiero.aliadoId, visiblePara: SIN_VISIBLES, responsable: usuario };
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.financiero, id: financiero.id, data: { estadoValidacion: nuevoEstado, validadoPor: nuevoEstado === 'Validado' ? usuario.toLowerCase() : '', updatedAt: marca } },
    ...operacionesAuditoria(
      contexto,
      [{ campo: 'estadoValidacion', valorAnterior: financiero.estadoValidacion, valorNuevo: nuevoEstado }],
      { accion: nuevoEstado === 'Validado' ? 'Validación del presupuesto' : 'Presupuesto devuelto a elaboración', motivo, marca },
    ),
  ]);
}

/** Elimina el presupuesto de un proyecto: solo con motivo y solo si ya no tiene movimientos (no se dejan cifras huérfanas). */
export async function eliminarPresupuesto(financiero: FinancieroProyectoRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  const movimientos = await leerPorProyecto<MovimientoFinancieroRedCampus>(COL.movimientos, financiero.proyectoId);
  if (movimientos.length > 0) throw new Error(`Antes de eliminar el presupuesto hay que eliminar sus ${movimientos.length} movimiento(s).`);
  await escribirLote([
    { tipo: 'eliminar', coleccion: COL.financiero, id: financiero.id },
    operacionEliminacion(
      { entidadTipo: 'Financiero', entidadId: financiero.id, aliadoId: financiero.aliadoId, visiblePara: SIN_VISIBLES, responsable: usuario },
      `Presupuesto de ${financiero.proyectoNombre}`,
      motivo,
    ),
  ]);
}

export interface DatosMovimiento {
  tipo: TipoMovimiento;
  /** Pesos enteros, mayor que 0. */
  monto: number;
  /** aaaa-mm-dd */
  fecha: string;
  concepto: string;
}

function validarMovimiento(datos: Partial<DatosMovimiento>): void {
  if (datos.tipo !== undefined && !TIPOS_MOVIMIENTO.includes(datos.tipo)) throw new Error('Elige el tipo de movimiento.');
  if (datos.monto !== undefined && !montoDeMovimientoValido(datos.monto)) throw new Error('El monto es un número entero de pesos, mayor que 0.');
  if (datos.fecha !== undefined && !fechaDeCalendarioValida(datos.fecha)) throw new Error('Indica la fecha del movimiento.');
  if (datos.concepto !== undefined) {
    if (!datos.concepto.trim()) throw new Error('Describe el concepto del movimiento.');
    if (datos.concepto.trim().length > LARGO_MAXIMO_CONCEPTO) throw new Error(`El concepto admite hasta ${LARGO_MAXIMO_CONCEPTO} caracteres.`);
  }
}

/** Registra un aporte recibido, una inversión o un desembolso de un proyecto, con su evento en el mismo lote. Lo registra Dirección Financiera (reglas). */
export async function registrarMovimiento(proyecto: Pick<ProyectoRedCampus, 'id' | 'nombre' | 'aliadoId'>, datos: DatosMovimiento, usuario: string): Promise<string> {
  validarMovimiento(datos);
  if (datos.tipo === undefined || datos.monto === undefined || datos.fecha === undefined || datos.concepto === undefined) throw new Error('Faltan datos del movimiento.');
  const id = nuevoIdDocumento(COL.movimientos);
  const movimiento: Omit<MovimientoFinancieroRedCampus, 'id' | 'createdAt'> = {
    proyectoId: proyecto.id, proyectoNombre: proyecto.nombre, aliadoId: proyecto.aliadoId,
    tipo: datos.tipo, monto: datos.monto, fecha: datos.fecha, concepto: datos.concepto.trim(), registradoPor: usuario.toLowerCase(), updatedAt: ahora(),
  };
  await escribirLote([
    { tipo: 'crear', coleccion: COL.movimientos, id, data: movimiento as unknown as Record<string, unknown> },
    operacionEvento({ entidadTipo: 'Movimiento', entidadId: id, aliadoId: proyecto.aliadoId, visiblePara: SIN_VISIBLES, responsable: usuario }, 'Registro de movimiento', `${datos.tipo} · ${proyecto.nombre}`),
  ]);
  return id;
}

/** Edita un movimiento (no su tipo: se elimina y se registra otro). Cambiar el monto exige motivo: es una modificación financiera. */
export async function actualizarMovimiento(anterior: MovimientoFinancieroRedCampus, cambios: Partial<Pick<DatosMovimiento, 'monto' | 'fecha' | 'concepto'>>, usuario: string, motivo?: string): Promise<void> {
  validarMovimiento(cambios);
  const normalizados: Record<string, unknown> = { ...cambios };
  if (cambios.concepto !== undefined) normalizados.concepto = cambios.concepto.trim();
  const cambiaMonto = cambios.monto !== undefined && cambios.monto !== anterior.monto;
  if (cambiaMonto) exigirMotivo(motivo);
  const marca = ahora();
  const contexto = { entidadTipo: 'Movimiento' as const, entidadId: anterior.id, aliadoId: anterior.aliadoId, visiblePara: SIN_VISIBLES, responsable: usuario };
  await escribirLote([
    { tipo: 'actualizar', coleccion: COL.movimientos, id: anterior.id, data: { ...normalizados, updatedAt: marca } },
    ...operacionesAuditoria(contexto, diferenciasAuditadas('Movimiento', anterior, normalizados), { motivo: cambiaMonto ? motivo : undefined, marca }),
  ]);
}

/** Elimina un movimiento: solo con motivo. Queda el evento «Eliminación» con sus datos clave. */
export async function eliminarMovimiento(movimiento: MovimientoFinancieroRedCampus, motivo: string, usuario: string): Promise<void> {
  exigirMotivo(motivo);
  await escribirLote([
    { tipo: 'eliminar', coleccion: COL.movimientos, id: movimiento.id },
    operacionEliminacion(
      { entidadTipo: 'Movimiento', entidadId: movimiento.id, aliadoId: movimiento.aliadoId, visiblePara: SIN_VISIBLES, responsable: usuario },
      `${movimiento.tipo} · ${movimiento.fecha} · ${movimiento.concepto}`,
      motivo,
    ),
  ]);
}
