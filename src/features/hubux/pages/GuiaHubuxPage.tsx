import { Fragment } from 'react';
import {
  LayoutDashboard, Handshake, CalendarDays, Receipt, BarChart3, ChevronRight, Lightbulb,
  MousePointerClick, DoorOpen, FileCheck2, Download, ListChecks,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ETAPAS_OPORTUNIDAD_HUBUX, ETAPA_HUBUX_COLOR } from '../data/oportunidadesHubuxData';

interface PuntoApartado {
  icon: typeof MousePointerClick;
  texto: string;
}

interface ApartadoGuia {
  key: string;
  titulo: string;
  icon: typeof LayoutDashboard;
  resumen: string;
  puntos: PuntoApartado[];
}

const APARTADOS_GUIA: ApartadoGuia[] = [
  {
    key: 'dashboard',
    titulo: 'Dashboard',
    icon: LayoutDashboard,
    resumen: 'La primera pantalla al entrar: responde "¿qué necesito atender HOY?", no un histórico.',
    puntos: [
      { icon: ListChecks, texto: 'Tarjetas rápidas: ocupación de hoy, oportunidades activas, valor por facturar y oportunidades sin movimiento.' },
      { icon: MousePointerClick, texto: '"Requiere tu atención": agendamientos de hoy sin confirmar, oportunidades en "Cerrado" listas para facturar, y oportunidades quietas hace 5+ días — cada una lleva directo al apartado correspondiente.' },
      { icon: ListChecks, texto: '"Actividad reciente" muestra las últimas notas y creaciones registradas en Oportunidades.' },
      { icon: MousePointerClick, texto: 'Accesos rápidos para crear una Oportunidad o un Agendamiento sin cambiar de pantalla.' },
    ],
  },
  {
    key: 'oportunidades',
    titulo: 'Oportunidades',
    icon: Handshake,
    resumen: 'El pipeline comercial: cada negocio en curso, desde el primer contacto hasta la factura.',
    puntos: [
      { icon: MousePointerClick, texto: 'Tablero tipo Kanban: una columna por etapa, una tarjeta por oportunidad. Se mueve arrastrando la tarjeta o con el botón "Mover a otra etapa".' },
      { icon: ListChecks, texto: 'El pipeline SOLO avanza — no se puede arrastrar una oportunidad hacia atrás. La única excepción es "Facturado ⇄ Cerrado", para corregir una factura marcada por error.' },
      { icon: MousePointerClick, texto: 'Click en una tarjeta abre su ficha completa: datos del cliente, cambio de etapa y una Bitácora con el historial de notas.' },
      { icon: ListChecks, texto: '"Perdido" y "Cancelado" están siempre disponibles desde cualquier etapa activa — son salidas del pipeline, no un paso más.' },
    ],
  },
  {
    key: 'agendamiento',
    titulo: 'Agendamiento',
    icon: CalendarDays,
    resumen: 'La grilla de horarios: qué espacio está ocupado, por quién y cuándo, día a día.',
    puntos: [
      { icon: ListChecks, texto: 'Grilla de franjas de una hora (7:00 a. m. a 9:00 p. m.) por cada espacio activo — se navega día por día con el selector de fecha.' },
      { icon: MousePointerClick, texto: 'Cada franja se agenda en Reservado, Confirmado o Bloqueado (uso interno, no ocupa como cliente).' },
      { icon: DoorOpen, texto: '"Gestionar Espacios" abre el catálogo completo: crear, editar, activar/desactivar o eliminar salones, salas, auditorios y mesas.' },
      { icon: ListChecks, texto: 'Desactivar un espacio lo saca de la grilla sin borrar su historial de reservas ya hechas.' },
    ],
  },
  {
    key: 'facturacion',
    titulo: 'Facturación',
    icon: Receipt,
    resumen: 'Una vista filtrada de Oportunidades: solo lo que ya está "Cerrado" o "Facturado".',
    puntos: [
      { icon: ListChecks, texto: 'Tabla de solo lectura con Cliente, Espacio, Fecha del evento, Valor y Estado — no crea datos propios, reutiliza las mismas Oportunidades.' },
      { icon: FileCheck2, texto: '"Gestionar Facturación" abre el panel de una sola acción: marcar como Facturado o revertir a Cerrado si hubo un error.' },
      { icon: Download, texto: '"Exportar a Excel" descarga esa misma lista ya formateada en tabla, lista para compartir.' },
    ],
  },
  {
    key: 'reportes',
    titulo: 'Reportes',
    icon: BarChart3,
    resumen: 'El análisis del periodo que elijas: indicadores, gráficas y rankings, no solo el "hoy" del Dashboard.',
    puntos: [
      { icon: ListChecks, texto: 'Filtros por fecha, etapa y cliente — todos los indicadores y gráficas de abajo se recalculan según lo que elijas.' },
      { icon: ListChecks, texto: '6 indicadores clave: Pipeline Activo, Por Facturar, Facturado, Tasa de Cierre, Ticket Promedio y Ocupación Promedio.' },
      { icon: BarChart3, texto: 'Gráficas de Oportunidades por etapa, Ocupación promedio, Espacios más solicitados y ranking de Top Clientes por valor.' },
      { icon: Download, texto: '"Exportar Excel" descarga un libro con una hoja "Resumen" (indicadores y rankings) y una hoja de detalle, ambas ya formateadas en tabla.' },
    ],
  },
];

