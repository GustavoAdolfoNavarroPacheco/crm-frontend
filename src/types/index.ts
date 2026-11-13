import { ContactoSeguimiento, DocumentoAdjunto, NotaEtapaEntry } from './etapa';

/** Lo que un proyecto cambia de los parámetros de cotización. Cada número es null cuando ese valor sigue al de por defecto (null y no ausente: al guardar con `merge`, null sobrescribe un valor propio anterior). */
export interface ParametrosPropiosCotizacion {
  cargaLaboral?: number | null;
  horasMensuales?: number | null;
  jornada?: number | null;
  costosFijos?: number | null;
  salarioMinimo?: number | null;
  auxilioTransporte?: number | null;
  aiu?: number | null;
  /** Solo los perfiles con algún monto propio, y en cada uno solo los montos que cambian. */
  roles?: { id: string; basico?: number; bono?: number; otros?: number }[];
}

// Tipos base
export interface Empresa {
  id: string;
  nombre: string;
  razonSocial: string;
  nit: string;
  sector: string;
  /** Para Colombia (o vacío): código de departamento DANE. Para cualquier otro país: código ISO 3166-2 del estado/provincia. */
  departamento?: string;
  /** Para Colombia (o vacío): código DANE del municipio (catálogo `colombiaDivipola.ts`). Para cualquier otro país: nombre de ciudad en texto libre. */
  ciudad: string;
  facturacionAnual?: number;
  // Nombre de campo histórico: en la UI se muestra como "Utilidad Neta" (antes "% Tecnología"). Se conserva
  // el nombre para no perder los valores ya guardados.
  porcentajeTecnologia?: number;
  cantidadEmpleados?: number;
  /** Código ISO 3166-1 alpha-2 (ej. 'CO', 'US'). Vacío se trata como Colombia por compatibilidad con registros existentes. */
  pais?: string;

  // Info Empresa: seguimiento comercial (embudo/pipeline)
  /** Se autocompleta con la fecha del primer contacto agregado; no es editable manualmente. */
  fecha?: Date;
  /** @deprecated usar `contactos` — se conserva para compatibilidad con registros antiguos */
  contacto?: string;
  /** @deprecated usar `contactos` — se conserva para compatibilidad con registros antiguos */
  cargo?: string;
  contactos?: ContactoSeguimiento[];
  documentos?: DocumentoAdjunto[];
  conexion?: boolean;
  /** Historial de notas por etapa del stepper, clave = índice de SEGUIMIENTO_STAGES ('0'..'4') */
  notasEtapas?: Record<string, NotaEtapaEntry[]>;
  /** true = el avance está "guardado" (bloqueado): el stepper solo navega entre etapas sin modificar el progreso real */
  avanceGuardado?: boolean;
  pendientesAceptadas?: boolean;
  primerMensaje?: boolean;
  pitch?: boolean;
  whatsapp?: boolean;
  reunion?: boolean;
  fechaReunion?: Date;
  cotizado?: boolean;
  montoCotizado?: number;
  observaciones?: string;
  /** Correo del comercial responsable de la empresa (persona del área Tech Leap). Lo ven y lo editan solo quienes tienen esa visual; vacío = sin asignar. */
  comercialResponsable?: string;

  createdAt: Date;
}

export type RolCliente = 'Estrategico' | 'Tactico' | 'Supervisión' | 'Operativo' | 'Apoyo';

export const ROL_CLIENTE_OPTIONS: { label: string; value: RolCliente }[] = [
  { label: 'Estratégico', value: 'Estrategico' },
  { label: 'Táctico', value: 'Tactico' },
  { label: 'Supervisión', value: 'Supervisión' },
  { label: 'Operativo', value: 'Operativo' },
  { label: 'Apoyo', value: 'Apoyo' },
];

export interface Cliente {
  id: string;
  empresaId: string;
  nombre: string;
  nombreFacturacion?: string;
  contacto?: string;
  celular: string;
  cargo: string;
  cedula: string;
  correo?: string;
  rol?: string;
  observaciones?: string;
  rutArchivo?: string;
  camaraComercioArchivo?: string;
  inscripcionClienteArchivo?: string;
  createdAt: Date;
}

