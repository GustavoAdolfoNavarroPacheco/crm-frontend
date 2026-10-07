import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithCustomToken } from 'firebase/auth';
import { AlertCircle, ClipboardPaste, FlaskConical, KeyRound, LogOut, ShieldCheck, Timer, UserRound, X } from 'lucide-react';
import { auth } from '@/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { ROLE_LABELS } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { describirTiempo, leerCustomToken, mensajeErrorToken, type InfoToken } from '../data/customToken';

/**
 * Acceso de QA EXCLUSIVO DE DESARROLLO, para verificar el CRM con otros roles sin el popup de Google/Microsoft (que no se
 * puede automatizar). Canjea un custom token (emitido fuera de la app, con la service account del proyecto) por una sesión
 * real de Firebase Auth: el mismo flujo del resto de la app, solo que el token se pega a mano.
 *
 * DECISIÓN DEL DUEÑO DEL PRODUCTO (2026-10-06): se conserva mientras la aplicación siga en desarrollo/pruebas y SE BORRA
 * cuando pase a funcionamiento (producción). Al borrarla: este archivo, `features/auth/data/customToken.ts` (y su prueba), la
 * ruta `/dev-login` y su import en App.tsx, la prueba `src/lib/devLoginSoloEnDesarrollo.test.ts` y el paso «Sin acceso de QA en
 * el build» de .github/workflows/ci.yml.
 *
 * Nunca llega a producción: App.tsx solo la monta con `import.meta.env.DEV` (Vite elimina la rama en `npm run build`), y una
 * prueba y el CI lo comprueban.
 */

/** Cada cuánto se recalcula «le quedan N min» al token pegado. */
const REFRESCO_MS = 15_000;

const COLOR_ESTADO: Record<InfoToken['estado'], string> = {
  vacio: '',
  vigente: 'bg-primary/10 text-primary',
  vencido: 'bg-destructive/10 text-destructive',
  malformado: 'bg-destructive/10 text-destructive',
};

function textoEstado(info: InfoToken): string {
  switch (info.estado) {
    case 'vigente':
      return `Vigente · vence en ${describirTiempo(info.segundosRestantes ?? 0)}`;
    case 'vencido':
      return `Vencido ${describirTiempo(info.segundosRestantes ?? 0)}`;
    case 'malformado':
      return 'No parece un custom token de Firebase';
    default:
      return '';
  }
}

