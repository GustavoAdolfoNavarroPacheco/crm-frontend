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
import { useEffect } from "react";
import { toast } from "sonner";
import { db } from "@/firebase";
import { disableNetwork, enableNetwork } from "firebase/firestore";

import LoginPage from "@/features/auth/pages/LoginPage";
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
import ProyeccionPage from "@/features/proyectos/pages/ProyeccionPage";
import ListaClientesPage from "@/features/clientes/pages/ListaClientesPage";
import ChatBotPage from "@/features/chatbot/pages/ChatBotPage";
import MetricasComercialPage from "@/features/comercial/pages/MetricasComercialPage";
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

              <Route
                path="/*"
                element={
                  <ProtectedRoute>
                    <MainLayout>
                      <Routes>
                        <Route path="/" element={<Navigate to="/empresas" replace />} />
                        <Route path="/proyeccion" element={<ProyeccionPage />} />
                        <Route path="/lista-clientes" element={<ListaClientesPage />} />
                        <Route path="/empresas" element={<EmpresasPage />} />
                        <Route path="/empresas/:empresaId" element={<InfoEmpresaPage />} />
                        <Route path="/clientes" element={<ClientesGlobalPage />} />
                        <Route path="/proyectos" element={<ProyectosPage />} />
                        <Route path="/proyectos/:proyectoId/seguimiento" element={<SeguimientoPage />} />
                        <Route path="/facturacion" element={<FacturacionPage />} />
                        <Route path="/cartera" element={<CarteraPage />} />
                        <Route path="/cartera/:empresaId" element={<CarteraEmpresaDetallePage />} />
                        <Route path="/chatbot" element={<ChatBotPage />} />
                        <Route path="/metricas/proyectos" element={<MetricasProyectosPage />} />
                        <Route path="/metricas/empresas" element={<MetricasEmpresasPage />} />
                        <Route path="/metricas/cartera" element={<MetricasCarteraPage />} />
                        <Route path="/metricas/comercial" element={<MetricasComercialPage />} />
                        <Route path="/configuracion" element={<Navigate to="/configuracion/categorias" replace />} />
                        <Route path="/configuracion/:tab" element={<ConfiguracionPage />} />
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
