// Texto de la bitácora (tech_leap_actividades) de un correo enviado desde Tech Leap: lógica pura, sin React
// (se prueba aislada en correoBitacora.test.ts). La bitácora la leen todos los de Tech Leap, así que para un candidato
// NO se registra la dirección del correo: es un dato personal (ver coleccionesSensibles.ts).

import type { EntidadActividadTechLeap } from '../data/actividadesData';

export function comentarioBitacoraCorreo(entidadTipo: EntidadActividadTechLeap, destinatario: string, asunto: string): string {
  const asuntoLimpio = asunto.trim();
  if (entidadTipo === 'Candidato') return `Correo enviado al candidato — Asunto: "${asuntoLimpio}".`;
  return `Correo enviado a ${destinatario} — Asunto: "${asuntoLimpio}".`;
}
