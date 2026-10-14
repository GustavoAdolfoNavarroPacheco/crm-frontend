import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { guiaInicial } from "@/lib/rutaInicial";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { GhostFibersBackground } from "@/features/auth/components/GhostFibersBackground";
import { FondoAcceso } from "@/features/auth/components/FondoAcceso";
import { BotonAcceso, ICONO_PROVEEDOR } from "@/features/auth/components/BotonAcceso";
import { IngresoExitoso } from "@/features/auth/components/IngresoExitoso";
import { useEsEscritorio } from "@/hooks/useEsEscritorio";
import { MENSAJE_ACCESO_NO_VERIFICADO, MENSAJE_NO_AUTORIZADO } from "@/lib/mensajesAcceso";

type Proveedor = "google" | "microsoft";

/** Cada cuadro del logo de Microsoft se desplaza un poco hacia afuera con el cursor encima del botón (`group` de BotonAcceso). */
const CUADRO_MICROSOFT = "transition-transform duration-300 ease-out motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0";

/* El login tiene una apariencia FIJA (ver src/lib/tema.ts): no ofrece cambiar de tema. El panel de marca (izquierda) usa los tokens del
   tema, que en el login siempre son los de Cobalto. El panel de acceso (derecha) es siempre claro: su paleta son los tokens `--acceso-*`
   de `.acceso-claro` (index.css), que se leen como `hsl(var(--acceso-…))` porque las utilidades `bg-background`, `text-foreground`… se
   resuelven en la raíz y darían los colores oscuros de Cobalto. */
