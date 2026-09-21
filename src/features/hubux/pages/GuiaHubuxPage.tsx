import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Handshake, CalendarDays, Receipt, BarChart3,
  MousePointerClick, DoorOpen, FileCheck2, Download, ListChecks,
} from 'lucide-react';
import {
  GuiaFondoYAnimaciones, GuiaMasthead, GuiaRutaSection, PlacaApartado, PlacaRestringida, GuiaFooter,
  guiaDelay, type GuiaApartado, type GuiaEtapaRuta,
} from '@/components/shared/guia/GuiaKit';
import { ETAPAS_OPORTUNIDAD_HUBUX, type EtapaOportunidadHubux } from '../data/oportunidadesHubuxData';

const APARTADOS_GUIA: GuiaApartado[] = [
  {
    codigo: 'H·01',
    titulo: 'Dashboard',
    url: '/hubux/dashboard',
    icon: LayoutDashboard,
    resumen: 'La primera pantalla al entrar: responde "¿qué necesito atender HOY?", no un histórico.',
    puntos: [
      { icon: ListChecks, texto: 'Tarjetas rápidas: ocupación de hoy, oportunidades activas, valor por facturar y oportunidades sin movimiento.' },
      { icon: MousePointerClick, texto: '"Requiere tu atención": agendamientos de hoy sin confirmar, oportunidades listas para facturar y oportunidades quietas hace 5+ días — cada una lleva directo al apartado correspondiente.' },
      { icon: ListChecks, texto: '"Actividad reciente" muestra las últimas notas y creaciones registradas en Oportunidades.' },
    ],
  },
  {
    codigo: 'H·02',
    titulo: 'Oportunidades',
    url: '/hubux/oportunidades',
    icon: Handshake,
    resumen: 'El pipeline comercial: cada negocio en curso, desde el primer contacto hasta la factura.',
    puntos: [
      { icon: MousePointerClick, texto: 'Tablero Kanban: una columna por etapa, una tarjeta por oportunidad. Se mueve arrastrando o con el botón "Mover a otra etapa".' },
      { icon: ListChecks, texto: 'El pipeline SOLO avanza — única excepción: "Facturado ⇄ Cerrado", para corregir una factura marcada por error (ver la ruta abajo).' },
      { icon: MousePointerClick, texto: 'Click en una tarjeta abre su ficha completa: datos del cliente, cambio de etapa y una Bitácora con el historial de notas.' },
    ],
  },
  {
    codigo: 'H·03',
    titulo: 'Agendamiento',
    url: '/hubux/agendamiento',
    icon: CalendarDays,
    resumen: 'La grilla de horarios: qué espacio está ocupado, por quién y cuándo, día a día.',
    puntos: [
      { icon: ListChecks, texto: 'Grilla de franjas de una hora (7:00 a. m. a 9:00 p. m.) por cada espacio activo — se navega día por día.' },
      { icon: MousePointerClick, texto: 'Cada franja se agenda en Reservado, Confirmado o Bloqueado (uso interno, no ocupa como cliente).' },
      { icon: DoorOpen, texto: '"Gestionar Espacios" abre el catálogo completo: crear, editar, activar/desactivar o eliminar salones, salas, auditorios y mesas.' },
    ],
  },
  {
    codigo: 'H·04',
    titulo: 'Facturación',
    url: '/hubux/facturacion',
    icon: Receipt,
    resumen: 'Una vista filtrada de Oportunidades: solo lo que ya está "Cerrado" o "Facturado".',
    puntos: [
      { icon: ListChecks, texto: 'Tabla de solo lectura con Cliente, Espacio, Fecha del evento, Valor y Estado — reutiliza las mismas Oportunidades.' },
      { icon: FileCheck2, texto: '"Gestionar Facturación" abre el panel de una sola acción: marcar como Facturado o revertir a Cerrado si hubo un error.' },
      { icon: Download, texto: '"Exportar a Excel" descarga esa misma lista ya formateada en tabla, lista para compartir.' },
    ],
  },
  {
    codigo: 'H·05',
    titulo: 'Reportes',
    url: '/hubux/reportes',
    icon: BarChart3,
    resumen: 'El análisis del periodo que elijas: indicadores, gráficas y rankings, no solo el "hoy" del Dashboard.',
    puntos: [
      { icon: ListChecks, texto: 'Filtros por fecha, etapa y cliente, más 6 indicadores clave: Pipeline Activo, Por Facturar, Facturado, Tasa de Cierre, Ticket Promedio y Ocupación.' },
      { icon: BarChart3, texto: 'Gráficas de Oportunidades por etapa, Ocupación, Espacios más solicitados y ranking de Top Clientes por valor.' },
      { icon: Download, texto: '"Exportar Excel" descarga un libro con hoja "Resumen" y hoja de detalle, ambas ya formateadas en tabla.' },
    ],
  },
];

