import {
  LayoutDashboard, Handshake, UserSearch, IdCard, UserCheck, BarChart3, ListChecks,
  MousePointerClick, Users, FileCheck2, Download,
  Rocket, MessageSquare,
} from 'lucide-react';
import { GuiaAreaPage } from '@/components/shared/guia/GuiaAreaPage';
import type { GuiaApartado, GuiaAreaConfig, GuiaEtapaRuta } from '@/components/shared/guia/guiaTypes';
import { ETAPAS_OPORTUNIDAD_TECH_LEAP } from '../data/oportunidadesData';

const APARTADOS_GUIA: GuiaApartado[] = [
  {
    codigo: 'TL·01',
    titulo: 'Dashboard',
    url: '/tech-leap',
    icon: LayoutDashboard,
    etiqueta: 'Centro de Mando',
    destacado: true,
    resumen: 'El pulso operacional del área: lo que pide atención hoy, métricas de colocación y tus tareas.',
    puntos: [
      { icon: Users, texto: 'Indicadores clave del periodo: tasa de colocación, vacantes activas y tiempo de respuesta.' },
      { icon: MousePointerClick, texto: 'Atención prioritaria: oportunidades sin movimiento, tareas vencidas del equipo, entrevistas próximas y vinculaciones que esperan documentos.' },
      { icon: ListChecks, texto: 'Gestión directa de tus tareas pendientes sin abandonar el Dashboard.' },
    ],
  },
  {
    codigo: 'TL·02',
    titulo: 'Oportunidades',
    url: '/tech-leap/oportunidades',
    icon: Handshake,
    etiqueta: 'Comercial',
    resumen: 'Pipeline comercial: cada empresa que busca perfiles tecnológicos, desde el prospecto hasta el cierre.',
    puntos: [
      { icon: MousePointerClick, texto: 'Tablero por etapas (o lista). Ganada, Perdida y Pausada se resumen arriba del tablero como salidas del proceso.' },
      { icon: ListChecks, texto: 'Cada cambio de etapa pide su motivo y algunas etapas piden requisitos; solo los Líderes pueden avanzar sin cumplirlos, y queda registrado.' },
      { icon: UserCheck, texto: 'El conmutador «Todas | Mías» deja solo las oportunidades que tienes a tu cargo; en Filtros puedes elegir a otro comercial.' },
      { icon: FileCheck2, texto: 'El valor estimado solo lo ven Comercial y Líderes.' },
    ],
  },
  {
    codigo: 'TL·03',
    titulo: 'Vacantes',
    url: '/tech-leap/vacantes',
    icon: UserSearch,
    etiqueta: 'Reclutamiento',
    resumen: 'Detalle operativo de cada rol técnico solicitado, nacido de una oportunidad comercial ganada.',
    puntos: [
      { icon: ListChecks, texto: 'Estados: Abierta → En búsqueda de perfiles → Perfiles presentados → En evaluación por la empresa → Cubierta; también Pausada y Cerrada.' },
      { icon: Handshake, texto: 'Seniority, stack requerido, modalidad y fecha esperada de inicio. El salario o presupuesto solo lo ven Comercial, Líderes, Financiera y Administrativa/Jurídica.' },
      { icon: UserSearch, texto: 'Al postular, la pestaña «Sugeridos» ordena los candidatos del banco por coincidencia con el perfil de la vacante.' },
    ],
  },
  {
    codigo: 'TL·04',
    titulo: 'Candidatos',
    url: '/tech-leap/candidatos',
    icon: IdCard,
    etiqueta: 'Pool de Talento',
    resumen: 'Banco de talento tecnológico, perfiles técnicos y trazabilidad de postulaciones a vacantes.',
    puntos: [
      { icon: ListChecks, texto: 'Historial de evaluaciones técnicas, entrevistas y feedback del cliente.' },
      { icon: MousePointerClick, texto: 'El candidato marcado como «Seleccionado» origina la vinculación final.' },
      { icon: UserCheck, texto: 'Un candidato se puede desactivar y reactivar cuando quieras: sale de las sugerencias y del banco activo, y los desactivados tienen su propia lista («Ver desactivados»).' },
      { icon: IdCard, texto: 'Documento, correo, teléfono y hoja de vida solo los ven Operativo y Líderes. Se pueden importar candidatos desde Excel.' },
    ],
  },
  {
    codigo: 'TL·05',
    titulo: 'Vinculaciones',
    url: '/tech-leap/vinculaciones',
    icon: UserCheck,
    etiqueta: 'Contratación',
    resumen: 'Formalización de la colocación: Empresa + Vacante + Candidato ganador con acuerdos económicos.',
    puntos: [
      { icon: FileCheck2, texto: 'Registro de valor acordado, periodicidad de facturación, fecha de inicio y modalidad.' },
      { icon: ListChecks, texto: 'Los documentos de formalización (cotización, contrato, acuerdo…) llevan versiones y los aprueba la función que corresponde a cada tipo.' },
      { icon: BarChart3, texto: 'Las vinculaciones de Staffing llevan su facturación y su recaudo en la pestaña «Facturación» de la ficha.' },
    ],
  },
  {
    codigo: 'TL·06',
    titulo: 'Tareas',
    url: '/tech-leap/tareas',
    icon: ListChecks,
    etiqueta: 'Operativa',
    resumen: 'Checklist y gestión de actividades del equipo en tablero Kanban o vista de lista.',
    puntos: [
      { icon: ListChecks, texto: 'Cuatro estados: Pendiente, En progreso, Pausada y Completada. Una tarea pausada no vence ni genera alertas hasta que la reanudes.' },
      { icon: MousePointerClick, texto: 'Cada tarea tiene responsable, prioridad y fecha de vencimiento; las vencidas avisan a su responsable y, si pasan los días, a los Líderes.' },
      { icon: Handshake, texto: 'Se pueden vincular a una oportunidad, vacante, candidato o vinculación para trazabilidad total.' },
    ],
  },
  {
    codigo: 'TL·07',
    titulo: 'Reportes',
    url: '/tech-leap/reportes',
    icon: BarChart3,
    etiqueta: 'Analítica Avanzada',
    resumen: 'Business Intelligence de talento: velocidad de cobertura, desempeño por canal y exportaciones.',
    puntos: [
      { icon: ListChecks, texto: 'Filtros dinámicos por rango de fechas, modalidad, responsable y ciudad.' },
      { icon: BarChart3, texto: 'Gráficas de pipeline, tasa de conversión y tiempos promedio de respuesta.' },
      { icon: Download, texto: 'Descarga de reportes ejecutivos listos para presentar a gerencia.' },
    ],
  },
  {
    codigo: 'TL·08',
    titulo: 'Orbit',
    url: '/orbit',
    icon: MessageSquare,
    etiqueta: 'Asistente',
    resumen: 'Orbit, el asistente general: en Tech Leap consulta y propone cambios, disponible en la web y por WhatsApp. Es un solo apartado para todas las áreas.',
    puntos: [
      { icon: MousePointerClick, texto: 'Responde con datos reales del área, por ejemplo qué empresas tienen más potencial este mes, y respeta tus permisos: no muestra valores que no puedes ver.' },
      { icon: ListChecks, texto: 'Propone cambios (mover una oportunidad, crear o completar una tarea…) y solo los ejecuta cuando tú los confirmas.' },
      { icon: Users, texto: 'Por WhatsApp responde a quien registró su propio celular en Orbit: cada persona registra y edita solo el suyo.' },
      { icon: MousePointerClick, texto: 'Puedes elegir cómo te llama, su tono (directo, amigable, profesional o argumentativo) y su nombre.' },
    ],
  },
];

