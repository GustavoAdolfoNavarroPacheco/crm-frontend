import { useLayoutEffect, useState } from 'react';
import { Check, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { withFadeTransition } from '@/lib/viewTransition';

type Tema = 'light' | 'dark';

/** Miniatura tipo "mockup" de la app (barra lateral + encabezado + bloques de contenido) para
 * cada tarjeta de tema — mismo espíritu que el selector de apariencia de GitHub (la referencia
 * de este componente), pero dibujada con divs simples en vez de imágenes reales. */
function VistaPrevia({ tema }: { tema: Tema }) {
  const oscuro = tema === 'dark';
  return (
    <div
      className={cn(
        'flex h-16 w-full overflow-hidden rounded-md border',
        oscuro ? 'border-zinc-700 bg-zinc-900' : 'border-slate-200 bg-white',
      )}
    >
      <div className={cn('w-4 shrink-0', oscuro ? 'bg-zinc-800' : 'bg-slate-100')} />
      <div className="flex flex-1 flex-col gap-1 p-2">
        <div className="h-1.5 w-8 rounded-sm bg-primary" />
        <div className={cn('h-1 w-full rounded-sm', oscuro ? 'bg-zinc-700' : 'bg-slate-200')} />
        <div className={cn('h-1 w-4/5 rounded-sm', oscuro ? 'bg-zinc-700' : 'bg-slate-200')} />
        <div className={cn('h-1 w-full rounded-sm', oscuro ? 'bg-zinc-700' : 'bg-slate-200')} />
      </div>
    </div>
  );
}

function TarjetaTema({ tema, label, activo, onSelect }: { tema: Tema; label: string; activo: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex w-full flex-col gap-2 rounded-lg border-2 p-2 text-left transition-colors',
        activo ? 'border-primary' : 'border-transparent hover:border-border',
      )}
    >
      <VistaPrevia tema={tema} />
      <span className="flex items-center gap-1.5 px-0.5 text-xs font-medium text-foreground">
        <span
          className={cn(
            'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border',
            activo ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
          )}
        >
          {activo && <Check className="h-2.5 w-2.5" />}
        </span>
        {label}
      </span>
    </button>
  );
}

/** Selector de apariencia con vista previa — reemplaza al botón simple de ThemeToggle dentro
 * del área autenticada (ese componente sigue existiendo tal cual para las páginas públicas sin
 * sidebar: login, encuesta, asistencia, registro). Vive dentro de la página de Perfil, no en el
 * sidebar. Mismo mecanismo de siempre (localStorage 'theme' + data-theme/clase 'dark' en
 * <html>), pero expuesto como tarjetas seleccionables en vez de un botón que alterna en un solo
 * click — "adaptado a los temas que actualmente tenemos": dos temas reales (claro/oscuro), no
 * los ocho de la referencia (GitHub), que no existen en esta app. */
export function ThemeAppearancePicker() {
  const [tema, setTema] = useState<Tema>(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('theme') === 'light') return 'light';
    return 'dark';
  });

  // useLayoutEffect (no useEffect): igual que en ThemeToggle.tsx, withFadeTransition necesita
  // que esta mutación del DOM ocurra de forma sincrónica dentro de su `flushSync`.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (tema === 'dark') {
      root.setAttribute('data-theme', 'dark');
      root.classList.add('dark');
    } else {
      root.setAttribute('data-theme', 'light');
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', tema);
  }, [tema]);

  const seleccionarTema = (nuevoTema: Tema) => {
    withFadeTransition(() => setTema(nuevoTema));
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          <Sun className="h-3.5 w-3.5" />
          Tema claro
        </p>
        <TarjetaTema tema="light" label="Modo de luz" activo={tema === 'light'} onSelect={() => seleccionarTema('light')} />
      </div>
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          <Moon className="h-3.5 w-3.5" />
          Tema oscuro
        </p>
        <TarjetaTema tema="dark" label="Modo oscuro" activo={tema === 'dark'} onSelect={() => seleccionarTema('dark')} />
      </div>
    </div>
  );
}
