import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plug,
  PowerOff,
  ShieldCheck,
  Trash2,
  Video,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { OutlookIntegrationState } from '../../data/formacionesData';

export interface EventoPrueba {
  message: string;
  link: string;
  joinUrl: string | null;
  eventId: string;
}

export interface TarjetaMicrosoftProps {
  estado: OutlookIntegrationState;
  /** Hay un token de Microsoft vivo en ESTA pestaña (dura ~1 hora y se pierde al recargar). */
  sesionActiva: boolean;
  conectando: boolean;
  probando: boolean;
  eliminandoPrueba: boolean;
  resultadoPrueba: EventoPrueba | null;
  onConectar: () => void;
  onDesconectar: () => void;
  onAutoSync: (activo: boolean) => void;
  onProbar: () => void;
  onEliminarPrueba: () => void;
}

type Situacion = 'desconectada' | 'activa' | 'sesion-inactiva';

const ETIQUETAS: Record<Situacion, { texto: string; clases: string; punto: string }> = {
  desconectada: { texto: 'No conectado', clases: 'bg-muted text-muted-foreground', punto: 'bg-muted-foreground/60' },
  activa: { texto: 'Conectado', clases: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300', punto: 'bg-emerald-500' },
  'sesion-inactiva': { texto: 'Sesión inactiva', clases: 'bg-amber-500/10 text-amber-700 dark:text-amber-300', punto: 'bg-amber-500' },
};

function formatearFechaHora(iso?: string | null): string {
  if (!iso) return 'Aún sin sincronizar';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return 'Aún sin sincronizar';
  return fecha.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
}

/** Inicial del nombre para el avatar de la cuenta conectada. */
const inicial = (nombre?: string | null, correo?: string | null) => (nombre || correo || '?').trim().charAt(0).toUpperCase();

function Fila({ icono, titulo, children, accion }: { icono: ReactNode; titulo: ReactNode; children?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-muted/40 px-4 py-3.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card text-muted-foreground sombra-suave" aria-hidden="true">
        {icono}
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-sm font-medium text-foreground">{titulo}</p>
        {children && <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{children}</p>}
      </div>
      {accion}
    </div>
  );
}

/**
 * Tarjeta principal de Integraciones: estado de la conexión con Microsoft 365 y sus acciones. Es
 * presentacional (recibe el estado y los manejadores): la lógica vive en IntegracionesPage.
 */
export function TarjetaMicrosoft({
  estado,
  sesionActiva,
  conectando,
  probando,
  eliminandoPrueba,
  resultadoPrueba,
  onConectar,
  onDesconectar,
  onAutoSync,
  onProbar,
  onEliminarPrueba,
}: TarjetaMicrosoftProps) {
  const situacion: Situacion = !estado.conectado ? 'desconectada' : sesionActiva ? 'activa' : 'sesion-inactiva';
  const etiqueta = ETIQUETAS[situacion];

  return (
    <section className="overflow-hidden rounded-2xl bg-card sombra-suave" aria-labelledby="titulo-microsoft">
      <header className="flex flex-wrap items-center gap-4 px-6 py-5 sm:px-8 sm:py-6">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
          <CalendarDays className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h2 id="titulo-microsoft" className="text-lg font-semibold leading-tight tracking-tight text-foreground">
            Microsoft 365
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Outlook Calendar y reuniones de Microsoft Teams</p>
        </div>
        <span className={cn('inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold', etiqueta.clases)}>
          <span className={cn('h-2 w-2 rounded-full', etiqueta.punto)} aria-hidden="true" />
          {etiqueta.texto}
        </span>
      </header>

      {!estado.conectado ? (
        <div className="flex flex-col items-start gap-5 px-6 pb-8 pt-2 sm:px-8">
          <div className="max-w-xl space-y-2">
            <p className="text-base font-medium text-foreground">Conecta tu cuenta para agendar las sesiones en Outlook</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Las sesiones de IA Academy se crearán en el calendario de tu cuenta de Microsoft 365, con su reunión de Teams cuando sean virtuales
              o híbridas. Solo se solicita acceso a tu calendario.
            </p>
          </div>
          <Button type="button" size="lg" disabled={conectando} onClick={onConectar} className="h-11 w-full gap-2 px-6 sm:w-auto">
            {conectando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plug className="h-4 w-4" />}
            Conectar Outlook
          </Button>
        </div>
      ) : (
        <div className="space-y-3 px-6 pb-6 sm:px-8 sm:pb-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-muted/40 px-4 py-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground" aria-hidden="true">
              {inicial(estado.nombreCuenta, estado.emailConectado)}
            </span>
            <div className="min-w-0 flex-1 basis-52">
              <p className="truncate text-sm font-semibold text-foreground">{estado.nombreCuenta || 'Cuenta de Microsoft'}</p>
              <p className="truncate text-[13px] text-muted-foreground">{estado.emailConectado}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Última sincronización</p>
              <p className="text-sm font-medium tabular-nums text-foreground">{formatearFechaHora(estado.ultimoSync)}</p>
            </div>
          </div>

          {sesionActiva ? (
            <Fila icono={<ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />} titulo="Sesión de Microsoft activa en esta pestaña">
              Dura cerca de una hora y se pierde al recargar la página.
            </Fila>
          ) : (
            <Fila
              icono={<AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
              titulo={<strong className="font-medium">Tu sesión de Microsoft no está activa en esta pestaña</strong>}
              accion={
                <Button type="button" size="sm" disabled={conectando} onClick={onConectar} className="h-9 w-full gap-2 sm:w-auto">
                  {conectando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plug className="h-4 w-4" />}
                  Reconectar
                </Button>
              }
            >
              Reconéctala para crear, actualizar o eliminar eventos; las sesiones nuevas no se sincronizarán hasta entonces.
            </Fila>
          )}

          <Fila
            icono={<CalendarCheck className="h-4 w-4" />}
            titulo={
              <Label htmlFor="auto-sync" className="cursor-pointer text-sm font-medium text-foreground">
                Sincronización automática de sesiones al crear o modificar
              </Label>
            }
            accion={
              <Switch id="auto-sync" checked={estado.autoSync && estado.conectado} onCheckedChange={onAutoSync} aria-label="Sincronización automática" />
            }
          >
            Con ella activa, cada sesión nueva o editada se agenda o actualiza en tu Outlook. También puedes sincronizar una sesión a mano.
          </Fila>

          {resultadoPrueba && (
            <div className="space-y-3 rounded-xl bg-primary/5 px-4 py-4 animate-in fade-in" role="status">
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                {resultadoPrueba.message}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {resultadoPrueba.link && (
                  <a
                    href={resultadoPrueba.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-card px-3 text-[13px] font-medium text-foreground sombra-suave transition-colors hover:bg-accent"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    Abrir en Outlook
                  </a>
                )}
                {resultadoPrueba.joinUrl && (
                  <a
                    href={resultadoPrueba.joinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-card px-3 text-[13px] font-medium text-foreground sombra-suave transition-colors hover:bg-accent"
                  >
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    Abrir reunión de Teams
                  </a>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={eliminandoPrueba}
                  onClick={onEliminarPrueba}
                  className="h-9 gap-1.5 px-3 text-[13px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  {eliminandoPrueba ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Eliminar evento de prueba
                </Button>
              </div>
            </div>
          )}

          <footer className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={onDesconectar}
              className="h-10 w-full gap-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:w-auto"
            >
              <PowerOff className="h-4 w-4" />
              Desconectar
            </Button>
            <Button type="button" variant="outline" disabled={probando || !sesionActiva} onClick={onProbar} className="h-10 w-full gap-2 sm:w-auto">
              {probando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarCheck className="h-4 w-4 text-primary" />}
              Crear evento de prueba
            </Button>
          </footer>
        </div>
      )}
    </section>
  );
}
