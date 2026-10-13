// Formulario de Candidato: valores iniciales y conversión desde el modelo guardado (lógica pura, sin React).

import { Candidato } from '../data/candidatosData';
import { AREAS_TECNICAS, TECNOLOGIAS, type Jornada, type ModalidadDisponible, type MovilidadId } from '../data/matchingCatalogos';
import { areasDesdeTecnologias, inferirAnios, inferirTecnologias } from '../data/matchingCandidatos';

export const EMPTY_FORM = {
  nombreCompleto: '',
  documento: '',
  email: '',
  telefono: '',
  experiencia: '',
  habilidadesTecnicas: '',
  disponibilidad: '',
  resultadosEvaluacion: '',
  observaciones: '',
  // Perfil para el matching con vacantes.
  areasTecnicas: [] as string[],
  tecnologias: [] as string[],
  experienciaAnios: '',
  modalidadesTrabajo: [] as ModalidadDisponible[],
  jornadas: [] as Jornada[],
  movilidad: '' as MovilidadId | '',
  ciudad: '',
  fechaIngresoEtapaElectiva: '',
};

export type FormCandidato = typeof EMPTY_FORM;

/** Valores del formulario a partir de lo guardado. Los candidatos anteriores solo tienen texto libre: se proponen las
 * tecnologías, el área y los años que se leen de ese texto para que la persona los confirme al guardar. */
export function formDeCandidato(c: Candidato): FormCandidato {
  const tecnologiasIniciales = c.tecnologias?.length ? c.tecnologias : inferirTecnologias(`${c.habilidadesTecnicas} ${c.experiencia}`);
  const aniosIniciales = c.experienciaAnios ?? inferirAnios(c.experiencia);
  return {
    nombreCompleto: c.nombreCompleto,
    // Sin datos personales el documento no llega a la pantalla: el formulario queda vacío.
    documento: c.documento ?? '',
    email: c.email ?? '',
    telefono: c.telefono ?? '',
    experiencia: c.experiencia,
    habilidadesTecnicas: c.habilidadesTecnicas,
    disponibilidad: c.disponibilidad,
    resultadosEvaluacion: c.resultadosEvaluacion ?? '',
    observaciones: c.observaciones ?? '',
    tecnologias: tecnologiasIniciales,
    areasTecnicas: c.areasTecnicas?.length ? c.areasTecnicas : areasDesdeTecnologias(tecnologiasIniciales),
    experienciaAnios: aniosIniciales === undefined ? '' : String(aniosIniciales),
    modalidadesTrabajo: c.modalidadesTrabajo ?? [],
    jornadas: c.jornadas ?? [],
    movilidad: c.movilidad ?? '',
    ciudad: c.ciudad ?? '',
    fechaIngresoEtapaElectiva: c.fechaIngresoEtapaElectiva || (c.createdAt ?? '').slice(0, 10),
  };
}

/** Lo que se escribe al guardar un candidato, sin el documento (solo se fija al crear). Los datos personales solo se
 * incluyen si la persona puede verlos: sin ese permiso el guardado no los envía y no los toca. */
export type ParcheCandidato = Omit<Candidato, 'id' | 'createdAt' | 'updatedAt' | 'documento'>;

export function parcheCandidato(
  form: FormCandidato,
  { verDatosPersonales, hojaVidaUrl, hojaVidaNombre }: { verDatosPersonales: boolean; hojaVidaUrl?: string; hojaVidaNombre?: string },
): ParcheCandidato {
  const principal: ParcheCandidato = {
    nombreCompleto: form.nombreCompleto.trim(),
    experiencia: form.experiencia.trim(),
    habilidadesTecnicas: form.habilidadesTecnicas.trim(),
    disponibilidad: form.disponibilidad.trim(),
    areasTecnicas: form.areasTecnicas,
    tecnologias: form.tecnologias,
    // null (no undefined) para poder borrar un dato ya guardado: Firestore descarta los undefined al actualizar.
    experienciaAnios: form.experienciaAnios === '' ? null : Number(form.experienciaAnios),
    modalidadesTrabajo: form.modalidadesTrabajo,
    jornadas: form.jornadas,
    movilidad: form.movilidad || null,
    ciudad: form.ciudad,
    fechaIngresoEtapaElectiva: form.fechaIngresoEtapaElectiva,
  };
  if (!verDatosPersonales) return principal;
  return {
    ...principal,
    email: form.email.trim() || undefined,
    telefono: form.telefono.trim() || undefined,
    hojaVidaUrl,
    hojaVidaNombre,
    resultadosEvaluacion: form.resultadosEvaluacion.trim() || undefined,
    observaciones: form.observaciones.trim() || undefined,
  };
}

export const OPCIONES_TECNOLOGIA = TECNOLOGIAS.map((t) => ({ id: t.id, nombre: t.nombre, grupo: t.categoria }));
export const OPCIONES_AREA = AREAS_TECNICAS.map((a) => ({ id: a.id, nombre: a.nombre }));

export function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Alterna un valor dentro de una lista (chips de selección múltiple). */
export const alternarEn = <T,>(lista: T[], valor: T): T[] => (lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor]);
