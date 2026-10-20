import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Loader2, Lock, LockKeyhole, User, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { iniciarSesionPrivada, type CanalSesion, type EstadoSesion } from '../data/whatsappLoginStore';
import { CampoFlotanteOrbit } from './CampoFlotanteOrbit';
import { OlvideCredencialesOrbit } from './PistaOrbit';

interface DialogoSesionPrivadaProps {
  canal: CanalSesion;
  /** null mientras se sabe si la persona ya configuró su WhatsApp Login. */
  configurado: boolean | null;
  usuarioSugerido: string;
  onIniciada: (sesion: EstadoSesion) => void;
  onCerrar: () => void;
  /** Abre los ajustes de Orbit, donde se configura el WhatsApp Login. */
  onAbrirAjustes: () => void;
}

/**
 * Ventana dentro del chat para iniciar la Sesión Privada: la que permite crear, editar y eliminar. Pide el usuario y la contraseña de WhatsApp
 * Login. En la web abre la sesión de este chat; con canal «whatsapp» (el enlace que manda el bot) abre la de WhatsApp, y la contraseña nunca se
 * escribe en el chat de WhatsApp.
 */
export function DialogoSesionPrivada({ canal, configurado, usuarioSugerido, onIniciada, onCerrar, onAbrirAjustes }: DialogoSesionPrivadaProps) {
  const id = useId();
  const [usuario, setUsuario] = useState(usuarioSugerido);
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [iniciando, setIniciando] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const [cerrando, setCerrando] = useState(false);
  /** Se cierra con una animación de salida (el aviso a quien la abrió llega al terminar). */
  const cerrar = (despues?: () => void) => {
    if (cerrando || iniciando) return;
    setCerrando(true);
    window.setTimeout(() => { onCerrar(); despues?.(); }, 200);
  };
  const esWhatsApp = canal === 'whatsapp';
  const puede = usuario.trim().length > 0 && contrasena.length > 0 && !iniciando;

  // El usuario sugerido llega del servidor: se toma solo si la persona todavía no escribió el suyo.
  useEffect(() => { setUsuario((actual) => (actual === '' ? usuarioSugerido : actual)); }, [usuarioSugerido]);
  useEffect(() => { raiz.current?.focus(); }, []);

  const iniciar = async (e: FormEvent) => {
    e.preventDefault();
    if (!puede) return;
    setError(null);
    setIniciando(true);
    try {
      const sesion = await iniciarSesionPrivada(canal, usuario.trim(), contrasena);
      onIniciada({ activa: true, expiraEn: sesion.expiraEn });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar la Sesión Privada.');
      setContrasena('');
    } finally {
      setIniciando(false);
    }
  };

  return (
    <div
      className={cn('absolute inset-0 z-30 flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm duration-200 motion-reduce:animate-none', cerrando ? 'animate-out fade-out fill-mode-forwards' : 'animate-in fade-in')}
      onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar(); }}
    >
      <div
        ref={raiz}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        tabIndex={-1}
        onKeyDown={(e) => { if (e.key === 'Escape') cerrar(); }}
        className={cn('w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl outline-hidden motion-reduce:animate-none', cerrando ? 'animate-out fade-out zoom-out-95 duration-200 fill-mode-forwards' : 'animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-300')}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <LockKeyhole className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 self-center">
            <h3 id={`${id}-titulo`} className="text-base font-semibold leading-tight text-foreground">
              {esWhatsApp ? 'Sesión Privada de WhatsApp' : 'Inicia tu Sesión Privada'}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{esWhatsApp ? 'Se abrirá para tu chat de WhatsApp' : 'Para crear, editar o eliminar'}</p>
          </div>
          <button
            type="button"
            onClick={() => cerrar()}
            disabled={iniciando}
            aria-label="Cerrar"
            className="-mr-1 -mt-1 shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {configurado === false ? (
          <div className="mt-5 space-y-3">
            <p role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
              Aún no has registrado tu WhatsApp Login. Regístralo en los ajustes de Orbit y vuelve a intentarlo.
            </p>
            <Button type="button" className="w-full" onClick={() => cerrar(onAbrirAjustes)}>Abrir ajustes</Button>
          </div>
        ) : (
          <form className="mt-5" noValidate onSubmit={iniciar}>
            <CampoFlotanteOrbit valor={usuario} onCambio={(v) => { setUsuario(v); setError(null); }} etiqueta="Usuario" icono={User} autoComplete="username" disabled={iniciando} />
            <div className="mt-3">
              <CampoFlotanteOrbit valor={contrasena} onCambio={(v) => { setContrasena(v); setError(null); }} etiqueta="Contraseña" icono={Lock} secreto autoComplete="current-password" autoFocus disabled={iniciando} />
            </div>
            {error && <p role="alert" className="mt-3 text-xs font-medium text-destructive">{error}</p>}
            <Button type="submit" className="mt-4 w-full" disabled={!puede}>
              {iniciando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {iniciando ? 'Iniciando…' : 'Iniciar Sesión Privada'}
            </Button>
            <div className="mt-3 flex justify-center"><OlvideCredencialesOrbit /></div>
          </form>
        )}
      </div>
    </div>
  );
}
