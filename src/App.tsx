import { ToastViewport } from "@/components/notifications/ToastViewport";
import { CentroNotificaciones } from "@/components/notifications/CentroNotificaciones";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { DataProvider } from "@/contexts/DataContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { SincronizarTema } from "@/lib/tema";
import { MainLayout } from "@/components/layout/MainLayout";
import ProtectedRoute from "@/components/layout/ProtectedRoute";
import RequireModuleAccess from "@/components/layout/RequireModuleAccess";
import { LegacyRedirect } from "@/components/layout/LegacyRedirect";
import { CHATBOT_FULLSERVICE_HABILITADO } from "@/features/chatbot/habilitado";
import { DefaultRedirect } from "@/components/layout/DefaultRedirect";
import { SinBarraFinal } from "@/components/layout/SinBarraFinal";
import { TituloDePestana } from "@/components/layout/TituloDePestana";
import { DESCRIPCION_BLOQUEO_FIRESTORE, TITULO_BLOQUEO_FIRESTORE, firestoreBloqueadoPorElNavegador } from "@/lib/diagnosticoConexion";
import { ErrorBoundary, ErrorBoundaryDeRuta } from "@/components/shared/ErrorBoundary";
import { EsqueletoPagina } from "@/components/shared/esqueleto/Esqueletos";
import { lazyConReintento } from "@/lib/cargaDiferida";
import { Suspense, useEffect } from "react";
import { toast } from "@/lib/toast";
import { db } from "@/firebase";
import { disableNetwork, enableNetwork } from "firebase/firestore";

