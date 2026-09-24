import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';

const formatoHora = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
const formatoFecha = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
const formatoMes = new Intl.DateTimeFormat('es-CO', { month: 'short' });

/** Fecha y hora actuales, en vivo: un calendario en miniatura con el día y, al lado, la hora
 * (segundos y a. m./p. m. en tono suave) y la fecha. Es un componente aparte para que el tic de
 * cada segundo solo vuelva a dibujar el reloj, no todo el tablero. */
function RelojHoy() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const intervalo = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(intervalo);
  }, []);

  const partes = Object.fromEntries(formatoHora.formatToParts(ahora).map((p) => [p.type, p.value]));
  const mes = formatoMes.format(ahora).replace('.', '');

  return (
    <time
      dateTime={ahora.toISOString()}
      className="flex items-center gap-3 rounded-xl border border-border bg-card py-2 pl-2 pr-4 shadow-sm"
    >
      <span className="flex w-11 shrink-0 flex-col overflow-hidden rounded-lg border border-border text-center" aria-hidden="true">
        <span className="bg-primary py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">{mes}</span>
        <span className="py-0.5 text-lg font-bold leading-6 tabular-nums text-foreground">{ahora.getDate()}</span>
      </span>
      <span className="flex flex-col leading-tight">
        <span className="flex items-baseline gap-1 tabular-nums">
          <span className="text-xl font-semibold text-foreground">{partes.hour}:{partes.minute}</span>
          <span className="text-xs font-medium text-muted-foreground">:{partes.second}</span>
          <span className="ml-0.5 text-xs font-medium text-muted-foreground">{partes.dayPeriod}</span>
        </span>
        <span className="text-xs text-muted-foreground first-letter:uppercase">{formatoFecha.format(ahora)}</span>
      </span>
    </time>
  );
}

interface EncabezadoDashboardProps {
  /** Área del tablero, en la línea pequeña sobre el saludo (p. ej. "Tech Leap · Empleabilidad"). */
  area: string;
  /** Controles propios del tablero (p. ej. el selector de período de IA Academy), junto al reloj. */
  extra?: ReactNode;
}

/**
 * Encabezado común de los Dashboards de área: foto (o iniciales) de quien entra, el área, el
 * saludo y, a la derecha, la fecha y hora en vivo. El nombre sale de `allowed_users` (más
 * confiable que el `displayName` de Google/Microsoft, que a veces viene vacío o completo) y cae
 * en cascada hasta el usuario del correo.
 */
export function EncabezadoDashboard({ area, extra }: EncabezadoDashboardProps) {
  const { currentUser } = useAuth();
  const { allowedUsers } = useData();

  const miUsuario = useMemo(
    () => allowedUsers.find((u) => u.email.toLowerCase() === currentUser?.email?.toLowerCase()),
    [allowedUsers, currentUser],
  );
  const nombreCompleto = (miUsuario?.nombre || currentUser?.displayName || currentUser?.email?.split('@')[0] || '').trim();
  const primerNombre = nombreCompleto.split(' ')[0];
  const iniciales = nombreCompleto.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 items-center gap-4">
        {miUsuario?.fotoUrl ? (
          <img src={miUsuario.fotoUrl} alt="" className="h-14 w-14 shrink-0 rounded-full border-4 border-card object-cover shadow-sm" />
        ) : (
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 border-4 border-card text-lg font-semibold text-primary shadow-sm"
            aria-hidden="true"
          >
            {iniciales}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{area}</p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Bienvenido(a) de nuevo{primerNombre ? <>, <span className="text-primary">{primerNombre}</span></> : ''}
          </h1>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {extra}
        <RelojHoy />
      </div>
    </div>
  );
}
