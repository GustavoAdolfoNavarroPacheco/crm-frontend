import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { DataProvider } from "@/contexts/DataContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { NotificationToaster } from "@/components/layout/NotificationToaster";
import { SincronizarTema } from "@/lib/tema";
import { MainLayout } from "@/components/layout/MainLayout";
import ProtectedRoute from "@/components/layout/ProtectedRoute";
import RequireModuleAccess from "@/components/layout/RequireModuleAccess";
import { LegacyRedirect } from "@/components/layout/LegacyRedirect";
import { DefaultRedirect } from "@/components/layout/DefaultRedirect";
import { ModuloEnDesarrollo } from "@/components/shared/ModuloEnDesarrollo";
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
import DashboardFullServicePage from "@/features/fullservice/pages/DashboardFullServicePage";
import MetasFullServicePage from "@/features/fullservice/pages/MetasFullServicePage";
import { CategoriasFullServicePage, ComercialesFullServicePage, LineasFullServicePage } from "@/features/fullservice/pages/CatalogosFullServicePages";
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
import GuiaIaAcademyPage from "@/features/ia-academy/pages/GuiaIaAcademyPage";
import IaAcademyDashboardPage from "@/features/ia-academy/pages/IaAcademyDashboardPage";
import GuiaTechLeapPage from "@/features/tech-leap/pages/GuiaTechLeapPage";
import TechLeapDashboardPage from "@/features/tech-leap/pages/TechLeapDashboardPage";
import OportunidadesTechLeapPage from "@/features/tech-leap/pages/OportunidadesTechLeapPage";
import VacantesTechLeapPage from "@/features/tech-leap/pages/VacantesTechLeapPage";
import CandidatosTechLeapPage from "@/features/tech-leap/pages/CandidatosTechLeapPage";
import VinculacionesTechLeapPage from "@/features/tech-leap/pages/VinculacionesTechLeapPage";
import ReportesTechLeapPage from "@/features/tech-leap/pages/ReportesTechLeapPage";
import TareasTechLeapPage from "@/features/tech-leap/pages/TareasTechLeapPage";
import { PrivacyPage, DataDeletionPage } from "@/features/legal/pages/LegalPages";
import ChatBotTechLeapPage from "@/features/tech-leap/pages/ChatBotTechLeapPage";
import TechLeapUsuariosPage from "@/features/tech-leap/pages/TechLeapUsuariosPage";
import GuiaHubuxPage from "@/features/hubux/pages/GuiaHubuxPage";
import DashboardHubuxPage from "@/features/hubux/pages/DashboardHubuxPage";
import OportunidadesHubuxPage from "@/features/hubux/pages/OportunidadesHubuxPage";
import AgendamientoHubuxPage from "@/features/hubux/pages/AgendamientoHubuxPage";
import FacturacionHubuxPage from "@/features/hubux/pages/FacturacionHubuxPage";
import ReportesHubuxPage from "@/features/hubux/pages/ReportesHubuxPage";
import FormacionesPage from "@/features/ia-academy/pages/FormacionesPage";
import NuevaFormacionPage from "@/features/ia-academy/pages/NuevaFormacionPage";
import FormacionDetallePage from "@/features/ia-academy/pages/FormacionDetallePage";
import EditarFormacionPage from "@/features/ia-academy/pages/EditarFormacionPage";
import SesionDetallePage from "@/features/ia-academy/pages/SesionDetallePage";
import CalendarioPage from "@/features/ia-academy/pages/CalendarioPage";
import IntegracionesPage from "@/features/ia-academy/pages/IntegracionesPage";
import EstudiantesPage from "@/features/ia-academy/pages/EstudiantesPage";
import NuevoEstudiantePage from "@/features/ia-academy/pages/NuevoEstudiantePage";
import EditarEstudiantePage from "@/features/ia-academy/pages/EditarEstudiantePage";
import UsuariosIaAcademyPage from "@/features/ia-academy/pages/UsuariosIaAcademyPage";
import SolicitudesPage from "@/features/ia-academy/pages/SolicitudesPage";
import OportunidadesCrmPage from "@/features/ia-academy/pages/OportunidadesCrmPage";
import HerramientasIaPage from "@/features/ia-academy/pages/HerramientasIaPage";
import RegistroAsistentePage from "@/features/ia-academy/pages/RegistroAsistentePage";
import EncuestaPublicaPage from "@/features/ia-academy/pages/EncuestaPublicaPage";
import AsistenciaPublicaPage from "@/features/ia-academy/pages/AsistenciaPublicaPage";
import InfoEmpresaPage from "@/features/empresas/pages/InfoEmpresaPage";
import DocumentacionPage from "@/features/documentacion/pages/DocumentacionPage";
import PerfilPage from "@/features/perfil/pages/PerfilPage";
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
          <SincronizarTema />
          <NotificationProvider>
            <NotificationToaster />
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              {import.meta.env.DEV && <Route path="/dev-login" element={<DevLoginPage />} />}
              <Route path="/registro/:id" element={<RegistroAsistentePage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/data-deletion" element={<DataDeletionPage />} />
              <Route path="/encuesta/:formacionId" element={<EncuestaPublicaPage />} />
              <Route path="/encuesta/:formacionId/:sesionId" element={<EncuestaPublicaPage />} />
              <Route path="/asistencia/:sesionId" element={<AsistenciaPublicaPage />} />

              <Route
                path="/*"
                element={
                  <ProtectedRoute>
                    <MainLayout>
                      <Routes>
                        <Route path="/" element={<DefaultRedirect />} />
                        <Route path="/lista-clientes" element={<RequireModuleAccess module="clientes"><ListaClientesPage /></RequireModuleAccess>} />
                        {/* Empresas y Clientes: bloqueados temporalmente con un candado visual, SOLO para
                            quien tiene un rol de área en la ronda de demos (Hubux, Tech Leap, IA Academy) —
                            cualquier cuenta de desarrollo/QA con acceso total (DEV/CEO/Coordinador de
                            Operaciones) los sigue viendo normales, los necesita para probar y verificar (ver
                            soloParaRoles en ModuloEnDesarrollo). El apartado sigue montado y funcional por
                            debajo para quien SÍ lo ve bloqueado; quitar el bloqueo del todo es dejar de
                            envolver estas rutas con <ModuloEnDesarrollo>. */}
                        <Route path="/empresas" element={<RequireModuleAccess module="empresas"><ModuloEnDesarrollo soloParaRoles={['hubux', 'tech-leap', 'ia-academy']}><EmpresasPage /></ModuloEnDesarrollo></RequireModuleAccess>} />
                        <Route path="/empresas/:empresaId" element={<RequireModuleAccess module="empresas"><ModuloEnDesarrollo soloParaRoles={['hubux', 'tech-leap', 'ia-academy']}><InfoEmpresaPage /></ModuloEnDesarrollo></RequireModuleAccess>} />
                        <Route path="/clientes" element={<RequireModuleAccess module="clientes"><ModuloEnDesarrollo soloParaRoles={['hubux', 'tech-leap', 'ia-academy']}><ClientesGlobalPage /></ModuloEnDesarrollo></RequireModuleAccess>} />
                        <Route path="/metricas/empresas" element={<RequireModuleAccess module="metricas-empresas"><MetricasEmpresasPage /></RequireModuleAccess>} />

                        {/* FullService: todas sus rutas propias van bajo /fullservice/..., mismo patrón que
                            /tech-leap/... — no incluye Empresas/Clientes/Métricas Empresas (generales, arriba). */}
                        <Route path="/fullservice" element={<RequireModuleAccess module="dashboard-fullservice"><DashboardFullServicePage /></RequireModuleAccess>} />
                        <Route path="/fullservice/proyeccion" element={<RequireModuleAccess module="proyeccion"><ProyeccionPage /></RequireModuleAccess>} />
                        <Route path="/fullservice/proyectos" element={<RequireModuleAccess module="proyectos"><ProyectosPage /></RequireModuleAccess>} />
                        <Route path="/fullservice/proyectos/:proyectoId/seguimiento" element={<RequireModuleAccess module="proyectos"><SeguimientoPage /></RequireModuleAccess>} />
                        <Route path="/fullservice/facturacion" element={<RequireModuleAccess module="facturacion"><FacturacionPage /></RequireModuleAccess>} />
                        <Route path="/fullservice/cartera" element={<RequireModuleAccess module="cartera"><CarteraPage /></RequireModuleAccess>} />
                        <Route path="/fullservice/cartera/:empresaId" element={<RequireModuleAccess module="cartera"><CarteraEmpresaDetallePage /></RequireModuleAccess>} />
                        <Route path="/fullservice/chatbot" element={<RequireModuleAccess module="chatbot"><ChatBotPage /></RequireModuleAccess>} />
                        {/* Catálogos y metas de FullService (antes en Configuración). */}
                        <Route path="/fullservice/categorias" element={<RequireModuleAccess module="config-categorias"><CategoriasFullServicePage /></RequireModuleAccess>} />
                        <Route path="/fullservice/comerciales" element={<RequireModuleAccess module="config-comerciales"><ComercialesFullServicePage /></RequireModuleAccess>} />
                        <Route path="/fullservice/lineas" element={<RequireModuleAccess module="config-lineas"><LineasFullServicePage /></RequireModuleAccess>} />
                        <Route path="/fullservice/metas" element={<RequireModuleAccess module="config-metas"><MetasFullServicePage /></RequireModuleAccess>} />
                        <Route path="/fullservice/metricas/proyectos" element={<RequireModuleAccess module="metricas-proyectos"><MetricasProyectosPage /></RequireModuleAccess>} />
                        <Route path="/fullservice/metricas/cartera" element={<RequireModuleAccess module="metricas-cartera"><MetricasCarteraPage /></RequireModuleAccess>} />
                        <Route path="/fullservice/metricas/comercial" element={<RequireModuleAccess module="metricas-comercial"><MetricasComercialPage /></RequireModuleAccess>} />

                        {/* Guía es el único apartado de IA Academy que no viene del alcance original — se
                            agregó para la ronda de demos a otras áreas (mismo patrón que Hubux). */}
                        <Route path="/ia-academy/guia" element={<RequireModuleAccess module="guia-ia-academy"><GuiaIaAcademyPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy" element={<RequireModuleAccess module="dashboard-ia-academy"><IaAcademyDashboardPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/formaciones" element={<RequireModuleAccess module="formaciones-ia-academy"><FormacionesPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/formaciones/nueva" element={<RequireModuleAccess module="formaciones-ia-academy"><NuevaFormacionPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/formaciones/:id" element={<RequireModuleAccess module="formaciones-ia-academy"><FormacionDetallePage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/formaciones/:id/editar" element={<RequireModuleAccess module="formaciones-ia-academy"><EditarFormacionPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/formaciones/:formacionId/sesiones/:sesionId" element={<RequireModuleAccess module="formaciones-ia-academy"><SesionDetallePage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/calendario" element={<RequireModuleAccess module="calendario-ia-academy"><CalendarioPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/calendario/integraciones" element={<RequireModuleAccess module="calendario-ia-academy"><IntegracionesPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/estudiantes" element={<RequireModuleAccess module="estudiantes-ia-academy"><EstudiantesPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/estudiantes/nuevo" element={<RequireModuleAccess module="estudiantes-ia-academy"><NuevoEstudiantePage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/estudiantes/:id/editar" element={<RequireModuleAccess module="estudiantes-ia-academy"><EditarEstudiantePage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/solicitudes" element={<RequireModuleAccess module="solicitudes-ia-academy"><SolicitudesPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/oportunidades" element={<RequireModuleAccess module="oportunidades-ia-academy"><OportunidadesCrmPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/herramientas-ia" element={<RequireModuleAccess module="herramientas-ia"><HerramientasIaPage /></RequireModuleAccess>} />
                        <Route path="/ia-academy/usuarios" element={<RequireModuleAccess module="usuarios-ia-academy"><UsuariosIaAcademyPage /></RequireModuleAccess>} />
                        {/* Permisos (revisión de solicitudes de trainers) es una función propia de IA
                            Academy — vivía bajo /configuracion/permisos por herencia histórica, sin
                            relación real con Configuración. Se corrige al prefijo /ia-academy/... */}
                        <Route path="/ia-academy/permisos" element={<RequireModuleAccess module="config-permisos"><PermisosPage /></RequireModuleAccess>} />

                        {/* Guía es el único apartado de Tech Leap que no viene del alcance original — se
                            agregó para la ronda de demos a otras áreas (mismo patrón que Hubux). */}
                        <Route path="/tech-leap/guia" element={<RequireModuleAccess module="guia-tech-leap"><GuiaTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap" element={<RequireModuleAccess module="dashboard-tech-leap"><TechLeapDashboardPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/oportunidades" element={<RequireModuleAccess module="oportunidades-tech-leap"><OportunidadesTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/vacantes" element={<RequireModuleAccess module="vacantes-tech-leap"><VacantesTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/candidatos" element={<RequireModuleAccess module="candidatos-tech-leap"><CandidatosTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/vinculaciones" element={<RequireModuleAccess module="vinculaciones-tech-leap"><VinculacionesTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/reportes" element={<RequireModuleAccess module="reportes-tech-leap"><ReportesTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/tareas" element={<RequireModuleAccess module="tareas-tech-leap"><TareasTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/chatbot" element={<RequireModuleAccess module="chatbot-tech-leap"><ChatBotTechLeapPage /></RequireModuleAccess>} />
                        <Route path="/tech-leap/usuarios" element={<RequireModuleAccess module="usuarios-tech-leap"><TechLeapUsuariosPage /></RequireModuleAccess>} />

                        {/* Hubux (Comercial · espacios del ecosistema): nace, igual que Tech Leap, con su propio
                            prefijo /hubux/... — los 5 apartados del plan ya existen (ver
                            entregas/Hubux_Plan_Desarrollo.html). Facturación aquí NO tiene relación con la de
                            FullService (features/finanzas, colección "facturas"): es una vista propia sobre
                            hubux_oportunidades, sin datos ni colección compartidos. Guía es el único apartado
                            que no viene del plan original: se agregó para la ronda de demos a otras áreas. */}
                        <Route path="/hubux/guia" element={<RequireModuleAccess module="guia-hubux"><GuiaHubuxPage /></RequireModuleAccess>} />
                        <Route path="/hubux" element={<RequireModuleAccess module="dashboard-hubux"><DashboardHubuxPage /></RequireModuleAccess>} />
                        {/* Dirección anterior del Dashboard: los Dashboards de todas las áreas viven en /{área}. */}
                        <Route path="/hubux/dashboard" element={<Navigate to="/hubux" replace />} />
                        <Route path="/hubux/oportunidades" element={<RequireModuleAccess module="oportunidades-hubux"><OportunidadesHubuxPage /></RequireModuleAccess>} />
                        <Route path="/hubux/agendamiento" element={<RequireModuleAccess module="agendamiento-hubux"><AgendamientoHubuxPage /></RequireModuleAccess>} />
                        <Route path="/hubux/facturacion" element={<RequireModuleAccess module="facturacion-hubux"><FacturacionHubuxPage /></RequireModuleAccess>} />
                        <Route path="/hubux/reportes" element={<RequireModuleAccess module="reportes-hubux"><ReportesHubuxPage /></RequireModuleAccess>} />

                        <Route path="/configuracion" element={<Navigate to="/configuracion/sectores" replace />} />
                        {/* Direcciones anteriores de los catálogos que se trasladaron a FullService. */}
                        <Route path="/configuracion/categorias" element={<Navigate to="/fullservice/categorias" replace />} />
                        <Route path="/configuracion/comerciales" element={<Navigate to="/fullservice/comerciales" replace />} />
                        <Route path="/configuracion/lineas" element={<Navigate to="/fullservice/lineas" replace />} />
                        <Route path="/configuracion/metas" element={<Navigate to="/fullservice/metas" replace />} />
                        {/* La restricción por pestaña (categorías/usuarios/...) la resuelve ConfiguracionPage;
                            aquí solo se exige poder entrar a la sección (acceso a sus propios
                            catálogos, incluido FullService, o solo-vista de Usuarios). */}
                        <Route path="/configuracion/:tab" element={<RequireModuleAccess module="config-shell"><ConfiguracionPage /></RequireModuleAccess>} />
                        <Route path="/documentacion" element={<DocumentacionPage />} />
                        <Route path="/perfil" element={<PerfilPage />} />

                        {/* Redirecciones de compatibilidad: rutas de FullService/IA Academy previas al
                            prefijo por área (ver CLAUDE.md §7.1) — evitan romper marcadores de navegador
                            y notificaciones ya guardadas en Firestore con la ruta vieja (accion.ruta en
                            DataContext.tsx). Tech Leap no necesita esto: nació ya con su propio prefijo. */}
                        <Route path="/proyeccion" element={<LegacyRedirect to="/fullservice/proyeccion" />} />
                        <Route path="/proyectos" element={<LegacyRedirect to="/fullservice/proyectos" />} />
                        <Route path="/proyectos/:proyectoId/seguimiento" element={<LegacyRedirect to="/fullservice/proyectos/:proyectoId/seguimiento" />} />
                        <Route path="/facturacion" element={<LegacyRedirect to="/fullservice/facturacion" />} />
                        <Route path="/cartera" element={<LegacyRedirect to="/fullservice/cartera" />} />
                        <Route path="/cartera/:empresaId" element={<LegacyRedirect to="/fullservice/cartera/:empresaId" />} />
                        <Route path="/chatbot" element={<LegacyRedirect to="/fullservice/chatbot" />} />
                        <Route path="/metricas/proyectos" element={<LegacyRedirect to="/fullservice/metricas/proyectos" />} />
                        <Route path="/metricas/cartera" element={<LegacyRedirect to="/fullservice/metricas/cartera" />} />
                        <Route path="/metricas/comercial" element={<LegacyRedirect to="/fullservice/metricas/comercial" />} />
                        <Route path="/formaciones" element={<LegacyRedirect to="/ia-academy/formaciones" />} />
                        <Route path="/formaciones/nueva" element={<LegacyRedirect to="/ia-academy/formaciones/nueva" />} />
                        <Route path="/formaciones/:id" element={<LegacyRedirect to="/ia-academy/formaciones/:id" />} />
                        <Route path="/formaciones/:id/editar" element={<LegacyRedirect to="/ia-academy/formaciones/:id/editar" />} />
                        <Route path="/formaciones/:formacionId/sesiones/:sesionId" element={<LegacyRedirect to="/ia-academy/formaciones/:formacionId/sesiones/:sesionId" />} />
                        <Route path="/calendario" element={<LegacyRedirect to="/ia-academy/calendario" />} />
                        <Route path="/calendario/integraciones" element={<LegacyRedirect to="/ia-academy/calendario/integraciones" />} />
                        <Route path="/integraciones" element={<LegacyRedirect to="/ia-academy/calendario/integraciones" />} />
                        <Route path="/estudiantes" element={<LegacyRedirect to="/ia-academy/estudiantes" />} />
                        <Route path="/estudiantes/nuevo" element={<LegacyRedirect to="/ia-academy/estudiantes/nuevo" />} />
                        <Route path="/estudiantes/:id/editar" element={<LegacyRedirect to="/ia-academy/estudiantes/:id/editar" />} />
                        <Route path="/solicitudes" element={<LegacyRedirect to="/ia-academy/solicitudes" />} />
                        <Route path="/oportunidades" element={<LegacyRedirect to="/ia-academy/oportunidades" />} />
                        <Route path="/herramientas-ia" element={<LegacyRedirect to="/ia-academy/herramientas-ia" />} />
                        <Route path="/usuarios" element={<LegacyRedirect to="/ia-academy/usuarios" />} />
                        <Route path="/configuracion/permisos" element={<LegacyRedirect to="/ia-academy/permisos" />} />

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