import LoginPage from "@/features/auth/pages/LoginPage";
// Acceso de QA por token: solo en desarrollo y se borra al pasar a producción (ver DevLoginPage.tsx). Vite reemplaza
// `import.meta.env.DEV` por `false` en `npm run build` y elimina el import() junto con la rama muerta.
const DevLoginPage = import.meta.env.DEV ? lazyConReintento(() => import("@/features/auth/pages/DevLoginPage")) : null;
const EmpresasPage = lazyConReintento(() => import("@/features/empresas/pages/EmpresasPage"));
const ClientesGlobalPage = lazyConReintento(() => import("@/features/clientes/pages/ClientesGlobalPage"));
const ProyectosPage = lazyConReintento(() => import("@/features/proyectos/pages/ProyectosPage"));
const DashboardDireccionPage = lazyConReintento(() => import("@/features/direccion/pages/DashboardDireccionPage"));
const DashboardFullServicePage = lazyConReintento(() => import("@/features/fullservice/pages/DashboardFullServicePage"));
const CatalogosYMetasFullServicePage = lazyConReintento(() => import("@/features/fullservice/pages/CatalogosYMetasFullServicePage"));
const SeguimientoPage = lazyConReintento(() => import("@/features/proyectos/pages/SeguimientoPage"));
const FacturacionPage = lazyConReintento(() => import("@/features/finanzas/pages/FacturacionPage"));
const CarteraPage = lazyConReintento(() => import("@/features/finanzas/pages/CarteraPage"));
const CarteraEmpresaDetallePage = lazyConReintento(() => import("@/features/finanzas/pages/CarteraEmpresaDetallePage"));
const MetricasProyectosPage = lazyConReintento(() => import("@/features/proyectos/pages/MetricasProyectosPage"));
const MetricasEmpresasPage = lazyConReintento(() => import("@/features/empresas/pages/MetricasEmpresasPage"));
const MetricasCarteraPage = lazyConReintento(() => import("@/features/finanzas/pages/MetricasCarteraPage"));
const ConfiguracionPage = lazyConReintento(() => import("@/features/configuracion/pages/ConfiguracionPage"));
const PermisosPage = lazyConReintento(() => import("@/features/configuracion/pages/PermisosPage"));
const ProyeccionPage = lazyConReintento(() => import("@/features/proyectos/pages/ProyeccionPage"));
const ListaClientesPage = lazyConReintento(() => import("@/features/clientes/pages/ListaClientesPage"));
const ChatBotPage = lazyConReintento(() => import("@/features/chatbot/pages/ChatBotPage"));
const MetricasComercialPage = lazyConReintento(() => import("@/features/comercial/pages/MetricasComercialPage"));
const GuiaIaAcademyPage = lazyConReintento(() => import("@/features/ia-academy/pages/GuiaIaAcademyPage"));
const IaAcademyDashboardPage = lazyConReintento(() => import("@/features/ia-academy/pages/IaAcademyDashboardPage"));
const GuiaTechLeapPage = lazyConReintento(() => import("@/features/tech-leap/pages/GuiaTechLeapPage"));
const TechLeapDashboardPage = lazyConReintento(() => import("@/features/tech-leap/pages/TechLeapDashboardPage"));
const OportunidadesTechLeapPage = lazyConReintento(() => import("@/features/tech-leap/pages/OportunidadesTechLeapPage"));
const VacantesTechLeapPage = lazyConReintento(() => import("@/features/tech-leap/pages/VacantesTechLeapPage"));
const CandidatosTechLeapPage = lazyConReintento(() => import("@/features/tech-leap/pages/CandidatosTechLeapPage"));
const VinculacionesTechLeapPage = lazyConReintento(() => import("@/features/tech-leap/pages/VinculacionesTechLeapPage"));
const ReportesTechLeapPage = lazyConReintento(() => import("@/features/tech-leap/pages/ReportesTechLeapPage"));
const TareasTechLeapPage = lazyConReintento(() => import("@/features/tech-leap/pages/TareasTechLeapPage"));
const PrivacyPage = lazyConReintento(() => import("@/features/legal/pages/LegalPages").then((m) => ({ default: m.PrivacyPage })));
const DataDeletionPage = lazyConReintento(() => import("@/features/legal/pages/LegalPages").then((m) => ({ default: m.DataDeletionPage })));
// Orbit: el asistente de IA general (un solo apartado para todas las áreas; ver features/orbit).
const OrbitPage = lazyConReintento(() => import("@/features/orbit/pages/OrbitPage"));
const TechLeapUsuariosPage = lazyConReintento(() => import("@/features/tech-leap/pages/TechLeapUsuariosPage"));
const UsuariosFullServicePage = lazyConReintento(() => import("@/features/fullservice/pages/UsuariosFullServicePage"));
const UsuariosHubuxPage = lazyConReintento(() => import("@/features/hubux/pages/UsuariosHubuxPage"));
const GuiaHubuxPage = lazyConReintento(() => import("@/features/hubux/pages/GuiaHubuxPage"));
const DashboardHubuxPage = lazyConReintento(() => import("@/features/hubux/pages/DashboardHubuxPage"));
const OportunidadesHubuxPage = lazyConReintento(() => import("@/features/hubux/pages/OportunidadesHubuxPage"));
const AgendamientoHubuxPage = lazyConReintento(() => import("@/features/hubux/pages/AgendamientoHubuxPage"));
const FacturacionHubuxPage = lazyConReintento(() => import("@/features/hubux/pages/FacturacionHubuxPage"));
const ReportesHubuxPage = lazyConReintento(() => import("@/features/hubux/pages/ReportesHubuxPage"));
const GuiaRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/GuiaRedCampusPage"));
const DashboardRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/DashboardRedCampusPage"));
const AliadosRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/AliadosRedCampusPage"));
const AliadoDetalleRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/AliadoDetalleRedCampusPage"));
const OportunidadesRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/OportunidadesRedCampusPage"));
const CompromisosRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/CompromisosRedCampusPage"));
const ProyectosRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/ProyectosRedCampusPage"));
const FinanzasRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/FinanzasRedCampusPage"));
const DocumentosRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/DocumentosRedCampusPage"));
const ReasignacionRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/ReasignacionRedCampusPage"));
const UsuariosRedCampusPage = lazyConReintento(() => import("@/features/red-campus/pages/UsuariosRedCampusPage"));
const FormacionesPage = lazyConReintento(() => import("@/features/ia-academy/pages/FormacionesPage"));
const NuevaFormacionPage = lazyConReintento(() => import("@/features/ia-academy/pages/NuevaFormacionPage"));
const FormacionDetallePage = lazyConReintento(() => import("@/features/ia-academy/pages/FormacionDetallePage"));
const EditarFormacionPage = lazyConReintento(() => import("@/features/ia-academy/pages/EditarFormacionPage"));
const SesionDetallePage = lazyConReintento(() => import("@/features/ia-academy/pages/SesionDetallePage"));
const CalendarioPage = lazyConReintento(() => import("@/features/ia-academy/pages/CalendarioPage"));
const IntegracionesPage = lazyConReintento(() => import("@/features/ia-academy/pages/IntegracionesPage"));
const EstudiantesPage = lazyConReintento(() => import("@/features/ia-academy/pages/EstudiantesPage"));
const NuevoEstudiantePage = lazyConReintento(() => import("@/features/ia-academy/pages/NuevoEstudiantePage"));
const EditarEstudiantePage = lazyConReintento(() => import("@/features/ia-academy/pages/EditarEstudiantePage"));
const UsuariosIaAcademyPage = lazyConReintento(() => import("@/features/ia-academy/pages/UsuariosIaAcademyPage"));
const SolicitudesPage = lazyConReintento(() => import("@/features/ia-academy/pages/SolicitudesPage"));
const OportunidadesCrmPage = lazyConReintento(() => import("@/features/ia-academy/pages/OportunidadesCrmPage"));
const HerramientasIaPage = lazyConReintento(() => import("@/features/ia-academy/pages/HerramientasIaPage"));
const RegistroAsistentePage = lazyConReintento(() => import("@/features/ia-academy/pages/RegistroAsistentePage"));
const EncuestaPublicaPage = lazyConReintento(() => import("@/features/ia-academy/pages/EncuestaPublicaPage"));
const AsistenciaPublicaPage = lazyConReintento(() => import("@/features/ia-academy/pages/AsistenciaPublicaPage"));
const InfoEmpresaPage = lazyConReintento(() => import("@/features/empresas/pages/InfoEmpresaPage"));
const DocumentacionPage = lazyConReintento(() => import("@/features/documentacion/pages/DocumentacionPage"));
const PerfilPage = lazyConReintento(() => import("@/features/perfil/pages/PerfilPage"));
import NotFound from "@/features/core/pages/NotFound";

