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
    resumen: 'Cómo va la red de un vistazo y qué requiere tu atención hoy.',
    puntos: [
      { icon: Network, texto: 'Cuatro cifras de la red: aliados activos, oportunidades formalizadas, avance de los proyectos y las interacciones del último mes frente al anterior.' },
      { icon: Handshake, texto: 'Cómo se reparten las oportunidades por fase y los aliados por tipo de organización.' },
      { icon: Clock, texto: 'Una lista de «Requiere atención» con tres pestañas: compromisos vencidos o por vencer, proyectos con vigencia o cronograma en riesgo, y seguimientos y aliados sin contacto reciente.' },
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
      { icon: Users, texto: 'La lista se filtra por estado y tipo de organización, y muestra qué tiene en marcha cada aliado, cuánto hace que no hay contacto y cuándo toca el próximo seguimiento.' },
      { icon: Users, texto: 'Varios contactos por aliado, con su cargo y quién decide.' },
      { icon: MousePointerClick, texto: 'Registro de reuniones, llamadas y correos, con la fecha del próximo seguimiento.' },
      { icon: History, texto: 'Línea de tiempo con cada cambio: el dato anterior, el nuevo, quién y cuándo.' },
      { icon: ListChecks, texto: 'Desde la ficha creas interacciones, compromisos, oportunidades, proyectos y documentos del aliado; lo demás va en el menú «⋯».' },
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
      { icon: MousePointerClick, texto: 'Tablero en 4 fases (Relación, Propuesta, Acuerdo y Ejecución) que agrupan las 12 etapas, con arrastre o selector de etapa.' },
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
      { icon: CalendarClock, texto: 'Cada compromiso tiene responsable y fecha límite; se agrupan en vencidos, pendientes y cerrados, y la etiqueta dice cuánto falta o cuánto lleva vencido.' },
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
  roles: {
    titulo: 'Quién puede qué',
    descripcion: 'Lo que ve y lo que puede hacer cada persona depende de su función, que asigna el líder del área en Usuarios.',
    roles: [
      {
        nombre: 'Líder',
        resumen: 'Gestiona toda el área.',
        puede: [
          'Ver y escribir aliados, contactos, oportunidades, interacciones, compromisos, proyectos y documentos.',
          'Reasignar responsables, cambiar el estado de proyectos y pausar, rechazar o cancelar oportunidades.',
          'Eliminar con motivo y avanzar una etapa sin cumplir sus requisitos (queda en el historial).',
          'Aprobar los documentos que no son de las direcciones y reabrir los bloqueados.',
          'Ver el presupuesto y los movimientos de cada proyecto.',
        ],
        noPuede: ['Escribir presupuestos ni movimientos: son de Dirección Financiera.'],
      },
      {
        nombre: 'Gestor de proyectos',
        resumen: 'Lleva el día a día de sus aliados y proyectos.',
        puede: [
          'Ver los aliados, oportunidades y proyectos donde es responsable o integra el equipo.',
          'Registrar interacciones, compromisos y actividades; actualizar el avance y los datos de sus proyectos.',
          'Redactar documentos de lo que le toca: subir versiones y pasarlos a revisión.',
        ],
        noPuede: ['Crear aliados u oportunidades, eliminar o reasignar.', 'Ver presupuestos de proyectos ni lo financiero.'],
      },
      {
        nombre: 'Dirección Financiera',
        resumen: 'Valida el dinero de las alianzas.',
        puede: [
          'Elaborar y validar presupuestos, y registrar los aportes, inversiones y desembolsos de cada proyecto.',
          'Redactar y aprobar los documentos de tipo presupuesto.',
          'Ver los proyectos y convenios.',
        ],
        noPuede: ['Ver aliados, oportunidades ni compromisos.'],
      },
      {
        nombre: 'Dirección Académica',
        resumen: 'Revisa lo académico.',
        puede: ['Ver y aprobar o rechazar las propuestas y los informes.'],
        noPuede: ['Escribir ni ver nada más: aún no tiene las demás pantallas.'],
      },
      {
        nombre: 'Junta Directiva',
        resumen: 'Mirada ejecutiva.',
        puede: ['Todavía no tiene acceso a las pantallas: entrará con los tableros ejecutivos.'],
      },
    ],
    nota: 'Dev, CEO y Coordinador de Operaciones tienen acceso total. Quien no tiene función asignada no ve nada hasta que el líder del área se la dé.',
  },
  alcance: {
    titulo: 'Lo que viene',
    puntos: [
      'Generar los documentos desde plantillas del área: hoy se suben ya redactados, con sus versiones.',
      'Avisar en el Dashboard de los documentos que esperan tu aprobación: hoy se ven en Documentos.',
      'Tableros ejecutivos para Dirección Académica y Junta Directiva, que todavía no leen las demás pantallas.',
    ],
    ctaLabel: 'Ir a Empresas',
    url: '/empresas',
  },
  pie: 'Red Campus · Alianzas estratégicas · Campuslands',
};

export default function GuiaRedCampusPage() {
  return <GuiaAreaPage config={CONFIG} />;
}
