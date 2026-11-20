// Pipeline comercial de Hubux — arquitectura adaptada de oportunidadesData.ts (Tech Leap),
// simplificada para una sola usuaria (Sindy Paola Granados, Coord. Procesos Comerciales): sin
// checklist automático, tareas, notificaciones a terceros ni bloqueo de condiciones comerciales
// al cerrar — la encuesta de requerimientos confirmó "rol principal únicamente" y "todo lo
// manejo yo". Ver entregas/Hubux_Plan_Desarrollo.html para el diseño completo del módulo.

// Etapas confirmadas por Paola en entregas/Hubux_Explicacion_y_Peticion.docx (16 sep 2026):
// agregó "Disponibilidad" entre Cotizado y Reservado respecto a la propuesta original — el resto
// del flujo (incluida la reversión Cerrado ⇄ Facturado) se mantiene igual.
export type EtapaOportunidadHubux =
  | 'Prospecto'
  | 'Cotizado'
  | 'Disponibilidad'
  | 'Reservado'
  | 'Cerrado'
  | 'Facturado'
  | 'Perdido'
  | 'Cancelado';

export const ETAPAS_OPORTUNIDAD_HUBUX: EtapaOportunidadHubux[] = [
  'Prospecto',
  'Cotizado',
  'Disponibilidad',
  'Reservado',
  'Cerrado',
  'Facturado',
  'Perdido',
  'Cancelado',
];

/** Etapas en las que una oportunidad ya no está "en curso" — usadas para separar el pipeline
 * activo del valor ya facturado o descartado en las métricas del resumen. A diferencia de Tech
 * Leap, "Cerrado" sigue contando como activa: Paola confirmó que Cerrado ⇄ Facturado es
 * reversible (p. ej. para corregir una factura), así que solo Facturado/Perdido/Cancelado se
 * tratan como estado final. */
export const ETAPAS_OPORTUNIDAD_HUBUX_FINALES = new Set<EtapaOportunidadHubux>(['Facturado', 'Perdido', 'Cancelado']);

/** Días sin `updatedAt` para marcar una oportunidad activa como detenida. Más corto que Tech Leap
 * (5 días, no semanas): el área revisa el módulo cada sábado. El dashboard y Dirección usan este
 * mismo umbral. */
export const DIAS_SIN_MOVIMIENTO_HUBUX = 5;

// Orden real del pipeline (sin Perdido/Cancelado, que no tienen una posición "de avance" —
// se puede caer a cualquiera de las dos desde cualquier etapa activa, ver
// transicionEtapaValidaHubux). Usado únicamente para comparar índices y decidir si un cambio de
// etapa "avanza" o "retrocede".
const ORDEN_PIPELINE_HUBUX: EtapaOportunidadHubux[] = ['Prospecto', 'Cotizado', 'Disponibilidad', 'Reservado', 'Cerrado', 'Facturado'];

/** Regla de negocio confirmada en el plan (§05, entregas/Hubux_Plan_Desarrollo.html):
 * "Cerrado ⇄ Facturado es reversible... Es la única transición de retroceso permitida; el resto
 * del flujo avanza en un solo sentido." Antes de este chequeo, `cambiarEtapaOportunidadHubux`
 * aceptaba cualquier etapa → cualquier etapa (se podía arrastrar un "Facturado" de vuelta a
 * "Prospecto" con un clic) — bug real confirmado contra el plan.
 * Reglas:
 * - Cualquier etapa activa (no finalizada) puede pasar a Perdido/Cancelado en cualquier momento.
 * - Perdido/Cancelado son estados finales: no se puede "reactivar" una oportunidad desde ahí.
 * - Facturado → Cerrado es la única reversión permitida dentro del pipeline.
 * - Cualquier otro salto solo es válido si AVANZA en ORDEN_PIPELINE_HUBUX (no hace falta ser
 *   consecutivo: saltar de Prospecto directo a Cerrado sí es válido, retroceder no). */
export function transicionEtapaValidaHubux(actual: EtapaOportunidadHubux, siguiente: EtapaOportunidadHubux): boolean {
  if (actual === siguiente) return true;
  if (siguiente === 'Perdido' || siguiente === 'Cancelado') {
    return !ETAPAS_OPORTUNIDAD_HUBUX_FINALES.has(actual);
  }
  if (ETAPAS_OPORTUNIDAD_HUBUX_FINALES.has(actual)) {
    // Ya en un estado final: solo se permite la reversión puntual Facturado -> Cerrado.
    return actual === 'Facturado' && siguiente === 'Cerrado';
  }
  const idxActual = ORDEN_PIPELINE_HUBUX.indexOf(actual);
  const idxSiguiente = ORDEN_PIPELINE_HUBUX.indexOf(siguiente);
  if (idxActual === -1 || idxSiguiente === -1) return false;
  return idxSiguiente > idxActual;
}

/** Etapas a las que HOY es válido mover una oportunidad que está en `actual` — para que los
 * selectores de la UI (Kanban, ficha de detalle) solo ofrezcan destinos permitidos en vez de
 * dejar elegir cualquiera y fallar después contra `transicionEtapaValidaHubux`. */
export function etapasDestinoValidasHubux(actual: EtapaOportunidadHubux): EtapaOportunidadHubux[] {
  return ETAPAS_OPORTUNIDAD_HUBUX.filter((e) => e !== actual && transicionEtapaValidaHubux(actual, e));
}

