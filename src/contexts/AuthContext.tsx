import React, { createContext, useContext, useEffect, useState } from "react";
import {
    User,
    onAuthStateChanged,
    signInWithPopup,
    GoogleAuthProvider,
    OAuthProvider,
    signOut,
    signInWithEmailAndPassword
} from "firebase/auth";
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
        provider.setCustomParameters({
            prompt: 'select_account',
        });
        try {
            await signInWithPopup(auth, provider);
        } catch (error) {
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