export interface Categoria {
  id: string;
  nombre: string;
}

export interface Sector {
  id: string;
  nombre: string;
}

export interface Departamento {
  id: string;
  nombre: string;
  codigoDane?: string;
}

export interface Ciudad {
  id: string;
  nombre: string;
  departamentoId?: string;
  departamentoNombre?: string;
  codigoDane?: string;
}

export type EtapaProyecto = 'START' | 'DEVELOP';

export type FaseStart = 'trazabilidad' | 'identificacion' | 'alcances' | 'propuesta' | 'cierre' | 'proyeccion' | 'cotizacion';
export type FaseDevelop = 'kickoff' | 'factura1' | 'entrega1' | 'factura2' | 'entrega2' | 'factura3' | 'entrega3';
export type FaseProyecto = FaseStart | FaseDevelop;

export interface Estado {
  id: string;
  nombre: string;
}

export interface Comercial {
  id: string;
  nombre: string;
}

export interface Linea {
  id: string;
  nombre: string;
}

export type EstadoProyecto = 'activo' | 'pausado' | 'cerrado' | 'cancelado' | string; // Allow string for custom states

export interface AlcanceItem {
  id: string;
  descripcion: string;
  pdfArchivo?: string;
  fechaInicio?: Date;
  costo?: number;
}

export interface Visita {
  id: string;
  fecha: Date;
  ubicacion: string;
  descripcion: string;
  medio: string;
}

export interface PropuestaData {
  tipo: 'tecnica' | 'comercial';
  pdfArchivo?: string;
  pdfArchivos?: string[];
  archivosComercial?: string[];
  costoAproximado?: number;
}

export interface CierreData {
  precioFinal: number;
  contratoPdf?: string;
  porcentajeFacturacion: number;
  porcentajesDistribucion?: number[];
}

export interface FacturaProyecto {
  id: string;
  fecha: Date;
  valor: number;
  numeroFactura: string;
}

export interface RecaudoProyecto {
  id: string;
  facturaId: string;
  fecha: Date;
  valor: number;
  numeroRecaudo: string;
}

export interface EntregaItem {
  id: string;
  descripcion: string;
  completado: boolean;
  fecha?: Date;
}

export interface CotizacionItem {
  id: string;
  nombre: string;
  fase?: string;
  isOpen?: boolean;
  dias?: Record<string, number>;
  meses?: Record<string, boolean>;
  children?: CotizacionItem[];
}

export type EstadoCotizacion = 'sin_cotizar' | 'solo_estructura' | 'en_proceso' | 'cotizado';

export interface Proyecto {
  id: string;
  nombre: string;
  empresaId: string;
  clienteId?: string;
  categoriaId: string;
  estado: EstadoProyecto;
  estadoCotizacion?: EstadoCotizacion;
  etapaActual: EtapaProyecto;
  faseActual: FaseProyecto;
  etapaGuardada?: EtapaProyecto;
  faseGuardada?: FaseProyecto;
  costo: number;
  valorAproximado: number;
  valorFinal: number;
  porcentajeCierre?: number;
  margenCotizacion?: number;
  /**
   * Parámetros propios de la cotización de este proyecto (salario mínimo, AIU, salarios por perfil…). Guarda SOLO lo que difiere de los
   * valores por defecto; lo que no está (o es null) sigue a los valores por defecto. null o ausente = el proyecto usa los de por defecto.
   * Ver `combinarParametrosCotizacion` y `diferenciasParametrosCotizacion` (features/proyectos/data/parametrosCotizacionData.ts).
   */
  parametrosCotizacion?: ParametrosPropiosCotizacion | null;
  trmCotizacion?: number;
  observacionesCotizacion?: string;
  fasesOrden?: {
    id: string;
    type: 'kickoff' | 'factura' | 'entrega' | 'proyeccion';
    label: string
  }[];
  entregasMap?: Record<string, EntregaItem[]>;
  fechasFases?: Record<string, Date>;
  metadataFases?: Record<string, {
    fechaReunion?: Date;
    comentario?: string;
    lastUpdated?: Date | string;
  }>;

  // Datos de fases START
  trazabilidad?: Visita[];
  identificacion?: string;
  alcances: AlcanceItem[];
  propuesta?: PropuestaData;
  cierre?: CierreData;
  cotizacion?: CotizacionItem[];