const queryClient = new QueryClient();

const App = () => {
  // Avisa (una vez, unos segundos después de abrir) si una extensión del navegador está bloqueando Firestore: sin esto solo se nota como
  // «carga lento» o «no me deja guardar».
  useEffect(() => {
    let cancelado = false;
    const espera = window.setTimeout(() => {
      firestoreBloqueadoPorElNavegador().then((bloqueado) => {
        if (bloqueado && !cancelado) toast.error(TITULO_BLOQUEO_FIRESTORE, { description: DESCRIPCION_BLOQUEO_FIRESTORE, duration: Infinity, id: "bloqueo-firestore" });
      });
    }, 4000);
    return () => { cancelado = true; window.clearTimeout(espera); };
  }, []);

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
    <ErrorBoundary pantallaCompleta>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
      <AuthProvider>
        <DataProvider>
          <ToastViewport />
          <BrowserRouter>
          <SincronizarTema />
          <TituloDePestana />
          <NotificationProvider>
            <CentroNotificaciones />
            <SinBarraFinal>
            <Suspense fallback={<div className="h-screen w-full overflow-hidden p-4"><EsqueletoPagina /></div>}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              {DevLoginPage && <Route path="/dev-login" element={<DevLoginPage />} />}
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
                      <ErrorBoundaryDeRuta>
                      <Suspense fallback={<EsqueletoPagina />}>
                      <Routes>
                        <Route path="/" element={<DefaultRedirect />} />
                        <Route path="/direccion" element={<RequireModuleAccess module="dashboard-direccion"><DashboardDireccionPage /></RequireModuleAccess>} />
                        <Route path="/lista-clientes" element={<RequireModuleAccess module="clientes"><ListaClientesPage /></RequireModuleAccess>} />
                        <Route path="/empresas" element={<RequireModuleAccess module="empresas"><EmpresasPage /></RequireModuleAccess>} />
                        <Route path="/empresas/:empresaId" element={<RequireModuleAccess module="empresas"><InfoEmpresaPage /></RequireModuleAccess>} />
                        <Route path="/clientes" element={<RequireModuleAccess module="clientes"><ClientesGlobalPage /></RequireModuleAccess>} />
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
                        {/* ChatBot de FullService: sin funcionar por ahora, así que no se muestra (su dirección lleva al Dashboard). El módulo se
                            conserva completo; ver features/chatbot/habilitado.ts. */}
                        <Route
                          path="/fullservice/chatbot"
                          element={CHATBOT_FULLSERVICE_HABILITADO
                            ? <RequireModuleAccess module="chatbot"><ChatBotPage /></RequireModuleAccess>
                            : <Navigate to="/fullservice" replace />}
                        />
                        {/* Catálogos y metas de FullService (antes en Configuración). */}
                        <Route path="/fullservice/usuarios" element={<RequireModuleAccess module="usuarios-fullservice"><UsuariosFullServicePage /></RequireModuleAccess>} />
                        <Route path="/fullservice/catalogos" element={<RequireModuleAccess module="config-catalogos"><CatalogosYMetasFullServicePage /></RequireModuleAccess>} />
                        <Route path="/fullservice/catalogos/:seccion" element={<RequireModuleAccess module="config-catalogos"><CatalogosYMetasFullServicePage /></RequireModuleAccess>} />
                        {/* Rutas anteriores de cada catálogo: ahora son pestañas de /fullservice/catalogos. */}
                        <Route path="/fullservice/categorias" element={<Navigate to="/fullservice/catalogos/categorias" replace />} />
                        <Route path="/fullservice/comerciales" element={<Navigate to="/fullservice/catalogos/comerciales" replace />} />
                        <Route path="/fullservice/lineas" element={<Navigate to="/fullservice/catalogos/lineas" replace />} />
                        <Route path="/fullservice/metas" element={<Navigate to="/fullservice/catalogos/metas" replace />} />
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
                        <Route path="/hubux/usuarios" element={<RequireModuleAccess module="usuarios-hubux"><UsuariosHubuxPage /></RequireModuleAccess>} />

                        {/* Red Campus (alianzas estratégicas, Fase 1): prefijo propio /red-campus/... La ficha de un aliado
                            (/red-campus/aliados/:id) comparte el módulo «aliados». */}
                        <Route path="/red-campus/guia" element={<RequireModuleAccess module="guia-red-campus"><GuiaRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus" element={<RequireModuleAccess module="dashboard-red-campus"><DashboardRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus/aliados" element={<RequireModuleAccess module="aliados-red-campus"><AliadosRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus/aliados/:id" element={<RequireModuleAccess module="aliados-red-campus"><AliadoDetalleRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus/oportunidades" element={<RequireModuleAccess module="oportunidades-red-campus"><OportunidadesRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus/compromisos" element={<RequireModuleAccess module="compromisos-red-campus"><CompromisosRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus/proyectos" element={<RequireModuleAccess module="proyectos-red-campus"><ProyectosRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus/documentos" element={<RequireModuleAccess module="documentos-red-campus"><DocumentosRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus/finanzas" element={<RequireModuleAccess module="finanzas-red-campus"><FinanzasRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus/reasignacion" element={<RequireModuleAccess module="reasignacion-red-campus"><ReasignacionRedCampusPage /></RequireModuleAccess>} />
                        <Route path="/red-campus/usuarios" element={<RequireModuleAccess module="usuarios-red-campus"><UsuariosRedCampusPage /></RequireModuleAccess>} />

                        <Route path="/configuracion" element={<Navigate to="/configuracion/sectores" replace />} />
                        {/* Direcciones anteriores de los catálogos que se trasladaron a FullService. */}
                        <Route path="/configuracion/categorias" element={<Navigate to="/fullservice/catalogos/categorias" replace />} />
                        <Route path="/configuracion/comerciales" element={<Navigate to="/fullservice/catalogos/comerciales" replace />} />
                        <Route path="/configuracion/lineas" element={<Navigate to="/fullservice/catalogos/lineas" replace />} />
                        <Route path="/configuracion/metas" element={<Navigate to="/fullservice/catalogos/metas" replace />} />
                        {/* La restricción por pestaña (categorías/usuarios/...) la resuelve ConfiguracionPage;
                            aquí solo se exige poder entrar a la sección (acceso a sus propios
                            catálogos, incluido FullService, o solo-vista de Usuarios). */}
                        <Route path="/configuracion/:tab" element={<RequireModuleAccess module="config-shell"><ConfiguracionPage /></RequireModuleAccess>} />
                        <Route path="/documentacion" element={<DocumentacionPage />} />
                        <Route path="/perfil" element={<PerfilPage />} />

                        {/* Orbit, el asistente general: un solo apartado. Las direcciones de cuando había un Orbit por área llevan aquí. */}
                        <Route path="/orbit" element={<RequireModuleAccess module="orbit"><OrbitPage /></RequireModuleAccess>} />
                        <Route path="/fullservice/asistente" element={<LegacyRedirect to="/orbit" />} />
                        <Route path="/ia-academy/asistente" element={<LegacyRedirect to="/orbit" />} />
                        <Route path="/tech-leap/chatbot" element={<LegacyRedirect to="/orbit" />} />
                        <Route path="/hubux/asistente" element={<LegacyRedirect to="/orbit" />} />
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
                        <Route path="/chatbot" element={<LegacyRedirect to={CHATBOT_FULLSERVICE_HABILITADO ? "/fullservice/chatbot" : "/fullservice"} />} />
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
                      </Suspense>
                      </ErrorBoundaryDeRuta>
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
            </Routes>
            </Suspense>
            </SinBarraFinal>
          </NotificationProvider>
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
