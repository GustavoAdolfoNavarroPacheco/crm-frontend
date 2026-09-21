import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Handshake, UserSearch, IdCard, UserCheck, BarChart3, ListChecks,
  MousePointerClick, Users, FileCheck2, Download,
} from 'lucide-react';
import {
  GuiaFondoYAnimaciones, GuiaMasthead, GuiaRutaSection, PlacaApartado, PlacaRestringida, GuiaFooter,
  guiaDelay, type GuiaApartado, type GuiaEtapaRuta,
} from '@/components/shared/guia/GuiaKit';
import { ETAPAS_OPORTUNIDAD_TECH_LEAP, type EtapaOportunidadTechLeap } from '../data/oportunidadesData';

const APARTADOS_GUIA: GuiaApartado[] = [
  {
    codigo: 'TL·01',
    titulo: 'Dashboard',
    url: '/tech-leap',
    icon: LayoutDashboard,
    resumen: 'La primera pantalla al entrar: acciones rápidas y qué necesita atención antes que el resto.',
    puntos: [
      { icon: Users, texto: 'Horas de cada trainer frente a su meta del periodo, junto al resumen de ingresos y conversión.' },
      { icon: MousePointerClick, texto: '"Requiere tu atención": tareas vencidas o por vencer, y Oportunidades/Vacantes sin movimiento hace 7+ días.' },
      { icon: ListChecks, texto: 'Tus tareas pendientes, marcables como completadas sin salir del Dashboard.' },
    ],
  },
  {
    codigo: 'TL·02',
    titulo: 'Oportunidades',
    url: '/tech-leap/oportunidades',
    icon: Handshake,
    resumen: 'El pipeline comercial: cada empresa que necesita talento, desde el primer contacto hasta ganarla.',
    puntos: [
      { icon: MousePointerClick, texto: 'Tablero por etapa, con un checklist propio sugerido en cada una (ver la ruta abajo).' },
      { icon: ListChecks, texto: '"Perdida" y "Pausada" están siempre disponibles desde cualquier etapa activa — son salidas del pipeline, no un paso más.' },
      { icon: UserSearch, texto: 'Al pasar a "Ganada" se registran las Vacantes formales que arrancan el proceso de selección.' },
    ],
  },
  {
    codigo: 'TL·03',
    titulo: 'Vacantes',
    url: '/tech-leap/vacantes',
    icon: UserSearch,
    resumen: 'El detalle operativo de cada perfil a cubrir, nacido de una Oportunidad ya ganada.',
    puntos: [
      { icon: ListChecks, texto: 'Estados: Abierta → En búsqueda de perfiles → Perfiles presentados → En evaluación por la empresa → Cubierta (o Pausada/Cerrada).' },
      { icon: Handshake, texto: 'Una sola Oportunidad puede generar varias Vacantes — p. ej. una empresa que pide 3 perfiles distintos en el mismo proceso.' },
    ],
  },
  {
    codigo: 'TL·04',
    titulo: 'Candidatos',
    url: '/tech-leap/candidatos',
    icon: IdCard,
    resumen: 'El banco de talento y su avance por cada Postulación a una Vacante puntual.',
    puntos: [
      { icon: ListChecks, texto: 'Un mismo Candidato puede postularse a varias Vacantes, cada una con su propio estado de proceso.' },
      { icon: MousePointerClick, texto: 'Un candidato "Seleccionado" en una Postulación es el que da origen a la Vinculación.' },
    ],
  },
  {
    codigo: 'TL·05',
    titulo: 'Vinculaciones',
    url: '/tech-leap/vinculaciones',
    icon: UserCheck,
    resumen: 'La formalización final: Empresa + Vacante + Candidato ganador, con sus condiciones negociadas.',
    puntos: [
      { icon: FileCheck2, texto: 'Captura valor acordado, fecha y (en Staffing) periodicidad de facturación negociadas durante el proceso.' },
      { icon: ListChecks, texto: 'Al pasar a "Vinculado" esas condiciones quedan fijas como snapshot para la factura propia de Tech Leap.' },
    ],
  },
  {
    codigo: 'TL·06',
    titulo: 'Tareas',
    url: '/tech-leap/tareas',
    icon: ListChecks,
    resumen: 'El checklist operativo del equipo, en tablero Kanban o en lista.',
    puntos: [
      { icon: ListChecks, texto: 'Tres estados: Pendiente, En progreso, Completada — misma información en Tablero o en Lista.' },
      { icon: MousePointerClick, texto: 'Se crean sueltas o ligadas a una Oportunidad/Vacante puntual, según lo que estés gestionando.' },
    ],
  },
  {
    codigo: 'TL·07',
    titulo: 'Reportes',
    url: '/tech-leap/reportes',
    icon: BarChart3,
    resumen: 'El análisis del periodo que elijas: pipeline, vinculaciones y desempeño por responsable/canal.',
    puntos: [
      { icon: ListChecks, texto: 'Filtros por fecha, modalidad, responsable y ciudad, más 8 indicadores clave del periodo.' },
      { icon: BarChart3, texto: 'Pipeline de Oportunidades, Vinculaciones por modalidad y tiempos de cobertura/respuesta.' },
      { icon: Download, texto: 'Dock inferior con Resultados por Responsable, Desempeño por Canal y Pendientes por Función, más descargas en Excel y PDF.' },
    ],
  },
];

