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
    resumen: 'El pulso operacional del área: alertas de estancamiento, métricas de colocación y tareas activas.',
    puntos: [
      { icon: Users, texto: 'Indicadores clave de periodo: tasa de colocación, vacantes activas y tiempo de respuesta.' },
      { icon: MousePointerClick, texto: 'Atención prioritaria: alertas de oportunidades inactivas y tareas próximas a vencer.' },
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
      { icon: MousePointerClick, texto: 'Tablero Kanban visual por etapas con checklist recomendado para avanzar.' },
      { icon: ListChecks, texto: 'Estados "Perdida" y "Pausada" disponibles como salidas de contingencia.' },
      { icon: UserSearch, texto: 'Handoff fluido directo hacia el equipo de talent acquisition.' },
      { icon: UserCheck, texto: 'El interruptor «Vista comercial» deja solo las oportunidades que tienes a tu cargo; apágalo para ver todas.' },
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
      { icon: Handshake, texto: 'Especificación de seniority, stack requerido, modalidad y rango salarial.' },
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
      { icon: MousePointerClick, texto: 'El candidato marcado como "Seleccionado" origina la vinculación final.' },
      { icon: UserCheck, texto: 'Un candidato se puede desactivar y reactivar cuando quieras; los desactivados tienen su propia lista («Ver desactivados»).' },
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
      { icon: FileCheck2, texto: 'Registro de salario, fee acordado, fecha de inicio y modalidad de staffing/directo.' },
      { icon: ListChecks, texto: 'Genera el registro base para la facturación propia de Tech Leap.' },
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
      { icon: MousePointerClick, texto: 'Se vinculan a una vacante u oportunidad para trazabilidad total.' },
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
      { icon: MousePointerClick, texto: 'Propone cambios en el área y solo los ejecuta cuando tú los confirmas.' },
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
      Aquí tienes cada apartado del área y cómo avanza su ciclo de intermediación.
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
  alcance: {
    titulo: 'Empresas y Clientes',
    puntos: [
      'Empresas es el directorio común del ecosistema: cada empresa con su sector y ciudad, y sus clientes (las personas de contacto de cada una).',
      'Las vacantes y oportunidades de Tech Leap se vinculan a su empresa en este directorio, así cada solicitud queda ligada a su cliente.',
    ],
    ctaLabel: 'Ir a Empresas',
    url: '/empresas',
  },
  pie: 'Plataforma de talento Tech Leap',
};

export default function GuiaTechLeapPage() {
  return <GuiaAreaPage config={CONFIG} />;
}
