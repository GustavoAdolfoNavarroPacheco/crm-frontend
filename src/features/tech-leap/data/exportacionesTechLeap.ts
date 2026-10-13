// Exportaciones de Tech Leap (§8.4 del levantamiento): empresas, oportunidades, vacantes,
// candidatos, vinculaciones, actividades y facturación, en CSV (se abre en Excel) o Excel (.xlsx).
// Cada conjunto se arma como una `TablaExportable` (encabezados + filas) por funciones puras, así
// se prueban sin navegador y CSV/Excel salen siempre con las mismas columnas. Las columnas con
// dinero se agregan solo cuando quien exporta puede verlas (mismas reglas que la pantalla).

import { csvSafe, descargarCSV } from './csvUtils';
import type { OportunidadTechLeap } from './oportunidadesData';
import type { Vacante } from './vacantesData';
import type { Candidato } from './candidatosData';
import type { Vinculacion } from './vinculacionesData';
import type { Postulacion } from './postulacionesData';
import type { ActividadTechLeap } from './actividadesData';
import type { FacturaTechLeap } from './facturasTechLeapData';
import type { RecaudoTechLeap } from './recaudosTechLeapData';
import type { Empresa } from '@/types';

export type FormatoExportacion = 'csv' | 'xlsx';
type Celda = string | number;

export interface TablaExportable {
  /** Nombre base del archivo y de la hoja de Excel (sin extensión ni fecha). */
  nombre: string;
  encabezados: string[];
  filas: Celda[][];
}

const fechaCorta = (valor: unknown): string => {
  if (!valor) return '';
  const d = valor instanceof Date ? valor : new Date(String(valor));
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-CO');
};
const texto = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

export function tablaOportunidades(ops: OportunidadTechLeap[], incluirValores: boolean): TablaExportable {
  return {
    nombre: 'oportunidades_tech_leap',
    encabezados: [
      'Oportunidad', 'Empresa', 'Contacto', 'Correo', 'Teléfono', 'Responsable', 'Canal de Prospección', 'Modalidad',
      ...(incluirValores ? ['Valor (COP)'] : []), 'Etapa', 'Perfiles estimados', 'Fecha Cierre Estimada', 'Motivo Pérdida',
    ],
    filas: ops.map((op) => [
      op.nombre, op.empresaNombre, op.contactoNombre, op.contactoEmail, op.contactoTelefono || '', op.responsable,
      op.canalProspeccion || '', op.modalidad, ...(incluirValores ? [op.valorEstimado ?? 0] : []), op.etapa,
      op.cantidadPerfilesEstimada ?? '', op.fechaEstimadaCierre, op.motivoPerdida || '',
    ]),
  };
}

/** `incluirValores`: valor, periodicidad y fecha de inicio de facturación son condiciones económicas (solo con permiso). El
 * documento del candidato no sale aquí: vive en sus datos personales. */
export function tablaVinculaciones(vinculaciones: Vinculacion[], incluirValores: boolean): TablaExportable {
  return {
    nombre: 'vinculaciones_tech_leap',
    encabezados: [
      'Candidato', 'Empresa', 'Vacante', 'Modalidad', 'Estado',
      ...(incluirValores ? ['Valor Acordado (COP)', 'Periodicidad de facturación', 'Fecha Inicio Facturación'] : []),
      'Fecha Fin Prevista', 'Creado',
    ],
    filas: vinculaciones.map((v) => [
      v.candidatoNombre, v.empresaNombre, v.vacanteTitulo, v.modalidad, v.estado,
      ...(incluirValores ? [v.valorAcordado ?? '', v.periodicidadFacturacion ?? '', v.fechaInicioFacturacion || ''] : []),
      v.fechaFin || '', fechaCorta(v.createdAt),
    ]),
  };
}

/** `incluirSalario`: el salario/presupuesto es información económica sensible (§4.3). */
export function tablaVacantes(vacantes: Vacante[], incluirSalario: boolean): TablaExportable {
  return {
    nombre: 'vacantes_tech_leap',
    encabezados: [
      'Vacante', 'Empresa', 'Estado', 'Modalidad de trabajo', 'Tipo de vinculación', 'Cantidad', ...(incluirSalario ? ['Salario / presupuesto (COP)'] : []),
      'Fecha esperada de inicio', 'Duración estimada', 'Responsable', 'Perfil requerido', 'Creada',
    ],
    filas: vacantes.map((v) => [
      v.titulo, v.empresaNombre, v.estado, v.modalidadTrabajo, v.tipoVinculacion, v.cantidadVacantes, ...(incluirSalario ? [v.salarioPresupuesto ?? ''] : []),
      v.fechaEsperadaInicio, v.duracionEstimada || '', v.responsable, v.perfilRequerido, fechaCorta(v.createdAt),
    ]),
  };
}

/** `incluirDatosPersonales`: documento, correo, teléfono, resultados y observaciones solo con permiso (mismo alcance que la ficha). */
export function tablaCandidatos(candidatos: Candidato[], postulacionesPorCandidato: Map<string, string>, incluirDatosPersonales: boolean): TablaExportable {
  return {
    nombre: 'candidatos_tech_leap',
    encabezados: [
      'Nombre', ...(incluirDatosPersonales ? ['Documento', 'Correo', 'Teléfono'] : []), 'Habilidades técnicas', 'Experiencia', 'Disponibilidad', 'Postulaciones',
      ...(incluirDatosPersonales ? ['Resultados de evaluación', 'Observaciones'] : []), 'Registrado',
    ],
    filas: candidatos.map((c) => [
      c.nombreCompleto, ...(incluirDatosPersonales ? [c.documento ?? '', c.email || '', c.telefono || ''] : []), c.habilidadesTecnicas, c.experiencia, c.disponibilidad,
      postulacionesPorCandidato.get(c.id) || '', ...(incluirDatosPersonales ? [c.resultadosEvaluacion || '', c.observaciones || ''] : []), fechaCorta(c.createdAt),
    ]),
  };
}

