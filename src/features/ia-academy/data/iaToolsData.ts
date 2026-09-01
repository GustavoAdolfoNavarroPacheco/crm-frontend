export type CategoriaIaTool =
  | 'Modelos de IA Conversacional / Generalistas'
  | 'Generación de Imagen, Video y Voz'
  | 'Desarrollo de Software & Asistentes de Código'
  | 'Automatización & No-Code'
  | 'Productividad, Documentos & Gestión'
  | 'Reuniones & Transcripción';

export interface ToolSection {
  title: string;
  description: string;
  hours: string;
}

export interface ToolLevel {
  name: string;
  duration: string;
  sections: ToolSection[];
}

export interface ToolFastTrack {
  objective: string;
  blocks: { title: string; hours: string }[];
  total: string;
}

export interface IaTool {
  id: string;
  name: string;
  provider: string;
  category: CategoriaIaTool;
  badge: string;
  objective: string;
  totalHours: string;
  levels: ToolLevel[];
  fastTrack: ToolFastTrack;
  keyFeatures: string[];
  websiteUrl?: string;
  /** Ruta al logo (ya adaptado a modo claro) servido desde /public/logos/ia-tools/. */
  logo: string;
}

export const CATEGORIAS_IA_TOOLS: CategoriaIaTool[] = [
  'Modelos de IA Conversacional / Generalistas',
  'Generación de Imagen, Video y Voz',
  'Desarrollo de Software & Asistentes de Código',
  'Automatización & No-Code',
  'Productividad, Documentos & Gestión',
  'Reuniones & Transcripción',
];

/** Subtítulo mostrado bajo cada encabezado de categoría en Herramientas. */
export const CATEGORIA_DESCRIPCION: Record<CategoriaIaTool, string> = {
  'Modelos de IA Conversacional / Generalistas':
    'Asistentes de propósito general para razonamiento, redacción e investigación.',
  'Generación de Imagen, Video y Voz':
    'Herramientas de creación multimedia: imagen, video cinematográfico y síntesis de voz.',
  'Desarrollo de Software & Asistentes de Código':
    'Editores y agentes de IA para programar, prototipar y desplegar más rápido.',
  'Automatización & No-Code': 'Conecta aplicaciones y automatiza procesos sin escribir código.',
  'Productividad, Documentos & Gestión':
    'Organización de tareas, documentos y presentaciones con asistencia de IA.',
  'Reuniones & Transcripción': 'Captura, resume y da seguimiento a lo que se habla en cada reunión.',
};

function logo(slug: string): string {
  return `/logos/ia-tools/${slug}.webp`;
}

