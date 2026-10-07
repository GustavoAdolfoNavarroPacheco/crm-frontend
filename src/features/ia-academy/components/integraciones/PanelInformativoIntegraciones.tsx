import { CalendarCheck, Send, Video } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const CAPACIDADES: { icono: LucideIcon; titulo: string; texto: string }[] = [
  {
    icono: CalendarCheck,
    titulo: 'Agenda en Outlook',
    texto: 'Las sesiones se crean y se mantienen al día en el calendario de la cuenta conectada.',
  },
  {
    icono: Video,
    titulo: 'Reuniones de Teams',
    texto: 'Las sesiones virtuales o híbridas generan su enlace de Teams, visible en la propia sesión.',
  },
  {
    icono: Send,
    titulo: 'Invitaciones a estudiantes',
    texto: 'Al sincronizar una sesión a mano, los estudiantes de la formación reciben la invitación desde la cuenta conectada.',
  },
];

const PASOS = [
  'Pulsa «Conectar Outlook» e inicia sesión con tu cuenta de Microsoft 365.',
  'Activa la sincronización automática si quieres que las sesiones se agenden solas.',
  'Cuando la sesión caduque (cerca de una hora), vuelve a conectarla desde esta pantalla.',
];

/** Columna lateral de Integraciones: qué hace la integración y qué permiso pide (solo informativa). */
export function CapacidadesIntegracion() {
  return (
    <aside className="rounded-2xl bg-card px-6 py-6 sombra-suave" aria-label="Qué incluye la integración">
      <h2 className="text-sm font-semibold text-foreground">Qué incluye</h2>
      <ul className="mt-5 space-y-5">
        {CAPACIDADES.map(({ icono: Icono, titulo, texto }) => (
          <li key={titulo} className="flex gap-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
              <Icono className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{titulo}</p>
              <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{texto}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 rounded-xl bg-muted/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        Solo se solicita permiso sobre tu calendario: no se accede a correos, archivos ni a calendarios de otras personas.
      </p>
    </aside>
  );
}

/** Pasos para conectar; solo se muestran mientras la integración no está conectada. */
export function PasosConexion() {
  return (
    <section className="rounded-2xl bg-muted/40 px-6 py-6 sm:px-8" aria-label="Cómo conectar">
      <h2 className="text-sm font-semibold text-foreground">Cómo conectar</h2>
      <ol className="mt-4 space-y-3.5">
        {PASOS.map((paso, i) => (
          <li key={paso} className="flex gap-3 text-[13px] leading-snug text-muted-foreground">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-card text-[11px] font-semibold text-foreground sombra-suave" aria-hidden="true">
              {i + 1}
            </span>
            <span>{paso}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
