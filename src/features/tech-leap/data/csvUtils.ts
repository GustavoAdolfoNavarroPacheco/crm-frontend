// Helper de exportación CSV compartido dentro de Tech Leap — evita seguir duplicando
// `csvSafe` (ya eran copias idénticas en crmOportunidadesStore.ts/asistenciaStore.ts/
// encuestasStore.ts de IA Academy y en oportunidadesStore.ts de Tech Leap; una 6ª copia para
// vinculacionesStore.ts habría cruzado de sobra el umbral de "extraer al repetirse" del
// CLAUDE.md del proyecto). Las copias de IA Academy quedan fuera de alcance de este cambio.

export function csvSafe(val: unknown): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (str.startsWith('=') || str.startsWith('+') || str.startsWith('-') || str.startsWith('@')) {
    str = "'" + str;
  }
  return str;
}

export function descargarCSV(nombreArchivo: string, headers: string[], rows: string[][]) {
  const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nombreArchivo;
  link.click();
  URL.revokeObjectURL(url);
}