const ETAPAS_METADATA_TL: Record<string, { descripcion: string }> = {
  Identificada: {
    descripcion: 'Identificación de la empresa cliente con necesidad de incorporar perfiles de desarrollo o TI.',
  },
  'Requerimiento levantado': {
    descripcion: 'Reunión con el Hiring Manager para documentar skills, responsabilidades y presupuesto de la vacante.',
  },
  'En gestión': {
    descripcion: 'Búsqueda activa y filtrado de candidatos en el banco de talento de Tech Leap.',
  },
  'Perfiles enviados': {
    descripcion: 'Presentación formal de hojas de vida y perfiles evaluados a la empresa contratante.',
  },
  'En entrevistas': {
    descripcion: 'Coordinación y ejecución de entrevistas técnicas y culturales con los tomadores de decisión.',
  },
  'En negociación': {
    descripcion: 'Definición de la oferta final económica, beneficios y fecha de ingreso del seleccionado.',
  },
  Ganada: {
    descripcion: 'Aceptación formal. Dispara la creación de vacantes cubiertas y el proceso de vinculación.',
  },
};

const RUTA_ETAPAS: GuiaEtapaRuta[] = ETAPAS_OPORTUNIDAD_TECH_LEAP
  .filter((e) => e !== 'Perdida' && e !== 'Pausada')
  .map((nombre) => ({
    nombre,
    descripcion: ETAPAS_METADATA_TL[nombre]?.descripcion,
  }));