/** Guía interna de Hubux — pensada para quien ve el área por primera vez (p. ej. una demo a otro
 * equipo): explica QUÉ hace cada apartado y CÓMO se usa, sin duplicar el detalle operativo que ya
 * vive en cada pantalla. Vive arriba de Dashboard en la barra lateral a propósito: es lo primero
 * que alguien nuevo debería leer, no un apartado más a descubrir después. */
export default function GuiaHubuxPage() {
  return (
    <div className="flex flex-col gap-4">
      <Card className="border-primary/20 bg-primary/[0.03]">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Lightbulb className="h-4.5 w-4.5 text-primary" />
            ¿Qué es Hubux?
          </CardTitle>
          <CardDescription className="text-sm leading-relaxed text-foreground/80">
            Hubux es el área comercial de los espacios del ecosistema (salones, auditorios, salas y mesas):
            cubre desde que llega un cliente interesado (Oportunidades) hasta que se factura el uso del
            espacio (Facturación), pasando por reservar la agenda real (Agendamiento) y medir el resultado
            (Reportes).
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Flujo de una oportunidad
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {ETAPAS_OPORTUNIDAD_HUBUX.filter((e) => e !== 'Perdido' && e !== 'Cancelado').map((etapa, i, arr) => {
              const estilo = ETAPA_HUBUX_COLOR[etapa];
              return (
                <Fragment key={etapa}>
                  <span className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold', estilo.badge)}>
                    {etapa}
                  </span>
                  {i < arr.length - 1 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />}
                </Fragment>
              );
            })}
          </div>
          <p className="mt-2.5 text-[11px] text-muted-foreground">
            El pipeline solo avanza de izquierda a derecha. Única excepción: <span className="font-semibold text-foreground">Facturado ⇄ Cerrado</span> se
            puede revertir, para corregir una factura marcada por error. Desde cualquier etapa activa también se
            puede pasar directo a <span className="font-semibold text-foreground">Perdido</span> o <span className="font-semibold text-foreground">Cancelado</span>.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        {APARTADOS_GUIA.map((apartado) => {
          const Icon = apartado.icon;
          return (
            <Card key={apartado.key} className="flex flex-col">
              <CardHeader className="pb-2.5">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <Icon className="h-4 w-4 text-primary" />
                  </span>
                  {apartado.titulo}
                </CardTitle>
                <CardDescription className="text-xs leading-relaxed">{apartado.resumen}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-2 pt-0">
                {apartado.puntos.map((punto, i) => {
                  const PuntoIcon = punto.icon;
                  return (
                    <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <PuntoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/70" />
                      <span className="leading-relaxed">{punto.texto}</span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
