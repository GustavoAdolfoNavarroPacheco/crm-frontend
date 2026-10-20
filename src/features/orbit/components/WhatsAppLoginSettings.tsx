import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2, Lock, ShieldCheck, TriangleAlert, User } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { esContrasenaFuerte, errorDeUsuario } from '../data/contrasena';
import { configurarWhatsAppLogin, useWhatsAppLogin, verificarWhatsAppLogin } from '../data/whatsappLoginStore';
import { CampoFlotanteOrbit } from './CampoFlotanteOrbit';
import { FuerzaContrasenaOrbit } from './FuerzaContrasenaOrbit';

interface Credenciales { usuario: string; contrasena: string }

const hora = (ms: number) => new Date(ms).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
const mensajeDe = (err: unknown, porDefecto: string) => (err instanceof Error && err.message ? err.message : porDefecto);

/** Usuario y contraseña nueva, con la animación de seguridad: solo se puede guardar al llegar al máximo (barras en verde). */
function FormularioCredenciales({ usuarioInicial, textoBoton, onGuardar, onCancelar }: {
  usuarioInicial: string;
  textoBoton: string;
  onGuardar: (c: Credenciales) => Promise<void>;
  onCancelar?: () => void;
}) {
  const [usuario, setUsuario] = useState(usuarioInicial);
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const errorUsuario = errorDeUsuario(usuario);
  const puede = errorUsuario === null && esContrasenaFuerte(contrasena) && !guardando;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!puede) return;
    setError(null);
    setGuardando(true);
    try {
      await onGuardar({ usuario: usuario.trim(), contrasena });
    } catch (err) {
      setError(mensajeDe(err, 'No se pudo guardar.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="space-y-3" noValidate onSubmit={enviar}>
      <CampoFlotanteOrbit valor={usuario} onCambio={(v) => { setUsuario(v); setError(null); }} etiqueta="Usuario" icono={User} autoComplete="off" maxLength={40} disabled={guardando} error={usuario !== usuarioInicial ? errorUsuario : null} />
      <CampoFlotanteOrbit valor={contrasena} onCambio={(v) => { setContrasena(v); setError(null); }} etiqueta="Contraseña" icono={Lock} secreto autoComplete="new-password" maxLength={128} disabled={guardando} />
      <FuerzaContrasenaOrbit contrasena={contrasena} />
      {error && <p role="alert" className="text-xs font-medium text-destructive">{error}</p>}
      <div className="flex gap-2 pt-1">
        <Button type="submit" className="flex-1" disabled={!puede}>
          {guardando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {guardando ? 'Guardando…' : textoBoton}
        </Button>
        {onCancelar && <Button type="button" variant="ghost" onClick={onCancelar} disabled={guardando}>Cancelar</Button>}
      </div>
    </form>
  );
}

/** Para entrar a un apartado bloqueado hay que volver a poner el usuario y la contraseña. */
function FormularioIngreso({ bloqueadoHasta, onIngresar }: {
  bloqueadoHasta: number | null;
  onIngresar: (c: Credenciales) => Promise<void>;
}) {
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ingresando, setIngresando] = useState(false);
  const bloqueado = bloqueadoHasta !== null;
  const puede = usuario.trim().length > 0 && contrasena.length > 0 && !ingresando && !bloqueado;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!puede) return;
    setError(null);
    setIngresando(true);
    try {
      await onIngresar({ usuario: usuario.trim(), contrasena });
    } catch (err) {
      setError(mensajeDe(err, 'No se pudo verificar.'));
      setContrasena('');
    } finally {
      setIngresando(false);
    }
  };

  return (
    <form className="space-y-3" noValidate onSubmit={enviar}>
      {bloqueado && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Demasiados intentos fallidos: bloqueado hasta las {hora(bloqueadoHasta)}. Un DEV, CEO o Coordinador de Operaciones puede desbloquearlo antes.
        </p>
      )}
      <CampoFlotanteOrbit valor={usuario} onCambio={(v) => { setUsuario(v); setError(null); }} etiqueta="Usuario" icono={User} autoComplete="off" disabled={ingresando || bloqueado} />
      <CampoFlotanteOrbit valor={contrasena} onCambio={(v) => { setContrasena(v); setError(null); }} etiqueta="Contraseña" icono={Lock} secreto autoComplete="current-password" disabled={ingresando || bloqueado} />
      {error && <p role="alert" className="text-xs font-medium text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={!puede}>
        {ingresando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {ingresando ? 'Verificando…' : 'Ingresar'}
      </Button>
      <p className="text-xs text-muted-foreground">¿Olvidaste tus credenciales? Pídele a un DEV, CEO o Coordinador de Operaciones que las restablezca.</p>
    </form>
  );
}

