import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Loader2, Lock, LockKeyhole, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { iniciarSesionPrivada, type CanalSesion, type EstadoSesion } from '../data/whatsappLoginStore';
import { CampoFlotanteOrbit } from './CampoFlotanteOrbit';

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
      className="absolute inset-0 z-30 flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !iniciando) onCerrar(); }}
    >
      <div
        ref={raiz}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        tabIndex={-1}
        onKeyDown={(e) => { if (e.key === 'Escape' && !iniciando) onCerrar(); }}
        className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl outline-hidden"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <LockKeyhole className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 id={`${id}-titulo`} className="text-base font-semibold leading-tight text-foreground">
              {esWhatsApp ? 'Sesión Privada de WhatsApp' : 'Inicia tu Sesión Privada'}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {esWhatsApp ? 'Se abre para tu chat de WhatsApp' : 'Estás en Sesión Segura: solo consultas'}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          Para <span className="font-medium text-foreground">crear, editar o eliminar</span> necesitas una Sesión Privada. Se cierra sola si pasan 20 minutos sin que escribas.
        </p>

        {configurado === false ? (
          <div className="mt-4 space-y-3">
            <p role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
              Todavía no configuraste tu WhatsApp Login. Hazlo en los ajustes de Orbit («WhatsApp Login Settings») y vuelve a intentarlo.
            </p>
            <div className="flex gap-2">
              <Button type="button" className="flex-1" onClick={() => { onCerrar(); onAbrirAjustes(); }}>Abrir ajustes</Button>
              <Button type="button" variant="ghost" onClick={onCerrar}>Cancelar</Button>
            </div>
          </div>
        ) : (
          <form className="mt-4 space-y-3" noValidate onSubmit={iniciar}>
            <CampoFlotanteOrbit valor={usuario} onCambio={(v) => { setUsuario(v); setError(null); }} etiqueta="Usuario" icono={User} autoComplete="username" disabled={iniciando} />
            <CampoFlotanteOrbit valor={contrasena} onCambio={(v) => { setContrasena(v); setError(null); }} etiqueta="Contraseña" icono={Lock} secreto autoComplete="current-password" autoFocus disabled={iniciando} />
            {error && <p role="alert" className="text-xs font-medium text-destructive">{error}</p>}
            <div className="flex gap-2 pt-1">
              <Button type="submit" className="flex-1" disabled={!puede}>
                {iniciando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {iniciando ? 'Iniciando…' : 'Iniciar Sesión Privada'}
              </Button>
              <Button type="button" variant="ghost" onClick={onCerrar} disabled={iniciando}>Cancelar</Button>
            </div>
            <p className="text-xs text-muted-foreground">¿Olvidaste tus credenciales? Pídele a un DEV, CEO o Coordinador de Operaciones que las restablezca.</p>
          </form>
        )}
      </div>
    </div>
  );
}
