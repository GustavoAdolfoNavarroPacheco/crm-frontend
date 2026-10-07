import { useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useUsuariosIaAcademy } from './usuariosIaAcademyStore';
import { UsuarioIaAcademy } from './usuariosIaAcademyData';
import { Formacion, TRAINERS_FORMACION } from './formacionesData';
import { Estudiante } from './estudiantesData';
import { hasFullAccess, RoleSlug } from '@/lib/permissions';

export interface TrainerScope {
  /** True si el usuario logueado es exclusivamente un Trainer con alcance limitado a sus formaciones */
  isRestrictedTrainer: boolean;
  /** True si el usuario tiene rol de administrador o acceso global y puede ver todas las formaciones */
  canViewAll: boolean;
  /** Nombre del trainer asignado al usuario logueado, o null si es administrador general */
  trainerName: string | null;
  /** Correo del usuario actual */
  userEmail: string | null;
}

/**
 * Función pura que resuelve el alcance del usuario basado en sus roles y registro en ia_academy_usuarios.
 */
export function resolveTrainerScope(
  user: { email?: string | null; displayName?: string | null } | null,
  roles: RoleSlug[],
  usuariosIaAcademy: UsuarioIaAcademy[] = [],
  /** Marca `adminUsuariosIaAcademy` guardada en `allowed_users` (ver AdminsDeArea). */
  marcaAdminIaAcademy = false,
): TrainerScope {
  const email = user?.email?.toLowerCase().trim() || null;
  const displayName = user?.displayName?.trim() || null;

  // 1. Administradores Globales (DEV, CEO, Coordinador de Operaciones) o Admin de IA Academy (marca en allowed_users)
  if (hasFullAccess(roles) || marcaAdminIaAcademy) {
    return {
      isRestrictedTrainer: false,
      canViewAll: true,
      trainerName: null,
      userEmail: email,
    };
  }

  // 2. Búsqueda de coincidencia en ia_academy_usuarios
  const matchedUser = usuariosIaAcademy.find(
    (u) => u.correo.toLowerCase().trim() === email,
  );

  if (matchedUser) {
    if (matchedUser.rol === 'Admin') {
      return {
        isRestrictedTrainer: false,
        canViewAll: true,
        trainerName: null,
        userEmail: email,
      };
    }
    if (matchedUser.rol === 'Trainer') {
      return {
        isRestrictedTrainer: true,
        canViewAll: false,
        trainerName: matchedUser.nombre,
        userEmail: email,
      };
    }
  }

  // 3. Coincidencia por nombre o correo con la lista fija de trainers oficiales
  if (email || displayName) {
    const matchedTrainer = TRAINERS_FORMACION.find((t) => {
      const tNorm = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const dNorm = (displayName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const eNorm = (email || '').toLowerCase();

      // Coincide por nombre de visualización
      if (dNorm && (dNorm.includes(tNorm) || tNorm.includes(dNorm))) return true;

      // Coincide por correo (ej: jorge.cristancho@... -> Jorge Cristancho)
      const emailParts = eNorm.split('@')[0].split('.');
      const tParts = tNorm.split(' ');
      if (tParts.every((part) => emailParts.includes(part) || eNorm.includes(part))) return true;

      return false;
    });

    if (matchedTrainer) {
      return {
        isRestrictedTrainer: true,
        canViewAll: false,
        trainerName: matchedTrainer,
        userEmail: email,
      };
    }
  }

  // Si tiene el rol 'ia-academy' pero no es admin explícito, por defecto es scope de visualización
  return {
    isRestrictedTrainer: false,
    canViewAll: true,
    trainerName: null,
    userEmail: email,
  };
}

/**
 * Hook reactivo para consultar el alcance del trainer actual en cualquier componente
 */
export function useTrainerScope(): TrainerScope {
  const { currentUser, roles, admins } = useAuth();
  const usuariosIaAcademy = useUsuariosIaAcademy();

  return useMemo(() => {
    return resolveTrainerScope(currentUser, roles, usuariosIaAcademy, admins.iaAcademy);
  }, [currentUser, roles, usuariosIaAcademy, admins.iaAcademy]);
}

/**
 * Filtra una lista de formaciones según el alcance del trainer
 */
export function filterFormacionesByScope(
  formaciones: Formacion[],
  scope: TrainerScope,
): Formacion[] {
  if (scope.canViewAll || !scope.trainerName) {
    return formaciones;
  }
  return formaciones.filter(
    (f) => f.trainer?.toLowerCase().trim() === scope.trainerName?.toLowerCase().trim(),
  );
}

/**
 * Filtra una lista de estudiantes según las formaciones accesibles para el trainer
 */
export function filterEstudiantesByScope(
  estudiantes: Estudiante[],
  formaciones: Formacion[],
  scope: TrainerScope,
): Estudiante[] {
  if (scope.canViewAll || !scope.trainerName) {
    return estudiantes;
  }
  const formacionesPermitidas = new Set(
    filterFormacionesByScope(formaciones, scope).map((f) => f.nombre.toLowerCase().trim()),
  );
  return estudiantes.filter(
    (e) => e.formacionNombre && formacionesPermitidas.has(e.formacionNombre.toLowerCase().trim()),
  );
}
