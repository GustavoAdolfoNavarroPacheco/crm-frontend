import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Handshake, UserSearch, IdCard, UserCheck, BarChart3, ListChecks,
  MousePointerClick, Users, FileCheck2, Download,
} from 'lucide-react';
import {
  GuiaFondoYAnimaciones, GuiaMasthead, GuiaRutaSection, PlacaApartado, PlacaRestringida, GuiaFooter,
  type GuiaApartado, type GuiaEtapaRuta,
} from '@/components/shared/guia/GuiaKit';
import { guiaDelay } from '@/components/shared/guia/guiaUtils';
import { ETAPAS_OPORTUNIDAD_TECH_LEAP, type EtapaOportunidadTechLeap } from '../data/oportunidadesData';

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
      { icon: ListChecks, texto: 'Flujo: Abierta → Búsqueda → Perfiles presentados → Evaluación → Cubierta.' },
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
      { icon: ListChecks, texto: 'Tres estados claros: Pendiente, En Progreso y Completada.' },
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
];

const PUNTO_ETAPA_CLASE: Record<EtapaOportunidadTechLeap, string> = {
  Identificada: 'bg-slate-400',
  'Requerimiento levantado': 'bg-blue-400',
  'En gestión': 'bg-cyan-400',
  'Perfiles enviados': 'bg-indigo-400',
  'En entrevistas': 'bg-purple-400',
  'En negociación': 'bg-amber-400',
  Ganada: 'bg-emerald-400',
  Perdida: 'bg-rose-400',
  Pausada: 'bg-zinc-400',
};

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
    colorClase: PUNTO_ETAPA_CLASE[nombre],
    descripcion: ETAPAS_METADATA_TL[nombre]?.descripcion,
  }));

export default function GuiaTechLeapPage() {
  const navigate = useNavigate();
  const irAOportunidades = () => navigate('/tech-leap/oportunidades');

  return (
    <GuiaFondoYAnimaciones>
      <GuiaMasthead
        tituloPrefijo="Guía de Navegación "
        tituloResaltado="Tech Leap"
        descripcion={
          <>
            Tech Leap conecta empresas líderes con el mejor talento tecnológico del ecosistema:
            gestiona desde la primera solicitud empresarial hasta la formalización y contratación de cada candidato.
            Explora a continuación cada una de las capacidades del área.
          </>
        }
      />

      <GuiaRutaSection
        label="Ruta 01 — Ciclo Integral de Intermediación"
        etapas={RUTA_ETAPAS}
        onEtapaClick={irAOportunidades}
        areaNombre="Tech Leap"
        notaFinal={
          <>
            El ciclo avanza de izquierda a derecha hasta <strong className="text-foreground">Ganada</strong>.
            En cualquier momento una oportunidad puede marcarse como <strong className="text-foreground">Perdida</strong> o quedar <strong className="text-foreground">Pausada</strong> si el cliente congela el proceso.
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
            accentClass="hover:border-emerald-500/50 hover:shadow-emerald-500/10"
          />
        ))}

        <PlacaRestringida
          titulo="Empresas y Clientes"
          areaNombre="Tech Leap"
          puntos={[
            'Contienen información corporativa general compartida por otras divisiones del grupo.',
            'Están aislados durante las sesiones de demostración para proteger la confidencialidad de clientes externos.',
          ]}
          ctaLabel="Verificar Política de Acceso"
          onClick={() => navigate('/empresas')}
        />
      </section>

      <GuiaFooter texto="Plataforma de Talento Tech Leap · Diseñada para alta velocidad" />
    </GuiaFondoYAnimaciones>
  );
}
