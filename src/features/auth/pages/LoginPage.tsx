import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

const LoginPage: React.FC = () => {
    const { login, loginWithMicrosoft, loginWithEmail, currentUser, isAuthorized, loading, pendingLinkEmail } = useAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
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
        if (currentUser && isAuthorized) {
            navigate(from, { replace: true });
        } else if (currentUser && !isAuthorized) {
            setError("Tu usuario no está autorizado para acceder. Contacta con el administrador.");
        }
    }, [currentUser, isAuthorized, navigate, from]);

    const handleGoogleLogin = async () => {
        setError(null);
        setIsLoggingIn(true);
        try {
            await login();
        } catch (err: any) {
            console.error(err);
            if (err?.code === 'auth/popup-closed-by-user') {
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
        } catch (err: any) {
            console.error(err);
            if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
                // Operación cancelada por el usuario al cerrar la ventana emergente
            } else if (err?.code === 'auth/popup-blocked') {
                setError("Tu navegador bloqueó la ventana emergente. Permite las ventanas emergentes para este sitio e intenta de nuevo.");
            } else if (err?.code === 'auth/account-exists-with-different-credential') {
                setError("Este correo ya tiene cuenta con otro método de acceso. Entra una última vez con Google o con tu contraseña: vincularemos Microsoft automáticamente y después podrás usarlo siempre.");
            } else if (err?.code === 'auth/unauthorized-domain') {
                setError("Este dominio no está autorizado en Firebase Authentication.");
            } else {
                setError("Error al iniciar sesión con Microsoft. Verifica que el proveedor esté configurado.");
            }
            setIsLoggingIn(false);
        }
    };

    const handleEmailLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || !password) {
            setError("Por favor ingresa correo y contraseña.");
            return;
        }

        setError(null);
        setIsLoggingIn(true);
        try {
            await loginWithEmail(email, password);
        } catch (err: any) {
            console.error(err);
            if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found') {
                setError("Credenciales inválidas.");
            } else {
                setError("Error al iniciar sesión. Verifica tus datos.");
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
        <div className="relative flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-surface-accent via-background to-muted px-4 py-12">
            {/* ========================================== */}
            {/* BOTÓN THEME TOGGLE (ESQUINA SUPERIOR DERECHA) */}
            {/* ========================================== */}
            <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
                <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-sm" />
            </div>

            <div className="w-full max-w-md space-y-6">
                {/* LOGO E IDENTIFICACIÓN DE MARCA */}
                <div className="text-center">
                    <img
                        src="/campuslands-logo.svg"
                        alt="CampusLands"
                        className="mx-auto h-28 w-auto sm:h-32"
                    />
                    <p className="mt-4 text-sm text-muted-foreground">
                        Sistema de gestión y proyección
                    </p>
                </div>

                <Card className="border border-border/60 shadow-lg bg-card/95 backdrop-blur-sm">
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
                        {/* SECCIÓN 2: FORMULARIO MANUAL               */}
                        {/* ========================================== */}
                        <form onSubmit={handleEmailLogin} className="space-y-3">
                            <div className="space-y-2">
                                <Input
                                    type="email"
                                    placeholder="correo@ejemplo.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="h-10 text-sm"
                                    disabled={isLoggingIn}
                                    required
                                />
                                <Input
                                    type="password"
                                    placeholder="Contraseña"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="h-10 text-sm"
                                    disabled={isLoggingIn}
                                    required
                                />
                            </div>
                            <Button
                                type="submit"
                                disabled={isLoggingIn}
                                className="h-11 w-full font-medium transition-all"
                            >
                                {isLoggingIn ? "Cargando..." : "Iniciar sesión"}
                            </Button>
                        </form>

                        {/* ========================================== */}
                        {/* SECCIÓN 3: SEPARADOR VISUAL                */}
                        {/* ========================================== */}
                        <div className="relative py-2">
                            <div className="absolute inset-0 flex items-center">
                                <span className="w-full border-t border-border" />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                                <span className="bg-card px-3 text-muted-foreground font-medium">o</span>
                            </div>
                        </div>

                        {/* ========================================== */}
                        {/* SECCIÓN 4: BOTONES SSO / SOCIAL LOGIN       */}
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