/** Procesos de selección: una fila por postulación (candidato + vacante), con su última novedad. Sin documento: ese dato
 * vive en los datos personales del candidato. */
export function tablaPostulaciones(postulaciones: Postulacion[]): TablaExportable {
  return {
    nombre: 'procesos_seleccion_tech_leap',
    encabezados: ['Candidato', 'Vacante', 'Empresa', 'Estado', 'Fecha de postulación', 'Entrevista / prueba', 'Última novedad'],
    filas: postulaciones.map((p) => {
      const ultimo = p.historialEstados?.[0];
      return [
        p.candidatoNombre, p.vacanteTitulo, p.empresaNombre, p.estado, fechaCorta(p.fechaPostulacion),
        p.fechaEntrevista ? `${p.fechaEntrevista}${p.horaEntrevista ? ` ${p.horaEntrevista}` : ''}` : '',
        ultimo ? `${fechaCorta(ultimo.fecha)}${ultimo.motivo ? ` — ${ultimo.motivo}` : ''}` : '',
      ];
    }),
  };
}

export interface ResumenEmpresaTechLeap {
  empresa: Empresa;
  ciudadNombre: string;
  oportunidades: number;
  vinculaciones: number;
  estadoTechLeap: string;
}

export function tablaEmpresas(resumenes: ResumenEmpresaTechLeap[]): TablaExportable {
  return {
    nombre: 'empresas_tech_leap',
    encabezados: ['Empresa', 'Razón social', 'NIT', 'Sector', 'Ciudad', 'País', 'Estado en Tech Leap', 'Oportunidades', 'Vinculaciones'],
    filas: resumenes.map((r) => [
      r.empresa.nombre, r.empresa.razonSocial || '', r.empresa.nit || '', r.empresa.sector || '', r.ciudadNombre, r.empresa.pais || 'CO',
      r.estadoTechLeap, r.oportunidades, r.vinculaciones,
    ]),
  };
}

export function tablaActividades(actividades: ActividadTechLeap[], nombreDe: (correo: string) => string): TablaExportable {
  return {
    nombre: 'actividades_tech_leap',
    encabezados: ['Fecha', 'Tipo de registro', 'Registro', 'Canal', 'Comentario', 'Responsable'],
    filas: [...actividades]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((a) => [fechaCorta(a.createdAt), a.entidadTipo, a.entidadNombre, a.canal, a.comentario, nombreDe(a.responsable)]),
  };
}

export function tablaFacturacion(facturas: FacturaTechLeap[], recaudos: RecaudoTechLeap[]): TablaExportable {
  const recaudado = new Map<string, number>();
  recaudos.forEach((r) => recaudado.set(r.facturaId, (recaudado.get(r.facturaId) ?? 0) + r.valor));
  return {
    nombre: 'facturacion_tech_leap',
    encabezados: ['Empresa', 'Candidato', 'Vacante', 'Estado', '# Factura', 'Valor (COP)', 'Recaudado (COP)', 'Saldo (COP)', 'Periodicidad', 'Fecha de inicio', 'Fecha de vencimiento'],
    filas: facturas.map((f) => {
      const pagado = recaudado.get(f.id) ?? 0;
      return [
        f.empresaNombre, f.candidatoNombre, f.vacanteTitulo, f.estado, f.numeroFactura || '', f.valor, pagado,
        f.estado === 'Pagado' ? 0 : Math.max(f.valor - pagado, 0), f.periodicidad, f.fechaInicio, f.fechaVencimiento || '',
      ];
    }),
  };
}

/** Nombre de archivo con la fecha de hoy: `oportunidades_tech_leap_2026-09-29.xlsx`. */
export function nombreArchivo(base: string, formato: FormatoExportacion, hoy = new Date()): string {
  return `${base}_${hoy.toISOString().slice(0, 10)}.${formato}`;
}

/** Descarga la tabla como CSV o como Excel. `xlsx` se carga solo al exportar (pesa bastante y
 * casi nadie lo usa en cada visita a Reportes). */
export async function descargarTabla(tabla: TablaExportable, formato: FormatoExportacion): Promise<void> {
  const archivo = nombreArchivo(tabla.nombre, formato);
  if (formato === 'csv') {
    descargarCSV(archivo, tabla.encabezados, tabla.filas.map((fila) => fila.map((c) => csvSafe(texto(c)))));
    return;
  }
  const XLSX = await import('xlsx');
  const hoja = XLSX.utils.aoa_to_sheet([tabla.encabezados, ...tabla.filas.map((fila) => fila.map((c) => (typeof c === 'string' ? c.replace(/^([=+\-@])/, "'$1") : c)))]);
  hoja['!cols'] = tabla.encabezados.map((h, i) => ({
    wch: Math.min(Math.max(h.length, ...tabla.filas.slice(0, 200).map((fila) => texto(fila[i]).length)) + 2, 50),
  }));
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, tabla.nombre.replace(/_/g, ' ').slice(0, 31));
  XLSX.writeFile(libro, archivo);
}
