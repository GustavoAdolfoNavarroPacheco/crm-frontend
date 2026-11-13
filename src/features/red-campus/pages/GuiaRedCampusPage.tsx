import { LayoutDashboard, Handshake, Building2, Users, History, ListChecks, MousePointerClick, Clock, CalendarClock, Network, FolderKanban, Wallet, Repeat, FileText } from 'lucide-react';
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
      { icon: ListChecks, texto: 'Compromisos vencidos y por vencer en los próximos 7 días, con su responsable.' },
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
  {
    codigo: 'R·04',
    titulo: 'Compromisos',
    url: '/red-campus/compromisos',
    icon: ListChecks,
    etiqueta: 'Cumplimiento',
    resumen: 'Lo que un aliado o el equipo se comprometió a hacer, con responsable y fecha límite, desde una reunión o un convenio.',
    puntos: [
      { icon: CalendarClock, texto: 'Cada compromiso tiene responsable y fecha límite; los pendientes que ya pasaron su fecha aparecen como vencidos.' },
      { icon: MousePointerClick, texto: 'Cumplir, cancelar o reabrir un compromiso, y correr su fecha o cambiar su responsable, piden su motivo.' },
      { icon: History, texto: 'Todo cambio queda en el historial del aliado: el dato anterior, el nuevo, quién y por qué.' },
    ],
  },
  {
    codigo: 'R·05',
    titulo: 'Proyectos y convenios',
    url: '/red-campus/proyectos',
    icon: FolderKanban,
    etiqueta: 'Vigencia y avance',
    resumen: 'Lo que nace de una alianza formalizada: cada proyecto o convenio con su vigencia, su avance, su territorio y su fuente de financiación.',
    puntos: [
      { icon: CalendarClock, texto: 'La vigencia avisa en el Dashboard cuando un convenio está por terminar o ya terminó.' },
      { icon: ListChecks, texto: 'Cada proyecto tiene su cronograma de actividades, con responsable, fechas y estado; correr una fecha o cambiar un estado pide motivo.' },
      { icon: MousePointerClick, texto: 'El Gestor actualiza el avance, los datos y sus actividades; el Líder cambia el estado del proyecto y reasigna, siempre con motivo.' },
      { icon: History, texto: 'Todo cambio de estado, de responsable o de vigencia queda en el historial con quién, cuándo y por qué.' },
    ],
  },
  {
    codigo: 'R·06',
    titulo: 'Documentos',
    url: '/red-campus/documentos',
    icon: FileText,
    etiqueta: 'Versiones y aprobación',
    resumen: 'Propuestas, presupuestos, convenios, contratos, informes, actas, cartas de intención y acuerdos de confidencialidad, con sus versiones y su aprobación.',
    puntos: [
      { icon: ListChecks, texto: 'Un documento nace en borrador, pasa a revisión y lo aprueba, rechaza o firma quien corresponde: la Dirección Financiera aprueba los presupuestos, la Dirección Académica las propuestas y los informes, y el Líder el resto.' },
      { icon: MousePointerClick, texto: 'Cada archivo nuevo es una versión: las anteriores se conservan. Aprobado, pendiente de firma o firmado, el documento se bloquea; reabrirlo, y rechazarlo, piden su motivo.' },
      { icon: History, texto: 'Cada dirección ve solo los tipos que aprueba, y el Gestor ve los documentos de lo que le toca, nunca los presupuestos. Todo cambio queda en el historial del aliado.' },
    ],
  },
  {
    codigo: 'R·07',
    titulo: 'Finanzas',
    url: '/red-campus/finanzas',
    icon: Wallet,
    etiqueta: 'Presupuesto y ejecución',
    resumen: 'El presupuesto de cada proyecto o convenio, sus aportes y lo que ya se recibió, invirtió y desembolsó. Solo lo ven el Líder y Dirección Financiera.',
    puntos: [
      { icon: ListChecks, texto: 'Dirección Financiera elabora y valida el presupuesto; una vez validado, cambiar una cifra pide su motivo.' },
      { icon: MousePointerClick, texto: 'Los movimientos (aportes recibidos, inversiones y desembolsos) dan el porcentaje ejecutado y el saldo.' },
      { icon: History, texto: 'Las cifras viven aparte del proyecto: el Gestor ve el proyecto, pero no la plata.' },
    ],
  },
  {
    codigo: 'R·08',
    titulo: 'Reasignación',
    url: '/red-campus/reasignacion',
    icon: Repeat,
    etiqueta: 'Cambio de responsable',
    resumen: 'Cuando alguien deja el área o cambia de cargo, pasa a otra persona todo lo que tenía en marcha: aliados, oportunidades, compromisos, proyectos y actividades (y con ellos, quién ve sus documentos).',
    puntos: [
      { icon: MousePointerClick, texto: 'Eliges de quién a quién, marcas lo que se mueve (por defecto, todo) y dejas un solo motivo.' },
      { icon: History, texto: 'Cada elemento queda con su propio evento en el historial: quién lo reasignó, cuándo y por qué.' },
      { icon: ListChecks, texto: 'Solo el Líder y el acceso total reasignan; lo que ya terminó no se mueve.' },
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
      'Documentos con versiones y aprobación llegan en las siguientes fases.',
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
