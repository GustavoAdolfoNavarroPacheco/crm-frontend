import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { MENSAJE_ACCESO_NO_VERIFICADO, MENSAJE_SIN_PERMISO } from "@/lib/mensajesAcceso";

interface ProtectedRouteProps {
    children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
    const { currentUser, isAuthorized, loading, accesoNoVerificado } = useAuth();
    const location = useLocation();

    if (loading) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent shadow-lg"></div>
            </div>
        );
    }

    if (!currentUser) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (!isAuthorized) {
        return <Navigate to="/login" state={{ error: accesoNoVerificado ? MENSAJE_ACCESO_NO_VERIFICADO : MENSAJE_SIN_PERMISO }} replace />;
    }

    return <>{children}</>;
};

export default ProtectedRoute;
