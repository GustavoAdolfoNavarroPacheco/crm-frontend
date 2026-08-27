// Store en memoria (dura solo la sesión del navegador) para el panel "Usuarios" propio de
// IA Academy — mismo patrón que formacionesStore.ts/permisosStore.ts. Gestiona el rol/estado
// de la persona DENTRO del área; no crea ni modifica su acceso real a la web (allowed_users
// en Firestore), que se maneja aparte.
import { useSyncExternalStore } from 'react';
import { USUARIOS_IA_ACADEMY as SEED, UsuarioIaAcademy, RolUsuarioIaAcademy, formatFechaLarga } from './usuariosIaAcademyData';

let usuarios: UsuarioIaAcademy[] = SEED;
let nextId = SEED.length + 1;
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function addUsuario(input: { nombre: string; correo: string; rol: RolUsuarioIaAcademy }): UsuarioIaAcademy {
  const nuevo: UsuarioIaAcademy = {
    id: `u-${String(nextId++).padStart(2, '0')}`,
    nombre: input.nombre,
    correo: input.correo,
    rol: input.rol,
    estado: 'Activo',
    ultimoIngreso: '—',
    creado: formatFechaLarga(new Date()),
  };
  usuarios = [nuevo, ...usuarios];
  emitChange();
  return nuevo;
}

export function updateUsuario(id: string, input: { nombre: string; correo: string; rol: RolUsuarioIaAcademy }) {
  usuarios = usuarios.map((u) => (u.id === id ? { ...u, ...input } : u));
  emitChange();
}

export function toggleEstadoUsuario(id: string) {
  usuarios = usuarios.map((u) => (u.id === id ? { ...u, estado: u.estado === 'Activo' ? 'Inactivo' : 'Activo' } : u));
  emitChange();
}

export function removeUsuario(id: string) {
  usuarios = usuarios.filter((u) => u.id !== id);
  emitChange();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return usuarios;
}

export function useUsuariosIaAcademy(): UsuarioIaAcademy[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}