/**
 * «WhatsApp Login Settings», al final de los ajustes de Orbit. El usuario y la contraseña abren la Sesión Privada, la única en la que Orbit puede
 * crear, editar o eliminar. La primera vez se configuran sin pedir nada; después el apartado queda bloqueado: para verlo o cambiarlo hay que volver
 * a ingresar el usuario y la contraseña. La contraseña se guarda con hash en el servidor: nadie, ni el equipo, puede verla.
 */
export function WhatsAppLoginSettings() {
  const { estado, cargando, refrescar } = useWhatsAppLogin();
  // Las credenciales con que se desbloqueó el apartado (solo en memoria): hacen falta para guardar el cambio. Se pierden al cerrarlo.
  const [actual, setActual] = useState<Credenciales | null>(null);

  const alta = async (c: Credenciales) => {
    await configurarWhatsAppLogin(c);
    toast.success('WhatsApp Login guardado', { description: 'El apartado quedó bloqueado. Ya puedes iniciar una Sesión Privada.' });
    await refrescar();
  };

  const cambio = async (c: Credenciales) => {
    if (!actual) return;
    await configurarWhatsAppLogin({ ...c, actual });
    toast.success('WhatsApp Login actualizado', { description: 'Las sesiones privadas abiertas se cerraron. El apartado volvió a bloquearse.' });
    setActual(null);
    await refrescar();
  };

  const ingresar = async (c: Credenciales) => {
    try {
      await verificarWhatsAppLogin(c.usuario, c.contrasena);
    } catch (err) {
      await refrescar(); // Un intento fallido puede haber bloqueado el apartado: se muestra al instante.
      throw err;
    }
    setActual(c);
  };

  const configurado = estado?.configurado ?? false;

  return (
    <section aria-label="WhatsApp Login Settings" className="mt-4 flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-primary/10">
      <header className="shrink-0 border-b border-border px-5 py-4">
        <div className="flex items-center gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold leading-tight text-foreground">WhatsApp Login Settings</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Para crear, editar y eliminar</p>
          </div>
          {configurado && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" /> Protegido
            </span>
          )}
        </div>
      </header>

      <div className="space-y-4 p-5">
        {cargando || !estado ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : !configurado ? (
          <>
            <p className="text-sm text-muted-foreground">
              Consultar no pide nada. Para <span className="font-medium text-foreground">crear, editar o eliminar</span> desde Orbit necesitas una Sesión Privada, que se abre con este usuario y contraseña
              y se cierra sola tras 20 minutos sin escribir. Después de guardar, este apartado se bloquea.
            </p>
            <FormularioCredenciales usuarioInicial={estado.usuarioSugerido} textoBoton="Guardar WhatsApp Login" onGuardar={alta} />
          </>
        ) : actual ? (
          <>
            <p className="text-sm text-muted-foreground">Cambia tu usuario o tu contraseña. Al guardar, se cierran tus sesiones privadas abiertas.</p>
            <FormularioCredenciales usuarioInicial={actual.usuario} textoBoton="Guardar cambios" onGuardar={cambio} onCancelar={() => setActual(null)} />
          </>
        ) : (
          <>
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Apartado bloqueado. Ingresa tu usuario y contraseña para editarlo.
            </p>
            <FormularioIngreso bloqueadoHasta={estado.bloqueadoHasta} onIngresar={ingresar} />
          </>
        )}
      </div>
    </section>
  );
}
