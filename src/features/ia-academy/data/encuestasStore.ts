import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '@/firebase';
import { addItem } from '@/services/firebaseService';
import { RespuestaEncuesta } from './encuestasData';

const ENCUESTAS_COLLECTION = 'ia_academy_encuestas';

/** Suscripción reactiva en tiempo real a todas las encuestas de satisfacción */
export function useEncuestas(): RespuestaEncuesta[] {
  const [encuestas, setEncuestas] = useState<RespuestaEncuesta[]>([]);

  useEffect(() => {
    const q = query(collection(db, ENCUESTAS_COLLECTION), orderBy('fechaCreacion', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as RespuestaEncuesta[];
        setEncuestas(data);
      },
      (error) => {
        console.error('Error al escuchar encuestas de satisfacción:', error);
      },
    );

    return () => unsubscribe();
  }, []);

  return encuestas;
}

/** Envía una respuesta de encuesta pública y la guarda en Firestore */
export async function enviarRespuestaEncuesta(
  respuesta: Omit<RespuestaEncuesta, 'id' | 'fechaCreacion'>,
): Promise<string> {
  const docData = {
    ...respuesta,
    fechaCreacion: new Date().toISOString(),
  };

  // addItem devuelve la DocumentReference; esta función promete el id (string).
  const ref = await addItem(ENCUESTAS_COLLECTION, docData);
  return ref.id;
}

const csvSafe = (val: unknown): string => {
  const s = String(val ?? '').trim();
  const escaped = s.replace(/"/g, '""');
  if (/^[=+@-]/.test(escaped)) {
    return `"'${escaped}"`;
  }
  return `"${escaped}"`;
};

/** Genera y descarga un CSV con los resultados detallados de satisfacción */
export function exportarEncuestasCSV(respuestas: RespuestaEncuesta[], formacionNombre?: string): void {
  const headers = [
    'ID',
    'Fecha',
    'Formación',
    'Sesión',
    'Estudiante',
    'Documento',
    'Correo',
    'Satisfacción General (1-5)',
    'Contenido (1-5)',
    'Pedagogía (1-5)',
    'Aplicabilidad (1-5)',
    'Recomendación NPS (1-10)',
    'Promedio (1-5)',
    'Comentarios',
  ];

  const rows = respuestas.map((r) => [
    csvSafe(r.id),
    csvSafe(new Date(r.fechaCreacion).toLocaleString('es-CO')),
    csvSafe(r.formacionNombre),
    csvSafe(r.sesionNombre || 'General'),
    csvSafe(r.estudianteNombre || 'Anónimo'),
    csvSafe(r.estudianteDocumento || '-'),
    csvSafe(r.estudianteCorreo || '-'),
    csvSafe(r.q1SatisfaccionGeneral),
    csvSafe(r.q2RelevanciaContenido),
    csvSafe(r.q3EnfoquePedagogico),
    csvSafe(r.q4AplicabilidadPractica),
    csvSafe(r.q5RecomendacionNps),
    csvSafe(r.puntuacionPromedio.toFixed(1)),
    csvSafe(r.comentarios || ''),
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const filename = `Encuestas_Satisfaccion_${(formacionNombre || 'Reporte').replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
