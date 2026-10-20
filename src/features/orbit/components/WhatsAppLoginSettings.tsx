import { useEffect, useRef, useState, type FormEvent } from 'react';
import { KeyRound, Loader2, Lock, TriangleAlert, User } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { esContrasenaFuerte, errorDeUsuario } from '../data/contrasena';
import { configurarWhatsAppLogin, useWhatsAppLogin, verificarWhatsAppLogin } from '../data/whatsappLoginStore';
import { CampoFlotanteOrbit } from './CampoFlotanteOrbit';
import { EVENTO_ABRIR_WHATSAPP_LOGIN } from './ContenedorOrbit';
import { FuerzaContrasenaOrbit } from './FuerzaContrasenaOrbit';
import { OlvideCredencialesOrbit, PistaInfoOrbit } from './PistaOrbit';

interface Credenciales { usuario: string; contrasena: string }

const hora = (ms: number) => new Date(ms).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
const mensajeDe = (err: unknown, porDefecto: string) => (err instanceof Error && err.message ? err.message : porDefecto);

/**
 * Usuario y contraseña nueva. La seguridad de la contraseña aparece con una animación suave al tocar ese campo, y solo se puede guardar al
 * llegar al máximo (barras en verde).
 */
function FormularioCredenciales({ usuarioInicial, textoBoton, onGuardar, onCancelar }: {
  usuarioInicial: string;
  textoBoton: string;
  onGuardar: (c: Credenciales) => Promise<void>;
  onCancelar: () => void;
}) {
  const [usuario, setUsuario] = useState(usuarioInicial);
  const [contrasena, setContrasena] = useState('');
  const [verFuerza, setVerFuerza] = useState(false);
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
      setError(mensajeDe(err, 'No pudimos guardar tus credenciales. Inténtalo de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form noValidate onSubmit={enviar}>
      <CampoFlotanteOrbit valor={usuario} onCambio={(v) => { setUsuario(v); setError(null); }} etiqueta="Usuario" icono={User} autoComplete="off" maxLength={40} disabled={guardando} error={usuario !== usuarioInicial ? errorUsuario : null} />
      <div className="mt-3">
        <CampoFlotanteOrbit valor={contrasena} onCambio={(v) => { setContrasena(v); setError(null); }} onEnfocar={() => setVerFuerza(true)} etiqueta="Contraseña" icono={Lock} secreto autoComplete="new-password" maxLength={128} disabled={guardando} />
      </div>
      <div
        aria-hidden={!verFuerza}
        className={cn('grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none', verFuerza ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}
      >
        <div className="overflow-hidden">
          <div className="pt-3"><FuerzaContrasenaOrbit contrasena={contrasena} /></div>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-xs font-medium text-destructive">{error}</p>}
      <div className="mt-4 flex gap-2">
        <Button type="submit" className="flex-1" disabled={!puede}>
          {guardando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {guardando ? 'Guardando…' : textoBoton}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancelar} disabled={guardando}>Cancelar</Button>
      </div>
    </form>
  );
}

/** Para editar hay que volver a ingresar el usuario y la contraseña. */
function FormularioIngreso({ bloqueadoHasta, onIngresar, onCancelar }: {
  bloqueadoHasta: number | null;
  onIngresar: (c: Credenciales) => Promise<void>;
  onCancelar: () => void;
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
      setError(mensajeDe(err, 'No pudimos verificar tus credenciales. Inténtalo de nuevo.'));
      setContrasena('');
    } finally {
      setIngresando(false);
    }
  };

  return (
    <form noValidate onSubmit={enviar}>
      {bloqueado && (
        <p role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Por tu seguridad, tu WhatsApp Login está bloqueado hasta las {hora(bloqueadoHasta)} tras varios intentos fallidos. Un DEV, CEO o Coordinador de Operaciones puede desbloquearlo antes.
        </p>
      )}
      <CampoFlotanteOrbit valor={usuario} onCambio={(v) => { setUsuario(v); setError(null); }} etiqueta="Usuario" icono={User} autoComplete="off" disabled={ingresando || bloqueado} />
      <div className="mt-3">
        <CampoFlotanteOrbit valor={contrasena} onCambio={(v) => { setContrasena(v); setError(null); }} etiqueta="Contraseña" icono={Lock} secreto autoComplete="current-password" disabled={ingresando || bloqueado} />
      </div>
      {error && <p role="alert" className="mt-3 text-xs font-medium text-destructive">{error}</p>}
      <div className="mt-4 flex gap-2">
        <Button type="submit" className="flex-1" disabled={!puede}>
          {ingresando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {ingresando ? 'Verificando…' : 'Ingresar'}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancelar} disabled={ingresando}>Cancelar</Button>
      </div>
      <div className="mt-3 flex justify-center"><OlvideCredencialesOrbit /></div>
    </form>
  );
}

type Modo = 'reposo' | 'alta' | 'ingreso' | 'edicion';

/**
 * «WhatsApp Login Settings», al final de los ajustes de Orbit. En reposo solo muestra un botón: «Registrar» la primera vez y «Editar» después.
 * Editar pide primero usuario y contraseña. El usuario y la contraseña abren la Sesión Privada (crear, editar y eliminar); la contraseña se guarda
 * con hash en el servidor y nadie, ni el equipo, puede verla.
 */
export function WhatsAppLoginSettings() {
  const { estado, cargando, refrescar } = useWhatsAppLogin();
  const [modo, setModo] = useState<Modo>('reposo');
  const [resaltado, setResaltado] = useState(false);
  const seccion = useRef<HTMLElement>(null);
  // Las credenciales con que se ingresó (solo en memoria): hacen falta para guardar el cambio. Se pierden al salir.
  const [actual, setActual] = useState<Credenciales | null>(null);

  const volver = () => { setActual(null); setModo('reposo'); };

  const alta = async (c: Credenciales) => {
    await configurarWhatsAppLogin(c);
    toast.success('WhatsApp Login registrado', { description: 'Ya puedes iniciar una Sesión Privada cuando necesites crear, editar o eliminar.' });
    volver();
    await refrescar();
  };

  const cambio = async (c: Credenciales) => {
    if (!actual) return;
    await configurarWhatsAppLogin({ ...c, actual });
    toast.success('WhatsApp Login actualizado', { description: 'Cerramos tus sesiones privadas abiertas; inicia una nueva con tus credenciales actualizadas.' });
    volver();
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
    setModo('edicion');
  };

  const configurado = estado?.configurado ?? false;
  const listo = !cargando && estado !== null;

  // «Abrir ajustes» desde la ventana de la Sesión Privada: se muestra este apartado, se resalta un momento y, si aún no hay credenciales, se abre el registro.
  useEffect(() => {
    let temporizador: number | undefined;
    const abrir = () => {
      seccion.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      if (!configurado) setModo('alta');
      setResaltado(true);
      window.clearTimeout(temporizador);
      temporizador = window.setTimeout(() => setResaltado(false), 1800);
    };
    window.addEventListener(EVENTO_ABRIR_WHATSAPP_LOGIN, abrir);
    return () => { window.removeEventListener(EVENTO_ABRIR_WHATSAPP_LOGIN, abrir); window.clearTimeout(temporizador); };
  }, [configurado]);

  return (
    <section
      ref={seccion}
      aria-label="WhatsApp Login Settings"
      className={cn('mt-4 flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xl shadow-primary/10 transition-[border-color,box-shadow] duration-500 motion-reduce:transition-none', resaltado ? 'border-primary ring-2 ring-primary/40' : 'border-border')}
    >
      <header className={cn('shrink-0 px-5 py-4', modo !== 'reposo' || listo ? 'border-b border-border' : '')}>
        <div className="flex items-center gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold leading-tight text-foreground">
            <span className="truncate">WhatsApp Login Settings</span>
            <PistaInfoOrbit
              etiqueta="Qué es el WhatsApp Login"
              titulo="Sesión Privada"
              lineas={[
                'Tu usuario y contraseña te permiten crear, editar y eliminar desde Orbit.',
                'Para consultar no los necesitas.',
                'Por tu seguridad, la sesión se cierra sola tras 10 minutos sin actividad.',
              ]}
            />
          </h2>
        </div>
      </header>

      {/* Cada paso (Registrar, Editar, Cancelar…) entra con un desvanecido y un leve deslizamiento. */}
      <div key={listo ? modo : 'cargando'} className="p-5 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
        {!listo ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : modo === 'alta' ? (
          <FormularioCredenciales usuarioInicial={estado.usuarioSugerido} textoBoton="Guardar WhatsApp Login" onGuardar={alta} onCancelar={volver} />
        ) : modo === 'ingreso' ? (
          <FormularioIngreso bloqueadoHasta={estado.bloqueadoHasta} onIngresar={ingresar} onCancelar={volver} />
        ) : modo === 'edicion' && actual ? (
          <FormularioCredenciales usuarioInicial={actual.usuario} textoBoton="Guardar cambios" onGuardar={cambio} onCancelar={volver} />
        ) : (
          <Button type="button" className="w-full" onClick={() => setModo(configurado ? 'ingreso' : 'alta')}>
            {configurado ? 'Editar' : 'Registrar'}
          </Button>
        )}
      </div>
    </section>
  );
}
