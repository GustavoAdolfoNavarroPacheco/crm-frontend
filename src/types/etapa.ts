// Tipos y helpers del embudo comercial (etapa de seguimiento) de una Empresa

export interface ContactoSeguimiento {
  id: string;
  nombre: string;
  cargo?: string;
  comentario?: string;
  fechaAgregado?: Date;
}

export interface NotaEtapaEntry {
  id: string;
  texto: string;
  fecha: Date;
}

export interface DocumentoAdjunto {
  id: string;
  nombre: string;
  url: string;
  tipo: string;
  fechaSubida: Date;
}

export type EtapaSeguimiento =
  | 'Sin Contacto'
  | 'Conexión'
  | '1er Mensaje'
  | 'Pitch / WhatsApp'
  | 'Reunión'
  | 'Cotizado';

export const SEGUIMIENTO_ETAPAS_ORDER: EtapaSeguimiento[] = [
  'Sin Contacto',
  'Conexión',
  '1er Mensaje',
  'Pitch / WhatsApp',
  'Reunión',
  'Cotizado',
];

export const ETAPA_COLORS: Record<string, string> = {
  // Tokens de index.css (--etapa-*). «Sin contacto» es zinc-400 y no zinc-500 por contraste WCAG AA: ver el comentario del token.
  'Sin Contacto': 'hsl(var(--etapa-sin-contacto))',
  'Conexión': 'hsl(var(--etapa-conexion))',
  '1er Mensaje': 'hsl(var(--etapa-primer-mensaje))',
  'Pitch / WhatsApp': 'hsl(var(--etapa-pitch))',
  'Reunión': 'hsl(var(--etapa-reunion))',
  'Cotizado': 'hsl(var(--etapa-cotizado))',
};

/** Color de una etapa que no está en la lista (dato inesperado). */
export const ETAPA_COLOR_DESCONOCIDA = 'hsl(var(--etapa-desconocida))';

/**
 * Color del TEXTO de una etapa (el borde conserva el color puro): el de la etapa mezclado con el del texto del tema, que es oscuro en el
 * tema claro y claro en los oscuros. Así se lee (≥ 4,5:1) en todos; el color puro de la etapa sobre blanco rendía entre 2,1:1 y 3,7:1.
 */
export const colorTextoEtapa = (color: string): string => `color-mix(in srgb, ${color} 60%, hsl(var(--foreground)))`;

interface EtapaFlags {
  conexion?: boolean;
  primerMensaje?: boolean;
  pitch?: boolean;
  whatsapp?: boolean;
  reunion?: boolean;
  cotizado?: boolean;
}

// Determina la etapa comercial vigente tomando la más avanzada entre las marcadas.
export function getEtapaSeguimiento(empresa: EtapaFlags): EtapaSeguimiento {
  if (empresa.cotizado) return 'Cotizado';
  if (empresa.reunion) return 'Reunión';
  if (empresa.pitch || empresa.whatsapp) return 'Pitch / WhatsApp';
  if (empresa.primerMensaje) return '1er Mensaje';
  if (empresa.conexion) return 'Conexión';
  return 'Sin Contacto';
}

export interface SeguimientoStageDef {
  etapa: Exclude<EtapaSeguimiento, 'Sin Contacto'>;
  fields: (keyof EtapaFlags)[];
}

// Define, en orden, qué campo(s) booleanos representa cada escalón del stepper evolutivo.
// 'Pitch / WhatsApp' es un único escalón respaldado por dos campos (cualquiera de los dos lo marca como alcanzado).
export const SEGUIMIENTO_STAGES: SeguimientoStageDef[] = [
  { etapa: 'Conexión', fields: ['conexion'] },
  { etapa: '1er Mensaje', fields: ['primerMensaje'] },
  { etapa: 'Pitch / WhatsApp', fields: ['pitch', 'whatsapp'] },
  { etapa: 'Reunión', fields: ['reunion'] },
  { etapa: 'Cotizado', fields: ['cotizado'] },
];

// Índice (0-based sobre SEGUIMIENTO_STAGES) de la etapa más avanzada alcanzada; -1 = Sin Contacto.
export function getEtapaIndex(empresa: EtapaFlags): number {
  let index = -1;
  SEGUIMIENTO_STAGES.forEach((stage, i) => {
    if (stage.fields.some(f => empresa[f])) index = i;
  });
  return index;
}
