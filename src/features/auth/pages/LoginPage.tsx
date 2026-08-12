import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { LogIn, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";

const LoginPage: React.FC = () => {
    const { login, loginWithEmail, currentUser, isAuthorized, loading } = useAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isLoggingIn, setIsLoggingIn] = useState(false);
    const [loginMethod, setLoginMethod] = useState<'google' | 'email'>('google');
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
            setError("Error al iniciar sesión con Google.");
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

    if (loading) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-background">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-surface-accent via-background to-muted px-4 py-12">
            <div className="w-full max-w-md space-y-8">
                <div className="text-center">
                    <img
                        src="/campuslands-logo.svg"
                        alt="CampusLands"
                        className="mx-auto h-28 w-auto sm:h-32"
                    />
                    <p className="mt-4 text-lg text-muted-foreground">
                        Sistema de gestión y proyección
                    </p>
                </div>

                <Card className="border border-border/60 shadow-lg bg-card/95 backdrop-blur-sm">
                    <CardHeader className="space-y-1">
                        <CardTitle className="text-2xl text-center">Bienvenido</CardTitle>
                        <CardDescription className="text-center">
                            Ingresa al panel administrativo
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4 px-8 pb-8">
                        {error && (
                            <Alert variant={error.includes("no está autorizado") ? "default" : "destructive"} className={error.includes("no está autorizado") ? "border-border bg-muted" : ""}>
                                <AlertCircle className="h-4 w-4" />
                                <AlertTitle>{error.includes("no está autorizado") ? "Autorización Requerida" : "Error"}</AlertTitle>
                                <AlertDescription>{error}</AlertDescription>
                            </Alert>
                        )}

                        <Tabs value={loginMethod} onValueChange={(v: any) => setLoginMethod(v)} className="w-full">
                            <TabsList className="grid w-full grid-cols-2 mb-4">
                                <TabsTrigger value="google">Google</TabsTrigger>
                                <TabsTrigger value="email">Correo</TabsTrigger>
                            </TabsList>

                            <TabsContent value="google" className="space-y-4 pt-2">
                                <Button
                                    onClick={handleGoogleLogin}
                                    disabled={isLoggingIn}
                                    variant="outline"
                                    className="h-12 w-full text-lg font-medium transition-all hover:scale-[1.01] bg-card"
                                >
                                    <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="mr-3 h-5 w-5" alt="Google Logo" />
                                    {isLoggingIn ? "Cargando..." : "Continuar con Google"}
                                </Button>
                            </TabsContent>

                            <TabsContent value="email">
                                <form onSubmit={handleEmailLogin} className="space-y-4 pt-2">
                                    <div className="space-y-2 text-sm">
                                        <Input
                                            type="email"
                                            placeholder="correo@ejemplo.com"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            className="h-10"
                                        />
                                        <Input
                                            type="password"
                                            placeholder="Contraseña"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            className="h-10"
                                        />
                                    </div>
                                    <Button
                                        type="submit"
                                        disabled={isLoggingIn}
                                        className="h-11 w-full font-medium"
                                    >
                                        {isLoggingIn ? "Cargando..." : "Entrar con correo"}
                                    </Button>
                                </form>
                            </TabsContent>
                        </Tabs>
                    </CardContent>
                    <CardFooter className="flex flex-col border-t border-border bg-muted/40 p-6 text-center text-[10px] text-muted-foreground rounded-b-lg">
                        <p className="uppercase tracking-widest font-bold">Acceso restringido solo a personal autorizado.</p>
                    </CardFooter>
                </Card>
            </div>
        </div>
    );
};

export default LoginPage;
