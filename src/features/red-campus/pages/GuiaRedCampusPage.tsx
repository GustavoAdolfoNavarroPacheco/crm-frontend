import { LayoutDashboard, Handshake, Building2, Users, History, ListChecks, MousePointerClick, Clock, CalendarClock, Network } from 'lucide-react';
import { GuiaAreaPage } from '@/components/shared/guia/GuiaAreaPage';
import type { GuiaApartado, GuiaAreaConfig, GuiaEtapaRuta } from '@/components/shared/guia/guiaTypes';
import { ETAPAS_RED_CAMPUS } from '../reglas/etapas';

const APARTADOS_GUIA: GuiaApartado[] = [
  {
    codigo: 'R·01',
    titulo: 'Dashboard',
    url: '/red-campus',
    icon: LayoutDashboard,
    etiqueta: 'Atención de hoy',
    destacado: true,
    resumen: 'Qué requiere tu atención hoy: seguimientos próximos o vencidos, aliados y oportunidades que llevan días sin contacto.',
    puntos: [
      { icon: CalendarClock, texto: 'Próximas interacciones y seguimientos vencidos, con los días que faltan o que pasaron.' },
      { icon: Clock, texto: 'Aliados y oportunidades sin contacto reciente, los más antiguos primero.' },
      { icon: History, texto: 'Actividad reciente del área: quién cambió qué y cuándo.' },
    ],
  },
  {
    codigo: 'R·02',
    titulo: 'Aliados',
    url: '/red-campus/aliados',
    icon: Building2,
    etiqueta: 'Ficha única',
    resumen: 'Cada organización con sus contactos, oportunidades, reuniones e historial en un solo lugar.',
    puntos: [
      { icon: Users, texto: 'Varios contactos por aliado, con su cargo y quién decide.' },
      { icon: MousePointerClick, texto: 'Registro de reuniones, llamadas y correos, con la fecha del próximo seguimiento.' },
      { icon: History, texto: 'Línea de tiempo con cada cambio: el dato anterior, el nuevo, quién y cuándo.' },
    ],
  },
  {
    codigo: 'R·03',
    titulo: 'Oportunidades',
    url: '/red-campus/oportunidades',
    icon: Handshake,
    etiqueta: 'Embudo',
    resumen: 'Desde la identificación del aliado hasta la formalización y la ejecución, con requisitos claros en cada etapa.',
    puntos: [
      { icon: MousePointerClick, texto: 'Tablero por las 12 etapas, con arrastre o selector de etapa.' },
      { icon: ListChecks, texto: 'Cada cambio de etapa pide su motivo, y algunas etapas piden requisitos (propuesta enviada, respuesta formal, aprobaciones).' },
      { icon: Network, texto: 'Pausar, rechazar, cancelar o reabrir, siempre con motivo y conservando la etapa.' },
    ],
  },
];

const DESCRIPCION_ETAPAS: Record<string, string> = {
  Identificado: 'Se detectó una organización con potencial de alianza.',
  Contactado: 'Hubo un primer acercamiento. Requiere al menos una interacción registrada.',
  'En relacionamiento': 'Reuniones y comunicaciones en curso con el aliado.',
  'Oportunidad identificada': 'Hay un proyecto, programa o negocio que se puede desarrollar en conjunto.',
  'Propuesta en estructuración': 'Se elaboran las propuestas técnica, económica y financiera.',
  'Propuesta presentada': 'La propuesta se envió al aliado. Requiere registrar la fecha de envío.',
  'En negociación': 'Se definen compromisos, aportes, responsabilidades y condiciones. Requiere una respuesta o interacción formal.',
  'Pendiente de aprobación': 'Revisiones y aprobaciones internas antes de formalizar.',
  Formalizado: 'Convenio o contrato suscrito. Requiere las aprobaciones y la documentación verificadas.',
  'En ejecución': 'Se coordinan las actividades comprometidas con las áreas responsables.',
  'En seguimiento': 'Se monitorean compromisos, entregables, resultados y presupuestos.',
  Finalizado: 'Evaluación hecha: continuidad, renovación o nuevos proyectos.',
};

const RUTA_ETAPAS: GuiaEtapaRuta[] = ETAPAS_RED_CAMPUS.map((nombre) => ({ nombre, descripcion: DESCRIPCION_ETAPAS[nombre] }));

const CONFIG: GuiaAreaConfig = {
  area: 'Red Campus',
  icono: Network,
  titular: ['De la primera conversación', 'a la alianza en ejecución.'],
  descripcion: (
    <>
      Red Campus gestiona y desarrolla alianzas con organizaciones públicas y privadas para llevar el modelo de formación de Campuslands a nivel
      nacional e internacional. Aquí vive la ficha de cada aliado, sus oportunidades, reuniones y su historial.
    </>
  ),
  apartados: APARTADOS_GUIA,
  ruta: {
    titulo: 'Ruta de una oportunidad',
    descripcion: 'Las 12 etapas por las que pasa una oportunidad en el tablero, de la identificación del aliado a la evaluación de la alianza.',
    etapas: RUTA_ETAPAS,
    salidas: [{ nombre: 'Rechazada' }, { nombre: 'Cancelada' }, { nombre: 'Pausada' }],
    salidasLabel: 'Otros desenlaces (con motivo)',
    reversion: {
      desde: ETAPAS_RED_CAMPUS.indexOf('Propuesta presentada'),
      hasta: ETAPAS_RED_CAMPUS.indexOf('Propuesta en estructuración'),
      etiqueta: 'Propuesta presentada → en estructuración',
    },
    url: '/red-campus/oportunidades',
    nota: (
      <>
        La ruta avanza de izquierda a derecha. Una propuesta puede volver a <strong className="text-foreground">estructuración</strong> por observaciones del aliado,
        ajustes de presupuesto o cambios de alcance; todo retroceso queda registrado con su motivo.
      </>
    ),
  },
  alcance: {
    titulo: 'Lo que viene',
    puntos: [
      'Compromisos con responsable y fecha límite, proyectos y convenios con su vigencia, y documentos con versiones y aprobación llegan en las siguientes fases.',
      'Presupuestos y tableros para Dirección Financiera, Dirección Académica y Junta Directiva también.',
    ],
    ctaLabel: 'Ir a Empresas',
    url: '/empresas',
  },
  pie: 'Red Campus · Alianzas estratégicas · Campuslands',
};

export default function GuiaRedCampusPage() {
  return <GuiaAreaPage config={CONFIG} />;
}
