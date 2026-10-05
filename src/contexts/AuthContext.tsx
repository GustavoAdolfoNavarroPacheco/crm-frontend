import React, { createContext, useContext, useEffect, useState } from "react";
import {
    User,
    OAuthCredential,
    onAuthStateChanged,
    signInWithPopup,
    linkWithCredential,
    linkWithPopup,
    reauthenticateWithPopup,
    GoogleAuthProvider,
    OAuthProvider,
    signOut
} from "firebase/auth";
import { toast } from '@/lib/toast';
import { doc, onSnapshot } from "firebase/firestore";
import type { FirebaseError } from "firebase/app";
import { auth, db } from "../firebase";
import { RoleSlug, normalizeRoles, hasFullServiceAccess, hasRestrictedView, canManageUsers as canManageUsersFn, canModifyEmpresas as canModifyEmpresasFn } from "@/lib/permissions";

interface Permissions {
    roles: RoleSlug[];
    isCotizador: boolean;
}

interface AuthContextType {
    currentUser: User | null;
    isAuthorized: boolean;
    roles: RoleSlug[];
    /** Puede gestionar usuarios: crearlos, cambiar sus roles, revocar acceso. */
    canManageUsers: boolean;
    /** Acceso de edición a las secciones de negocio (proyectos, facturación, catálogos exclusivos de FullService...). */
    canModify: boolean;
    /** Acceso de edición a Empresas y sus catálogos asociados (clientes/contactos, sectores, ciudades): cualquier rol válido. */
    canModifyEmpresas: boolean;
    /** Solo tiene roles departamentales de solo lectura (Empresas / Métricas Empresas / Usuarios). */
    hasRestrictedView: boolean;
    isCotizador: boolean;
    loading: boolean;
    login: () => Promise<void>;
    loginWithMicrosoft: () => Promise<void>;
    /** Correo pendiente de vincular con Microsoft, si el login quedó a medias. */
    pendingLinkEmail: string | null;
    logout: () => Promise<void>;
    /** Token de acceso de Google con permisos de Calendar/Gmail/Drive (§7 de la especificación
     * de Tech Leap) — null si todavía no se conectó o si expiró (dura ~1 hora, Google no emite
     * refresh token a una app sin backend). Usar connectGoogleWorkspace() para (re)obtenerlo. */
    googleAccessToken: string | null;
    /** Abre el popup de consentimiento de Google pidiendo los scopes de Calendar/Gmail/Drive
     * además de la identidad — funciona tanto para reconectar como para la primera vez.
     * Se llama de forma perezosa desde cada acción (agendar reunión, enviar correo, subir a
     * Drive) en vez de forzarlo en el login general, para no pedirle estos permisos a usuarios
     * que nunca usan estas funciones de Tech Leap. */
    connectGoogleWorkspace: () => Promise<string>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Scopes mínimos para lo que Tech Leap necesita realmente (§7): crear/ver eventos (no acceso de
// lectura a todo el Calendar), solo ENVIAR correo (no leer la bandeja) y solo los archivos que
// esta app suba a Drive (no todo el Drive del usuario) — principio de menor privilegio.
const GOOGLE_WORKSPACE_SCOPES = [
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/drive.file',
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [isAuthorized, setIsAuthorized] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(true);
    const [permissions, setPermissions] = useState<Permissions>({
        roles: [],
        isCotizador: false
    });
    const [pendingMicrosoftLink, setPendingMicrosoftLink] = useState<
        { email: string; credential: OAuthCredential } | null
    >(null);
    // Vive solo en memoria — Firebase no lo persiste entre recargas (a diferencia de la sesión
    // de currentUser), así que tras un refresh de página hay que reconectar. Se limpia también
    // al cerrar sesión.
    const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);

    // Escucha en vivo (onSnapshot, no una lectura única) el documento de permisos del
    // usuario logueado. Antes se leía una sola vez con getDoc() al iniciar sesión: si tu
    // rol cambiaba después (por ejemplo, al editar tus propios permisos, o porque otro
    // admin te lo cambia), la sesión seguía mostrando la UI con el permiso viejo hasta
    // recargar la página — y una acción podía fallar en el servidor con un error confuso
    // porque firestore.rules sí veía el rol nuevo. Con onSnapshot, roles/isCotizador se
    // mantienen sincronizados con Firestore todo el tiempo que dure la sesión.
    useEffect(() => {
        let unsubDoc: (() => void) | null = null;

        const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
            if (unsubDoc) {
                unsubDoc();
                unsubDoc = null;
            }

            setCurrentUser(user);

            if (!user || !user.email) {
                setIsAuthorized(false);
                setPermissions({ roles: [], isCotizador: false });
                setLoading(false);
                return;
            }

            const normalizedEmail = user.email.toLowerCase();
            unsubDoc = onSnapshot(
                doc(db, "allowed_users", normalizedEmail),
                (userDoc) => {
                    if (userDoc.exists()) {
                        const data = userDoc.data();
                        // Compatibilidad con documentos que aún no pasaron por la migración a
                        // `roles` (array): si no existe, se deriva del campo `role` (string) legado.
                        const roles = Array.isArray(data.roles)
                            ? normalizeRoles(data.roles)
                            : normalizeRoles(data.role ? [data.role] : []);
                        setPermissions({
                            roles,
                            isCotizador: data.isCotizador || false
                        });
                        setIsAuthorized(true);
                    } else {
                        setPermissions({ roles: [], isCotizador: false });
                        setIsAuthorized(false);
                    }
                    setLoading(false);
                },
                (error) => {
                    console.error("Error escuchando permisos del usuario:", error);
                    setPermissions({ roles: [], isCotizador: false });
                    setIsAuthorized(false);
                    setLoading(false);
                }
            );
        });

        return () => {
            unsubscribeAuth();
            if (unsubDoc) unsubDoc();
        };
    }, []);

    // Vincula Microsoft en cuanto el usuario entra con el proveedor que ya tenía.
    useEffect(() => {
        if (!currentUser || !pendingMicrosoftLink) return;

        if (currentUser.email?.toLowerCase() !== pendingMicrosoftLink.email.toLowerCase()) {
            setPendingMicrosoftLink(null);
            return;
        }

        let cancelled = false;
        (async () => {
            try {
                await linkWithCredential(currentUser, pendingMicrosoftLink.credential);
                if (!cancelled) {
                    toast.success("Cuenta de Microsoft vinculada", {
                        description: "La próxima vez puedes entrar directamente con el botón de Microsoft."
                    });
                }
            } catch (error) {
                console.error("Error vinculando Microsoft:", error);
                if (!cancelled) {
                    toast.error("No se pudo vincular la cuenta de Microsoft", {
                        description: "Vuelve a intentar el acceso con Microsoft."
                    });
                }
            } finally {
                if (!cancelled) setPendingMicrosoftLink(null);
            }
        })();

        return () => { cancelled = true; };
    }, [currentUser, pendingMicrosoftLink]);

    const login = async () => {
        const provider = new GoogleAuthProvider();
        try {
            await signInWithPopup(auth, provider);
        } catch (error) {
            console.error("Login error:", error);
            throw error;
        }
    };

    const loginWithMicrosoft = async () => {
        const provider = new OAuthProvider('microsoft.com');
        const tenantId = import.meta.env.VITE_MICROSOFT_TENANT_ID;
        provider.setCustomParameters({
            prompt: 'select_account',
            // Si la app de Azure es de un solo directorio (single-tenant),
            // hay que apuntar al tenant; sin esto Azure rechaza el login.
            ...(tenantId ? { tenant: tenantId } : {}),
        });
        try {
            await signInWithPopup(auth, provider);
        } catch (error: unknown) {
            // El correo ya existe con otro proveedor (Google o contraseña). Guardamos la
            // credencial de Microsoft para vincularla en cuanto el usuario se identifique
            // con su método original; solo puede usarse una vez.
            const errorFirebase = error as FirebaseError;
            if (errorFirebase?.code === 'auth/account-exists-with-different-credential') {
                const credential = OAuthProvider.credentialFromError(errorFirebase);
                const email = (errorFirebase.customData as { email?: string } | undefined)?.email;
                if (credential && email) {
                    setPendingMicrosoftLink({ email, credential });
                }
            }
            console.error("Microsoft login error:", error);
            throw error;
        }
    };

    const logout = async () => {
        try {
            await signOut(auth);
            setGoogleAccessToken(null);
        } catch (error) {
            console.error("Logout error:", error);
            throw error;
        }
    };

    // Pide (o renueva) el token de Google con los scopes de Calendar/Gmail/Drive. Si la cuenta
    // ya inició sesión con Google, reautentica sobre esa misma cuenta (así el token siempre
    // corresponde al mismo usuario); si entró con Microsoft, vincula una cuenta de Google
    // aparte para estas funciones — ambos casos devuelven un accessToken fresco con los 3
    // permisos. `prompt: 'consent'` fuerza el diálogo de Google incluso si ya los había
    // otorgado antes, porque es la única forma de conseguir un accessToken nuevo (Google no
    // expone un endpoint de refresh silencioso sin backend).
    const connectGoogleWorkspace = async (): Promise<string> => {
        if (!currentUser) {
            throw new Error("No hay una sesión activa.");
        }
        const provider = new GoogleAuthProvider();
        GOOGLE_WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
        provider.setCustomParameters({ prompt: "consent" });

        const yaTieneGoogleVinculado = currentUser.providerData.some((p) => p.providerId === "google.com");
        try {
            const result = yaTieneGoogleVinculado
                ? await reauthenticateWithPopup(currentUser, provider)
                : await linkWithPopup(currentUser, provider);
            const credential = GoogleAuthProvider.credentialFromResult(result);
            if (!credential?.accessToken) {
                throw new Error("Google no devolvió un token de acceso.");
            }
            setGoogleAccessToken(credential.accessToken);
            return credential.accessToken;
        } catch (error) {
            // La cuenta de Google del usuario ya está asociada a OTRO usuario de Firebase (caso
            // borde: alguien inició sesión alguna vez directo con esa cuenta de Google). No hay
            // forma segura de resolverlo automáticamente — se necesita soporte para fusionar o
            // desvincular manualmente.
            if (error && typeof error === "object" && "code" in error && error.code === "auth/credential-already-in-use") {
                throw new Error("Esa cuenta de Google ya está asociada a otro usuario del CRM. Contacta a soporte para vincularla.");
            }
            throw error;
        }
    };

    // FullService es un área (como IA Academy), no un rol de acceso total — pero todo lo que
    // consume "canModify" hoy (Proyectos, Facturación, Cartera, Proyección, sus catálogos de
    // Configuración) es precisamente SU propio módulo, así que sigue usando hasFullServiceAccess
    // (= hasFullAccess de verdad, o el rol fullservice). Ver src/lib/permissions.ts.
    const canModify = hasFullServiceAccess(permissions.roles);
    const canModifyEmpresas = canModifyEmpresasFn(permissions.roles);
    const canManageUsers = canManageUsersFn(permissions.roles);
    const restrictedView = hasRestrictedView(permissions.roles);

    return (
        <AuthContext.Provider value={{
            currentUser,
            isAuthorized,
            roles: permissions.roles,
            canManageUsers,
            canModify,
            canModifyEmpresas,
            hasRestrictedView: restrictedView,
            isCotizador: permissions.isCotizador,
            loading,
            login,
            loginWithMicrosoft,
            pendingLinkEmail: pendingMicrosoftLink?.email ?? null,
            logout,
            googleAccessToken,
            connectGoogleWorkspace
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
