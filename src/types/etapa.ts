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
  // zinc-400 (no zinc-500): a 10px el gris anterior (#71717a) rendía 3.67:1 de contraste sobre
  // el fondo oscuro, por debajo del mínimo WCAG AA (4.5:1). zinc-400 llega a 6.91:1.
  'Sin Contacto': '#a1a1aa',
  'Conexión': '#3b82f6',
  '1er Mensaje': '#06b6d4',
  'Pitch / WhatsApp': '#8b5cf6',
  'Reunión': '#f59e0b',
  'Cotizado': '#10b981',
};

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
