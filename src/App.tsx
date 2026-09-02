import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { DataProvider } from "@/contexts/DataContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { NotificationToaster } from "@/components/layout/NotificationToaster";
import { MainLayout } from "@/components/layout/MainLayout";
import ProtectedRoute from "@/components/layout/ProtectedRoute";
import RequireModuleAccess from "@/components/layout/RequireModuleAccess";
import { useEffect } from "react";
import { toast } from "sonner";
import { db } from "@/firebase";
import { disableNetwork, enableNetwork } from "firebase/firestore";

import LoginPage from "@/features/auth/pages/LoginPage";
// Ruta condicionada a import.meta.env.DEV más abajo (ver DevLoginPage.tsx) — Vite reemplaza
// ese flag por `false` en `npm run build` y elimina la rama muerta junto con este import,
// así que nunca llega a producción.
import DevLoginPage from "@/features/auth/pages/DevLoginPage";
import EmpresasPage from "@/features/empresas/pages/EmpresasPage";
import ClientesGlobalPage from "@/features/clientes/pages/ClientesGlobalPage";
import ProyectosPage from "@/features/proyectos/pages/ProyectosPage";
import SeguimientoPage from "@/features/proyectos/pages/SeguimientoPage";
import FacturacionPage from "@/features/finanzas/pages/FacturacionPage";
import CarteraPage from "@/features/finanzas/pages/CarteraPage";
import CarteraEmpresaDetallePage from "@/features/finanzas/pages/CarteraEmpresaDetallePage";
import MetricasProyectosPage from "@/features/proyectos/pages/MetricasProyectosPage";
import MetricasEmpresasPage from "@/features/empresas/pages/MetricasEmpresasPage";
import MetricasCarteraPage from "@/features/finanzas/pages/MetricasCarteraPage";
import ConfiguracionPage from "@/features/configuracion/pages/ConfiguracionPage";
import PermisosPage from "@/features/configuracion/pages/PermisosPage";
import ProyeccionPage from "@/features/proyectos/pages/ProyeccionPage";
import ListaClientesPage from "@/features/clientes/pages/ListaClientesPage";
import ChatBotPage from "@/features/chatbot/pages/ChatBotPage";
import MetricasComercialPage from "@/features/comercial/pages/MetricasComercialPage";
import IaAcademyDashboardPage from "@/features/ia-academy/pages/IaAcademyDashboardPage";
import TechLeapDashboardPage from "@/features/tech-leap/pages/TechLeapDashboardPage";
import OportunidadesTechLeapPage from "@/features/tech-leap/pages/OportunidadesTechLeapPage";
import VacantesTechLeapPage from "@/features/tech-leap/pages/VacantesTechLeapPage";
import FormacionesPage from "@/features/ia-academy/pages/FormacionesPage";
import NuevaFormacionPage from "@/features/ia-academy/pages/NuevaFormacionPage";
import FormacionDetallePage from "@/features/ia-academy/pages/FormacionDetallePage";
import EditarFormacionPage from "@/features/ia-academy/pages/EditarFormacionPage";
import SesionDetallePage from "@/features/ia-academy/pages/SesionDetallePage";
import CalendarioPage from "@/features/ia-academy/pages/CalendarioPage";
import IntegracionesPage from "@/features/ia-academy/pages/IntegracionesPage";
import EstudiantesPage from "@/features/ia-academy/pages/EstudiantesPage";
import NuevoEstudiantePage from "@/features/ia-academy/pages/NuevoEstudiantePage";
import UsuariosIaAcademyPage from "@/features/ia-academy/pages/UsuariosIaAcademyPage";
import SolicitudesPage from "@/features/ia-academy/pages/SolicitudesPage";
import OportunidadesCrmPage from "@/features/ia-academy/pages/OportunidadesCrmPage";
import HerramientasIaPage from "@/features/ia-academy/pages/HerramientasIaPage";
import RegistroAsistentePage from "@/features/ia-academy/pages/RegistroAsistentePage";
import EncuestaPublicaPage from "@/features/ia-academy/pages/EncuestaPublicaPage";
import InfoEmpresaPage from "@/features/empresas/pages/InfoEmpresaPage";
import DocumentacionPage from "@/features/documentacion/pages/DocumentacionPage";
import NotFound from "@/features/core/pages/NotFound";

