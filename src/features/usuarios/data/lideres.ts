// Líderes de área: quién lidera cada «Usuarios» y cuántos lugares quedan. Funciones puras sobre la lista de `allowed_users`; el nombramiento
// real lo hace la Cloud Function usuariosAsignarLiderArea (ver lideresStore.ts), que vuelve a comprobar el tope al escribir.
import { AREAS_USUARIOS, MAX_LIDERES_POR_AREA, type AreaUsuariosId } from '@/lib/permissions';
import type { UserPermission } from '@/contexts/DataContext';

export const definicionDeArea = (area: AreaUsuariosId) => AREAS_USUARIOS.find((a) => a.id === area)!;

/** ¿Esta persona es del área? Es la que tiene el rol del área. */
export const esDelArea = (usuario: UserPermission, area: AreaUsuariosId): boolean => usuario.roles.includes(definicionDeArea(area).rol);

/** ¿Lidera el área? La marca del área Y el rol del área (una marca que quedó de un rol que ya no tiene no cuenta, igual que en las reglas). */
export const esLiderDeArea = (usuario: UserPermission, area: AreaUsuariosId): boolean => esDelArea(usuario, area) && usuario[definicionDeArea(area).marca] === true;

/** Las personas que lideran el área. */
export const lideresDeArea = (usuarios: UserPermission[], area: AreaUsuariosId): UserPermission[] => usuarios.filter((u) => esLiderDeArea(u, area));

/** Cuántos lugares de líder quedan libres en el área (nunca negativo, aunque ya hubiera más de MAX_LIDERES_POR_AREA de antes). */
export const lugaresLibresDeLider = (usuarios: UserPermission[], area: AreaUsuariosId): number =>
  Math.max(0, MAX_LIDERES_POR_AREA - lideresDeArea(usuarios, area).length);

/** Las personas del área: primero las que lideran y luego por nombre. */
export function personasDelArea(usuarios: UserPermission[], area: AreaUsuariosId): UserPermission[] {
  return usuarios
    .filter((u) => esDelArea(u, area))
    .sort((a, b) => Number(esLiderDeArea(b, area)) - Number(esLiderDeArea(a, area)) || (a.nombre || a.email).localeCompare(b.nombre || b.email, 'es'));
}
