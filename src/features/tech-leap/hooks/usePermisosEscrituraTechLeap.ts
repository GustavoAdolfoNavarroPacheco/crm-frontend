import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeEscribirTechLeap, type AreaEscrituraTechLeap, type FuncionTechLeap } from '@/lib/permissions';

/** Qué áreas de Tech Leap puede escribir la persona autenticada, según su función (matriz en
 * lib/permissions.ts). Es la parte visible de la regla; la barrera real está en firestore.rules. */
export function usePermisosEscrituraTechLeap(): Record<AreaEscrituraTechLeap, boolean> & { funcion: FuncionTechLeap | undefined } {
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const funcion = allowedUsers.find((u) => u.email.toLowerCase() === (currentUser?.email || '').toLowerCase())?.funcionTechLeap;
  return {
    funcion,
    oportunidades: puedeEscribirTechLeap('oportunidades', roles, funcion),
    vacantes: puedeEscribirTechLeap('vacantes', roles, funcion),
    candidatos: puedeEscribirTechLeap('candidatos', roles, funcion),
    postulaciones: puedeEscribirTechLeap('postulaciones', roles, funcion),
    vinculaciones: puedeEscribirTechLeap('vinculaciones', roles, funcion),
    facturacion: puedeEscribirTechLeap('facturacion', roles, funcion),
  };
}

/** Texto del aviso «solo lectura» para un área. */
export function textoSoloLectura(area: string, funcion: FuncionTechLeap | undefined): string {
  return funcion
    ? `Solo lectura: la función ${funcion} no edita ${area}.`
    : `Solo lectura: tu usuario no tiene una función asignada en Tech Leap (pídesela a un administrador del área) para editar ${area}.`;
}
