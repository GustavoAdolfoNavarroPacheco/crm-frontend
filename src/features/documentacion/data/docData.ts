export interface DocStep {
  title: string;
  description: string;
  details?: string[];
}

export interface DocSubSection {
  id: string;
  title: string;
  description: string;
  steps?: DocStep[];
  tips?: string[];
  warnings?: string[];
  mockType?: 'empresas' | 'proyectos' | 'facturacion' | 'cartera' | 'metricas' | 'chatbot' | 'sync';
}

export interface DocSection {
  id: string;
  title: string;
  shortTitle: string;
  iconName: string;
  badge: string;
  summary: string;
  subsections: DocSubSection[];
}

export const docSections: DocSection[] = [
  {
    id: 'introduccion',
    title: 'Visión General y Arquitectura del Sistema',
    shortTitle: 'Introducción',
    iconName: 'FolderKanban',
    badge: 'Core',
    summary: 'Plataforma integral para el seguimiento de empresas, gestión de proyectos, control de facturación, cartera y proyección financiera en tiempo real.',
    subsections: [
      {
        id: 'intro-proposito',
        title: 'Propósito de la Aplicación',
        description: 'El sistema permite unificar la gestión operativa y financiera de la compañía, proporcionando visibilidad completa sobre el ciclo de vida de los proyectos, la facturación emitida y el estado de la cartera por cobrar.',
        tips: [
          'Toda la información financiera y de proyectos se sincroniza de forma segura en Firestore.',
          'La interfaz cuenta con temas dinámicos adaptados a cada módulo para facilitar la navegación visual.'
        ]
      },
      {
        id: 'intro-entornos',
        title: 'Entornos de Operación (Local e Internacional)',
        description: 'La aplicación soporta dos entornos de trabajo que ajustan los datos visibles y la disponibilidad de herramientas avanzadas.',
        steps: [
          {
            title: 'Entorno Local',
            description: 'Acceso a la base de datos operativa local y habilitación del asistente inteligente ChatBot.'
          },
          {
            title: 'Entorno Internacional',
            description: 'Acceso a registros y facturación de operaciones internacionales.'
          }
        ]
      },
      {
        id: 'intro-permisos',
        title: 'Modos de Permisos (Escritura y Sólo Lectura)',
        description: 'Según el rol del usuario autenticado, el sistema habilita o deshabilita botones de creación, edición y eliminación.',
        steps: [
          {
            title: 'Modo Escritura',
            description: 'Permite crear nuevos registros, editar datos existentes, modificar estados de proyectos y registrar pagos de cartera.'
          },
          {
            title: 'Sólo Lectura',
            description: 'Los controles de modificación se desactivan para prevenir cambios accidentales en la información.'
          }
        ]
      }
    ]
  },
  {
    id: 'empresas',
    title: 'Gestión de Empresas y Seguimiento',
    shortTitle: 'Empresas',
    iconName: 'Building2',
    badge: 'Módulo Operativo',
    summary: 'Administración de la estructura corporativa, fichas técnicas de empresas asociadas y monitoreo del estado operativo.',
    subsections: [
      {
        id: 'emp-listado',
        title: 'Directorio y Registro de Empresas',
        description: 'Permite visualizar la lista completa de empresas clientes, su NIT/identificación fiscal y resumen de proyectos vinculados.',
        mockType: 'empresas',
        steps: [
          {
            title: 'Búsqueda y Filtros',
            description: 'Utilice la barra de búsqueda superior para filtrar por nombre de empresa o NIT.'
          },
          {
            title: 'Creación de Empresa',
            description: 'En Modo Escritura, haga clic en el botón "Nueva Empresa" para registrar razón social, NIT y datos de contacto.'
          },
          {
            title: 'Detalle de Empresa',
            description: 'Al hacer clic en una empresa se accede a su ficha detallada con la lista de clientes y proyectos vinculados.'
          }
        ]
      },
      {
        id: 'emp-seguimiento',
        title: 'Módulo de Seguimiento Operativo',
        description: 'Supervisión en tiempo real del estado de cada empresa, avances de entregables y alertas operativas.',
        tips: [
          'Revise los indicadores visuales para identificar empresas con facturación pendiente o proyectos retrasados.',
          'Desde la vista de seguimiento puede acceder directamente a la ficha de información extendida de la empresa.'
        ]
      }
    ]
  },
  {
    id: 'proyectos',
    title: 'Gestión de Proyectos y Proyección',
    shortTitle: 'Proyectos',
    iconName: 'FolderKanban',
    badge: 'Módulo Operativo',
    summary: 'Administración del ciclo de vida de los proyectos, hitos de trabajo, asignación de responsables y proyección de ingresos.',
    subsections: [
      {
        id: 'proy-registro',
        title: 'Creación y Monitoreo de Proyectos',
        description: 'Control detallado de los proyectos contratados, su presupuesto, fechas límite y estado de ejecución.',
        mockType: 'proyectos',
        steps: [
          {
            title: 'Campos Principales',
            description: 'Cada proyecto cuenta con código único, nombre, empresa asociada, cliente final, valor total y estado.'
          },
          {
            title: 'Estados de Proyecto',
            description: 'Un proyecto puede clasificarse en Prospecto, En Ejecución, Finalizado o Pausado.'
          },
          {
            title: 'Seguimiento de Tareas e Hitos',
            description: 'Haga clic en la opción "Seguimiento" de un proyecto para ver el progreso de los hitos asignados.'
          }
        ]
      },
      {
        id: 'proy-proyeccion',
        title: 'Módulo de Proyección Financiera',
        description: 'Visualización de las estimaciones de cobro y facturación esperada para los próximos meses basada en entregables.',
        tips: [
          'La proyección ayuda a anticipar el flujo de caja analizando los proyectos con fecha estimada de cierre en el trimestre.'
        ]
      }
    ]
  },
  {
    id: 'finanzas',
    title: 'Facturación y Control de Cartera',
    shortTitle: 'Facturación y Cartera',
    iconName: 'Receipt',
    badge: 'Módulo Financiero',
    summary: 'Seguimiento continuo de facturas emitidas, estado de pagos, antigüedad de saldos y detalle de cartera por empresa.',
    subsections: [
      {
        id: 'fin-facturacion',
        title: 'Gestión de Facturación',
        description: 'Registro consolidado de todas las facturas de la compañía con su respectivo estado de pago.',
        mockType: 'facturacion',
        steps: [
          {
            title: 'Sincronización con Bot',
            description: 'Las facturas registradas en reportes Excel son procesadas automáticamente por el Bot backend e ingresadas al sistema.'
          },
          {
            title: 'Estados de Factura',
            description: 'Las facturas se identifican como Pendiente de Cobro, Pagada o Anulada.'
          },
          {
            title: 'Búsqueda por Número o Cliente',
            description: 'Permite filtrar por número de factura, cliente o rango de fechas de emisión.'
          }
        ]
      },
      {
        id: 'fin-cartera',
        title: 'Control de Cartera y Antigüedad de Saldo',
        description: 'Análisis de saldos pendientes de pago clasificados por días de vencimiento.',
        mockType: 'cartera',
        steps: [
          {
            title: 'Rangos de Vencimiento',
            description: 'Clasificación automática en al día, 1-30 días, 31-60 días, 61-90 días y más de 90 días.'
          },
          {
            title: 'Detalle por Empresa',
            description: 'Al seleccionar una empresa en la vista de cartera se visualiza el desglose exacto de sus facturas adeudadas y su histórico de pagos.'
          }
        ]
      }
    ]
  },
  {
    id: 'metricas',
    title: 'Dashboards Analíticos y Métricas',
    shortTitle: 'Métricas',
    iconName: 'BarChart3',
    badge: 'Analítica',
    summary: 'Visualización de gráficos interactivos para la toma de decisiones estratégicas en Proyectos, Empresas, Cartera y Comercial.',
    subsections: [
      {
        id: 'met-dashboards',
        title: 'Categorías de Métricas',
        description: 'El módulo se divide en 4 dashboards analíticos especializados:',
        mockType: 'metricas',
        steps: [
          {
            title: 'Métricas de Proyectos',
            description: 'Gráficos de volumen de proyectos por estado, valor total acumulado y distribución por empresa.'
          },
          {
            title: 'Métricas de Empresas',
            description: 'Concentración de facturación por cliente y rendimiento comparativo por empresa.'
          },
          {
            title: 'Métricas de Cartera',
            description: 'Tasa de recaudo, indicador de días promedio de cobro y volumen de cartera vencida.'
          },
          {
            title: 'Métricas Comercial',
            description: 'Evolución de oportunidades comerciales, tasa de conversión y proyección de ventas.'
          }
        ],
        tips: [
          'Pase el cursor sobre las barras o porciones de pastel en los gráficos para ver los valores exactos y porcentajes.'
        ]
      }
    ]
  },
  {
    id: 'clientes-chatbot',
    title: 'Directorio de Clientes y Asistente IA',
    shortTitle: 'Clientes y IA',
    iconName: 'Users',
    badge: 'Herramientas',
    summary: 'Gestión centralizada de contactos de clientes y asistencia inteligente mediante el ChatBot de la plataforma.',
    subsections: [
      {
        id: 'cli-directorio',
        title: 'Directorio Global de Clientes',
        description: 'Base de datos unificada con la información de contacto de todos los clientes de la organización.',
        steps: [
          {
            title: 'Vinculación Empresarial',
            description: 'Cada cliente está asociado a una empresa principal y puede figurar en múltiples proyectos.'
          },
          {
            title: 'Exportación y Filtros',
            description: 'Filtre clientes por empresa o busque rápidamente por correo, teléfono o nombre.'
          }
        ]
      },
      {
        id: 'bot-asistente',
        title: 'Asistente Virtual ChatBot (Modo Local)',
        description: 'Herramienta de consulta interactiva impulsada por IA para responder preguntas de negocio en tiempo real.',
        mockType: 'chatbot',
        steps: [
          {
            title: 'Consultas Financieras',
            description: 'Ejemplo: "¿Cuál es el valor total de la cartera vencida a más de 30 días?"'
          },
          {
            title: 'Consultas de Proyectos',
            description: 'Ejemplo: "Resumen de proyectos activos en la empresa X."'
          }
        ],
        warnings: [
          'El ChatBot está habilitado únicamente cuando se trabaja en el Entorno Local.'
        ]
      }
    ]
  },
  {
    id: 'automatizacion',
    title: 'Sincronización Automática y Backend Bot',
    shortTitle: 'Automatización Bot',
    iconName: 'Cpu',
    badge: 'Arquitectura',
    summary: 'Explicación del sistema de extracción de reportes Excel y actualización en segundo plano de la base de datos Firestore.',
    subsections: [
      {
        id: 'aut-flujo',
        title: 'Flujo de Procesamiento de Excels',
        description: 'Proceso automatizado mediante scripts de Windows y Node.js que sincroniza los reportes contables sin intervención manual.',
        mockType: 'sync',
        steps: [
          {
            title: '1. Ejecución de Script',
            description: 'El proceso se ejecuta en segundo plano en el servidor utilizando los scripts batch del sistema.'
          },
          {
            title: '2. Lectura y Validación',
            description: 'El bot inspecciona los archivos Excel en busca de nombres de columna exactos como Vlr Total, Nombre Cliente y No Factura.'
          },
          {
            title: '3. Token de Autenticación',
            description: 'Se valida la seguridad mediante el token SYNC_SECRET_TOKEN configurado en la API del bot.'
          },
          {
            title: '4. Actualización en Firestore',
            description: 'Los datos son validados y cargados inmediatamente a Firestore para reflejarse en la interfaz web de todos los usuarios.'
          }
        ],
        warnings: [
          'No altere la estructura ni los encabezados de las columnas del archivo Excel original para prevenir fallos en la extracción del bot.'
        ]
      }
    ]
  }
];
