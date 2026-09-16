import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/firebase';
import { updateItem } from '@/services/firebaseService';

/** Autoservicio: cada usuario edita SU PROPIO nombre/foto, sin pasar por `updateAllowedUser`
 * de DataContext (esa función exige `canManageUsers` — está pensada para que un admin gestione
 * a OTROS usuarios, no para que cualquiera edite su propio perfil). La barrera real de todos
 * modos es `esCambioSoloPerfilPropio()` en firestore.rules: solo deja tocar `nombre`/`fotoUrl`
 * del documento cuyo id sea el propio correo del usuario autenticado. */
export async function actualizarMiPerfil(email: string, data: { nombre?: string; fotoUrl?: string }): Promise<void> {
  await updateItem('allowed_users', email.toLowerCase().trim(), data);
}

/** Sube la foto a Storage y devuelve su URL pública — mismo patrón que uploadHojaVidaCandidato
 * (candidatosStore.ts). No borra la foto anterior: son archivos pequeños y poco frecuentes, y
 * mantener el historial no genera un costo de almacenamiento relevante para este caso de uso. */
export async function subirFotoPerfil(file: File, email: string): Promise<string> {
  const path = `perfil/${email.toLowerCase().trim()}/avatar_${Date.now()}_${file.name}`;
  const storageRef = ref(storage, path);
  const snapshot = await uploadBytes(storageRef, file);
  return getDownloadURL(snapshot.ref);
}
