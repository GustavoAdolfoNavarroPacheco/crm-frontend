import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface GuiaPunto {
  icon: LucideIcon;
  texto: string;
}

export interface GuiaApartado {
  codigo: string;
  titulo: string;
  url: string;
  icon: LucideIcon;
  resumen: string;
  puntos: GuiaPunto[];
  etiqueta?: string;
  /** Apartado seleccionado por defecto en el directorio (el primero que lo tenga). */
  destacado?: boolean;
}

export interface GuiaEtapaRuta {
  nombre: string;
  descripcion?: string;
}

export interface GuiaSalidaRuta {
  nombre: string;
}

export interface GuiaReversionRuta {
  /** Índice (dentro de `etapas`) de la etapa desde la que se revierte. */
  desde: number;
  /** Índice de la etapa a la que se regresa. */
  hasta: number;
  etiqueta: string;
}

export interface GuiaRuta {
  titulo: string;
  descripcion: string;
  etapas: GuiaEtapaRuta[];
  salidas?: GuiaSalidaRuta[];
  salidasLabel?: string;
  reversion?: GuiaReversionRuta;
  nota: ReactNode;
  /** Tablero donde vive el pipeline (destino de "Ver en tablero"). */
  url: string;
}

export interface GuiaAlcance {
  titulo: string;
  puntos: string[];
  ctaLabel: string;
  url: string;
}

/** Una función del área (p. ej. «Comercial») con lo que puede y, si ayuda, lo que no puede hacer. */
export interface GuiaRol {
  nombre: string;
  resumen: string;
  puede: string[];
  noPuede?: string[];
}

/** «Quién puede qué»: opcional, solo para las áreas que reparten el trabajo por funciones. */
export interface GuiaRoles {
  titulo: string;
  descripcion: string;
  roles: GuiaRol[];
  nota?: string;
}

export interface GuiaAreaConfig {
  area: string;
  icono: LucideIcon;
  /** Titular en dos partes: la segunda se resalta con el acento del área. */
  titular: [string, string];
  descripcion: ReactNode;
  apartados: GuiaApartado[];
  ruta: GuiaRuta;
  roles?: GuiaRoles;
  alcance: GuiaAlcance;
  pie: string;
}

/**
 * Acento visual de las páginas Guía: siempre el azul de marca (`primary`), igual en las tres
 * áreas. Agrupado aquí para no repetir las combinaciones de clases en cada componente.
 */
export const GUIA_ACENTO = {
  texto: 'text-primary',
  suave: 'bg-primary/10',
  borde: 'border-primary/30',
  bordeFuerte: 'border-primary',
  solido: 'bg-primary',
  degradado: 'from-primary/60 via-primary to-primary',
  halo: 'bg-primary/20',
  haloAlt: 'bg-primary/10',
  anillo: 'ring-primary/30',
} as const;