const queryClient = new QueryClient();

const App = () => {
  useEffect(() => {
    const handleOnline = () => {
      enableNetwork(db)
        .then(() => {
          toast.dismiss("offline-toast");
          toast.success("Conexión restablecida", {
            description: "Se ha recuperado la conexión a Internet y sincronizado con la base de datos.",
          });
        })
        .catch((err) => {
          console.error("Error al activar la red de Firestore:", err);
        });
    };

    const handleOffline = () => {
      disableNetwork(db)
        .then(() => {
          toast.warning("Sin conexión a Internet", {
            description: "Trabajando en modo local sin conexión con datos guardados.",
            duration: Infinity,
            id: "offline-toast",
          });
        })
        .catch((err) => {
          console.error("Error al desactivar la red de Firestore:", err);
        });
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Initial check
    if (!navigator.onLine) {
      disableNetwork(db).catch((err) => console.error("Error al iniciar Firestore sin conexión:", err));
      toast.warning("Sin conexión a Internet", {
        description: "Trabajando en modo local sin conexión con datos guardados.",
        duration: Infinity,
        id: "offline-toast",
      });
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
      <AuthProvider>
        <DataProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
          <NotificationProvider>
            <NotificationToaster />
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              {import.meta.env.DEV && <Route path="/dev-login" element={<DevLoginPage />} />}
              <Route path="/registro/:id" element={<RegistroAsistentePage />} />
              <Route path="/encuesta/:formacionId" element={<EncuestaPublicaPage />} />
              <Route path="/encuesta/:formacionId/:sesionId" element={<EncuestaPublicaPage />} />

              <Route
                path="/*"
                element={
                  <ProtectedRoute>
                    <MainLayout>
                      <Routes>
                        <Route path="/" element={<Navigate to="/empresas" replace />} />
                        <Route path="/proyeccion" element={<RequireModuleAccess module="proyeccion"><ProyeccionPage /></RequireModuleAccess>} />
                        <Route path="/lista-clientes" element={<RequireModuleAccess module="clientes"><ListaClientesPage /></RequireModuleAccess>} />
                        <Route path="/empresas" element={<RequireModuleAccess module="empresas"><EmpresasPage /></RequireModuleAccess>} />
                        <Route path="/empresas/:empresaId" element={<RequireModuleAccess module="empresas"><InfoEmpresaPage /></RequireModuleAccess>} />
                        <Route path="/clientes" element={<RequireModuleAccess module="clientes"><ClientesGlobalPage /></RequireModuleAccess>} />
                        <Route path="/proyectos" element={<RequireModuleAccess module="proyectos"><ProyectosPage /></RequireModuleAccess>} />
                        <Route path="/proyectos/:proyectoId/seguimiento" element={<RequireModuleAccess module="proyectos"><SeguimientoPage /></RequireModuleAccess>} />
                        <Route path="/facturacion" element={<RequireModuleAccess module="facturacion"><FacturacionPage /></RequireModuleAccess>} />
                        <Route path="/cartera" element={<RequireModuleAccess module="cartera"><CarteraPage /></RequireModuleAccess>} />
                        <Route path="/cartera/:empresaId" element={<RequireModuleAccess module="cartera"><CarteraEmpresaDetallePage /></RequireModuleAccess>} />
                        <Route path="/chatbot" element={<RequireModuleAccess module="chatbot"><ChatBotPage /></RequireModuleAccess>} />
                        <Route path="/metricas/proyectos" element={<RequireModuleAccess module="metricas-proyectos"><MetricasProyectosPage /></RequireModuleAccess>} />
                        <Route path="/metricas/empresas" element={<RequireModuleAccess module="metricas-empresas"><MetricasEmpresasPage /></RequireModuleAccess>} />
                        <Route path="/metricas/cartera" element={<RequireModuleAccess module="metricas-cartera"><MetricasCarteraPage /></RequireModuleAccess>} />
                        <Route path="/metricas/comercial" element={<RequireModuleAccess module="metricas-comercial"><MetricasComercialPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy" element={<RequireModuleAccess module="dashboard-ia-academy"><IaAcademyDashboardPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap" element={<RequireModuleAccess module="dashboard-tech-leap"><TechLeapDashboardPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/oportunidades" element={<RequireModuleAccess module="oportunidades-tech-leap"><OportunidadesTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/vacantes" element={<RequireModuleAccess module="vacantes-tech-leap"><VacantesTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/formaciones" element={<RequireModuleAccess module="formaciones-ia-academy"><FormacionesPage /></RequireModuleAccess>} />
                        <Route path="/formaciones/nueva" element={<RequireModuleAccess module="formaciones-ia-academy"><NuevaFormacionPage /></RequireModuleAccess>} />
                        <Route path="/formaciones/:id" element={<RequireModuleAccess module="formaciones-ia-academy"><FormacionDetallePage /></RequireModuleAccess>} />
                        <Route path="/formaciones/:id/editar" element={<RequireModuleAccess module="formaciones-ia-academy"><EditarFormacionPage /></RequireModuleAccess>} />
                        <Route path="/formaciones/:formacionId/sesiones/:sesionId" element={<RequireModuleAccess module="formaciones-ia-academy"><SesionDetallePage /></RequireModuleAccess>} />
                        <Route path="/calendario" element={<RequireModuleAccess module="calendario-ia-academy"><CalendarioPage /></RequireModuleAccess>} />
                        <Route path="/calendario/integraciones" element={<RequireModuleAccess module="calendario-ia-academy"><IntegracionesPage /></RequireModuleAccess>} />
                        <Route path="/integraciones" element={<RequireModuleAccess module="calendario-ia-academy"><IntegracionesPage /></RequireModuleAccess>} />
                        <Route path="/estudiantes" element={<RequireModuleAccess module="estudiantes-ia-academy"><EstudiantesPage /></RequireModuleAccess>} />
                        <Route path="/estudiantes/nuevo" element={<RequireModuleAccess module="estudiantes-ia-academy"><NuevoEstudiantePage /></RequireModuleAccess>} />
                        <Route path="/solicitudes" element={<RequireModuleAccess module="solicitudes-ia-academy"><SolicitudesPage /></RequireModuleAccess>} />
                        <Route path="/oportunidades" element={<RequireModuleAccess module="oportunidades-ia-academy"><OportunidadesCrmPage /></RequireModuleAccess>} />
                        <Route path="/herramientas-ia" element={<RequireModuleAccess module="herramientas-ia"><HerramientasIaPage /></RequireModuleAccess>} />
                        <Route path="/usuarios" element={<RequireModuleAccess module="usuarios-ia-academy"><UsuariosIaAcademyPage /></RequireModuleAccess>} />
                        <Route path="/configuracion" element={<Navigate to="/configuracion/categorias" replace />} />
                        <Route path="/configuracion/permisos" element={<RequireModuleAccess module="config-permisos"><PermisosPage /></RequireModuleAccess>} />
                        {/* La restricción por pestaña (categorías/usuarios/...) la resuelve ConfiguracionPage;
                            aquí solo se exige poder entrar a la sección (acceso a sus propios
                            catálogos, incluido FullService, o solo-vista de Usuarios). */}
                        <Route path="/configuracion/:tab" element={<RequireModuleAccess module="config-shell"><ConfiguracionPage /></RequireModuleAccess>} />
                        <Route path="/documentacion" element={<DocumentacionPage />} />
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </NotificationProvider>
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
  );
};

export default App;
