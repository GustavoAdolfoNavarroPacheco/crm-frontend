// Store respaldado por Firestore (colección 'ia_academy_usuarios') — mismo patrón que
// formacionesStore.ts. Gestiona el rol/estado de la persona DENTRO del área; no crea ni
// modifica su acceso real a la web (allowed_users en Firestore), que se maneja aparte.
import { addItem, updateItem, deleteItem } from '@/services/firebaseService';
import { UsuarioIaAcademy, RolUsuarioIaAcademy, EstadoUsuarioIaAcademy, formatFechaLarga } from './usuariosIaAcademyData';
import { useColeccionFirestore } from '@/hooks/useColeccionFirestore';

const COLLECTION = 'ia_academy_usuarios';

/** Igual que `useUsuariosIaAcademy`, pero también devuelve `cargando` (hasta la primera respuesta) para mostrar un esqueleto. */
export function useUsuariosIaAcademyConEstado() {
  return useColeccionFirestore<UsuarioIaAcademy>(COLLECTION, 'createdAt');
}

export function useUsuariosIaAcademy(): UsuarioIaAcademy[] {
  return useUsuariosIaAcademyConEstado().datos;
}

export async function addUsuario(input: { nombre: string; correo: string; rol: RolUsuarioIaAcademy }) {
  await addItem(COLLECTION, {
    nombre: input.nombre,
    correo: input.correo,
    rol: input.rol,
    estado: 'Activo',
    ultimoIngreso: '—',
    creado: formatFechaLarga(new Date()),
  });
}

export async function updateUsuario(id: string, input: { nombre: string; correo: string; rol: RolUsuarioIaAcademy }) {
  await updateItem(COLLECTION, id, input);
}

export async function toggleEstadoUsuario(id: string, estadoActual: EstadoUsuarioIaAcademy) {
  await updateItem(COLLECTION, id, { estado: estadoActual === 'Activo' ? 'Inactivo' : 'Activo' });
}

export async function removeUsuario(id: string) {
  await deleteItem(COLLECTION, id);
}
