import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, GraduationCap, CalendarDays, Contact, MessageCircle, Handshake, Wrench,
  MousePointerClick, ListChecks, Users, Search, Award,
} from 'lucide-react';
import {
  GuiaFondoYAnimaciones, GuiaMasthead, GuiaRutaSection, PlacaApartado, PlacaRestringida, GuiaFooter,
  type GuiaApartado, type GuiaEtapaRuta,
} from '@/components/shared/guia/GuiaKit';
import { guiaDelay } from '@/components/shared/guia/guiaUtils';
import { ETAPAS_OPORTUNIDAD, type EtapaOportunidad } from '../data/crmOportunidadesData';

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
      { icon: ListChecks, texto: 'Estados reales: Pendiente, Pagada, Pago Parcial, Programada, Finalizada o Gratuito.' },
      { icon: GraduationCap, texto: 'Control de sesiones y horas impartidas frente a lo contratado en tiempo real.' },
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
      { icon: ListChecks, texto: 'Flujo ágil de 3 estados: Pendiente, Aprobada o Rechazada.' },
      { icon: MousePointerClick, texto: 'Puerta de entrada natural hacia el tablero de Oportunidades.' },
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
      { icon: MousePointerClick, texto: 'Tablero Kanban por etapas con checklist recomendado por fase.' },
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
];

const PUNTO_ETAPA_CLASE: Record<EtapaOportunidad, string> = {
  Identificación: 'bg-slate-400',
  'Primer Contacto': 'bg-blue-400',
  Reunión: 'bg-indigo-400',
  Propuesta: 'bg-amber-400',
  Negociación: 'bg-purple-400',
  Ganada: 'bg-emerald-400',
  Perdida: 'bg-rose-400',
};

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
    colorClase: PUNTO_ETAPA_CLASE[nombre],
    descripcion: ETAPAS_METADATA[nombre]?.descripcion,
  }));

export default function GuiaIaAcademyPage() {
  const navigate = useNavigate();
  const irAOportunidades = () => navigate('/ia-academy/oportunidades');

  return (
    <GuiaFondoYAnimaciones>
      <GuiaMasthead
        tituloPrefijo="Guía de Navegación "
        tituloResaltado="IA Academy"
        descripcion={
          <>
            IA Academy forma talento especializado en inteligencia artificial y soluciones cognitivas:
            gestiona desde la prospección comercial inicial hasta la entrega de certificaciones oficiales.
            Utiliza este directorio interactivo para dominar cada herramienta y su flujo operativo.
          </>
        }
      />

      <GuiaRutaSection
        label="Ruta 01 — Ciclo del Pipeline Comercial"
        etapas={RUTA_ETAPAS}
        onEtapaClick={irAOportunidades}
        areaNombre="IA Academy"
        notaFinal={
          <>
            El flujo comercial avanza de izquierda a derecha hasta <strong className="text-foreground">Ganada</strong>.
            En cualquier punto del proceso una oportunidad puede derivarse a <strong className="text-foreground">Perdida</strong> como salida natural.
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
            accentClass="hover:border-violet-500/50 hover:shadow-violet-500/10"
          />
        ))}

        <PlacaRestringida
          titulo="Empresas y Clientes"
          areaNombre="IA Academy"
          puntos={[
            'Consolidan información comercial, de facturación y cartera transversal de todo el ecosistema.',
            'Durante esta ronda de demostraciones, su acceso queda restringido para mantener el foco en la operativa propia de IA Academy.',
          ]}
          ctaLabel="Verificar Política de Acceso"
          onClick={() => navigate('/empresas')}
        />
      </section>

      <GuiaFooter texto="Guía Interactiva · IA Academy · Actualizada en tiempo real" />
    </GuiaFondoYAnimaciones>
  );
}