const LoginPage: React.FC = () => {
    const { login, loginWithMicrosoft, currentUser, isAuthorized, loading, accesoNoVerificado, pendingLinkEmail, roles } = useAuth();
    const [error, setError] = useState<string | null>(null);
    // Proveedor con el que se está accediendo (null = ninguno): ese botón muestra «Conectando…» y el otro se apaga.
    const [proveedor, setProveedor] = useState<Proveedor | null>(null);
    const isLoggingIn = proveedor !== null;
    const navigate = useNavigate();
    const location = useLocation();
    // El fondo animado vive en el panel de marca, que solo existe en escritorio: en móvil ni se crea el contexto WebGL.
    const esEscritorio = useEsEscritorio();

    const from = location.state?.from?.pathname || "/";
    const initialError = location.state?.error;

    // Acceso concedido = el servidor ya confirmó que el correo está autorizado (no basta con haberse autenticado con el proveedor).
    const accesoConcedido = !loading && !!currentUser && isAuthorized;
    // Solo se celebra el ingreso hecho desde esta página. Abrir /login con la sesión ya abierta entra directo, como siempre.
    const animarIngreso = accesoConcedido && proveedor !== null;
    // Un rol de área (IA Academy/Tech Leap/Hubux) siempre entra por su Guía, aunque venga de otra URL guardada: es la primera
    // pantalla que debe ver al iniciar sesión.
    const destino = guiaInicial(roles) ?? from;

    useEffect(() => {
        if (initialError) {
            setError(initialError);
        }
    }, [initialError]);

    useEffect(() => {
        // Mientras el servidor no confirma el acceso (`loading`) no hay veredicto: decidir antes mostraba «no autorizado»
        // durante la lectura del documento, y después la persona entraba sin ningún error que lo explicara.
        if (loading) return;
        if (currentUser && isAuthorized) {
            // Si la persona acaba de ingresar aquí, la pantalla de ingreso exitoso navega al terminar (ver IngresoExitoso); si no, entra directo.
            if (!animarIngreso) navigate(destino, { replace: true });
        } else if (currentUser && accesoNoVerificado) {
            setError(MENSAJE_ACCESO_NO_VERIFICADO);
            // La cuenta se autenticó pero no hay acceso: los botones vuelven a estar disponibles para intentar con otra cuenta.
            setProveedor(null);
        } else if (currentUser && !isAuthorized) {
            setError(MENSAJE_NO_AUTORIZADO);
            setProveedor(null);
        }
    }, [currentUser, isAuthorized, accesoNoVerificado, loading, navigate, destino, animarIngreso]);

    const handleGoogleLogin = async () => {
        setError(null);
        setProveedor("google");
        try {
            await login();
        } catch (err: unknown) {
            console.error(err);
            const codigo = (err as { code?: string } | null)?.code;
            if (codigo === 'auth/popup-closed-by-user') {
                // Operación cancelada por el usuario al cerrar la ventana emergente
            } else {
                setError("Error al iniciar sesión con Google.");
            }
            setProveedor(null);
        }
    };

    const handleMicrosoftLogin = async () => {
        setError(null);
        setProveedor("microsoft");
        try {
            await loginWithMicrosoft();
        } catch (err: unknown) {
            console.error(err);
            const codigo = (err as { code?: string } | null)?.code;
            if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') {
                // Operación cancelada por el usuario al cerrar la ventana emergente
            } else if (codigo === 'auth/popup-blocked') {
                setError("Tu navegador bloqueó la ventana emergente. Permite las ventanas emergentes para este sitio e intenta de nuevo.");
            } else if (codigo === 'auth/account-exists-with-different-credential') {
                setError("Este correo ya tiene cuenta con otro método de acceso. Entra una última vez con Google o con tu contraseña: vincularemos Microsoft automáticamente y después podrás usarlo siempre.");
            } else if (codigo === 'auth/unauthorized-domain') {
                setError("Este dominio no está autorizado en Firebase Authentication.");
            } else {
                setError("Error al iniciar sesión con Microsoft. Verifica que el proveedor esté configurado.");
            }
            setProveedor(null);
        }
    };

    // El aviso de vinculación y el de autorización son informativos, no fallos.
    const isNotice = !!error && (error.includes("no está autorizado") || !!pendingLinkEmail);

    if (loading) {
        // Tras elegir un proveedor, el servidor aún confirma que el correo tenga acceso: se dice, en lugar de un spinner mudo.
        if (proveedor !== null) {
            return (
                <div role="status" className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-background text-foreground animate-in fade-in-0 duration-300 motion-reduce:animate-none">
                    <Loader2 className="h-10 w-10 animate-spin text-[hsl(var(--marca))]" aria-hidden="true" />
                    <p className="text-sm text-muted-foreground">Verificando tu acceso…</p>
                </div>
            );
        }
        return (
            <div className="flex h-screen w-full items-center justify-center bg-background">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            </div>
        );
    }

    // Ingreso exitoso: reemplaza a la página (así tampoco sigue corriendo el fondo animado) y, al terminar, entra al CRM.
    if (animarIngreso) {
        return <IngresoExitoso nombre={currentUser?.displayName} onTerminar={() => navigate(destino, { replace: true })} />;
    }

    return (
        <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            {/* ========================================== */}
            {/* PANEL DE MARCA (solo escritorio)           */}
            {/* ========================================== */}
            <aside className="relative hidden overflow-hidden bg-sidebar lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
                {esEscritorio && <GhostFibersBackground />}
                {/* Velo para que el texto se lea sobre las fibras más brillantes. */}
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/45 to-background/85" />

                <header className="relative z-10">
                    {/* Solo el nombre (sin el casco): el ícono queda para la versión móvil. */}
                    <img src="/campuslands-texto.svg" alt="Campuslands" className="logo-marca h-9 w-auto xl:h-10" />
                </header>

                <div className="relative z-10 max-w-xl space-y-5">
                    {/* Sobre las fibras animadas el texto secundario sube a text-foreground/85: así se lee (≥ 4,5:1) incluso donde pasa la fibra más brillante. */}
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-foreground/85">Plataforma interna</p>
                    <h2 className="text-4xl font-bold leading-[1.1] tracking-tight text-foreground xl:text-6xl">
                        Todo el trabajo del equipo, en un solo lugar.
                    </h2>
                    <p className="max-w-md text-base leading-relaxed text-foreground/85 xl:text-lg">
                        Empresas, proyectos, talento y formación conectados, para decidir con información al día.
                    </p>
                </div>

                <p className="relative z-10 text-xs text-muted-foreground">© {new Date().getFullYear()} Campuslands</p>
            </aside>

            {/* ========================================== */}
            {/* PANEL DE ACCESO                            */}
            {/* ========================================== */}
            <main className="acceso-claro relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[hsl(var(--acceso-fondo))] px-4 py-12 sm:px-10">
                <FondoAcceso />

                {/* En escritorio solo se ve la tarjeta (el logo y el © son de móvil): sin separación para que quede centrada. */}
                <div className="relative w-full max-w-md space-y-6 lg:space-y-0">
                    {/* Solo el ícono (sin el texto): el nombre queda para el panel de marca de escritorio. */}
                    <img src="/campuslands-icon-vertical.svg" alt="Campuslands" className="logo-marca mx-auto h-14 w-auto lg:hidden" />

                    <div className="animate-in fade-in-0 slide-in-from-bottom-4 fill-mode-backwards rounded-3xl border border-[hsl(var(--acceso-borde)/0.6)] bg-[hsl(var(--acceso-tarjeta))] p-6 shadow-[0_28px_70px_-28px_hsl(var(--acceso-azul)/0.4)] duration-700 motion-reduce:animate-none sm:p-10">
                        <div className="space-y-2">
                            <h1 className="text-4xl font-bold tracking-tight text-[hsl(var(--acceso-texto))] sm:text-[2.5rem]">Inicia sesión</h1>
                            <p className="text-balance text-sm leading-relaxed text-[hsl(var(--acceso-texto-suave))]">
                                Entra con tu cuenta corporativa para continuar.
                            </p>
                        </div>

                        <div className="mt-8 space-y-5">
                            {error && (
                                <Alert
                                    variant={isNotice ? "default" : "destructive"}
                                    className={isNotice
                                        ? "border-[hsl(var(--acceso-borde))] bg-[hsl(var(--acceso-borde)/0.35)] text-[hsl(var(--acceso-texto))] [&>svg]:text-[hsl(var(--acceso-texto))]"
                                        : "border-[hsl(var(--acceso-error)/0.4)] dark:border-[hsl(var(--acceso-error)/0.4)] text-[hsl(var(--acceso-error))] [&>svg]:text-[hsl(var(--acceso-error))]"}
                                >
                                    <AlertCircle className="h-4 w-4" />
                                    {/* `text-inherit`: los h1-h6 de la base llevan el color claro de la raíz (Cobalto), que sobre la tarjeta blanca no se ve. */}
                                    <AlertTitle className="text-inherit">
                                        {error.includes("no está autorizado")
                                            ? "Autorización Requerida"
                                            : pendingLinkEmail
                                                ? "Un paso más"
                                                : "Error"}
                                    </AlertTitle>
                                    <AlertDescription>{error}</AlertDescription>
                                </Alert>
                            )}

                            {/* ========================================== */}
                            {/* BOTONES SSO / SOCIAL LOGIN                 */}
                            {/* ========================================== */}
                            <div className="space-y-3">
                                <BotonAcceso
                                    icono={<img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className={ICONO_PROVEEDOR} alt="" aria-hidden="true" />}
                                    etiqueta="Continuar con Google"
                                    etiquetaCargando="Conectando con Google…"
                                    cargando={proveedor === "google"}
                                    deshabilitado={isLoggingIn}
                                    onClick={handleGoogleLogin}
                                    retrasoEntrada={250}
                                />

                                <BotonAcceso
                                    icono={
                                        <svg className="h-4 w-4 shrink-0" viewBox="0 0 23 23" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                            <path className={CUADRO_MICROSOFT + " group-hover:-translate-x-px group-hover:-translate-y-px"} fill="#F35325" d="M1 1h10v10H1z"/>
                                            <path className={CUADRO_MICROSOFT + " group-hover:translate-x-px group-hover:-translate-y-px"} fill="#81BC06" d="M12 1h10v10H12z"/>
                                            <path className={CUADRO_MICROSOFT + " group-hover:-translate-x-px group-hover:translate-y-px"} fill="#05A6F0" d="M1 12h10v10H1z"/>
                                            <path className={CUADRO_MICROSOFT + " group-hover:translate-x-px group-hover:translate-y-px"} fill="#FFBA08" d="M12 12h10v10H12z"/>
                                        </svg>
                                    }
                                    etiqueta="Continuar con Microsoft"
                                    etiquetaCargando="Conectando con Microsoft…"
                                    cargando={proveedor === "microsoft"}
                                    deshabilitado={isLoggingIn}
                                    onClick={handleMicrosoftLogin}
                                    retrasoEntrada={350}
                                />

                                {/* Aviso para lectores de pantalla: el texto del botón cambia, pero no siempre se anuncia solo. */}
                                <p role="status" className="sr-only">{proveedor ? `Conectando con ${proveedor === "google" ? "Google" : "Microsoft"}…` : ""}</p>
                            </div>
                        </div>

                        {/* Separador decorativo de la maqueta: no ofrece otra forma de acceso, así que los lectores de pantalla lo ignoran. */}
                        <div aria-hidden="true" className="my-6 flex items-center gap-4 text-xs text-[hsl(var(--acceso-texto-suave))]">
                            <span className="h-px flex-1 bg-[hsl(var(--acceso-borde))]" />
                            o
                            <span className="h-px flex-1 bg-[hsl(var(--acceso-borde))]" />
                        </div>

                        <div className="flex items-start gap-3 rounded-2xl bg-[hsl(var(--acceso-azul)/0.07)] p-4 text-xs leading-relaxed text-[hsl(var(--acceso-texto-suave))]">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[hsl(var(--acceso-azul)/0.12)] text-[hsl(var(--acceso-azul))]">
                                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <p>
                                El acceso es solo para personal autorizado. Si tu cuenta no puede entrar, pide a un administrador que habilite tu correo.
                            </p>
                        </div>
                    </div>

                    <p className="text-center text-xs text-[hsl(var(--acceso-texto-suave))] lg:hidden">© {new Date().getFullYear()} Campuslands</p>
                </div>
            </main>
        </div>
    );
};

export default LoginPage;
