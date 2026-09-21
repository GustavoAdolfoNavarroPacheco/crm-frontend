import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, GraduationCap, CalendarDays, Contact, MessageCircle, Handshake, Wrench,
  MousePointerClick, ListChecks, Users, Search,
} from 'lucide-react';
import {
  GuiaFondoYAnimaciones, GuiaMasthead, GuiaRutaSection, PlacaApartado, PlacaRestringida, GuiaFooter,
  guiaDelay, type GuiaApartado, type GuiaEtapaRuta,
} from '@/components/shared/guia/GuiaKit';
import { ETAPAS_OPORTUNIDAD, type EtapaOportunidad } from '../data/crmOportunidadesData';

const APARTADOS_GUIA: GuiaApartado[] = [
  {
    codigo: 'IA·01',
    titulo: 'Dashboard',
    url: '/ia-academy',
    icon: LayoutDashboard,
    resumen: 'El pulso del área: horas de los trainers, foco comercial e ingresos del periodo.',
    puntos: [
      { icon: Users, texto: 'Horas de cada trainer frente a su meta, más un resumen de ingresos y conversión del periodo.' },
      { icon: MousePointerClick, texto: 'Panel de foco: qué necesita atención antes que el resto, y accesos rápidos para no cambiar de pantalla.' },
    ],
  },
  {
    codigo: 'IA·02',
    titulo: 'Formaciones',
    url: '/ia-academy/formaciones',
    icon: GraduationCap,
    resumen: 'El catálogo de formaciones vendidas: su estado, plan, sesiones y ocupación.',
    puntos: [
      { icon: ListChecks, texto: 'Estados reales: Pendiente, Pagada, Pago Parcial, Programada, Finalizada, Cancelada, Reprogramada o Gratuito.' },
      { icon: GraduationCap, texto: 'Plan Booster u Odyssey, modalidad Presencial/Virtual/Híbrida, y horas/sesiones realizadas frente a las totales.' },
      { icon: Handshake, texto: 'Una Oportunidad ganada en el CRM se puede convertir directo en una Formación (ver la ruta abajo).' },
    ],
  },
  {
    codigo: 'IA·03',
    titulo: 'Calendario',
    url: '/ia-academy/calendario',
    icon: CalendarDays,
    resumen: 'La agenda real de sesiones, por trainer y por día.',
    puntos: [
      { icon: ListChecks, texto: 'Vista de bloques por trainer, cada uno con su propio color para distinguirlos de un vistazo.' },
      { icon: CalendarDays, texto: 'Conecta directo con las Formaciones ya programadas — no es una agenda aparte que haya que duplicar.' },
    ],
  },
  {
    codigo: 'IA·04',
    titulo: 'Estudiantes',
    url: '/ia-academy/estudiantes',
    icon: Contact,
    resumen: 'Quién está en cada Formación y en qué punto de su proceso.',
    puntos: [
      { icon: ListChecks, texto: 'Estados: Sin iniciar, Inscrito, En formación, Formado o Retirado — plan Odyssey o Booster.' },
      { icon: GraduationCap, texto: 'Genera certificados y respeta el alcance de cada trainer: solo ve a sus propios estudiantes.' },
    ],
  },
  {
    codigo: 'IA·05',
    titulo: 'Solicitudes',
    url: '/ia-academy/solicitudes',
    icon: MessageCircle,
    resumen: 'Contactos interesados en una formación, antes de convertirse en Oportunidad.',
    puntos: [
      { icon: ListChecks, texto: 'Tres estados: Pendiente, Aprobado o Rechazado.' },
      { icon: MousePointerClick, texto: 'Aprobar una solicitud es el punto de entrada al pipeline comercial de Oportunidades.' },
    ],
  },
  {
    codigo: 'IA·06',
    titulo: 'Oportunidades',
    url: '/ia-academy/oportunidades',
    icon: Handshake,
    resumen: 'El pipeline comercial: cada negocio en curso, desde la identificación hasta la venta.',
    puntos: [
      { icon: MousePointerClick, texto: 'Tablero por etapa, desde Identificación hasta Ganada — Perdida siempre disponible como salida.' },
      { icon: GraduationCap, texto: 'Al ganar, se puede convertir directo en una Formación, sin volver a capturar los datos del cliente.' },
    ],
  },
  {
    codigo: 'IA·07',
    titulo: 'Herramientas IA',
    url: '/ia-academy/herramientas-ia',
    icon: Wrench,
    resumen: 'Catálogo curado de herramientas de inteligencia artificial externas.',
    puntos: [
      { icon: ListChecks, texto: 'Organizadas por categoría, con el objetivo y las funciones clave de cada una.' },
      { icon: Search, texto: 'Buscador por nombre, proveedor o función — no hace falta conocer la categoría de antemano.' },
    ],
  },
];

