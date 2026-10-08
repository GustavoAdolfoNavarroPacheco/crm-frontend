import type { ComponentType } from 'react';
import { Check, Droplet, Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Preferencia, useTema } from '@/lib/tema';

/** Miniatura tipo "mockup" de la app (barra lateral + encabezado + bloques de contenido) para
 * cada tarjeta de tema — mismo espíritu que el selector de apariencia de GitHub (la referencia
 * de este componente), pero dibujada con divs simples en vez de imágenes reales. */
function MaquetaClaraOscura({ oscuro }: { oscuro: boolean }) {
  return (
    <div
      className={cn(
        'flex h-16 w-full overflow-hidden rounded-md border',
        oscuro ? 'border-zinc-700 bg-zinc-900' : 'border-slate-200 bg-white',
      )}
    >
      <div className={cn('w-4 shrink-0', oscuro ? 'bg-zinc-800' : 'bg-slate-100')} />
      <div className="flex flex-1 flex-col gap-1 p-2">
        <div className="h-1.5 w-8 rounded-sm bg-[hsl(var(--marca))]" />
        <div className={cn('h-1 w-full rounded-sm', oscuro ? 'bg-zinc-700' : 'bg-slate-200')} />
        <div className={cn('h-1 w-4/5 rounded-sm', oscuro ? 'bg-zinc-700' : 'bg-slate-200')} />
        <div className={cn('h-1 w-full rounded-sm', oscuro ? 'bg-zinc-700' : 'bg-slate-200')} />
      </div>
    </div>
  );
}

/** Cobalto se dibuja con los tokens REALES del tema: la clase `vista-previa-cobalto` define la paleta (`--background`, `--card`…, ver
 * src/index.css) solo para esta miniatura, así que lo que se ve son los colores de la app, incluidos los íconos blancos de la barra
 * lateral. Los colores se leen con `hsl(var(--token))` y no con `bg-background`: esas utilidades usan `--color-background`, que se
 * resuelve una sola vez en la raíz y por eso no cambia dentro de la miniatura. */
function MaquetaCobalto() {
  return (
    <div className="vista-previa-cobalto flex h-16 w-full overflow-hidden rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]">
      <div className="flex w-4 shrink-0 flex-col items-center gap-1 bg-[hsl(var(--sidebar-background))] pt-2">
        <div className="h-1.5 w-1.5 rounded-[1px] bg-[hsl(var(--sidebar-primary))]" />
        <div className="h-1.5 w-1.5 rounded-[1px] bg-[hsl(var(--sidebar-primary))]" />
        <div className="h-1.5 w-1.5 rounded-[1px] bg-[hsl(var(--sidebar-primary))]" />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2">
        <div className="h-1.5 w-8 rounded-sm bg-[hsl(var(--primary))]" />
        <div className="h-1 w-full rounded-sm bg-[hsl(var(--accent))]" />
        <div className="h-1 w-4/5 rounded-sm bg-[hsl(var(--accent))]" />
        <div className="h-1 w-full rounded-sm bg-[hsl(var(--accent))]" />
      </div>
    </div>
  );
}

/** Automático: la mitad izquierda en claro y la derecha en oscuro, porque sigue al sistema. */
function MaquetaAutomatica() {
  return (
    <div className="relative h-16 w-full overflow-hidden rounded-md">
      <div className="absolute inset-0 [clip-path:inset(0_50%_0_0)]">
        <MaquetaClaraOscura oscuro={false} />
      </div>
      <div className="absolute inset-0 [clip-path:inset(0_0_0_50%)]">
        <MaquetaClaraOscura oscuro />
      </div>
    </div>
  );
}

interface Opcion {
  valor: Preferencia;
  encabezado: string;
  etiqueta: string;
  Icono: ComponentType<{ className?: string }>;
  Maqueta: ComponentType;
  /** Texto de ayuda accesible de la tarjeta (el lector de pantalla lo anuncia con el botón). */
  ayuda: string;
}

const OPCIONES: Opcion[] = [
  { valor: 'light', encabezado: 'Tema claro', etiqueta: 'Modo de luz', Icono: Sun, Maqueta: () => <MaquetaClaraOscura oscuro={false} />, ayuda: 'Fondo claro' },
  { valor: 'dark', encabezado: 'Tema oscuro', etiqueta: 'Modo oscuro', Icono: Moon, Maqueta: () => <MaquetaClaraOscura oscuro />, ayuda: 'Fondo oscuro neutro' },
  { valor: 'cobalto', encabezado: 'Tema cobalto', etiqueta: 'Modo cobalto', Icono: Droplet, Maqueta: MaquetaCobalto, ayuda: 'Fondo oscuro azulado con íconos y logos blancos' },
  { valor: 'auto', encabezado: 'Automático', etiqueta: 'Modo automático', Icono: Monitor, Maqueta: MaquetaAutomatica, ayuda: 'Sigue el tema de tu sistema o navegador' },
];

function TarjetaTema({ opcion, activo, onSelect }: { opcion: Opcion; activo: boolean; onSelect: () => void }) {
  const { Maqueta } = opcion;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={activo}
      title={opcion.ayuda}
      className={cn(
        'flex w-full flex-col gap-2 rounded-lg border-2 p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        activo ? 'border-primary' : 'border-transparent hover:border-border',
      )}
    >
      <Maqueta />
      <span className="flex items-center gap-1.5 px-0.5 text-xs font-medium text-foreground">
        <span
          className={cn(
            'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border',
            activo ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
          )}
        >
          {activo && <Check className="h-2.5 w-2.5" />}
        </span>
        {opcion.etiqueta}
      </span>
    </button>
  );
}

/** Selector de apariencia con vista previa — reemplaza al botón simple de ThemeToggle dentro
 * del área autenticada (ese componente sigue existiendo tal cual para las páginas públicas sin
 * sidebar: login, encuesta, asistencia, registro). Vive dentro de la página de Perfil, no en el
 * sidebar. Usa el mismo tema que ThemeToggle (src/lib/tema.ts), pero expuesto como tarjetas seleccionables en vez de un
 * botón que alterna en un solo click. Cuatro opciones: claro, oscuro, cobalto (oscuro azulado) y automático (sigue al sistema). */
export function ThemeAppearancePicker() {
  const { preferencia, cambiarTema } = useTema();

  return (
    <div role="group" aria-label="Tema de la aplicación" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {OPCIONES.map((opcion) => (
        <div key={opcion.valor} className="min-w-0 space-y-2">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <opcion.Icono className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{opcion.encabezado}</span>
          </p>
          <TarjetaTema opcion={opcion} activo={preferencia === opcion.valor} onSelect={() => cambiarTema(opcion.valor)} />
        </div>
      ))}
    </div>
  );
}
