import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { canAccessModule, ModuleKey } from "@/lib/permissions";

interface RequireModuleAccessProps {
    module: ModuleKey;
    children: React.ReactNode;
}

/**
 * Cierra el hueco de SEC-005: hasta ahora ninguna ruta validaba el módulo por URL
 * directa, solo la barra lateral ocultaba los ítems. Usa la misma `canAccessModule`
 * que filtra el sidebar, así ambos nunca se desincronizan. Sin acceso, vuelve a "/" para que
 * DefaultRedirect decida el destino (la Guía de su área o Empresas).
 */
const RequireModuleAccess: React.FC<RequireModuleAccessProps> = ({ module, children }) => {
    const { roles, currentUser } = useAuth();

    if (!canAccessModule(roles, module, currentUser?.email)) {
        return <Navigate to="/" replace />;
    }

    return <>{children}</>;
};

export default RequireModuleAccess;