  // Datos de fases DEVELOP
  kickoffPdf?: string;
  facturas: FacturaProyecto[];
  entrega1: EntregaItem[];
  entrega2: EntregaItem[];
  entrega3: EntregaItem[];

  comercial?: string;
  linea?: string;
  empresaNombre?: string;
  proyeccion?: Record<string, Record<string, number>>;
  probabilidades?: Record<string, Record<string, number>>;
  descripcion?: string;
  fechaInicio?: Date | string;
  recaudos?: RecaudoProyecto[];
  createdAt: Date;
}

// Facturación general
export interface Factura {
  id: string;
  empresaId: string;
  clienteId?: string;
  fecha: Date;
  comercial: string;
  linea: string;
  nit: string;
  empresaNombre: string;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  valorTotal: number;
  numeroFactura: string;
  createdAt: Date;
}

// Recaudos generales
export interface Recaudo {
  id: string;
  facturaId?: string;
  numeroFactura: string;
  fecha: Date;
  valor: number;
  numeroRecaudo: string;
  empresaNombre: string;
  nit?: string;
  comercial?: string;
  linea?: string;
  metodoPago?: string;
  comentario?: string;
  createdAt: Date;
}

// Cartera (calculada en tiempo real a partir de facturas + recaudos, no se persiste)
export interface CarteraFacturaDetalle {
  id: string;
  numeroFactura: string;
  fechaEmision: Date;
  fechaVencimiento: Date;
  diasMora: number;
  estadoPago: 'Pagado' | 'Pendiente';
  montoTotal: number;
  recaudo: number;
  saldoPendiente: number;
}

export type EstadoFinalCartera = 'Pagado' | 'En mora' | 'Al día';

export interface CarteraEmpresaResumen {
  empresaId: string;
  empresaNombre: string;
  valorFacturadoTotal: number;
  valorRecaudadoTotal: number;
  carteraPendienteTotal: number;
  estadoFinal: EstadoFinalCartera;
  facturas: CarteraFacturaDetalle[];
}

// Metas de facturación y recaudo
export interface Meta {
  id: string;
  mes: string; // "0" - "11"
  anio: string;
  tipo: 'facturacion' | 'recaudo';
  valor: number;
  createdAt: Date;
}

// Tabla Excel
export interface ColumnConfig<T> {
  key: keyof T | string;
  header: React.ReactNode;
  headerLabel?: string; // Standard string for placeholders, tooltips, etc.
  width?: string;
  editable?: boolean;
  type?: 'text' | 'number' | 'date' | 'select' | 'percentage';
  /** Longitud máxima para la edición inline de columnas de texto. Si se omite, usa
   *  TEXT_LIMITS.nombreLargo (150) como techo genérico — ver ExcelTable.tsx. */
  maxLength?: number;
  options?: { value: string; label: string }[];
  // `any` deliberado: las columnas de una misma tabla tienen valores de tipos distintos (texto, número, fecha…) y
  // cada `render: (v) => …` / `format: (v) => …` recibe el suyo por inferencia contextual. Con `unknown` habría que
  // anotar a mano el valor en cada definición de columna del CRM (~50 sitios) sin ganar seguridad real.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render?: (value: any, row: T) => React.ReactNode;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  format?: (value: any) => string;
  className?: string;
  /** Contenido adicional mostrado dentro del popover de edición de la celda (p. ej. un
   *  selector de probabilidad), debajo del campo de valor. */
  editExtra?: (row: T) => React.ReactNode;
}

// Proyección de Productos
export interface ProductoProyeccion {
  id: string;
  nombre: string;
  ticketPromedio: number;
  proyeccion?: Record<string, { // clave: "2026_Enero"
    cantidad: number;
    real: number;
    meta: number;
    total?: number;
    probabilidad?: number;
  }>;
  createdAt: Date;
}

// ChatBot types
export interface Chat {
  sessionId: string;
  clientName?: string;
  ai_enabled: boolean;
  lastMessage: string;
  lastSender: 'bot' | 'client' | 'human' | string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  sender: 'bot' | 'client' | 'human' | string;
  text: string;
  timestamp: string;
}

