import { doc, writeBatch } from 'firebase/firestore';
import { db } from '@/firebase';
import { updateItem } from '@/services/firebaseService';

const ESTUDIANTES_COLLECTION = 'ia_academy_estudiantes';

/** Registra la emisión de un certificado individual para un estudiante en Firestore */
export async function registrarEmisionCertificado(
  estudianteId: string,
  certificadoCodigo: string,
  fechaEmision?: string,
): Promise<void> {
  const fecha = fechaEmision || new Date().toISOString();
  await updateItem(ESTUDIANTES_COLLECTION, estudianteId, {
    certificadoEmitido: true,
    certificadoCodigo,
    certificadoFechaEmision: fecha,
  });
}

/** Registra la emisión de un lote de certificados en Firestore con writeBatch */
export async function registrarEmisionCertificadosLote(
  items: Array<{ estudianteId: string; certificadoCodigo: string }>,
): Promise<void> {
  if (items.length === 0) return;

  const batch = writeBatch(db);
  const fecha = new Date().toISOString();

  items.forEach(({ estudianteId, certificadoCodigo }) => {
    const docRef = doc(db, ESTUDIANTES_COLLECTION, estudianteId);
    batch.update(docRef, {
      certificadoEmitido: true,
      certificadoCodigo,
      certificadoFechaEmision: fecha,
    });
  });

  await batch.commit();
}
