import { Building2, ClipboardList, Handshake, IdCard, MessagesSquare, UserCheck, UserSearch, Wallet, type LucideIcon } from 'lucide-react';
import { dentroDeRango, type RangoFechas } from '@/components/shared/metricas/formatos';
import type { Empresa } from '@/types';
import type { Candidato } from '../../data/candidatosData';
import type { FacturaTechLeap } from '../../data/facturasTechLeapData';
import type { RecaudoTechLeap } from '../../data/recaudosTechLeapData';
import type { DatosFiltrados } from '../../data/reportesTechLeapCalculos';
import { cargarActividadesTechLeap } from '../../data/actividadesStore';
import {
  tablaPostulaciones, tablaActividades, tablaCandidatos, tablaEmpresas, tablaFacturacion, tablaOportunidades, tablaVacantes, tablaVinculaciones,
  type TablaExportable,
} from '../../data/exportacionesTechLeap';

export interface ConjuntoExportable {
  clave: string;
  nombre: string;
  icono: LucideIcon;
  /** -1 = no se conoce hasta armarlo (p. ej. actividades, que se cargan bajo demanda). */
  cantidad: number;
  armar: () => Promise<TablaExportable>;
}

/** Datos sensibles que puede ver quien exporta (usePermisosSensiblesTechLeap). Cada conjunto los incluye solo si están permitidos. */
export interface OpcionesExportacionTechLeap {
  /** Valor estimado de las oportunidades. */
  puedeVerValores: boolean;
  /** Condiciones económicas de las vinculaciones y el conjunto de facturación. */
  puedeVerValoresVinculacion: boolean;
  /** Salario o presupuesto de las vacantes. */
  puedeVerSalario: boolean;
  /** Documento, correo, teléfono, resultados y observaciones de los candidatos. */
  puedeVerDatosPersonales: boolean;
}

interface Entrada {
  f: DatosFiltrados;
  empresas: Empresa[];
  candidatos: Candidato[];
  facturas: FacturaTechLeap[];
  recaudos: RecaudoTechLeap[];
  periodo: RangoFechas;
  hayFiltros: boolean;
  opciones: OpcionesExportacionTechLeap;
  nombreDe: (correo: string) => string;
  ciudadDe: (codigoCiudad: string) => string;
}

/** Conjuntos que se pueden descargar (Excel o CSV). Todos parten de lo filtrado en pantalla; los datos sensibles
 * entran solo si las opciones de quien exporta los permiten (mismas reglas que las tarjetas y tablas). */
export function conjuntosExportablesReportes(e: Entrada): ConjuntoExportable[] {
  const { f, opciones } = e;
  const idsVinculacion = new Set(f.vinculaciones.map((v) => v.id));
  const facturasFiltradas = e.facturas.filter((fa) => idsVinculacion.has(fa.vinculacionId));

  const idsEmpresa = new Set<string>([...f.oportunidades.map((o) => o.empresaId), ...f.vacantes.map((v) => v.empresaId), ...f.vinculaciones.map((v) => v.empresaId)]);
  const resumenesEmpresa = e.empresas.filter((x) => idsEmpresa.has(x.id)).map((empresa) => ({
    empresa,
    ciudadNombre: e.ciudadDe(empresa.ciudad),
    oportunidades: f.oportunidades.filter((o) => o.empresaId === empresa.id).length,
    vinculaciones: f.vinculaciones.filter((v) => v.empresaId === empresa.id).length,
    estadoTechLeap: [...f.oportunidades].filter((o) => o.empresaId === empresa.id && o.estadoTechLeap)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]?.estadoTechLeap || '',
  }));

  // Sin filtros se exporta todo el banco de talento; con filtros, los candidatos de lo filtrado.
  const idsCandidatoFiltrados = new Set<string>([...f.postulaciones.map((p) => p.candidatoId), ...f.vinculaciones.map((v) => v.candidatoId)]);
  const candidatosAExportar = e.hayFiltros ? e.candidatos.filter((c) => idsCandidatoFiltrados.has(c.id)) : e.candidatos;
  const postulacionesPorCandidato = new Map<string, string>();
  f.postulaciones.forEach((p) => {
    const previo = postulacionesPorCandidato.get(p.candidatoId);
    const linea = `${p.vacanteTitulo} · ${p.empresaNombre} (${p.estado})`;
    postulacionesPorCandidato.set(p.candidatoId, previo ? `${previo}; ${linea}` : linea);
  });

  return [
    { clave: 'empresas', nombre: 'Empresas', icono: Building2, cantidad: resumenesEmpresa.length, armar: async () => tablaEmpresas(resumenesEmpresa) },
    { clave: 'oportunidades', nombre: 'Oportunidades', icono: Handshake, cantidad: f.oportunidades.length, armar: async () => tablaOportunidades(f.oportunidades, opciones.puedeVerValores) },
    { clave: 'vacantes', nombre: 'Vacantes', icono: UserSearch, cantidad: f.vacantes.length, armar: async () => tablaVacantes(f.vacantes, opciones.puedeVerSalario) },
    { clave: 'candidatos', nombre: 'Candidatos', icono: IdCard, cantidad: candidatosAExportar.length, armar: async () => tablaCandidatos(candidatosAExportar, postulacionesPorCandidato, opciones.puedeVerDatosPersonales) },
    { clave: 'postulaciones', nombre: 'Procesos de selección', icono: ClipboardList, cantidad: f.postulaciones.length, armar: async () => tablaPostulaciones(f.postulaciones) },
    { clave: 'vinculaciones', nombre: 'Vinculaciones', icono: UserCheck, cantidad: f.vinculaciones.length, armar: async () => tablaVinculaciones(f.vinculaciones, opciones.puedeVerValoresVinculacion) },
    {
      clave: 'actividades', nombre: 'Actividades', icono: MessagesSquare, cantidad: -1,
      armar: async () => {
        const ids = new Set<string>([...f.oportunidades.map((o) => o.id), ...f.vacantes.map((v) => v.id), ...f.vinculaciones.map((v) => v.id), ...idsCandidatoFiltrados]);
        const todas = await cargarActividadesTechLeap();
        return tablaActividades(todas.filter((a) => dentroDeRango(a.createdAt.toISOString(), e.periodo) && (!e.hayFiltros || ids.has(a.entidadId))), e.nombreDe);
      },
    },
    ...(opciones.puedeVerValoresVinculacion
      ? [{ clave: 'facturacion', nombre: 'Facturación', icono: Wallet, cantidad: facturasFiltradas.length, armar: async () => tablaFacturacion(facturasFiltradas, e.recaudos) }]
      : []),
  ];
}