const CONFIG: GuiaAreaConfig = {
  area: 'Tech Leap',
  icono: Rocket,
  titular: ['De la solicitud de una empresa', 'a la contratación.'],
  descripcion: (
    <>
      Tech Leap conecta empresas líderes con el mejor talento tecnológico del ecosistema:
      gestiona desde la primera solicitud empresarial hasta la formalización y contratación de cada candidato.
      Aquí tienes cada apartado del área, cómo avanza su ciclo de intermediación y qué puede hacer cada función.
    </>
  ),
  apartados: APARTADOS_GUIA,
  ruta: {
    titulo: 'Ciclo de intermediación',
    descripcion: 'Las etapas por las que pasa una oportunidad en el tablero de Oportunidades hasta convertirse en una vinculación.',
    etapas: RUTA_ETAPAS,
    salidas: [
      { nombre: 'Perdida' },
      { nombre: 'Pausada' },
    ],
    salidasLabel: 'Salidas desde cualquier etapa',
    url: '/tech-leap/oportunidades',
    nota: (
      <>
        El ciclo avanza de izquierda a derecha hasta <strong className="text-foreground">Ganada</strong>.
        En cualquier momento una oportunidad puede marcarse como <strong className="text-foreground">Perdida</strong> o quedar <strong className="text-foreground">Pausada</strong> si el cliente congela el proceso.
      </>
    ),
  },
  roles: {
    titulo: 'Quién puede qué',
    descripcion: 'Todo el área puede consultar. Escribir, ver valores y datos personales depende de la función de cada persona, que asigna el líder del área en Usuarios.',
    roles: [
      {
        nombre: 'Líderes',
        resumen: 'Gestionan toda el área.',
        puede: [
          'Crear y editar oportunidades, vacantes, candidatos, postulaciones y vinculaciones.',
          'Eliminar oportunidades, vacantes, candidatos y vinculaciones.',
          'Avanzar una etapa sin cumplir sus requisitos (queda en el historial).',
          'Ver valores comerciales, valores de vinculación y datos personales de candidatos.',
        ],
      },
      {
        nombre: 'Comercial',
        resumen: 'Lleva la relación con las empresas.',
        puede: [
          'Crear y editar oportunidades, vacantes y vinculaciones.',
          'Ver el valor estimado de las oportunidades y los valores de vinculación.',
          'Aprobar cotizaciones y propuestas comerciales.',
        ],
        noPuede: ['Ver datos personales de candidatos ni editarlos.', 'Eliminar registros.'],
      },
      {
        nombre: 'Operativo',
        resumen: 'Gestiona el banco de talento y las postulaciones.',
        puede: [
          'Crear y editar candidatos y postulaciones, y activarlos o desactivarlos.',
          'Ver documento, correo, teléfono, hoja de vida y soportes de los candidatos.',
        ],
        noPuede: ['Ver valores comerciales.', 'Editar oportunidades ni vacantes.'],
      },
      {
        nombre: 'Administrativa/Jurídica',
        resumen: 'Formaliza la contratación.',
        puede: [
          'Editar vinculaciones.',
          'Aprobar acuerdos comerciales, contratos, contratos de aprendizaje y formatos de vinculación.',
          'Ver valores de vinculación y el salario de las vacantes.',
        ],
        noPuede: ['Editar oportunidades ni candidatos.'],
      },
      {
        nombre: 'Financiera',
        resumen: 'Factura y concilia los cobros.',
        puede: [
          'Registrar la facturación y el recaudo de Tech Leap.',
          'Ver valores de vinculación y el salario de las vacantes.',
        ],
        noPuede: ['Ver datos personales de candidatos.', 'Editar oportunidades, vacantes ni vinculaciones.'],
      },
      {
        nombre: 'Sin función asignada',
        resumen: 'Persona del área a la que aún no le han dado una función.',
        puede: ['Consultar el área.'],
        noPuede: ['Crear ni editar nada, ni ver valores o datos personales.'],
      },
    ],
    nota: 'Dev, CEO y Coordinador de Operaciones tienen acceso total. Orbit aplica estos mismos permisos: solo propone lo que tu función te deja hacer.',
  },
  alcance: {
    titulo: 'Empresas y Clientes',
    puntos: [
      'Empresas es el directorio común del ecosistema: cada empresa con su sector y ciudad, y sus clientes (las personas de contacto de cada una).',
      'Las vacantes y oportunidades de Tech Leap se vinculan a su empresa en este directorio, así cada solicitud queda ligada a su cliente.',
      'En Empresas, quienes son de Tech Leap pueden asignar un comercial responsable a cada empresa: sus empresas salen primero en la lista y se puede filtrar por responsable.',
    ],
    ctaLabel: 'Ir a Empresas',
    url: '/empresas',
  },
  pie: 'Plataforma de talento Tech Leap',
};

export default function GuiaTechLeapPage() {
  return <GuiaAreaPage config={CONFIG} />;
}
