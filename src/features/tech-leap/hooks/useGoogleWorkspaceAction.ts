import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { GoogleAuthExpiredError } from '@/services/googleWorkspaceService';

/** Cerrar la ventana de Google no es un fallo: la persona decidió no continuar. */
const CODIGOS_VENTANA_CERRADA = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

function avisarFalloDeReconexion(err: unknown) {
  const codigo = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  if (CODIGOS_VENTANA_CERRADA.includes(codigo)) return;
  toast.error('No se pudo reconectar con Google', { description: err instanceof Error ? err.message : 'Inténtalo de nuevo.' });
}

/** Envuelve cualquier llamada a Calendar/Gmail/Drive (§7): conecta con Google la primera vez
 * que se usa (perezoso, no en el login general) y, si el token ya expiró (dura ~1 hora sin
 * backend que lo renueve), muestra un toast con un botón "Reconectar Google" en vez de fallar
 * en silencio — la acción hay que reintentarla a mano después de reconectar. */
export function useGoogleWorkspaceAction() {
  const { googleAccessToken, connectGoogleWorkspace } = useAuth();

  async function ejecutar<T>(accion: (token: string) => Promise<T>): Promise<T | undefined> {
    try {
      const token = googleAccessToken || (await connectGoogleWorkspace());
      return await accion(token);
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        toast.error('La conexión con Google expiró', {
          description: 'Reconecta tu cuenta y vuelve a intentar la acción.',
          action: {
            label: 'Reconectar Google',
            onClick: () => { connectGoogleWorkspace().catch(avisarFalloDeReconexion); },
          },
        });
        return undefined;
      }
      throw err;
    }
  }

  return { ejecutar };
}
