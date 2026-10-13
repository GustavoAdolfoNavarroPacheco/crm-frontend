// Formulario de Vacante: valores iniciales y conversión entre el formulario y el modelo guardado (lógica pura, sin React).

import { type PestanaDialogo } from '@/components/shared/formulario/PestanasDialogo';
import { Vacante, EstadoVacante, ModalidadTrabajo } from '../data/vacantesData';
import { ModalidadVinculacion } from '../data/oportunidadesData';
import { AREAS_TECNICAS, TECNOLOGIAS, type Jornada } from '../data/matchingCatalogos';
import { inferirAnios, inferirTecnologias } from '../data/matchingCandidatos';

export const EMPTY_FORM = {
  titulo: '',
  perfilRequerido: '',
  modalidadTrabajo: 'Presencial' as ModalidadTrabajo,
  tipoVinculacion: 'Staffing' as ModalidadVinculacion,
  salarioPresupuesto: 0,
  fechaEsperadaInicio: '',
  duracionEstimada: '',
  cantidadVacantes: 1,
  estado: 'Abierta' as EstadoVacante,
  responsable: '',
  observaciones: '',
  // Requisitos del perfil para el matching con candidatos.
  areasRequeridas: [] as string[],
  tecnologiasRequeridas: [] as string[],
  tecnologiasDeseables: [] as string[],
  experienciaMinimaAnios: '',
  jornada: '' as Jornada | '',
};
export type FormVacante = typeof EMPTY_FORM;

/** Pestañas del modo edición. «Detalles» se lee y se edita completa con «Editar» / «Guardar». */
export type PestanaVacante = 'detalles' | 'actividades' | 'historial';

export const PESTANAS: PestanaDialogo<PestanaVacante>[] = [
  { clave: 'detalles', etiqueta: 'Detalles' },
  { clave: 'actividades', etiqueta: 'Actividades' },
  { clave: 'historial', etiqueta: 'Historial' },
];

/** Reglas de validación (esquemaVacante) que aplican al editar. «oportunidad» no: en edición viene fija. */
export const VALIDACION_EDICION = ['titulo', 'responsable', 'motivo', 'fecha'];

export const OPCIONES_TECNOLOGIA = TECNOLOGIAS.map((t) => ({ id: t.id, nombre: t.nombre, grupo: t.categoria }));
export const OPCIONES_AREA = AREAS_TECNICAS.map((a) => ({ id: a.id, nombre: a.nombre }));

export function formDeVacante(v: Vacante): FormVacante {
  return {
    titulo: v.titulo,
    perfilRequerido: v.perfilRequerido,
    modalidadTrabajo: v.modalidadTrabajo,
    tipoVinculacion: v.tipoVinculacion,
    salarioPresupuesto: v.salarioPresupuesto ?? 0,
    fechaEsperadaInicio: v.fechaEsperadaInicio,
    duracionEstimada: v.duracionEstimada ?? '',
    cantidadVacantes: v.cantidadVacantes,
    estado: v.estado,
    responsable: v.responsable,
    observaciones: v.observaciones ?? '',
    areasRequeridas: v.areasRequeridas ?? [],
    // Las vacantes anteriores solo traen el perfil en texto: se proponen las tecnologías y los años que se
    // leen de ahí para que la persona los confirme (se guardan al pulsar «Guardar» en Requisitos).
    tecnologiasRequeridas: v.tecnologiasRequeridas?.length ? v.tecnologiasRequeridas : inferirTecnologias(`${v.titulo} ${v.perfilRequerido}`),
    tecnologiasDeseables: v.tecnologiasDeseables ?? [],
    experienciaMinimaAnios: String(v.experienciaMinimaAnios ?? inferirAnios(v.perfilRequerido) ?? ''),
    jornada: v.jornada ?? '',
  };
}

/** Lo que se escribe en Firestore al guardar. `null` (no `undefined`) borra un dato ya guardado. El salario solo se
 * incluye si la persona puede verlo: sin ese permiso el guardado no lo envía y no lo toca. */
export function parcheVacante(form: FormVacante, puedeVerSalario: boolean): Partial<Vacante> {
  return {
    titulo: form.titulo.trim(),
    estado: form.estado,
    responsable: form.responsable,
    cantidadVacantes: Number(form.cantidadVacantes) || 1,
    observaciones: form.observaciones.trim() || null,
    modalidadTrabajo: form.modalidadTrabajo,
    tipoVinculacion: form.tipoVinculacion,
    ...(puedeVerSalario ? { salarioPresupuesto: form.salarioPresupuesto || null } : {}),
    fechaEsperadaInicio: form.fechaEsperadaInicio.trim(),
    duracionEstimada: form.duracionEstimada.trim() || null,
    perfilRequerido: form.perfilRequerido.trim(),
    areasRequeridas: form.areasRequeridas,
    tecnologiasRequeridas: form.tecnologiasRequeridas,
    tecnologiasDeseables: form.tecnologiasDeseables,
    experienciaMinimaAnios: form.experienciaMinimaAnios === '' ? null : Number(form.experienciaMinimaAnios),
    jornada: form.jornada || null,
  };
}
