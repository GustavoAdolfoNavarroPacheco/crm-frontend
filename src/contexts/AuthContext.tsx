import React, { createContext, useContext, useEffect, useState } from "react";
import {
    User,
    OAuthCredential,
    onAuthStateChanged,
    signInWithPopup,
    linkWithCredential,
    GoogleAuthProvider,
    OAuthProvider,
    signOut
} from "firebase/auth";
import { toast } from "sonner";
import { doc, onSnapshot } from "firebase/firestore";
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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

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
        } catch (error: any) {
            // El correo ya existe con otro proveedor (Google o contraseña). Guardamos la
            // credencial de Microsoft para vincularla en cuanto el usuario se identifique
            // con su método original; solo puede usarse una vez.
            if (error?.code === 'auth/account-exists-with-different-credential') {
                const credential = OAuthProvider.credentialFromError(error);
                const email = error?.customData?.email;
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
        } catch (error) {
            console.error("Logout error:", error);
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
            logout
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
