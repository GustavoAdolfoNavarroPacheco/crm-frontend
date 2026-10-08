import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { guiaInicial } from "@/lib/rutaInicial";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { GhostFibersBackground } from "@/features/auth/components/GhostFibersBackground";
import { MENSAJE_ACCESO_NO_VERIFICADO, MENSAJE_NO_AUTORIZADO } from "@/lib/mensajesAcceso";

const LoginPage: React.FC = () => {
    const { login, loginWithMicrosoft, currentUser, isAuthorized, loading, accesoNoVerificado, pendingLinkEmail, roles } = useAuth();
    const [error, setError] = useState<string | null>(null);
    const [isLoggingIn, setIsLoggingIn] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();

    const from = location.state?.from?.pathname || "/";
    const initialError = location.state?.error;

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
            // Un rol de área (IA Academy/Tech Leap/Hubux) siempre entra por su Guía, aunque
            // venga de otra URL guardada: es la primera pantalla que debe ver al iniciar sesión.
            navigate(guiaInicial(roles) ?? from, { replace: true });
        } else if (currentUser && accesoNoVerificado) {
            setError(MENSAJE_ACCESO_NO_VERIFICADO);
        } else if (currentUser && !isAuthorized) {
            setError(MENSAJE_NO_AUTORIZADO);
        }
    }, [currentUser, isAuthorized, accesoNoVerificado, loading, navigate, from, roles]);

    const handleGoogleLogin = async () => {
        setError(null);
        setIsLoggingIn(true);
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
            setIsLoggingIn(false);
        }
    };

    const handleMicrosoftLogin = async () => {
        setError(null);
        setIsLoggingIn(true);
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
            setIsLoggingIn(false);
        }
    };

    // El aviso de vinculación y el de autorización son informativos, no fallos.
    const isNotice = !!error && (error.includes("no está autorizado") || !!pendingLinkEmail);

    if (loading) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-background">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            </div>
        );
    }

    return (
        <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
            <GhostFibersBackground />

            {/* ========================================== */}
            {/* BOTÓN THEME TOGGLE (ESQUINA SUPERIOR DERECHA) */}
            {/* ========================================== */}
            <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
                <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-xs text-foreground" />
            </div>

            <div className="relative z-10 w-full max-w-md space-y-6">
                {/* LOGO E IDENTIFICACIÓN DE MARCA */}
                <div className="text-center">
                    <img
                        src="/login-icon.svg"
                        alt="CampusLands"
                        className="mx-auto h-60 w-auto sm:h-72"
                    />
                    {/* En oscuro, este texto vive directo sobre el fondo animado (Ghost Fibers)
                        en vez de sobre bg-card/bg-background — ahí text-muted-foreground (gris
                        claro) pierde contraste contra los listones de luz más brillantes. Se
                        sube a un tono casi blanco + sombra sutil solo en dark, para que siga
                        siendo legible sin importar qué parte del fondo quede detrás. */}
                    <p className="mt-4 text-sm text-muted-foreground dark:text-foreground/90 dark:[text-shadow:0_2px_8px_rgba(0,0,0,0.85)]">
                        Sistema de gestión y proyección
                    </p>
                </div>

                <Card className="border border-border/60 shadow-lg bg-card/95 backdrop-blur-xs">
                    {/* ========================================== */}
                    {/* SECCIÓN 1: ENCABEZADO                      */}
                    {/* ========================================== */}
                    <CardHeader className="space-y-1 pb-4 text-center">
                        <CardTitle className="text-2xl font-bold tracking-tight">Bienvenido</CardTitle>
                        <CardDescription className="text-sm text-muted-foreground">
                            Ingresa a tu cuenta para continuar
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-4 px-6 sm:px-8 pb-6">
                        {error && (
                            <Alert variant={isNotice ? "default" : "destructive"} className={isNotice ? "border-border bg-muted" : ""}>
                                <AlertCircle className="h-4 w-4" />
                                <AlertTitle>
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
                        <div className="space-y-2.5">
                            <Button
                                type="button"
                                onClick={handleGoogleLogin}
                                disabled={isLoggingIn}
                                variant="outline"
                                className="h-11 w-full text-sm font-medium transition-all hover:bg-accent hover:text-accent-foreground bg-card border-border"
                            >
                                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="mr-2.5 h-4 w-4" alt="Google Logo" />
                                Continuar con Google
                            </Button>

                            <Button
                                type="button"
                                onClick={handleMicrosoftLogin}
                                disabled={isLoggingIn}
                                variant="outline"
                                className="h-11 w-full text-sm font-medium transition-all hover:bg-accent hover:text-accent-foreground bg-card border-border"
                            >
                                <svg className="mr-2.5 h-4 w-4" viewBox="0 0 23 23" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path fill="#F35325" d="M1 1h10v10H1z"/>
                                    <path fill="#81BC06" d="M12 1h10v10H12z"/>
                                    <path fill="#05A6F0" d="M1 12h10v10H1z"/>
                                    <path fill="#FFBA08" d="M12 12h10v10H12z"/>
                                </svg>
                                Continuar con Microsoft
                            </Button>
                        </div>
                    </CardContent>

                    <CardFooter className="flex flex-col border-t border-border bg-muted/40 p-5 text-center text-[10px] text-muted-foreground rounded-b-lg">
                        <p className="uppercase tracking-widest font-bold">Acceso restringido solo a personal autorizado.</p>
                    </CardFooter>
                </Card>
            </div>
        </div>
    );
};

export default LoginPage;