export default function DevLoginPage() {
  const { currentUser, roles, isAuthorized, logout } = useAuth();
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);

  // El tiempo restante del token se va actualizando solo mientras la página está abierta.
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), REFRESCO_MS);
    return () => clearInterval(id);
  }, []);

  const info = useMemo(() => leerCustomToken(token, ahora), [token, ahora]);
  const puedeEntrar = info.estado === 'vigente' && !entrando;

  const entrar = async () => {
    if (!puedeEntrar) return;
    setError(null);
    setAviso(null);
    setEntrando(true);
    try {
      await signInWithCustomToken(auth, token.replace(/\s+/g, ''));
      navigate('/', { replace: true });
    } catch (err) {
      console.error('Dev login error:', err);
      setError(mensajeErrorToken(err));
      setEntrando(false);
    }
  };

  const pegarDelPortapapeles = async () => {
    setError(null);
    setAviso(null);
    try {
      setToken(await navigator.clipboard.readText());
    } catch {
      setAviso('El navegador no permitió leer el portapapeles. Pega el token con Ctrl+V dentro del recuadro.');
    }
  };

  const cerrarSesion = async () => {
    setError(null);
    try {
      await logout();
    } catch (err) {
      console.error('Dev login: no se pudo cerrar la sesión', err);
      setError('No se pudo cerrar la sesión actual. Inténtalo de nuevo.');
    }
  };

  return (
    <div className="fondo-textura flex min-h-screen w-full items-center justify-center bg-surface-accent px-4 py-10">
      <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
        <ThemeToggle className="sombra-suave border-transparent bg-card/80 text-foreground backdrop-blur-xs hover:bg-card" />
      </div>

      <main className="w-full max-w-xl space-y-5">
        <header className="space-y-3 text-center">
          <img src="/login-icon.svg" alt="CampusLands" className="mx-auto h-24 w-auto" />
          <span className="sombra-suave inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            Solo desarrollo — temporal
          </span>
        </header>

        <Card className="sombra-elevada border-0 bg-card">
          <CardHeader className="space-y-1 pb-4 text-center">
            <CardTitle className="text-2xl font-bold tracking-tight">Acceso de QA</CardTitle>
            <CardDescription className="mx-auto max-w-md text-sm">
              Entra con otra cuenta pegando su custom token para probar la app con otros roles.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5 px-6 pb-6 sm:px-8">
            {/* Sesión actual: para saber con qué cuenta se está probando y poder cambiarla. */}
            {currentUser && (
              <section aria-label="Sesión actual" className="sombra-hundida flex flex-wrap items-center gap-3 rounded-lg bg-muted/50 p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Sesión actual</p>
                  <p className="truncate text-sm font-medium text-foreground">{currentUser.email ?? currentUser.uid}</p>
                  <p className="mt-0.5 flex flex-wrap gap-1">
                    {isAuthorized && roles.length > 0 ? (
                      roles.map((r) => (
                        <span key={r} className="sombra-suave rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-foreground">
                          {ROLE_LABELS[r]}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-muted-foreground">Sin acceso autorizado</span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => navigate('/')} className="sombra-suave h-9 border-0 bg-card">
                    Ir al CRM
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={cerrarSesion} className="sombra-suave h-9 gap-1.5 border-0 bg-card" aria-label="Cerrar la sesión actual">
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Cerrar
                  </Button>
                </div>
              </section>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void entrar();
              }}
              className="space-y-3"
            >
              <div className="flex items-end justify-between gap-2">
                <Label htmlFor="dev-login-token" className="text-sm font-medium">
                  Custom token
                </Label>
                <div className="flex gap-1.5">
                  <Button type="button" variant="outline" size="sm" onClick={pegarDelPortapapeles} className="sombra-suave h-8 gap-1.5 border-0 bg-card text-xs">
                    <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" /> Pegar
                  </Button>
                  {token && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => { setToken(''); setError(null); setAviso(null); }}
                      className="h-8 gap-1 text-xs text-muted-foreground"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" /> Limpiar
                    </Button>
                  )}
                </div>
              </div>

              <Textarea
                id="dev-login-token"
                value={token}
                onChange={(e) => { setToken(e.target.value); setError(null); setAviso(null); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    void entrar();
                  }
                }}
                placeholder="eyJhbGciOiJSUzI1NiIs…"
                rows={5}
                spellCheck={false}
                autoComplete="off"
                aria-describedby="dev-login-estado"
                className="sombra-hundida resize-none border-0 bg-muted/50 font-mono text-xs leading-relaxed"
              />

              {/* Lo que dice el token ANTES de enviarlo: a quién pertenece y cuánto le queda. */}
              <div id="dev-login-estado" aria-live="polite" className="min-h-7">
                {info.estado !== 'vacio' && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className={cn('sombra-suave inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', COLOR_ESTADO[info.estado])}>
                      <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                      {textoEstado(info)}
                    </span>
                    {info.uid && (
                      <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                        <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="sr-only">Cuenta</span>
                        <span className="truncate font-mono text-foreground" title={info.uid}>{info.uid}</span>
                        {info.claims && Object.keys(info.claims).length > 0 && (
                          <>
                            <ShieldCheck className="ml-1.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="sr-only">Claims</span>
                            <span className="truncate font-mono" title={JSON.stringify(info.claims)}>{Object.keys(info.claims).join(', ')}</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {aviso && (
                <Alert className="sombra-suave border-0 bg-muted">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{aviso}</AlertDescription>
                </Alert>
              )}
              {error && (
                <Alert variant="destructive" role="alert" className="sombra-suave border-0 bg-destructive/10">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" disabled={!puedeEntrar} className="h-11 w-full text-sm font-medium shadow-xs">
                {entrando ? 'Entrando…' : 'Entrar con este token'}
              </Button>
              <p className="text-center text-xs text-muted-foreground">Ctrl + Enter para entrar · Los tokens duran 1 hora</p>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