// Mismo mapeo de color por etapa que ETAPA_TECH_LEAP_COLOR (oportunidadesData.ts) — clases
// sólidas de Tailwind en vez de las variantes translúcidas de allá, para el punto de la ruta.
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

const RUTA_ETAPAS: GuiaEtapaRuta[] = ETAPAS_OPORTUNIDAD_TECH_LEAP
  .filter((e) => e !== 'Perdida' && e !== 'Pausada')
  .map((nombre) => ({ nombre, colorClase: PUNTO_ETAPA_CLASE[nombre] }));

/** Guía interna de Tech Leap — mismo formato de directorio que Hubux (ver GuiaKit.tsx), con el
 * contenido propio del área: el pipeline de Oportunidades no tiene una reversión permitida como
 * Hubux (Facturado ⇄ Cerrado), así que su ruta no lleva arco de excepción, solo línea recta hasta
 * "Ganada" — Perdida/Pausada quedan como salidas, igual que Perdido/Cancelado en Hubux. */
export default function GuiaTechLeapPage() {
  const navigate = useNavigate();
  const irAOportunidades = () => navigate('/tech-leap/oportunidades');

  return (
    <GuiaFondoYAnimaciones>
      <GuiaMasthead
        eyebrow="Área · Tech Leap — Guía interna"
        tituloPrefijo="Bienvenida a "
        tituloResaltado="Tech Leap"
        descripcion={
          <>
            Tech Leap conecta talento con las empresas del ecosistema: gestiona desde la primera oportunidad
            comercial hasta la vinculación real de cada candidato. Este directorio reúne los 7 apartados del
            área: qué hace cada uno, cómo se usa y cómo se conecta con el siguiente paso del proceso.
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
            directo a <span className="font-semibold text-foreground">Perdida</span> o quedar{' '}
            <span className="font-semibold text-foreground">Pausada</span> — son salidas de la ruta, no una
            parada más.
          </>
        }
      />

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {APARTADOS_GUIA.map((apartado, i) => (
          <PlacaApartado key={apartado.codigo} apartado={apartado} delay={guiaDelay(i)} onClick={() => navigate(apartado.url)} />
        ))}
        <PlacaRestringida
          titulo="Empresas y Clientes"
          areaNombre="Tech Leap"
          puntos={[
            'Guardan información confidencial de otras áreas del ecosistema, no propia de Tech Leap.',
            'Como esto es una demo (no el uso diario real), quedan bloqueados a la vista mientras dure esta ronda — el resto de Tech Leap funciona con total normalidad.',
          ]}
          ctaLabel="Comprobarlo"
          onClick={() => navigate('/empresas')}
        />
      </section>

      <GuiaFooter texto="guía interna · tech leap · se actualiza junto con el área" />
    </GuiaFondoYAnimaciones>
  );
}
