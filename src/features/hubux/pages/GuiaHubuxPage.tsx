import {
  LayoutDashboard, Handshake, CalendarDays, Receipt, BarChart3,
  MousePointerClick, DoorOpen, FileCheck2, Download, ListChecks, Clock,
  Building2,
} from 'lucide-react';
import { GuiaAreaPage } from '@/components/shared/guia/GuiaAreaPage';
import type { GuiaApartado, GuiaAreaConfig, GuiaEtapaRuta } from '@/components/shared/guia/guiaTypes';
import { ETAPAS_OPORTUNIDAD_HUBUX } from '../data/oportunidadesHubuxData';

const APARTADOS_GUIA: GuiaApartado[] = [
  {
    codigo: 'H·01',
    titulo: 'Dashboard',
    url: '/hubux',
    icon: LayoutDashboard,
    etiqueta: 'En Vivo',
    destacado: true,
    resumen: 'Monitoreo de la jornada en tiempo real: ocupación diaria, agendamientos y atención urgente.',
    puntos: [
      { icon: ListChecks, texto: 'Tarjetas de pulso: porcentaje de ocupación, oportunidades activas y valor facturado.' },
      { icon: MousePointerClick, texto: 'Alertas inmediatas de agendamientos sin confirmar, cierres por facturar y oportunidades quietas 5+ días.' },
      { icon: Clock, texto: 'Registro en vivo de actividad reciente y notas de seguimiento de clientes.' },
    ],
  },
  {
    codigo: 'H·02',
    titulo: 'Oportunidades',
    url: '/hubux/oportunidades',
    icon: Handshake,
    etiqueta: 'Pipeline Comercial',
    resumen: 'Gestión de solicitudes de alquiler de espacios: desde el primer prospecto hasta el cobro final.',
    puntos: [
      { icon: MousePointerClick, texto: 'Tablero Kanban por etapas con drag-and-drop o selector de avance rápido.' },
      { icon: ListChecks, texto: 'Ficha completa del cliente con bitácora cronológica de notas y acuerdos.' },
    ],
  },
  {
    codigo: 'H·03',
    titulo: 'Agendamiento',
    url: '/hubux/agendamiento',
    icon: CalendarDays,
    etiqueta: 'Espacios & Horarios',
    resumen: 'Grilla de ocupación horaria (7:00 a. m. a 9:00 p. m.) por cada sala, auditorio y mesa de trabajo.',
    puntos: [
      { icon: ListChecks, texto: 'Visualización clara franja a franja con navegación día a día.' },
      { icon: DoorOpen, texto: 'Catálogo de espacios: crea, activa, desactiva o ajusta capacidades de cada lugar.' },
    ],
  },
  {
    codigo: 'H·04',
    titulo: 'Facturación',
    url: '/hubux/facturacion',
    icon: Receipt,
    etiqueta: 'Cobro & Facturas',
    resumen: 'Control de eventos realizados: oportunidades en estado "Cerrado" o "Facturado" listas para conciliar.',
    puntos: [
      { icon: ListChecks, texto: 'Tabla clara de eventos, cliente, espacio, fecha y monto pactado.' },
      { icon: FileCheck2, texto: 'Acción rápida para marcar como Facturado o revertir a Cerrado en caso de ajuste.' },
      { icon: Download, texto: 'Descarga en Excel con un solo clic.' },
    ],
  },
  {
    codigo: 'H·05',
    titulo: 'Reportes',
    url: '/hubux/reportes',
    icon: BarChart3,
    etiqueta: 'Business Intelligence',
    resumen: 'Analítica histórica y predictiva: métricas de ocupación, ticket promedio y ranking de espacios.',
    puntos: [
      { icon: ListChecks, texto: 'Filtros dinámicos por rango de fechas, espacios, clientes y etapas.' },
      { icon: BarChart3, texto: 'Gráficas de espacios más solicitados, ticket promedio y tasa de cierre.' },
      { icon: Download, texto: 'Exportación avanzada con formato tabular listo para dirección.' },
    ],
  },
];

const ETAPAS_METADATA_HUBUX: Record<string, { descripcion: string }> = {
  Prospecto: {
    descripcion: 'Recepción de la consulta de una empresa o particular para alquilar un espacio del campus.',
  },
  Cotizado: {
    descripcion: 'Envío de cotización con tarifas oficiales según el espacio, horario y servicios agregados.',
  },
  Disponibilidad: {
    descripcion: 'Validación en la grilla de agendamiento para asegurar que el espacio no tenga colisiones.',
  },
  Reservado: {
    descripcion: 'Bloqueo temporal del espacio en la agenda a la espera del pago o confirmación contractual.',
  },
  Cerrado: {
    descripcion: 'Evento confirmado y ejecutado. El espacio queda liberado y la reserva pasa a etapa contable.',
  },
  Facturado: {
    descripcion: 'Conciliación económica completada y factura emitida por administración.',
  },
};

const RUTA_ETAPAS: GuiaEtapaRuta[] = ETAPAS_OPORTUNIDAD_HUBUX
  .filter((e) => e !== 'Perdido' && e !== 'Cancelado')
  .map((nombre) => ({
    nombre,
    descripcion: ETAPAS_METADATA_HUBUX[nombre]?.descripcion,
  }));

const CONFIG: GuiaAreaConfig = {
  area: 'Hubux',
  icono: Building2,
  titular: ['Del primer interés', 'a la factura del espacio.'],
  descripcion: (
    <>
      Hubux comercializa y gestiona la infraestructura física del campus: salones, salas de juntas, auditorios y puestos del Ecosistema.
      Supervisa la ocupación, cotizaciones y facturación desde cada uno de estos apartados.
    </>
  ),
  apartados: APARTADOS_GUIA,
  ruta: {
    titulo: 'Ciclo comercial del espacio',
    descripcion: 'Las etapas por las que pasa una solicitud de alquiler en el tablero de Oportunidades, desde la consulta hasta la factura.',
    etapas: RUTA_ETAPAS,
    salidas: [
      { nombre: 'Perdido' },
      { nombre: 'Cancelado' },
    ],
    salidasLabel: 'Otros desenlaces',
    reversion: {
      desde: RUTA_ETAPAS.findIndex((e) => e.nombre === 'Facturado'),
      hasta: RUTA_ETAPAS.findIndex((e) => e.nombre === 'Cerrado'),
      etiqueta: 'Facturado → Cerrado',
    },
    url: '/hubux/oportunidades',
    nota: (
      <>
        El flujo comercial avanza de izquierda a derecha. Cuenta con una reversión excepcional señalizada entre{' '}
        <strong className="text-foreground">Facturado y Cerrado</strong> para corrección de facturas erróneas.
      </>
    ),
  },
  alcance: {
    titulo: 'Empresas y Clientes',
    puntos: [
      'Empresas es el directorio común del ecosistema: cada empresa con su sector y ciudad, y sus clientes (las personas de contacto de cada una).',
      'Desde Hubux puedes consultarlos y editarlos como cualquier otra área: no hay restricciones de acceso para tu equipo.',
    ],
    ctaLabel: 'Ir a Empresas',
    url: '/empresas',
  },
  pie: 'Hubux · Infraestructura física y eventos · Campuslands',
};

export default function GuiaHubuxPage() {
  return <GuiaAreaPage config={CONFIG} />;
}
