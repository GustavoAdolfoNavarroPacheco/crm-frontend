import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '@/firebase';
import { updateItem } from '@/services/firebaseService';

const ESTUDIANTES_COLLECTION = 'ia_academy_estudiantes';
/** Firestore acepta hasta 30 valores en `in`; se usa un lote más corto por margen. */
const TAMANO_CONSULTA = 10;

/** El código del certificado no sirve para emitir: está vacío, repetido en el lote o ya pertenece a otro estudiante. */
export class CodigoCertificadoNoDisponibleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CodigoCertificadoNoDisponibleError';
  }
}

export interface EmisionCertificado {
  estudianteId: string;
  certificadoCodigo: string;
}

/**
 * Comprueba, ANTES de emitir (y antes de descargar ningún PDF), que cada código identifique a un solo estudiante: no vacío,
 * sin repetirse dentro del lote y sin estar ya registrado a nombre de otro. Volver a emitir el mismo código al MISMO
 * estudiante sí es válido (re-descargar un certificado). Lanza CodigoCertificadoNoDisponibleError con el motivo.
 */
export async function verificarCodigosDisponibles(emisiones: EmisionCertificado[]): Promise<void> {
  const porCodigo = new Map<string, string>();
  for (const { estudianteId, certificadoCodigo } of emisiones) {
    const codigo = certificadoCodigo.trim();
    if (!codigo) throw new CodigoCertificadoNoDisponibleError('El código del certificado no puede estar vacío.');
    const yaEnLote = porCodigo.get(codigo);
    if (yaEnLote !== undefined && yaEnLote !== estudianteId) {
      throw new CodigoCertificadoNoDisponibleError(`El código ${codigo} está repetido en dos estudiantes del lote.`);
    }
    porCodigo.set(codigo, estudianteId);
  }

  const codigos = [...porCodigo.keys()];
  for (let i = 0; i < codigos.length; i += TAMANO_CONSULTA) {
    const lote = codigos.slice(i, i + TAMANO_CONSULTA);
    const existentes = await getDocs(query(collection(db, ESTUDIANTES_COLLECTION), where('certificadoCodigo', 'in', lote)));
    for (const d of existentes.docs) {
      const codigo = String(d.data().certificadoCodigo);
      if (d.id !== porCodigo.get(codigo)) {
        throw new CodigoCertificadoNoDisponibleError(`El código ${codigo} ya está asignado a otro estudiante. Genera uno nuevo.`);
      }
    }
  }
}

/** Registra la emisión de un certificado individual para un estudiante en Firestore */
export async function registrarEmisionCertificado(
  estudianteId: string,
  certificadoCodigo: string,
  fechaEmision?: string,
): Promise<void> {
  const codigo = certificadoCodigo.trim();
  await verificarCodigosDisponibles([{ estudianteId, certificadoCodigo: codigo }]);
  const fecha = fechaEmision || new Date().toISOString();
  await updateItem(ESTUDIANTES_COLLECTION, estudianteId, {
    certificadoEmitido: true,
    certificadoCodigo: codigo,
    certificadoFechaEmision: fecha,
  });
}

/** Registra la emisión de un lote de certificados en Firestore con writeBatch */
export async function registrarEmisionCertificadosLote(items: EmisionCertificado[]): Promise<void> {
  if (items.length === 0) return;
  await verificarCodigosDisponibles(items);

  const batch = writeBatch(db);
  const fecha = new Date().toISOString();

  items.forEach(({ estudianteId, certificadoCodigo }) => {
    const docRef = doc(db, ESTUDIANTES_COLLECTION, estudianteId);
    batch.update(docRef, {
      certificadoEmitido: true,
      certificadoCodigo: certificadoCodigo.trim(),
      certificadoFechaEmision: fecha,
    });
  });

  await batch.commit();
}
