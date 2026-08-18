import React, { createContext, useContext, useEffect, useState } from "react";
import {
    User,
    OAuthCredential,
    onAuthStateChanged,
    signInWithPopup,
    linkWithCredential,
    GoogleAuthProvider,
    OAuthProvider,
    signOut,
    signInWithEmailAndPassword
} from "firebase/auth";
import { toast } from "sonner";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

interface Permissions {
    modifyLocal: boolean;
    modifyInternational: boolean;
    isCotizador: boolean;
}

interface AuthContextType {
    currentUser: User | null;
    isAuthorized: boolean;
    canModifyInternational: boolean;
    canModifyLocal: boolean;
    isCotizador: boolean;
    isMarianaOrHector: boolean;
    isHector: boolean;
    isGabriela: boolean;
    loading: boolean;
    login: () => Promise<void>;
    loginWithMicrosoft: () => Promise<void>;
    /** Correo pendiente de vincular con Microsoft, si el login quedó a medias. */
    pendingLinkEmail: string | null;
    loginWithEmail: (email: string, pass: string) => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [isAuthorized, setIsAuthorized] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(true);
    const [permissions, setPermissions] = useState<Permissions>({
        modifyLocal: false,
        modifyInternational: false,
        isCotizador: false
    });
    const [pendingMicrosoftLink, setPendingMicrosoftLink] = useState<
        { email: string; credential: OAuthCredential } | null
    >(null);

    const checkAuthorization = async (user: User) => {
        try {
            if (!user.email) return false;

            const normalizedEmail = user.email.toLowerCase();
            const userDoc = await getDoc(doc(db, "allowed_users", normalizedEmail));

            if (userDoc.exists()) {
                const data = userDoc.data();
                setPermissions({
                    modifyLocal: data.modifyLocal || false,
                    modifyInternational: data.modifyInternational || false,
                    isCotizador: data.isCotizador || false
                });
                return true;
            }
            return false;
        } catch (error) {
            console.error("Error checking authorization:", error);
            return false;
        }
    };

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                const authorized = await checkAuthorization(user);
                setIsAuthorized(authorized);
                setCurrentUser(user);
            } else {
                setCurrentUser(null);
                setIsAuthorized(false);
                setPermissions({
                    modifyLocal: false,
                    modifyInternational: false,
                    isCotizador: false
                });
            }
            setLoading(false);
        });

        return unsubscribe;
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

    const loginWithEmail = async (email: string, pass: string) => {
        try {
            await signInWithEmailAndPassword(auth, email, pass);
        } catch (error) {
            console.error("Login email error:", error);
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

    // Fallbacks for specific admins if needed
    const isHector = currentUser?.email?.toLowerCase() === 'campuslandshector@gmail.com' || permissions.isCotizador;
    const isGabriela = currentUser?.email?.toLowerCase() === 'gabrielapedrazacampuslands@gmail.com';
    const isMarianaOrHector = currentUser?.email?.toLowerCase().includes('mariana') || isHector;

    return (
        <AuthContext.Provider value={{ 
            currentUser, 
            isAuthorized, 
            canModifyInternational: permissions.modifyInternational,
            canModifyLocal: permissions.modifyLocal,
            isCotizador: permissions.isCotizador,
            isMarianaOrHector,
            isHector,
            isGabriela,
            loading, 
            login, 
            loginWithMicrosoft,
            pendingLinkEmail: pendingMicrosoftLink?.email ?? null,
            loginWithEmail, 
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