// Categorías reales del catálogo de espacios que Paola envió en
// entregas/Hubux_Explicacion_y_Peticion.docx (16 sep 2026) — reemplaza el par genérico
// Salón/Puesto asumido en la primera iteración. Se define aquí (no en espaciosHubuxData.ts)
// porque Oportunidades ya la consumía primero; espaciosHubuxData.ts la reutiliza.
export type TipoEspacioHubux = 'Salón' | 'Auditorio' | 'Sala' | 'Pizza';

export const TIPOS_ESPACIO_HUBUX: TipoEspacioHubux[] = ['Salón', 'Auditorio', 'Sala', 'Pizza'];

export interface NotaBitacoraHubux {
  id: string;
  fecha: string;
  usuario: string;
  comentario: string;
}

export interface OportunidadHubux {
  id: string;
  cliente: string;
  contacto?: string;
  contactoTelefono?: string;
  tipoEspacio: TipoEspacioHubux;
  etapa: EtapaOportunidadHubux;
  valor: number;
  /** Fecha del evento o del inicio de ocupación — se usa como referencia para el futuro
   * apartado de Agendamiento (§06 del plan), aún no enlazado a un espacio concreto. */
  fechaEvento?: string;
  observaciones?: string;
  bitacora: NotaBitacoraHubux[];
  createdAt: string;
  updatedAt?: string;
}

export const ETAPA_HUBUX_COLOR: Record<EtapaOportunidadHubux, { badge: string; border: string; bg: string; text: string }> = {
  Prospecto: {
    badge: 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
    border: 'border-slate-300 dark:border-slate-700',
    bg: 'bg-slate-500/5',
    text: 'text-slate-700 dark:text-slate-300',
  },
  Cotizado: {
    badge: 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-700',
    bg: 'bg-amber-500/5',
    text: 'text-amber-700 dark:text-amber-300',
  },
  Disponibilidad: {
    badge: 'border-cyan-400/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-300 dark:border-cyan-700',
    bg: 'bg-cyan-500/5',
    text: 'text-cyan-700 dark:text-cyan-300',
  },
  Reservado: {
    badge: 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    border: 'border-sky-300 dark:border-sky-700',
    bg: 'bg-sky-500/5',
    text: 'text-sky-700 dark:text-sky-300',
  },
  Cerrado: {
    badge: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-300 dark:border-emerald-700',
    bg: 'bg-emerald-500/5',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  Facturado: {
    badge: 'border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-300',
    border: 'border-violet-300 dark:border-violet-700',
    bg: 'bg-violet-500/5',
    text: 'text-violet-700 dark:text-violet-300',
  },
  Perdido: {
    badge: 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    border: 'border-rose-300 dark:border-rose-700',
    bg: 'bg-rose-500/5',
    text: 'text-rose-700 dark:text-rose-300',
  },
  Cancelado: {
    badge: 'border-zinc-400/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
    border: 'border-zinc-300 dark:border-zinc-700',
    bg: 'bg-zinc-500/5',
    text: 'text-zinc-700 dark:text-zinc-300',
  },
};

export const ETAPA_HUBUX_COLOR_FALLBACK = {
  badge: 'border-muted-foreground/30 bg-muted text-muted-foreground',
  border: 'border-muted-foreground/30',
  bg: 'bg-muted/40',
  text: 'text-muted-foreground',
};

export interface MetricasHubux {
  /** Suma de valor en etapas activas (todo menos Facturado/Perdido/Cancelado). */
  totalPipelineActivo: number;
  /** Suma de valor en "Cerrado" — el dato que la encuesta marcó como indispensable ("valor a
   * facturar"), antes disperso entre el Excel de oportunidades y el de facturación. */
  totalPorFacturar: number;
  /** Suma de valor ya en "Facturado". */
  totalFacturado: number;
  cantidadOportunidades: number;
  cantidadActivas: number;
  porEtapa: Record<EtapaOportunidadHubux, { cantidad: number; totalValor: number }>;
}

export function calcularMetricasHubux(oportunidades: OportunidadHubux[]): MetricasHubux {
  let totalPipelineActivo = 0;
  let totalPorFacturar = 0;
  let totalFacturado = 0;

  const porEtapa = ETAPAS_OPORTUNIDAD_HUBUX.reduce((acc, etapa) => {
    acc[etapa] = { cantidad: 0, totalValor: 0 };
    return acc;
  }, {} as Record<EtapaOportunidadHubux, { cantidad: number; totalValor: number }>);

  oportunidades.forEach((op) => {
    const v = op.valor || 0;
    if (porEtapa[op.etapa]) {
      porEtapa[op.etapa].cantidad += 1;
      porEtapa[op.etapa].totalValor += v;
    }
    if (op.etapa === 'Cerrado') totalPorFacturar += v;
    else if (op.etapa === 'Facturado') totalFacturado += v;
    else if (!ETAPAS_OPORTUNIDAD_HUBUX_FINALES.has(op.etapa)) totalPipelineActivo += v;
  });

  const cantidadActivas = oportunidades.filter((op) => !ETAPAS_OPORTUNIDAD_HUBUX_FINALES.has(op.etapa)).length;

  return {
    totalPipelineActivo,
    totalPorFacturar,
    totalFacturado,
    cantidadOportunidades: oportunidades.length,
    cantidadActivas,
    porEtapa,
  };
}

export function formatMonedaCop(valor: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(valor);
}