export const IA_TOOLS_CATALOG: IaTool[] = [
  // ==========================================================
  // 1. Modelos de IA Conversacional / Generalistas
  // ==========================================================
  {
    id: 'chatgpt',
    name: 'ChatGPT (OpenAI)',
    provider: 'OpenAI',
    category: 'Modelos de IA Conversacional / Generalistas',
    badge: 'Líder General',
    objective: 'Dominar GPT-4o para análisis, creación de asistentes y automatización vía API.',
    totalHours: '18h',
    logo: logo('chatgpt'),
    keyFeatures: ['Razonamiento avanzado', 'Custom GPTs con RAG', 'Entorno de código', 'Function calling & Actions'],
    websiteUrl: 'https://chatgpt.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '4h',
        sections: [
          { title: 'Capacidades de razonamiento', description: 'Texto estructurado y lógica paso a paso.', hours: '1h' },
          { title: 'Capacidades visuales y de archivo', description: 'Interpretación de imágenes y lectura de documentos.', hours: '1.5h' },
          { title: 'Personalización del modelo', description: 'Memoria persistente e instrucciones personalizadas.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '6h',
        sections: [
          { title: 'Entorno de código', description: 'Análisis de datos, gráficos y conversión de archivos.', hours: '3h' },
          { title: 'Creación de GPTs', description: 'Configuración y gestión de conocimiento (RAG).', hours: '3h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '8h',
        sections: [
          { title: 'Integración externa (Actions)', description: 'Conexión con APIs y OAuth.', hours: '4h' },
          { title: 'Desarrollo con API', description: 'Playground, fine-tuning y function calling.', hours: '4h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Crear un asistente con documentos propios y conectarlo a APIs esenciales.',
      blocks: [
        { title: 'Creación de GPTs con RAG', hours: '1h' },
        { title: 'Entorno de código para análisis y gráficos', hours: '1h' },
        { title: 'Function calling + Actions básicas', hours: '0.5-1h' },
      ],
      total: '2.5-3h',
    },
  },
  {
    id: 'gemini',
    name: 'Gemini (Google)',
    provider: 'Google',
    category: 'Modelos de IA Conversacional / Generalistas',
    badge: 'Contexto Masivo',
    objective: 'Integración con Google Workspace y manejo de contextos extensos.',
    totalHours: '12h',
    logo: logo('gemini'),
    keyFeatures: ['1M-2M tokens de contexto', 'Integración con Workspace', 'Gems personalizados', 'Structured Outputs (JSON)'],
    websiteUrl: 'https://gemini.google.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Extensiones de Workspace', description: 'Búsqueda y resumen en Drive, Gmail y Docs.', hours: '1.5h' },
          { title: 'Multimodalidad nativa', description: 'Análisis de imágenes, video y audio en un mismo prompt.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Contexto ultra-largo', description: 'Consultas sobre documentos y repositorios completos.', hours: '2h' },
          { title: 'Gems personalizados', description: 'Asistentes preconfigurados para roles del equipo.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '5h',
        sections: [
          { title: 'Prompt caching y ajustes', description: 'Optimización de costos y latencia en flujos repetitivos.', hours: '2.5h' },
          { title: 'Structured Outputs', description: 'Extracción determinista de datos a formato JSON.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Conectar Gemini a Drive y generar un resumen ejecutivo de una carpeta completa.',
      blocks: [
        { title: 'Extensiones @Drive / @Gmail', hours: '1h' },
        { title: 'Creación de un Gem especializado', hours: '1h' },
      ],
      total: '2h',
    },
  },
  {
    id: 'claude',
    name: 'Claude (Anthropic)',
    provider: 'Anthropic',
    category: 'Modelos de IA Conversacional / Generalistas',
    badge: 'Código & Lógica',
    objective: 'Razonamiento complejo y generación de interfaces con Artifacts.',
    totalHours: '12h',
    logo: logo('claude'),
    keyFeatures: ['Ventana de 200k tokens', 'Artifacts interactivos', 'Projects con contexto', 'Precisión en código'],
    websiteUrl: 'https://claude.ai',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Lectura de documentos extensos', description: 'Comparación simultánea de contratos y manuales largos.', hours: '1.5h' },
          { title: 'Estilo y redacción con matices', description: 'Documentos ejecutivos con tono preciso y consistente.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Artifacts interactivos', description: 'Prototipado en vivo de dashboards, calculadoras y diagramas.', hours: '2.5h' },
          { title: 'Projects compartidos', description: 'Espacios de trabajo con contexto y conocimiento común.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '5h',
        sections: [
          { title: 'Prompting con etiquetas XML', description: 'Estructuración robusta para tareas deterministas.', hours: '2.5h' },
          { title: 'Uso de la API y control de parámetros', description: 'Workbench, temperatura y system prompts.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Prototipar una interfaz funcional con Artifacts en una sola conversación.',
      blocks: [
        { title: 'Artifacts para prototipado de UI', hours: '1h' },
        { title: 'Projects y contexto compartido', hours: '1h' },
      ],
      total: '2h',
    },
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    provider: 'Perplexity',
    category: 'Modelos de IA Conversacional / Generalistas',
    badge: 'Investigación con Fuentes',
    objective: 'Investigación web con citas y páginas publicables.',
    totalHours: '8h',
    logo: logo('perplexity'),
    keyFeatures: ['Búsqueda en tiempo real', 'Citas verificables', 'Modo Focus', 'Spaces colaborativos'],
    websiteUrl: 'https://perplexity.ai',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Modos de enfoque (Focus)', description: 'Investigación académica, financiera y de actualidad.', hours: '1.5h' },
          { title: 'Verificación de fuentes', description: 'Auditoría de citas y fact-checking de resultados.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '5h',
        sections: [
          { title: 'Spaces temáticos', description: 'Colecciones de investigación con archivos propios.', hours: '2.5h' },
          { title: 'Informes ejecutivos', description: 'Estructuración de benchmarks y estudios de competencia.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Elaborar un estudio de mercado con fuentes citadas.',
      blocks: [
        { title: 'Búsqueda avanzada con Focus', hours: '0.75h' },
        { title: 'Organización en Spaces', hours: '0.75h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'notebooklm',
    name: 'NotebookLM',
    provider: 'Google',
    category: 'Modelos de IA Conversacional / Generalistas',
    badge: 'Síntesis de Documentos',
    objective: 'Estudio guiado y síntesis en audio de documentos propios.',
    totalHours: '8h',
    logo: logo('notebooklm'),
    keyFeatures: ['Respuestas ancladas a tus fuentes', 'Audio Overview tipo pódcast', 'Guías de estudio automáticas', 'Citas verificables por fuente'],
    websiteUrl: 'https://notebooklm.google.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Carga de fuentes propias', description: 'PDFs, enlaces y notas como base exclusiva de respuesta.', hours: '1.5h' },
          { title: 'Guía de estudio automática', description: 'Resúmenes, preguntas frecuentes y línea de tiempo.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '5h',
        sections: [
          { title: 'Audio Overview', description: 'Conversación tipo pódcast generada a partir de las fuentes.', hours: '2.5h' },
          { title: 'Mapas de fuentes y citas', description: 'Trazabilidad de cada afirmación a su documento origen.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Convertir un manual interno en una guía de estudio con pódcast resumen.',
      blocks: [
        { title: 'Carga de fuentes y guía de estudio', hours: '1h' },
        { title: 'Generación de Audio Overview', hours: '0.5h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'google-ai-studio',
    name: 'Google AI Studio',
    provider: 'Google',
    category: 'Modelos de IA Conversacional / Generalistas',
    badge: 'Playground de la API Gemini',
    objective: 'Diseño de prompts y despliegue rápido con la API de Gemini.',
    totalHours: '8h',
    logo: logo('google-ai-studio'),
    keyFeatures: ['Playground multimodal', 'System instructions', 'Prompt caching', 'Despliegue directo vía API'],
    websiteUrl: 'https://aistudio.google.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Prototipado de prompts', description: 'System instructions y ajuste de parámetros del modelo.', hours: '1.5h' },
          { title: 'Modos multimodales', description: 'Pruebas con imagen, audio y video en el mismo playground.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '5h',
        sections: [
          { title: 'Prompt caching', description: 'Reducción de costos en flujos con contexto repetido.', hours: '2.5h' },
          { title: 'Gemini API y despliegue', description: 'Obtención de claves y primeras llamadas desde código.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Probar y desplegar un prompt de producción en minutos.',
      blocks: [
        { title: 'Ajuste de system instructions', hours: '0.5h' },
        { title: 'API key y primera llamada', hours: '1h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'kimi',
    name: 'Kimi (Moonshot AI)',
    provider: 'Moonshot AI',
    category: 'Modelos de IA Conversacional / Generalistas',
    badge: 'Contexto Extremo',
    objective: 'Análisis masivo de información con contexto prácticamente infinito.',
    totalHours: '5h',
    logo: logo('kimi'),
    keyFeatures: ['Contexto prácticamente ilimitado', 'Análisis de documentos extensos', 'Costo competitivo por token', 'Interfaz simple tipo chat'],
    websiteUrl: 'https://kimi.moonshot.cn',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '2h',
        sections: [
          { title: 'Ingesta de contexto masivo', description: 'Cientos de páginas o repositorios completos en un solo prompt.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '3h',
        sections: [
          { title: 'Investigación y síntesis larga', description: 'Consolidación de múltiples fuentes en un solo documento.', hours: '3h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Consolidar varios informes extensos en un solo resumen ejecutivo.',
      blocks: [
        { title: 'Carga de documentos extensos', hours: '0.5h' },
        { title: 'Síntesis y extracción de hallazgos', hours: '1h' },
      ],
      total: '1.5h',
    },
  },

  // ==========================================================
  // 2. Generación de Imagen, Video y Voz
  // ==========================================================
  {
    id: 'midjourney',
    name: 'Midjourney',
    provider: 'Midjourney',
    category: 'Generación de Imagen, Video y Voz',
    badge: 'Generación Visual Ultra-Realista',
    objective: 'Creación de activos visuales de alta fidelidad y branding corporativo.',
    totalHours: '12h',
    logo: logo('midjourney'),
    keyFeatures: ['Fotorrealismo de alta fidelidad', 'Consistencia de personaje (--cref)', 'Referencia de estilo (--sref)', 'Inpainting (Vary Region)'],
    websiteUrl: 'https://midjourney.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Estructura de prompts', description: 'Modificadores de iluminación, lente y composición.', hours: '1.5h' },
          { title: 'Parámetros esenciales', description: 'Control de --ar, --stylize y --chaos.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Consistencia de personaje (--cref)', description: 'Mantener la misma persona en varias escenas.', hours: '2h' },
          { title: 'Referencia de estilo (--sref)', description: 'Replicar paletas y estilos de marca.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '5h',
        sections: [
          { title: 'Inpainting y Vary Region', description: 'Edición puntual sin regenerar toda la imagen.', hours: '2.5h' },
          { title: 'Upscaling para producción', description: 'Formatos en alta resolución listos para impresión.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Crear una campaña visual coherente con el mismo estilo y personaje.',
      blocks: [
        { title: 'Imagen base y definición de --sref', hours: '1h' },
        { title: 'Variaciones con --cref', hours: '1h' },
      ],
      total: '2h',
    },
  },
  {
    id: 'leonardo-ai',
    name: 'Leonardo AI',
    provider: 'Leonardo AI',
    category: 'Generación de Imagen, Video y Voz',
    badge: 'Producción Visual por Lotes',
    objective: 'Producción de imágenes por lotes con estilo de marca consistente.',
    totalHours: '10h',
    logo: logo('leonardo-ai'),
    keyFeatures: ['Múltiples modelos especializados', 'Canvas de edición (in/outpainting)', 'Elementos de estilo reutilizables', 'Fine-tuning de modelos propios'],
    websiteUrl: 'https://leonardo.ai',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Modelos por caso de uso', description: 'Elección de modelo según fotorrealismo, ilustración o producto.', hours: '1.5h' },
          { title: 'Canvas de edición', description: 'Inpainting y outpainting sobre una imagen base.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Elementos y control de estilo', description: 'Mezcla de referencias visuales para un resultado consistente.', hours: '2h' },
          { title: 'Entrenamiento de modelos propios', description: 'Fine-tuning con activos de marca.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '3h',
        sections: [
          { title: 'Producción por lotes', description: 'Generación masiva para catálogos y campañas.', hours: '3h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Generar un set de imágenes de producto con estilo de marca consistente.',
      blocks: [
        { title: 'Selección de modelo y prompt base', hours: '0.5h' },
        { title: 'Elementos de estilo de marca', hours: '1h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'nanobanana',
    name: 'Nano Banana',
    provider: 'Google',
    category: 'Generación de Imagen, Video y Voz',
    badge: 'Edición Conversacional de Imagen',
    objective: 'Edición de imágenes por instrucciones en lenguaje natural.',
    totalHours: '6h',
    logo: logo('nanobanana'),
    keyFeatures: ['Edición por instrucciones en lenguaje natural', 'Consistencia entre turnos de edición', 'Composición multi-imagen', 'Generación casi instantánea'],
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Edición conversacional de imágenes', description: 'Cambios puntuales pidiendo ajustes en lenguaje natural.', hours: '1.5h' },
          { title: 'Consistencia entre ediciones', description: 'Mantener personaje, objeto o escena entre turnos.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '3h',
        sections: [
          { title: 'Composición multi-imagen', description: 'Combinar varias referencias en un solo resultado coherente.', hours: '3h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Editar una foto de producto por instrucciones de texto en segundos.',
      blocks: [
        { title: 'Ajustes conversacionales', hours: '0.5h' },
        { title: 'Composición con varias referencias', hours: '0.5h' },
      ],
      total: '1h',
    },
  },
  {
    id: 'sora',
    name: 'Sora (OpenAI)',
    provider: 'OpenAI',
    category: 'Generación de Imagen, Video y Voz',
    badge: 'Video Cinematográfico desde Texto',
    objective: 'Video cinematográfico desde texto con coherencia física.',
    totalHours: '11h',
    logo: logo('sora'),
    keyFeatures: ['Video cinematográfico desde texto', 'Coherencia física entre cuadros', 'Remix y extensión de clips', 'Múltiples formatos y duraciones'],
    websiteUrl: 'https://sora.chatgpt.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Prompting cinematográfico', description: 'Descripción de cámara, movimiento y estilo visual.', hours: '1.5h' },
          { title: 'Duración y formato', description: 'Ajuste de proporción, duración y resolución del clip.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Coherencia física y de escena', description: 'Consistencia de objetos y personajes en el tiempo.', hours: '2h' },
          { title: 'Remix y extensión de video', description: 'Continuar o modificar un clip ya generado.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '4h',
        sections: [
          { title: 'Producción para redes y publicidad', description: 'Adaptación de formatos verticales y guiones cortos.', hours: '4h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Producir un clip publicitario corto en formato vertical.',
      blocks: [
        { title: 'Guion y prompt cinematográfico', hours: '1h' },
        { title: 'Ajuste de formato y remix', hours: '1h' },
      ],
      total: '2h',
    },
  },
  {
    id: 'veo3',
    name: 'Veo 3 (Google)',
    provider: 'Google',
    category: 'Generación de Imagen, Video y Voz',
    badge: 'Video con Audio Nativo',
    objective: 'Video cinematográfico desde texto con coherencia física.',
    totalHours: '11h',
    logo: logo('veo3'),
    keyFeatures: ['Video cinematográfico desde texto', 'Audio y diálogos nativos sincronizados', 'Coherencia física entre cuadros', 'Edición iterativa de clips'],
    websiteUrl: 'https://deepmind.google/technologies/veo',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Prompting cinematográfico', description: 'Cámara, iluminación y estilo narrativo.', hours: '1.5h' },
          { title: 'Generación con audio nativo', description: 'Diálogos y sonido ambiente sincronizados con el video.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Coherencia física y de escena', description: 'Continuidad de objetos, luces y personajes.', hours: '2h' },
          { title: 'Edición e iteración de clips', description: 'Ajustes puntuales sobre un video ya generado.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '4h',
        sections: [
          { title: 'Producción para campañas', description: 'Guionización y adaptación a distintos formatos de publicación.', hours: '4h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Producir un clip con audio sincronizado listo para publicar.',
      blocks: [
        { title: 'Prompt cinematográfico con audio', hours: '1h' },
        { title: 'Iteración y ajustes finales', hours: '1h' },
      ],
      total: '2h',
    },
  },
  {
    id: 'heygen',
    name: 'HeyGen',
    provider: 'HeyGen',
    category: 'Generación de Imagen, Video y Voz',
    badge: 'Clonación de Avatar y Video Multilingüe',
    objective: 'Clonación de avatar y video multilingüe.',
    totalHours: '12h',
    logo: logo('heygen'),
    keyFeatures: ['Clonación de avatar y voz', 'Video multilingüe con doblaje labial', 'Plantillas de marca reutilizables', 'Generación por API en lote'],
    websiteUrl: 'https://heygen.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Avatares y clonación', description: 'Creación de un avatar digital propio o de stock.', hours: '1.5h' },
          { title: 'Guiones y voces', description: 'Redacción de guion y selección o clonación de voz.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '5h',
        sections: [
          { title: 'Video multilingüe', description: 'Traducción automática con doblaje y sincronización labial.', hours: '2.5h' },
          { title: 'Plantillas de marca', description: 'Layouts reutilizables con identidad corporativa.', hours: '2.5h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '4h',
        sections: [
          { title: 'Integración por API', description: 'Generación de video en lote desde un flujo automatizado.', hours: '2h' },
          { title: 'Interactive Avatars', description: 'Avatares conversacionales en tiempo real.', hours: '2h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Producir un video corporativo multilingüe con avatar propio.',
      blocks: [
        { title: 'Creación de avatar y guion', hours: '1h' },
        { title: 'Doblaje y sincronización labial', hours: '1h' },
      ],
      total: '2h',
    },
  },
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    provider: 'ElevenLabs',
    category: 'Generación de Imagen, Video y Voz',
    badge: 'Síntesis y Clonación de Voz',
    objective: 'Producción de locuciones profesionales con clonación de voz.',
    totalHours: '8h',
    logo: logo('elevenlabs'),
    keyFeatures: ['Clonación instantánea y profesional', 'Control de entonación y emoción', 'Doblaje automático multilingüe', 'Efectos de sonido (SFX)'],
    websiteUrl: 'https://elevenlabs.io',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Control emocional del habla', description: 'Pausas, énfasis y modulación del tono.', hours: '1.5h' },
          { title: 'Biblioteca de voces', description: 'Selección de voz por caso de uso corporativo.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '5h',
        sections: [
          { title: 'Clonación de voz', description: 'Entrenamiento con muestras limpias de audio propio.', hours: '2.5h' },
          { title: 'Doblaje multilingüe', description: 'Traducción y sincronización para video corporativo.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Clonar una voz corporativa y producir una narración lista para usar.',
      blocks: [
        { title: 'Muestreo y clonación', hours: '0.75h' },
        { title: 'Ajuste de guion y exportación', hours: '0.75h' },
      ],
      total: '1.5h',
    },
  },

  // ==========================================================
  // 3. Desarrollo de Software & Asistentes de Código
  // ==========================================================
  {
    id: 'cursor',
    name: 'Cursor',
    provider: 'Anysphere',
    category: 'Desarrollo de Software & Asistentes de Código',
    badge: 'IDE de IA Líder',
    objective: 'Programación asistida por IA con indexing semántico y Composer.',
    totalHours: '14h',
    logo: logo('cursor'),
    keyFeatures: ['Indexing semántico del repo', 'Composer multi-archivo', 'Autocompletado inteligente', 'Reglas de proyecto (.cursorrules)'],
    websiteUrl: 'https://cursor.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '4h',
        sections: [
          { title: 'Edición en línea', description: 'Refactorización y generación de funciones con Cmd+K.', hours: '2h' },
          { title: 'Chat con contexto', description: 'Explicación y auditoría con @Files y @Symbols.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '5h',
        sections: [
          { title: 'Composer multi-archivo', description: 'Creación simultánea de UI, rutas y base de datos.', hours: '3h' },
          { title: 'Reglas del proyecto', description: '.cursorrules para estandarizar patrones del equipo.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '5h',
        sections: [
          { title: 'Depuración con @Terminal', description: 'Corrección automática de builds y tests fallidos.', hours: '2.5h' },
          { title: 'Migraciones de código', description: 'Actualización de librerías y refactors grandes.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Construir un módulo CRUD completo con Composer.',
      blocks: [
        { title: 'Reglas del proyecto e indexing', hours: '0.75h' },
        { title: 'Generación multi-archivo', hours: '1.25h' },
      ],
      total: '2h',
    },
  },
  {
    id: 'v0',
    name: 'v0 (Vercel)',
    provider: 'Vercel',
    category: 'Desarrollo de Software & Asistentes de Código',
    badge: 'Generador de UI en React',
    objective: 'Generación de interfaces en React, Tailwind y Shadcn UI.',
    totalHours: '10h',
    logo: logo('v0'),
    keyFeatures: ['React + Tailwind + Shadcn UI', 'Exportación instantánea (CLI)', 'Iteración visual paso a paso', 'Figma to Code'],
    websiteUrl: 'https://v0.dev',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Prompting de interfaces', description: 'Jerarquías visuales, estados vacíos y modales.', hours: '1.5h' },
          { title: 'Uso de capturas como referencia', description: 'Replicar diseños existentes con código limpio.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Instalación con CLI', description: 'Incorporación de componentes sin conflictos.', hours: '2h' },
          { title: 'Conexión con estado y formularios', description: 'react-hook-form y validación.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '3h',
        sections: [
          { title: 'Sistemas de diseño', description: 'Tokens, temas y modo oscuro/claro.', hours: '3h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Diseñar y exportar un dashboard listo para producción.',
      blocks: [
        { title: 'Generación e iteración visual', hours: '0.75h' },
        { title: 'Exportación e integración', hours: '0.75h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    provider: 'GitHub',
    category: 'Desarrollo de Software & Asistentes de Código',
    badge: 'Asistente de Código en el IDE',
    objective: 'Autocompletado y chat de IA integrados en el editor.',
    totalHours: '10h',
    logo: logo('github-copilot'),
    keyFeatures: ['Autocompletado contextual', 'Copilot Chat integrado', 'Revisión de pull requests', 'Copilot en la terminal'],
    websiteUrl: 'https://github.com/features/copilot',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Autocompletado en el editor', description: 'Sugerencias de línea y de bloque mientras escribes.', hours: '1.5h' },
          { title: 'Copilot Chat', description: 'Explicación, corrección y generación desde el panel de chat.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Workspace y multi-archivo', description: 'Cambios coordinados en varios archivos del repo.', hours: '2h' },
          { title: 'Pruebas y documentación', description: 'Generación de tests y comentarios a partir del código.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '3h',
        sections: [
          { title: 'Revisión de pull requests', description: 'Resúmenes y sugerencias automáticas sobre un PR.', hours: '1.5h' },
          { title: 'Copilot en CLI', description: 'Explicación y generación de comandos de terminal.', hours: '1.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Generar y documentar una función con sus pruebas.',
      blocks: [
        { title: 'Generación asistida en el editor', hours: '0.5h' },
        { title: 'Tests con Copilot Chat', hours: '1h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'replit',
    name: 'Replit',
    provider: 'Replit',
    category: 'Desarrollo de Software & Asistentes de Código',
    badge: 'Desarrollo y Despliegue en la Nube',
    objective: 'Entorno de desarrollo en la nube con Agent para apps completas.',
    totalHours: '10h',
    logo: logo('replit'),
    keyFeatures: ['Entorno de desarrollo en la nube', 'Agent para apps completas', 'Despliegue con un clic', 'Colaboración en tiempo real'],
    websiteUrl: 'https://replit.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Entorno en la nube', description: 'Proyectos listos para ejecutar sin configuración local.', hours: '1.5h' },
          { title: 'Replit AI en el editor', description: 'Autocompletado y chat contextual del proyecto.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Agent para apps completas', description: 'Generación de una aplicación funcional desde una descripción.', hours: '2.5h' },
          { title: 'Bases de datos y despliegue', description: 'Persistencia de datos y publicación con un clic.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '3h',
        sections: [
          { title: 'Colaboración en tiempo real', description: 'Edición simultánea tipo Google Docs para código.', hours: '1.5h' },
          { title: 'Integraciones y secretos', description: 'Variables de entorno y conexión a APIs externas.', hours: '1.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Construir y publicar una app funcional desde una descripción en texto.',
      blocks: [
        { title: 'Generación con Replit Agent', hours: '1h' },
        { title: 'Despliegue con un clic', hours: '0.5h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'bolt',
    name: 'Bolt (StackBlitz)',
    provider: 'StackBlitz',
    category: 'Desarrollo de Software & Asistentes de Código',
    badge: 'Apps Completas desde el Navegador',
    objective: 'Generación y despliegue de apps completas desde el navegador.',
    totalHours: '8h',
    logo: logo('bolt'),
    keyFeatures: ['Generación de apps completas desde texto', 'Todo en el navegador (WebContainers)', 'Edición conversacional iterativa', 'Despliegue directo'],
    websiteUrl: 'https://bolt.new',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Generación de apps desde texto', description: 'Aplicación web funcional a partir de una descripción.', hours: '1.5h' },
          { title: 'Edición conversacional', description: 'Ajustes iterativos pidiendo cambios en lenguaje natural.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '5h',
        sections: [
          { title: 'Integraciones de backend', description: 'Conexión a bases de datos y autenticación.', hours: '2.5h' },
          { title: 'Despliegue directo', description: 'Publicación de la app sin salir del navegador.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Prototipar y publicar una app funcional en el navegador.',
      blocks: [
        { title: 'Generación inicial de la app', hours: '0.5h' },
        { title: 'Ajustes conversacionales y despliegue', hours: '1h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'lovable',
    name: 'Lovable',
    provider: 'Lovable',
    category: 'Desarrollo de Software & Asistentes de Código',
    badge: 'Generador de Producto Full-Stack',
    objective: 'Generación de producto full-stack completo desde una descripción.',
    totalHours: '8h',
    logo: logo('lovable'),
    keyFeatures: ['Generación de producto completo desde texto', 'Iteración visual conversacional', 'Integración con base de datos', 'Publicación con dominio propio'],
    websiteUrl: 'https://lovable.dev',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Prompting de producto', description: 'Descripción de flujo, pantallas y funcionalidades clave.', hours: '1.5h' },
          { title: 'Iteración visual', description: 'Ajustes de diseño y componentes en lenguaje natural.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '5h',
        sections: [
          { title: 'Conexión a base de datos', description: 'Modelos de datos e integración con Supabase.', hours: '2.5h' },
          { title: 'Publicación y dominio propio', description: 'Despliegue y configuración de dominio personalizado.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Construir y publicar un MVP funcional desde una descripción de producto.',
      blocks: [
        { title: 'Generación inicial del producto', hours: '1h' },
        { title: 'Conexión de datos y publicación', hours: '0.5h' },
      ],
      total: '1.5h',
    },
  },

  // ==========================================================
  // 4. Automatización & No-Code
  // ==========================================================
  {
    id: 'make',
    name: 'Make (Integromat)',
    provider: 'Make',
    category: 'Automatización & No-Code',
    badge: 'Automatización Visual sin Código',
    objective: 'Automatizar procesos complejos con escenarios visuales.',
    totalHours: '16h',
    logo: logo('make'),
    keyFeatures: ['Canvas visual interactivo', 'Módulos de IA integrados', 'Routers y filtros condicionales', 'Manejo de errores avanzado'],
    websiteUrl: 'https://make.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '4h',
        sections: [
          { title: 'Triggers y mapeo de variables', description: 'Conexión de formularios con hojas de cálculo y correo.', hours: '2h' },
          { title: 'Módulos de IA', description: 'Procesamiento y clasificación de texto entrante.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '6h',
        sections: [
          { title: 'Routers y filtros', description: 'Bifurcación de caminos según condiciones de negocio.', hours: '3h' },
          { title: 'Iteradores y agregadores', description: 'Procesamiento masivo de listas y arrays.', hours: '3h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '6h',
        sections: [
          { title: 'Webhooks y APIs REST', description: 'Recepción de eventos en tiempo real desde apps propias.', hours: '3h' },
          { title: 'Manejo de errores', description: 'Directivas de resume, ignore y rollback en pipelines críticos.', hours: '3h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Crear un pipeline de prospección con IA y notificación automática.',
      blocks: [
        { title: 'Webhook y clasificación con IA', hours: '1h' },
        { title: 'Enrutamiento y registro en base de datos', hours: '1.5h' },
      ],
      total: '2.5h',
    },
  },
  {
    id: 'zapier',
    name: 'Zapier',
    provider: 'Zapier',
    category: 'Automatización & No-Code',
    badge: 'Integraciones y Automatización',
    objective: 'Automatizar tareas conectando miles de aplicaciones.',
    totalHours: '10h',
    logo: logo('zapier'),
    keyFeatures: ['Miles de integraciones nativas', 'Automatizaciones multi-paso', 'Acciones de IA integradas', 'Tablas e Interfaces sin código'],
    websiteUrl: 'https://zapier.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Zaps de un paso', description: 'Conexión directa entre dos aplicaciones.', hours: '1.5h' },
          { title: 'Formateo y filtros', description: 'Transformación de datos entre pasos.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Multi-paso y rutas', description: 'Automatizaciones con varios pasos y condiciones.', hours: '2h' },
          { title: 'Acciones de IA', description: 'Generación y clasificación de contenido dentro de un Zap.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '3h',
        sections: [
          { title: 'Tablas e Interfaces', description: 'Bases de datos y formularios internos sin código.', hours: '1.5h' },
          { title: 'Webhooks personalizados', description: 'Integración con sistemas propios sin conector nativo.', hours: '1.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Automatizar la captura de un formulario hacia el CRM y una notificación.',
      blocks: [
        { title: 'Zap de captura y formateo', hours: '0.5h' },
        { title: 'Acción de IA y notificación', hours: '1h' },
      ],
      total: '1.5h',
    },
  },

  // ==========================================================
  // 5. Productividad, Documentos & Gestión
  // ==========================================================
  {
    id: 'notion',
    name: 'Notion',
    provider: 'Notion',
    category: 'Productividad, Documentos & Gestión',
    badge: 'Workspace Todo-en-Uno',
    objective: 'Documentos, bases de datos y automatizaciones con Notion AI.',
    totalHours: '10h',
    logo: logo('notion'),
    keyFeatures: ['Notion AI integrado', 'Bases de datos relacionales', 'Q&A sobre el workspace', 'API para integraciones'],
    websiteUrl: 'https://notion.so',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Notion AI en documentos', description: 'Redacción, resumen y traducción dentro de una página.', hours: '1.5h' },
          { title: 'Bases de datos y vistas', description: 'Tablas, tableros y calendarios conectados.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Q&A sobre el workspace', description: 'Respuestas basadas en toda la documentación interna.', hours: '2h' },
          { title: 'Plantillas y automatizaciones', description: 'Botones y flujos recurrentes del equipo.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '3h',
        sections: [
          { title: 'Notion API', description: 'Integración de bases de datos con herramientas externas.', hours: '3h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Organizar un espacio de equipo con base de datos y resumen automático.',
      blocks: [
        { title: 'Base de datos y vistas', hours: '1h' },
        { title: 'Notion AI para resúmenes', hours: '0.5h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'airtable',
    name: 'Airtable',
    provider: 'Airtable',
    category: 'Productividad, Documentos & Gestión',
    badge: 'Bases de Datos Visuales',
    objective: 'Bases de datos relacionales con campos y automatizaciones de IA.',
    totalHours: '9h',
    logo: logo('airtable'),
    keyFeatures: ['Bases relacionales flexibles', 'Campos con IA integrada', 'Automatizaciones entre tablas', 'Interfaces a medida'],
    websiteUrl: 'https://airtable.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Bases y vistas', description: 'Tablas relacionales con vistas tipo grilla, kanban y calendario.', hours: '1.5h' },
          { title: 'Campos con IA', description: 'Clasificación y resumen automático por registro.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Automatizaciones', description: 'Disparadores y acciones entre tablas.', hours: '2h' },
          { title: 'Interfaces', description: 'Paneles a medida para distintos roles del equipo.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '2h',
        sections: [
          { title: 'Integración por API', description: 'Sincronización con herramientas externas.', hours: '2h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Montar una base con vista de equipo y automatización básica.',
      blocks: [
        { title: 'Base y vistas iniciales', hours: '0.5h' },
        { title: 'Primera automatización', hours: '1h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'clickup',
    name: 'ClickUp',
    provider: 'ClickUp',
    category: 'Productividad, Documentos & Gestión',
    badge: 'Gestión de Proyectos Todo-en-Uno',
    objective: 'Gestión de proyectos con ClickUp Brain y automatizaciones.',
    totalHours: '9h',
    logo: logo('clickup'),
    keyFeatures: ['Vistas múltiples (lista, tablero, Gantt)', 'ClickUp Brain integrado', 'Automatizaciones de flujo de trabajo', 'Dashboards de avance'],
    websiteUrl: 'https://clickup.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Tareas y vistas', description: 'Listas, tableros, Gantt y calendario del equipo.', hours: '1.5h' },
          { title: 'ClickUp Brain', description: 'Resúmenes, subtareas y respuestas sobre el espacio de trabajo.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Automatizaciones', description: 'Reglas para mover, asignar y notificar tareas.', hours: '2h' },
          { title: 'Documentos y wikis', description: 'Documentación conectada directamente a las tareas.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 3 – Avanzado',
        duration: '2h',
        sections: [
          { title: 'Dashboards y reportes', description: 'Métricas de avance por proyecto y por persona.', hours: '2h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Montar un tablero de proyecto con automatización de asignación.',
      blocks: [
        { title: 'Tablero y tareas iniciales', hours: '0.5h' },
        { title: 'Primera automatización', hours: '1h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'trello',
    name: 'Trello',
    provider: 'Atlassian',
    category: 'Productividad, Documentos & Gestión',
    badge: 'Tableros Kanban Simples',
    objective: 'Tableros kanban simples con automatización Butler.',
    totalHours: '6h',
    logo: logo('trello'),
    keyFeatures: ['Tableros kanban simples', 'Power-Ups e integraciones', 'Automatización con Butler', 'Plantillas reutilizables'],
    websiteUrl: 'https://trello.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Tableros y tarjetas', description: 'Organización visual tipo kanban para el equipo.', hours: '1.5h' },
          { title: 'Power-Ups esenciales', description: 'Calendario, campos personalizados e integraciones.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '3h',
        sections: [
          { title: 'Automatización con Butler', description: 'Reglas, botones y comandos programados sin código.', hours: '3h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Montar un tablero de seguimiento con una regla de automatización.',
      blocks: [
        { title: 'Tablero y tarjetas base', hours: '0.5h' },
        { title: 'Primera regla con Butler', hours: '0.5h' },
      ],
      total: '1h',
    },
  },
  {
    id: 'taskade',
    name: 'Taskade',
    provider: 'Taskade',
    category: 'Productividad, Documentos & Gestión',
    badge: 'Planificación con Agentes de IA',
    objective: 'Planificación de proyectos con agentes de IA.',
    totalHours: '7h',
    logo: logo('taskade'),
    keyFeatures: ['Agentes de IA para planificación', 'Tareas, notas y mapas mentales', 'Automatizaciones de flujo', 'Colaboración en tiempo real'],
    websiteUrl: 'https://taskade.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Espacios y listas', description: 'Tareas, notas y mapas mentales en un mismo lugar.', hours: '1.5h' },
          { title: 'Agentes de IA', description: 'Generación de planes y checklists a partir de un objetivo.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '4h',
        sections: [
          { title: 'Automatizaciones', description: 'Flujos entre tareas, formularios y notificaciones.', hours: '2h' },
          { title: 'Colaboración en tiempo real', description: 'Edición simultánea con el equipo.', hours: '2h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Generar un plan de proyecto completo a partir de un objetivo en texto.',
      blocks: [
        { title: 'Agente de IA para el plan inicial', hours: '0.5h' },
        { title: 'Ajuste de tareas y checklist', hours: '1h' },
      ],
      total: '1.5h',
    },
  },
  {
    id: 'gamma',
    name: 'Gamma',
    provider: 'Gamma',
    category: 'Productividad, Documentos & Gestión',
    badge: 'Presentaciones & Documentos',
    objective: 'Creación de presentaciones y documentos visuales desde notas.',
    totalHours: '6h',
    logo: logo('gamma'),
    keyFeatures: ['Generación desde esquemas de texto', 'Temas corporativos editables', 'Bloques interactivos', 'Exportación a PDF y PPTX'],
    websiteUrl: 'https://gamma.app',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'De esquema a presentación', description: 'Diseño de la narrativa y flujo de diapositivas.', hours: '1.5h' },
          { title: 'Edición de bloques', description: 'Videos, gráficos y llamados a la acción incrustados.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '3h',
        sections: [
          { title: 'Temas corporativos', description: 'Tipografías, logotipos y paletas de marca.', hours: '1.5h' },
          { title: 'Publicación y analítica', description: 'Seguimiento de interacción con la presentación.', hours: '1.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Convertir un informe técnico en una presentación de impacto.',
      blocks: [
        { title: 'Generación con outline guiado', hours: '0.5h' },
        { title: 'Personalización y exportación', hours: '0.5h' },
      ],
      total: '1h',
    },
  },
  {
    id: 'copyai',
    name: 'Copy.ai',
    provider: 'Copy.ai',
    category: 'Productividad, Documentos & Gestión',
    badge: 'Copywriting con IA',
    objective: 'Generación de copy y workflows de contenido con voz de marca.',
    totalHours: '6h',
    logo: logo('copyai'),
    keyFeatures: ['Plantillas de copywriting', 'Voz de marca configurable', 'Workflows de contenido', 'Generación multicanal'],
    websiteUrl: 'https://copy.ai',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Plantillas de copy', description: 'Anuncios, correos y publicaciones a partir de un brief.', hours: '1.5h' },
          { title: 'Voz de marca', description: 'Configuración de tono y estilo consistente.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '3h',
        sections: [
          { title: 'Workflows de contenido', description: 'Flujos que combinan investigación, redacción y edición.', hours: '3h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Producir una tanda de anuncios con la voz de marca configurada.',
      blocks: [
        { title: 'Configuración de voz de marca', hours: '0.5h' },
        { title: 'Generación de anuncios', hours: '0.5h' },
      ],
      total: '1h',
    },
  },
  {
    id: 'microsoft-copilot',
    name: 'Microsoft Copilot',
    provider: 'Microsoft',
    category: 'Productividad, Documentos & Gestión',
    badge: 'Asistente Integrado en Microsoft 365',
    objective: 'Asistencia de IA integrada en Word, Excel, Outlook y Teams.',
    totalHours: '8h',
    logo: logo('microsoft-copilot'),
    keyFeatures: ['Integrado en Word, Excel, Outlook y Teams', 'Resumen automático de reuniones', 'Análisis de datos en Excel', 'Copilot Studio para agentes propios'],
    websiteUrl: 'https://copilot.microsoft.com',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '3h',
        sections: [
          { title: 'Copilot en Word y Outlook', description: 'Redacción, resumen y respuesta de correos.', hours: '1.5h' },
          { title: 'Copilot en Excel', description: 'Análisis de datos y fórmulas explicadas en lenguaje natural.', hours: '1.5h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '5h',
        sections: [
          { title: 'Copilot en Teams', description: 'Resumen de reuniones y seguimiento de acuerdos.', hours: '2.5h' },
          { title: 'Copilot Studio', description: 'Creación de agentes conectados a datos corporativos.', hours: '2.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Resumir una reunión en Teams y generar el correo de seguimiento.',
      blocks: [
        { title: 'Resumen de reunión', hours: '0.5h' },
        { title: 'Correo de seguimiento', hours: '0.5h' },
      ],
      total: '1h',
    },
  },

  // ==========================================================
  // 6. Reuniones & Transcripción
  // ==========================================================
  {
    id: 'otterai',
    name: 'Otter.ai',
    provider: 'Otter.ai',
    category: 'Reuniones & Transcripción',
    badge: 'Transcripción de Reuniones',
    objective: 'Transcripción en vivo y resumen automático de reuniones.',
    totalHours: '5h',
    logo: logo('otterai'),
    keyFeatures: ['Transcripción en tiempo real', 'Resumen automático con acciones', 'Búsqueda en el historial de reuniones', 'Integración con videollamadas'],
    websiteUrl: 'https://otter.ai',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '2h',
        sections: [
          { title: 'Transcripción en vivo', description: 'Notas automáticas durante la llamada o reunión presencial.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '3h',
        sections: [
          { title: 'Resúmenes y acciones', description: 'Puntos clave y tareas extraídas de la conversación.', hours: '1.5h' },
          { title: 'Búsqueda en el historial', description: 'Encontrar decisiones y menciones en reuniones pasadas.', hours: '1.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Convertir una reunión grabada en un resumen con tareas asignadas.',
      blocks: [
        { title: 'Transcripción de la reunión', hours: '0.5h' },
        { title: 'Resumen y extracción de tareas', hours: '0.5h' },
      ],
      total: '1h',
    },
  },
  {
    id: 'readai',
    name: 'Read AI',
    provider: 'Read AI',
    category: 'Reuniones & Transcripción',
    badge: 'Analítica de Reuniones',
    objective: 'Grabación, métricas de participación y resumen de reuniones.',
    totalHours: '5h',
    logo: logo('readai'),
    keyFeatures: ['Transcripción y grabación automática', 'Métricas de participación', 'Resumen con próximos pasos', 'Integración con el calendario'],
    websiteUrl: 'https://read.ai',
    levels: [
      {
        name: 'Nivel 1 – Básico',
        duration: '2h',
        sections: [
          { title: 'Grabación y transcripción', description: 'Captura automática de audio y video de la reunión.', hours: '2h' },
        ],
      },
      {
        name: 'Nivel 2 – Intermedio',
        duration: '3h',
        sections: [
          { title: 'Puntuación de participación', description: 'Métricas de tiempo de habla y aporte por persona.', hours: '1.5h' },
          { title: 'Resumen y próximos pasos', description: 'Acuerdos y tareas listas para compartir con el equipo.', hours: '1.5h' },
        ],
      },
    ],
    fastTrack: {
      objective: 'Obtener el resumen y las métricas de participación de una reunión.',
      blocks: [
        { title: 'Grabación de la reunión', hours: '0.5h' },
        { title: 'Resumen y métricas', hours: '0.5h' },
      ],
      total: '1h',
    },
  },
];

export interface PromptTemplate {
  id: string;
  titulo: string;
  categoria: string;
  descripcion: string;
  prompt: string;
  variables: string[];
}

export const PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'diseno_syllabus',
    titulo: 'Diseño de Syllabus para Formación Corporativa',
    categoria: 'Pedagogía & Formación',
    descripcion: 'Genera una estructura modular por sesiones con objetivos, horas y ejercicios prácticos.',
    variables: ['Tema', 'Empresa/Sector', 'Nivel (Básico/Avanzado)', 'Horas Totales'],
    prompt: `Actúa como Director Pedagógico Senior en IA Academy.
Diseña un syllabus curricular de formación corporativa con las siguientes especificaciones:
- Tema Principal: {{Tema}}
- Empresa o Sector: {{Empresa/Sector}}
- Nivel de Audiencia: {{Nivel (Básico/Avanzado)}}
- Duración Total: {{Horas Totales}} horas

Estructura la respuesta en:
1. Objetivo General de Negocio
2. Perfil de Egreso y Competencias Adquiridas
3. Desglose Módulo por Módulo (Título, Duración, Conceptos Clave, Ejercicio Práctico 100% aplicado)
4. Proyecto Final Integrador
5. Criterios de Evaluación y Aprobación`,
  },
  {
    id: 'rubrica_evaluacion',
    titulo: 'Rúbrica de Evaluación con Escala de Competencias',
    categoria: 'Evaluación',
    descripcion: 'Crea una matriz analítica de evaluación para proyectos prácticos de IA.',
    variables: ['Nombre del Proyecto', 'Habilidades Evaluadas', 'Escala (1-5)'],
    prompt: `Actúa como Evaluador Académico Especialista en Inteligencia Artificial.
Diseña una matriz analítica de evaluación (rúbrica) para el proyecto: "{{Nombre del Proyecto}}".
Escala de calificación requerida: {{Escala (1-5)}}.

Habilidades clave a evaluar:
{{Habilidades Evaluadas}}

Estructura en una tabla Markdown con las columnas:
- Criterio de Evaluación
- Insuficiente (Nivel 1)
- Básico (Nivel 2)
- Competente (Nivel 3)
- Destacado / Experto (Nivel 4-5)
- Ponderación (%)`,
  },
  {
    id: 'caso_estudio_empresa',
    titulo: 'Generador de Casos de Estudio Reales para Clases',
    categoria: 'Metodología Práctica',
    descripcion: 'Formula un caso de negocio con datos simulados y desafíos para resolver en equipo.',
    variables: ['Industria', 'Herramienta de IA a Usar', 'Problema de Negocio'],
    prompt: `Actúa como Consultor en Transformación Digital e IA.
Crea un caso de estudio práctico e interactivo para una sesión formativa con los siguientes parámetros:
- Industria: {{Industria}}
- Herramienta de IA a Implementar: {{Herramienta de IA a Usar}}
- Dolor o Reto de Negocio: {{Problema de Negocio}}

Estructura del caso:
1. Contexto de la Empresa y Situación Actual
2. El Reto: Ineficiencias detectadas y objetivos de optimización
3. Datos e Información Disponible (Datasets o insumos simulados)
4. Guía Paso a Paso para los Estudiantes: ¿Cómo deben usar la herramienta de IA para solucionar el reto?
5. Entregable Esperado y Métricas de Éxito (KPIs)`,
  },
];
