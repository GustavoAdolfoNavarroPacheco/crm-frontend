// Nombre del apartado que se muestra en la barra superior (TopNavbar), junto al logo y el
// separador. Es una tabla estática e independiente de permisos/roles a propósito: el rol de
// TopNavbar es únicamente mostrar "dónde estoy", no decidir qué puede ver cada usuario (eso ya
// lo resuelve RequireModuleAccess a nivel de ruta) — así que se construye a mano a partir de
// las mismas rutas de App.tsx en vez de reutilizar la lógica de AppSidebar (esa sí depende de
// roles/permisos y de qué acordeón está abierto, innecesario aquí).
interface SectionTitleEntry {
  path: string;
  title: string;
}

const SECTION_TITLES: SectionTitleEntry[] = [
  { path: '/direccion', title: 'Dirección' },
  { path: '/empresas', title: 'Empresas' },
  { path: '/lista-clientes', title: 'Clientes' },
  { path: '/clientes', title: 'Clientes' },
  { path: '/metricas/empresas', title: 'Métricas · Empresas' },
  { path: '/orbit', title: 'Orbit | Chatbot' },

  { path: '/fullservice/proyeccion', title: 'Proyección' },
  { path: '/fullservice/proyectos', title: 'Proyectos' },
  { path: '/fullservice/facturacion', title: 'Facturación' },
  { path: '/fullservice/cartera', title: 'Cartera' },
  { path: '/fullservice/chatbot', title: 'ChatBot' },
  { path: '/fullservice/metricas/proyectos', title: 'Métricas · Proyectos' },
  { path: '/fullservice/metricas/cartera', title: 'Métricas · Facturación' },
  { path: '/fullservice/metricas/comercial', title: 'Métricas · Comercial' },
  { path: '/fullservice/catalogos', title: 'Catálogos y metas' },
  { path: '/fullservice/usuarios', title: 'Usuarios' },
  { path: '/fullservice', title: 'Dashboard' },

  { path: '/ia-academy/formaciones', title: 'Formaciones' },
  { path: '/ia-academy/calendario', title: 'Calendario' },
  { path: '/ia-academy/estudiantes', title: 'Estudiantes' },
  { path: '/ia-academy/solicitudes', title: 'Solicitudes' },
  { path: '/ia-academy/oportunidades', title: 'Oportunidades' },
  { path: '/ia-academy/herramientas-ia', title: 'Herramientas IA' },
  { path: '/ia-academy/usuarios', title: 'Usuarios' },
  { path: '/ia-academy/permisos', title: 'Permisos' },
  { path: '/ia-academy/guia', title: 'Guía' },
  { path: '/ia-academy', title: 'Dashboard' },

  { path: '/tech-leap/oportunidades', title: 'Oportunidades' },
  { path: '/tech-leap/vacantes', title: 'Vacantes' },
  { path: '/tech-leap/candidatos', title: 'Candidatos' },
  { path: '/tech-leap/vinculaciones', title: 'Vinculaciones' },
  { path: '/tech-leap/reportes', title: 'Reportes' },
  { path: '/tech-leap/tareas', title: 'Tareas' },
  { path: '/tech-leap/usuarios', title: 'Usuarios' },
  { path: '/tech-leap/guia', title: 'Guía' },
  { path: '/tech-leap', title: 'Dashboard' },

  { path: '/hubux/guia', title: 'Guía' },
  { path: '/hubux/oportunidades', title: 'Oportunidades' },
  { path: '/hubux/agendamiento', title: 'Agendamiento' },
  { path: '/hubux/facturacion', title: 'Facturación' },
  { path: '/hubux/reportes', title: 'Reportes' },
  { path: '/hubux/usuarios', title: 'Usuarios' },
  { path: '/red-campus/guia', title: 'Guía' },
  { path: '/red-campus/aliados', title: 'Aliados' },
  { path: '/red-campus/oportunidades', title: 'Oportunidades' },
  { path: '/red-campus/compromisos', title: 'Compromisos' },
  { path: '/red-campus/proyectos', title: 'Proyectos y convenios' },
  { path: '/red-campus/documentos', title: 'Documentos' },
  { path: '/red-campus/finanzas', title: 'Finanzas' },
  { path: '/red-campus/reasignacion', title: 'Reasignación' },
  { path: '/red-campus/usuarios', title: 'Usuarios' },
  { path: '/red-campus', title: 'Dashboard' },
  { path: '/hubux', title: 'Dashboard' },

  { path: '/configuracion/sectores', title: 'Sectores' },
  { path: '/configuracion/usuarios', title: 'Usuarios' },
  { path: '/configuracion', title: 'Configuración' },

  { path: '/documentacion', title: 'Documentación' },
  { path: '/perfil', title: 'Perfil' },
];

/**
 * Devuelve el nombre del apartado activo para `pathname`, o cadena vacía si no hay match (p.
 * ej. rutas fuera del layout autenticado, donde TopNavbar no se monta de todas formas). Mismo
 * criterio de "match más específico" que `mostSpecificMatch` en AppSidebar: entre todas las
 * entradas cuyo `path` sea igual o prefijo de `pathname`, gana la de `path` más largo — así
 * "/tech-leap/reportes" no cae en el "/tech-leap" genérico (Dashboard).
 */
export function getSectionTitle(pathname: string): string {
  const match = SECTION_TITLES.filter(
    (entry) => pathname === entry.path || pathname.startsWith(`${entry.path}/`),
  ).sort((a, b) => b.path.length - a.path.length)[0];

  return match?.title ?? '';
}
