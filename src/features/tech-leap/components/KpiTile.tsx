import { LucideIcon } from 'lucide-react';

interface KpiTileProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  description: string;
}

/**
 * Tarjeta de indicador — altura fija y descripción truncada a una línea, a propósito, para que
 * tarjetas con textos de largo muy distinto ("Con estado Tech Leap" vs. "Oportunidad o Vacante
 * activa, 7+ días quieta") nunca rompan la simetría de la fila por wrap desigual (bug real
 * encontrado con el `MetricCard` genérico, que no reserva una altura fija).
 *
 * Rediseño (feedback: "se ve saturado"): sin la franja lateral de color — con menos tarjetas
 * en pantalla y cada una más angosta, la franja se sentía como ruido visual repetido en vez de
 * aportar identidad. El número queda en `text-foreground` (negro en modo claro) en vez del azul
 * de marca, para que el valor sea lo primero que se lea sin competir con el color; el ícono
 * conserva el acento de marca (fondo + trazo) como único punto de color de la tarjeta.
 */
export function KpiTile({ icon: Icon, label, value, description }: KpiTileProps) {
  return (
    <div className="flex h-[92px] items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 shadow-sm">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-xl font-extrabold leading-tight tabular-nums text-foreground">{value}</p>
        <p className="truncate text-[10px] text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
