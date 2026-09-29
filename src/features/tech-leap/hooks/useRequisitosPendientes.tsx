import { useCallback, useState, type ReactElement } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeOmitirRequisitosTechLeap } from '@/lib/permissions';
import { esRequisitosPendientesError } from '../data/requisitosEtapaTechLeap';
import { RequisitosPendientesDialog } from '../components/RequisitosPendientesDialog';

interface EstadoDialogo {
  faltantes: string[];
  reintentar: () => Promise<void>;
}

/**
 * Manejo común del error «faltan requisitos para avanzar» en cualquier pantalla que cambie de
 * etapa. Uso:
 *
 *   const { manejarRequisitos, dialogoRequisitos } = useRequisitosPendientes();
 *   ...
 *   catch (err) { if (manejarRequisitos(err, () => guardar(true))) return; // otro error }
 *   ...
 *   return (<>{...}{dialogoRequisitos}</>)
 *
 * `reintentar` debe repetir TODO el flujo del llamador pero pidiendo omitir los requisitos.
 */
export function useRequisitosPendientes(): {
  manejarRequisitos: (err: unknown, reintentar: () => Promise<void>) => boolean;
  dialogoRequisitos: ReactElement;
  puedeOmitir: boolean;
} {
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const funcion = allowedUsers.find((u) => u.email.toLowerCase() === (currentUser?.email || '').toLowerCase())?.funcionTechLeap;
  const puedeOmitir = puedeOmitirRequisitosTechLeap(roles, funcion);
  const [estado, setEstado] = useState<EstadoDialogo | null>(null);

  const manejarRequisitos = useCallback((err: unknown, reintentar: () => Promise<void>) => {
    if (!esRequisitosPendientesError(err)) return false;
    setEstado({ faltantes: err.faltantes, reintentar });
    return true;
  }, []);

  const dialogoRequisitos = (
    <RequisitosPendientesDialog
      open={estado !== null}
      onOpenChange={(abierto) => { if (!abierto) setEstado(null); }}
      faltantes={estado?.faltantes ?? []}
      puedeOmitir={puedeOmitir}
      onOmitir={async () => { await estado?.reintentar(); }}
    />
  );

  return { manejarRequisitos, dialogoRequisitos, puedeOmitir };
}