// Mismo mapeo de color por etapa que ETAPA_COLOR (crmOportunidadesData.ts) — clases sólidas de
// Tailwind en vez de las variantes translúcidas de allá, para el punto de la ruta.
const PUNTO_ETAPA_CLASE: Record<EtapaOportunidad, string> = {
  Identificación: 'bg-slate-400',
  'Primer Contacto': 'bg-blue-400',
  Reunión: 'bg-indigo-400',
  Propuesta: 'bg-amber-400',
  Negociación: 'bg-purple-400',
  Ganada: 'bg-emerald-400',
  Perdida: 'bg-rose-400',
};

const RUTA_ETAPAS: GuiaEtapaRuta[] = ETAPAS_OPORTUNIDAD
  .filter((e) => e !== 'Perdida')
  .map((nombre) => ({ nombre, colorClase: PUNTO_ETAPA_CLASE[nombre] }));

/** Guía interna de IA Academy — mismo formato de directorio que Hubux/Tech Leap (ver GuiaKit.tsx),
 * con el contenido propio del área: el pipeline de Oportunidades del CRM propio no tiene una
 * reversión permitida, así que su ruta es una línea recta hasta "Ganada" — Perdida queda como
 * salida, igual que en Tech Leap. */
export default function GuiaIaAcademyPage() {
  const navigate = useNavigate();
  const irAOportunidades = () => navigate('/ia-academy/oportunidades');

  return (
    <GuiaFondoYAnimaciones>
      <GuiaMasthead
        eyebrow="Área · IA Academy — Guía interna"
        tituloPrefijo="Bienvenida a "
        tituloResaltado="IA Academy"
        descripcion={
          <>
            IA Academy forma talento en inteligencia artificial: gestiona desde el primer contacto comercial
            hasta el estudiante certificado. Este directorio reúne los 7 apartados del área: qué hace cada
            uno, cómo se usa y cómo se conecta con el siguiente paso del proceso.
          </>
        }
      />

      <GuiaRutaSection
        label="Ruta 01 — Ciclo de una oportunidad"
        etapas={RUTA_ETAPAS}
        onEtapaClick={irAOportunidades}
        notaFinal={
          <>
            La ruta solo avanza de izquierda a derecha. Desde cualquier parada activa también se puede salir
            directo a <span className="font-semibold text-foreground">Perdida</span> — es una salida de la
            ruta, no una parada más.
          </>
        }
      />

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {APARTADOS_GUIA.map((apartado, i) => (
          <PlacaApartado key={apartado.codigo} apartado={apartado} delay={guiaDelay(i)} onClick={() => navigate(apartado.url)} />
        ))}
        <PlacaRestringida
          titulo="Empresas y Clientes"
          areaNombre="IA Academy"
          puntos={[
            'Guardan información confidencial de otras áreas del ecosistema, no propia de IA Academy.',
            'Como esto es una demo (no el uso diario real), quedan bloqueados a la vista mientras dure esta ronda — el resto de IA Academy funciona con total normalidad.',
          ]}
          ctaLabel="Comprobarlo"
          onClick={() => navigate('/empresas')}
        />
      </section>

      <GuiaFooter texto="guía interna · ia academy · se actualiza junto con el área" />
    </GuiaFondoYAnimaciones>
  );
}
