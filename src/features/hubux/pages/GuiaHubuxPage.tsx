import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Handshake, CalendarDays, Receipt, BarChart3,
  MousePointerClick, DoorOpen, FileCheck2, Download, ListChecks, Clock,
} from 'lucide-react';
import {
  GuiaFondoYAnimaciones, GuiaMasthead, GuiaRutaSection, PlacaApartado, PlacaRestringida, GuiaFooter,
  type GuiaApartado, type GuiaEtapaRuta,
} from '@/components/shared/guia/GuiaKit';
import { guiaDelay } from '@/components/shared/guia/guiaUtils';
import { ETAPAS_OPORTUNIDAD_HUBUX, type EtapaOportunidadHubux } from '../data/oportunidadesHubuxData';

const APARTADOS_GUIA: GuiaApartado[] = [
  {
    codigo: 'H·01',
    titulo: 'Dashboard',
    url: '/hubux/dashboard',
    icon: LayoutDashboard,
    etiqueta: 'En Vivo',
    destacado: true,
    resumen: 'Monitoreo de la jornada en tiempo real: ocupación diaria, agendamientos y atención urgente.',
    puntos: [
      { icon: ListChecks, texto: 'Tarjetas de pulso: porcentaje de ocupación, oportunidades activas y valor facturado.' },
      { icon: MousePointerClick, texto: 'Alertas inmediatas de reservas sin confirmar y oportunidades quietas 5+ días.' },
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

const PUNTO_ETAPA_CLASE: Record<EtapaOportunidadHubux, string> = {
  Prospecto: 'bg-slate-400',
  Cotizado: 'bg-amber-400',
  Disponibilidad: 'bg-cyan-400',
  Reservado: 'bg-sky-400',
  Cerrado: 'bg-emerald-400',
  Facturado: 'bg-violet-400',
  Perdido: 'bg-rose-400',
  Cancelado: 'bg-zinc-400',
};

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
    colorClase: PUNTO_ETAPA_CLASE[nombre],
    descripcion: ETAPAS_METADATA_HUBUX[nombre]?.descripcion,
  }));

export default function GuiaHubuxPage() {
  const navigate = useNavigate();
  const irAOportunidades = () => navigate('/hubux/oportunidades');

  return (
    <GuiaFondoYAnimaciones>
      <GuiaMasthead
        tituloPrefijo="Guía de Navegación "
        tituloResaltado="Hubux"
        descripcion={
          <>
            Hubux comercializa y gestiona la infraestructura física del campus: salones, salas de juntas, auditorios y puestos de coworking.
            Supervisa la ocupación, cotizaciones y facturación desde este panel central interactivo.
          </>
        }
      />

      <GuiaRutaSection
        label="Ruta 01 — Ciclo Comercial del Espacio"
        etapas={RUTA_ETAPAS}
        indiceExcepcion={RUTA_ETAPAS.length - 2}
        labelExcepcion="Facturado ⇄ Cerrado"
        onEtapaClick={irAOportunidades}
        areaNombre="Hubux"
        notaFinal={
          <>
            El flujo comercial avanza de izquierda a derecha. Cuenta con una reversión excepcional señalizada entre{' '}
            <strong className="text-foreground">Facturado y Cerrado</strong> para corrección de facturas erróneas.
          </>
        }
      />

      <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {APARTADOS_GUIA.map((apartado, i) => (
          <PlacaApartado
            key={apartado.codigo}
            apartado={apartado}
            delay={guiaDelay(i)}
            onClick={() => navigate(apartado.url)}
            accentClass="hover:border-amber-500/50 hover:shadow-amber-500/10"
          />
        ))}

        <PlacaRestringida
          titulo="Empresas y Clientes"
          areaNombre="Hubux"
          puntos={[
            'Contienen registros globales de cartera corporativa ajenos a la reserva directa de espacios de Hubux.',
            'Permanecen bloqueados durante esta sesión de demostración para enfocar la evaluación en la suite propia de Hubux.',
          ]}
          ctaLabel="Verificar Política de Acceso"
          onClick={() => navigate('/empresas')}
        />
      </section>

      <GuiaFooter texto="Hubux · Infraestructura Física & Eventos · Campuslands" />
    </GuiaFondoYAnimaciones>
  );
}
