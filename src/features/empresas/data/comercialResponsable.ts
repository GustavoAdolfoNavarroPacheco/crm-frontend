// Comercial responsable de una empresa (visual propia del área Tech Leap en /empresas): a cada empresa se le puede asignar una persona del área
// como responsable comercial. Quien lo es ve sus empresas primero en la lista, y cualquiera del área puede filtrar por responsable. Son funciones
// puras sobre la lista ya leída: lo único que se escribe en Firestore es el propio campo `comercialResponsable` (un correo) de la empresa.

import type { Empresa } from '@/types';

/** Valores especiales del filtro de responsable; cualquier otro valor es el correo de un comercial. */
export const FILTRO_COMERCIAL_TODOS = 'todos';
export const FILTRO_COMERCIAL_MIAS = 'mias';
export const FILTRO_COMERCIAL_SIN = 'sin';

type ConComercial = Pick<Empresa, 'comercialResponsable'>;

const normalizar = (correo: string | null | undefined): string => (correo || '').trim().toLowerCase();

/** ¿Este correo es el comercial responsable de la empresa? Sin distinguir mayúsculas ni espacios; sin correo, nunca. */
export const esComercialDe = (empresa: ConComercial, correo: string | null | undefined): boolean => {
  const mio = normalizar(correo);
  return !!mio && normalizar(empresa.comercialResponsable) === mio;
};

/** Las empresas de esta persona primero, sin cambiar el orden relativo de las demás ni el de las suyas (partición estable). */
export function conMiasPrimero<T extends ConComercial>(empresas: readonly T[], correo: string | null | undefined): T[] {
  const mias: T[] = [];
  const otras: T[] = [];
  for (const e of empresas) (esComercialDe(e, correo) ? mias : otras).push(e);
  return [...mias, ...otras];
}

/** Filtra por responsable: todos, solo las mías, las que no tienen comercial o las de un comercial en concreto (por correo). */
export function filtrarPorComercial<T extends ConComercial>(empresas: readonly T[], filtro: string, correo: string | null | undefined): T[] {
  if (filtro === FILTRO_COMERCIAL_TODOS) return [...empresas];
  if (filtro === FILTRO_COMERCIAL_MIAS) return empresas.filter((e) => esComercialDe(e, correo));
  if (filtro === FILTRO_COMERCIAL_SIN) return empresas.filter((e) => !normalizar(e.comercialResponsable));
  return empresas.filter((e) => esComercialDe(e, filtro));
}
