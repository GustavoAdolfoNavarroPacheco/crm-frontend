import {
  LayoutDashboard, GraduationCap, CalendarDays, Contact, MessageCircle, Handshake, Wrench,
  MousePointerClick, ListChecks, Users, Search, Award,
  BrainCircuit, QrCode, Presentation, ShieldCheck,
} from 'lucide-react';
import { GuiaAreaPage } from '@/components/shared/guia/GuiaAreaPage';
import type { GuiaApartado, GuiaAreaConfig, GuiaEtapaRuta } from '@/components/shared/guia/guiaTypes';
import { ETAPAS_OPORTUNIDAD } from '../data/crmOportunidadesData';

const APARTADOS_GUIA: GuiaApartado[] = [
  {
    codigo: 'IA·01',
    titulo: 'Dashboard',
    url: '/ia-academy',
    icon: LayoutDashboard,
    etiqueta: 'Analítica',
    destacado: true,
    resumen: 'El pulso operativo y comercial del área: horas de trainers, foco y conversión del periodo.',
    puntos: [
      { icon: Users, texto: 'Horas de cada trainer frente a su meta, más balance de ingresos y conversión mensual.' },
      { icon: MousePointerClick, texto: 'Panel de atención inmediata con accesos rápidos directos a los módulos prioritarios.' },
    ],
  },
  {
    codigo: 'IA·02',
    titulo: 'Formaciones',
    url: '/ia-academy/formaciones',
    icon: GraduationCap,
    etiqueta: 'Académico',
    resumen: 'Catálogo integral de formaciones: planes (Booster/Odyssey), sesiones, modalidad y avance.',
    puntos: [
      { icon: ListChecks, texto: 'Estados: Pendiente, Pagada, Pago Parcial, Programada, Finalizada, Cancelada, Reprogramada o Gratuito.' },
      { icon: GraduationCap, texto: 'Control de sesiones y horas impartidas frente a lo contratado en tiempo real.' },
      { icon: QrCode, texto: 'Cada sesión tiene su código QR para registrar la asistencia, y la encuesta de satisfacción también se responde por QR, con su analítica.' },
    ],
  },
  {
    codigo: 'IA·03',
    titulo: 'Calendario',
    url: '/ia-academy/calendario',
    icon: CalendarDays,
    etiqueta: 'Agenda',
    resumen: 'Agenda sincronizada de sesiones por trainer y día con integración a Teams.',
    puntos: [
      { icon: ListChecks, texto: 'Bloques codificados por color por cada trainer para máxima legibilidad.' },
      { icon: CalendarDays, texto: 'Sincronización directa con Microsoft Graph y salas de Teams.' },
      { icon: ListChecks, texto: 'En «Integraciones» se conecta la cuenta de Microsoft del calendario.' },
    ],
  },
  {
    codigo: 'IA·04',
    titulo: 'Estudiantes',
    url: '/ia-academy/estudiantes',
    icon: Contact,
    etiqueta: 'Talento',
    resumen: 'Registro de alumnos, planes formativos, asistencia y emisión de certificados.',
    puntos: [
      { icon: ListChecks, texto: 'Estados: Sin iniciar, Inscrito, En formación, Formado o Retirado.' },
      { icon: Award, texto: 'Control estricto de scope: cada trainer solo gestiona sus grupos asignados.' },
      { icon: Award, texto: 'Los certificados se generan desde la formación, para sus estudiantes.' },
    ],
  },
  {
    codigo: 'IA·05',
    titulo: 'Solicitudes',
    url: '/ia-academy/solicitudes',
    icon: MessageCircle,
    etiqueta: 'Inbound',
    resumen: 'Recepción y filtrado de personas u organizaciones interesadas en programas de IA.',
    puntos: [
      { icon: ListChecks, texto: 'Flujo de 3 estados: Pendiente, Aprobado o Rechazado.' },
      { icon: MousePointerClick, texto: 'Puerta de entrada natural hacia el tablero de Oportunidades.' },
      { icon: Presentation, texto: 'Desde aquí también se actualiza la masterclass de la semana: tema, enlace y quién la dicta.' },
    ],
  },
  {
    codigo: 'IA·06',
    titulo: 'Oportunidades',
    url: '/ia-academy/oportunidades',
    icon: Handshake,
    etiqueta: 'Comercial',
    resumen: 'Pipeline comercial estructurado desde la prospección hasta el cierre de la formación.',
    puntos: [
      { icon: MousePointerClick, texto: 'Tablero Kanban por etapas con checklist recomendado por fase, además de vistas en lista y de contactos.' },
      { icon: GraduationCap, texto: 'Al pasar a Ganada, dispara la creación asistida de la formación.' },
    ],
  },
  {
    codigo: 'IA·07',
    titulo: 'Herramientas IA',
    url: '/ia-academy/herramientas-ia',
    icon: Wrench,
    etiqueta: 'Recursos',
    resumen: 'Directorio curado de herramientas externas de IA aplicables a los cursos y empresas.',
    puntos: [
      { icon: ListChecks, texto: 'Clasificadas por categoría, funciones clave y casos de uso.' },
      { icon: Search, texto: 'Motor de búsqueda rápido para consultar herramientas durante la clase.' },
    ],
  },
  {
    codigo: 'IA·08',
    titulo: 'Permisos',
    url: '/ia-academy/permisos',
    icon: ShieldCheck,
    etiqueta: 'Trainers',
    resumen: 'Revisión de las solicitudes de permiso que hacen los trainers.',
    puntos: [
      { icon: ListChecks, texto: 'Cada solicitud muestra quién la pide y su motivo.' },
      { icon: MousePointerClick, texto: 'Se aprueba o se rechaza desde la propia tarjeta de la solicitud.' },
    ],
  },
];

