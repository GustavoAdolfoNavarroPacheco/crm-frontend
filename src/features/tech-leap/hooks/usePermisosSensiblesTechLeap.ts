// Qué datos sensibles de Tech Leap puede ver la persona autenticada (G-01). Es la parte de la app; la barrera real está
// en firestore.rules. Usa las mismas funciones de reglas/permisos.ts que las reglas y el servidor.
import { useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import {
  puedeVerDatosPersonalesCandidatoTechLeap,
  puedeVerDocumentosFormalizacionTechLeap,
  puedeVerSalarioVacanteTechLeap,
  puedeVerValoresComercialesTechLeap,
  puedeVerValoresVinculacionTechLeap,
  type FuncionTechLeap,
} from '@/lib/permissions';

export interface PermisosSensiblesTechLeap {
  /** Valor estimado de las oportunidades. */
  valoresComerciales: boolean;
  /** Valores de vinculación y facturación (y recaudos). */
  valoresVinculacion: boolean;
  /** Salario o presupuesto de las vacantes. */
  salarioVacante: boolean;
  /** Documento, correo, teléfono, hoja de vida, soportes, resultados y observaciones de los candidatos. */
  datosPersonalesCandidato: boolean;
  /** Documentos de formalización, con sus archivos y versiones. */
  documentosFormalizacion: boolean;
}

export function usePermisosSensiblesTechLeap(): PermisosSensiblesTechLeap {
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const funcion = allowedUsers.find((u) => u.email.toLowerCase() === (currentUser?.email || '').toLowerCase())?.funcionTechLeap as FuncionTechLeap | undefined;
  return useMemo(() => ({
    valoresComerciales: puedeVerValoresComercialesTechLeap(roles, funcion),
    valoresVinculacion: puedeVerValoresVinculacionTechLeap(roles, funcion),
    salarioVacante: puedeVerSalarioVacanteTechLeap(roles, funcion),
    datosPersonalesCandidato: puedeVerDatosPersonalesCandidatoTechLeap(roles, funcion),
    documentosFormalizacion: puedeVerDocumentosFormalizacionTechLeap(roles, funcion),
  }), [roles, funcion]);
}