// Mismo mapeo de color por etapa que ETAPA_HUBUX_COLOR (oportunidadesHubuxData.ts) — clases
// sólidas de Tailwind en vez de las variantes translúcidas de allá, para el punto de la ruta.
const PUNTO_ETAPA_CLASE: Record<EtapaOportunidadHubux, string> = {
  Prospecto: 'bg-slate-400',
  Cotizado: 'bg-amber-400',
  Disponibilidad: 'bg-cyan-400',
  Reservado: 'bg-sky-400',
  Cerrado: 'bg-emerald-400',
  Facturado: 'bg-violet-400',
  Perdido: 'bg-rose-400',
  Cancelado: 'bg-zinc-400',
};

const RUTA_ETAPAS: GuiaEtapaRuta[] = ETAPAS_OPORTUNIDAD_HUBUX
  .filter((e) => e !== 'Perdido' && e !== 'Cancelado')
  .map((nombre) => ({ nombre, colorClase: PUNTO_ETAPA_CLASE[nombre] }));

/** Guía interna de Hubux, planteada como el directorio de un edificio: Hubux administra espacios
 * físicos, así que su propia guía toma prestado el lenguaje de una cartelera de directorio —
 * código de sala por apartado, esquinas de plano arquitectónico, y el pipeline de Oportunidades
 * como una línea de ruta con una única "vuelta" señalizada (Facturado ⇄ Cerrado). Vive arriba de
 * Dashboard en la barra lateral y es el aterrizaje por defecto del rol hubux (DefaultRedirect).
 * Las piezas visuales (masthead, ruta, placas) son compartidas con Tech Leap/IA Academy — ver
 * GuiaKit.tsx; solo el contenido (apartados, etapas, colores) es propio de esta página. */
export default function GuiaHubuxPage() {
  const navigate = useNavigate();
  const irAOportunidades = () => navigate('/hubux/oportunidades');

  return (
    <GuiaFondoYAnimaciones>
      <GuiaMasthead
        eyebrow="Área · Hubux — Guía interna"
        tituloPrefijo="Bienvenida a "
        tituloResaltado="Hubux"
        descripcion={
          <>
            Hubux administra los espacios físicos del ecosistema — salones, auditorios, salas y mesas. Este
            directorio reúne los 5 apartados del área: qué hace cada uno, cómo se usa y cómo se conecta con
            el siguiente paso del negocio.
          </>
        }
      />

      <GuiaRutaSection
        label="Ruta 01 — Ciclo de una oportunidad"
        etapas={RUTA_ETAPAS}
        indiceExcepcion={RUTA_ETAPAS.length - 2}
        labelExcepcion="corrige la factura"
        onEtapaClick={irAOportunidades}
        notaFinal={
          <>
            La ruta solo avanza de izquierda a derecha. Desde cualquier parada activa también se puede salir
            directo a <span className="font-semibold text-foreground">Perdido</span> o{' '}
            <span className="font-semibold text-foreground">Cancelado</span> — son salidas de la ruta, no una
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
          areaNombre="Hubux"
          puntos={[
            'Guardan información confidencial de otras áreas del ecosistema, no propia de Hubux.',
            'Como esto es una demo (no el uso diario real), quedan bloqueados a la vista mientras dure esta ronda — el resto de Hubux funciona con total normalidad.',
          ]}
          ctaLabel="Comprobarlo"
          onClick={() => navigate('/empresas')}
        />
      </section>

      <GuiaFooter texto="guía interna · hubux · se actualiza junto con el área" />
    </GuiaFondoYAnimaciones>
  );
}