const ETAPAS_METADATA: Record<string, { descripcion: string }> = {
  Identificación: {
    descripcion: 'Detección de necesidades de formación corporativa o individual en IA y recopilación de antecedentes.',
  },
  'Primer Contacto': {
    descripcion: 'Interacción inicial con el sponsor o tomador de decisión para validar interés y alcance preliminar.',
  },
  Reunión: {
    descripcion: 'Sesión diagnóstica para dimensionar plan (Booster vs Odyssey), modalidad y perfil de estudiantes.',
  },
  Propuesta: {
    descripcion: 'Estructuración formal de la propuesta técnica y económica con fechas tentativas.',
  },
  Negociación: {
    descripcion: 'Resolución de dudas contractuales, ajustes de precio/modalidad y validación de cupos.',
  },
  Ganada: {
    descripcion: 'Cierre comercial formal. Habilita la creación directa de la Formación y registro de alumnos.',
  },
};

const RUTA_ETAPAS: GuiaEtapaRuta[] = ETAPAS_OPORTUNIDAD
  .filter((e) => e !== 'Perdida')
  .map((nombre) => ({
    nombre,
    descripcion: ETAPAS_METADATA[nombre]?.descripcion,
  }));

const CONFIG: GuiaAreaConfig = {
  area: 'IA Academy',
  icono: BrainCircuit,
  titular: ['De la primera conversación', 'al certificado.'],
  descripcion: (
    <>
      IA Academy forma talento especializado en inteligencia artificial y soluciones cognitivas:
      gestiona desde la prospección comercial inicial hasta la entrega de certificaciones oficiales.
      Aquí tienes cada apartado del área y cómo avanza su flujo comercial.
    </>
  ),
  apartados: APARTADOS_GUIA,
  ruta: {
    titulo: 'Ciclo comercial',
    descripcion: 'Las etapas por las que pasa una oportunidad en el tablero de Oportunidades hasta convertirse en una formación.',
    etapas: RUTA_ETAPAS,
    salidas: [{ nombre: 'Perdida' }],
    salidasLabel: 'Salida desde cualquier etapa',
    url: '/ia-academy/oportunidades',
    nota: (
      <>
        El flujo comercial avanza de izquierda a derecha hasta <strong className="text-foreground">Ganada</strong>.
        En cualquier punto del proceso una oportunidad puede derivarse a <strong className="text-foreground">Perdida</strong> como salida natural.
      </>
    ),
  },
  alcance: {
    titulo: 'Empresas y Clientes',
    puntos: [
      'Empresas es el directorio común del ecosistema: cada empresa con su sector y ciudad, y sus clientes (las personas de contacto de cada una).',
      'Las formaciones de IA Academy se vinculan a su empresa en este directorio, así la información comercial queda en un solo lugar.',
    ],
    ctaLabel: 'Ir a Empresas',
    url: '/empresas',
  },
  pie: 'Guía interactiva · IA Academy',
};

export default function GuiaIaAcademyPage() {
  return <GuiaAreaPage config={CONFIG} />;
}
