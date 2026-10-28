import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { guiaInicial } from "@/lib/rutaInicial";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BotonAcceso, ICONO_PROVEEDOR } from "@/features/auth/components/BotonAcceso";
import { IngresoExitoso } from "@/features/auth/components/IngresoExitoso";
import { MENSAJE_ACCESO_NO_VERIFICADO, MENSAJE_NO_AUTORIZADO } from "@/lib/mensajesAcceso";

type Proveedor = "google" | "microsoft";

/** Cada cuadro del logo de Microsoft se desplaza un poco hacia afuera con el cursor encima del botón (`group` de BotonAcceso). */
const CUADRO_MICROSOFT = "transition-transform duration-300 ease-out motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0";

/* El login tiene una apariencia FIJA (ver src/lib/tema.ts): no ofrece cambiar de tema. Toda la página es clara y usa los tokens
   `--acceso-*` de `.acceso-claro` (index.css), que se leen como `hsl(var(--acceso-…))` porque las utilidades `bg-background`,
   `text-foreground`… se resuelven en la raíz y darían los colores oscuros de Cobalto.
   Dos paneles: a la izquierda la marca (blanco, solo en escritorio) y a la derecha una tarjeta con únicamente los dos accesos corporativos. */
const LoginPage: React.FC = () => {
    const { login, loginWithMicrosoft, currentUser, isAuthorized, loading, accesoNoVerificado, pendingLinkEmail, roles } = useAuth();
    const [error, setError] = useState<string | null>(null);
    // Proveedor con el que se está accediendo (null = ninguno): ese botón muestra «Conectando…» y el otro se apaga.
    const [proveedor, setProveedor] = useState<Proveedor | null>(null);
    const isLoggingIn = proveedor !== null;
    const navigate = useNavigate();
    const location = useLocation();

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
        <div className="acceso-claro min-h-screen bg-[hsl(var(--acceso-fondo))] text-[hsl(var(--acceso-texto))] lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            {/* ========================================== */}
            {/* PANEL DE MARCA (solo escritorio)           */}
            {/* ========================================== */}
            <aside className="relative hidden overflow-hidden bg-gradient-to-br from-[hsl(var(--acceso-tarjeta))] via-[hsl(var(--acceso-tarjeta))] to-[hsl(var(--acceso-azul)/0.14)] lg:flex lg:flex-col lg:justify-between lg:gap-8 lg:p-10 xl:p-14">
                {/* Adorno: manchas de color suaves y una línea de acento a la derecha que separa los paneles. */}
                <span aria-hidden="true" className="pointer-events-none absolute -left-28 -top-28 h-80 w-80 rounded-[50%] bg-[hsl(var(--acceso-azul)/0.14)] blur-3xl" />
                <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-[50%] bg-[hsl(var(--acceso-verde)/0.14)] blur-3xl" />
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-[hsl(var(--acceso-azul)/0.35)] to-transparent" />

                <header className="relative">
                    {/* Solo el nombre (sin el casco): el casco es el protagonista del centro del panel. */}
                    <img src="/campuslands-texto.svg" alt="Campuslands" className="logo-marca h-9 w-auto xl:h-10" />
                </header>

                <div className="relative mx-auto flex max-w-md flex-col items-center text-center">
                    {/* Resplandor azul detrás del casco; el casco flota despacio y su sombra se encoge cuando sube (keyframes en index.css). */}
                    <span aria-hidden="true" className="absolute top-0 h-48 w-48 rounded-[50%] bg-[hsl(var(--acceso-azul)/0.28)] blur-3xl xl:h-56 xl:w-56" />
                    <div className="relative drop-shadow-[0_22px_26px_hsl(var(--acceso-azul)/0.35)]">
                        <img src="/campuslands-icon-vertical.svg" alt="" aria-hidden="true" className="logo-marca h-28 w-auto animate-flotar-logo motion-reduce:animate-none xl:h-36" />
                    </div>
                    <span aria-hidden="true" className="relative mt-4 h-4 w-36 animate-sombra-logo rounded-[50%] bg-[hsl(var(--acceso-azul)/0.3)] blur-md motion-reduce:animate-none xl:w-44" />
                    <p className="relative mt-8 text-xs font-semibold uppercase tracking-[0.22em] text-[hsl(var(--acceso-azul))]">CRM Campuslands</p>
                    <h2 className="relative mt-3 text-balance bg-gradient-to-br from-[hsl(var(--acceso-texto))] via-[hsl(var(--acceso-boton-claro))] to-[hsl(var(--acceso-azul))] bg-clip-text text-3xl font-bold leading-[1.12] tracking-tight text-transparent xl:text-5xl">
                        Tus clientes, tu equipo y tus proyectos, conectados en un solo lugar.
                    </h2>
                    <p className="relative mt-5 text-balance text-base leading-relaxed text-[hsl(var(--acceso-texto-suave))] xl:text-lg">
                        Una sola plataforma para que todo el equipo decida con información al día.
                    </p>
                </div>

                <p className="relative text-sm text-[hsl(var(--acceso-texto-suave))]">© {new Date().getFullYear()} Campuslands</p>
            </aside>

            {/* ========================================== */}
            {/* PANEL DE ACCESO                            */}
            {/* ========================================== */}
            <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[hsl(var(--acceso-fondo))] via-[hsl(var(--acceso-fondo))] to-[hsl(var(--acceso-azul)/0.16)] px-4 py-12 sm:px-10">
                <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-[50%] bg-[hsl(var(--acceso-azul)/0.16)] blur-3xl" />
                <span aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-1/4 h-80 w-80 rounded-[50%] bg-[hsl(var(--acceso-verde)/0.12)] blur-3xl" />
                <div className="relative w-full max-w-lg space-y-6 lg:space-y-0">
                    {/* Solo en móvil: en escritorio la marca está en el panel de la izquierda. */}
                    <img src="/campuslands-icon-vertical.svg" alt="Campuslands" className="logo-marca mx-auto h-14 w-auto lg:hidden" />

                    <div className="animate-in fade-in-0 slide-in-from-bottom-4 fill-mode-backwards relative overflow-hidden rounded-3xl border border-[hsl(var(--acceso-borde)/0.7)] bg-gradient-to-b from-[hsl(var(--acceso-tarjeta))] to-[hsl(var(--acceso-fondo)/0.7)] p-7 shadow-[0_2px_6px_-2px_hsl(var(--acceso-texto)/0.1),0_24px_48px_-20px_hsl(var(--acceso-texto)/0.25),0_50px_100px_-40px_hsl(var(--acceso-azul)/0.6)] duration-700 motion-reduce:animate-none sm:p-12">
                        {/* Línea de acento en el borde superior de la tarjeta. */}
                        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[hsl(var(--acceso-azul))] via-[hsl(var(--acceso-boton-claro))] to-[hsl(var(--acceso-verde))]" />
                        <div className="space-y-3">
                            <h1 className="bg-gradient-to-r from-[hsl(var(--acceso-texto))] via-[hsl(var(--acceso-boton-claro))] to-[hsl(var(--acceso-azul))] bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl">Bienvenido de nuevo</h1>
                            <p className="text-balance text-base leading-relaxed text-[hsl(var(--acceso-texto-suave))] sm:text-lg">
                                Entra con tu cuenta corporativa para seguir con tu trabajo.
                            </p>
                        </div>

                        <div className="mt-9 space-y-5">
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
                            {/* BOTONES SSO: la única forma de entrar      */}
                            {/* ========================================== */}
                            <div className="space-y-4">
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

                        <p className="mt-8 border-t border-[hsl(var(--acceso-borde)/0.7)] pt-6 text-balance text-center text-sm leading-relaxed text-[hsl(var(--acceso-texto-suave))]">
                            El acceso es solo para personal autorizado. Si tu cuenta no puede entrar, pide a un administrador que habilite tu correo.
                        </p>
                    </div>

                    <p className="text-center text-xs text-[hsl(var(--acceso-texto-suave))] lg:hidden">© {new Date().getFullYear()} Campuslands</p>
                </div>
            </main>
        </div>
    );
};

export default LoginPage;
