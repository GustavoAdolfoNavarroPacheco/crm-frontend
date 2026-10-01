// Catálogos FIJOS del matching candidato ↔ vacante. Todo lo que el motor compara (áreas técnicas,
// tecnologías, disponibilidad, experiencia) se elige de estas listas — nunca se escribe a mano —
// para que dos personas describan lo mismo con el mismo valor y el cálculo sea automático y
// reproducible. Los ids son estables (se guardan en Firestore): se puede cambiar un nombre, pero
// nunca reutilizar un id para otra cosa.

// ─────────────────────────────── Utilidades ───────────────────────────────

/** Minúsculas, sin tildes ni signos: base de la búsqueda y de la lectura de textos libres antiguos. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function idDe(nombre: string): string {
  return normalizarTexto(nombre)
    .replace(/^c\+\+$/, 'cpp')
    .replace(/^c#$/, 'csharp')
    .replace(/^\.net$/, 'dotnet')
    .replace(/\./g, '')
    .replace(/\+/g, 'plus')
    .replace(/#/g, 'sharp')
    .replace(/\s+/g, '-');
}

// ─────────────────────────────── Áreas técnicas ───────────────────────────────

/** «Habilidades técnicas»: el área o perfil en el que la persona trabaja. */
export interface AreaTecnica {
  id: string;
  nombre: string;
}

export const AREAS_TECNICAS: AreaTecnica[] = [
  { id: 'frontend', nombre: 'Desarrollo Frontend' },
  { id: 'backend', nombre: 'Desarrollo Backend' },
  { id: 'fullstack', nombre: 'Desarrollo Full Stack' },
  { id: 'movil', nombre: 'Desarrollo Móvil' },
  { id: 'datos-bi', nombre: 'Análisis de Datos y BI' },
  { id: 'ingenieria-datos', nombre: 'Ingeniería de Datos' },
  { id: 'ia-ml', nombre: 'Ciencia de Datos e IA' },
  { id: 'devops-cloud', nombre: 'DevOps y Cloud' },
  { id: 'qa', nombre: 'QA y Automatización de Pruebas' },
  { id: 'ciberseguridad', nombre: 'Ciberseguridad' },
  { id: 'ux-ui', nombre: 'Diseño UX/UI' },
  { id: 'soporte-infra', nombre: 'Soporte TI e Infraestructura' },
  { id: 'redes', nombre: 'Redes y Telecomunicaciones' },
  { id: 'arquitectura', nombre: 'Arquitectura de Software' },
  { id: 'bases-datos', nombre: 'Administración de Bases de Datos' },
  { id: 'erp-crm', nombre: 'ERP, CRM y Low-code' },
  { id: 'gestion-ti', nombre: 'Gestión de Proyectos TI y Agilidad' },
  { id: 'videojuegos', nombre: 'Videojuegos y Realidad Virtual' },
];

// ─────────────────────────────── Tecnologías ───────────────────────────────

export interface Tecnologia {
  id: string;
  nombre: string;
  categoria: CategoriaTecnologia;
  /** Otras formas de escribirla; solo sirven para leer textos libres antiguos. */
  alias: string[];
}

export const CATEGORIAS_TECNOLOGIA = [
  'Lenguajes de programación',
  'Frontend y web',
  'Backend y frameworks',
  'Móvil y multiplataforma',
  'Bases de datos',
  'Cloud y DevOps',
  'Datos e inteligencia artificial',
  'Calidad y pruebas (QA)',
  'Ciberseguridad',
  'Diseño UX/UI',
  'Infraestructura y redes',
  'ERP, CRM y low-code',
  'Gestión y metodologías',
] as const;
export type CategoriaTecnologia = (typeof CATEGORIAS_TECNOLOGIA)[number];

const tec = (nombre: string, categoria: CategoriaTecnologia, ...alias: string[]): Tecnologia => ({ id: idDe(nombre), nombre, categoria, alias });

export const TECNOLOGIAS: Tecnologia[] = [
  // Lenguajes
  tec('JavaScript', 'Lenguajes de programación', 'js', 'ecmascript'),
  tec('TypeScript', 'Lenguajes de programación', 'ts'),
  tec('Python', 'Lenguajes de programación'),
  tec('Java', 'Lenguajes de programación'),
  tec('C#', 'Lenguajes de programación', 'c sharp', 'csharp'),
  tec('C++', 'Lenguajes de programación', 'cpp'),
  tec('C', 'Lenguajes de programación'),
  tec('PHP', 'Lenguajes de programación'),
  tec('Go', 'Lenguajes de programación', 'golang'),
  tec('Kotlin', 'Lenguajes de programación'),
  tec('Swift', 'Lenguajes de programación'),
  tec('Dart', 'Lenguajes de programación'),
  tec('Ruby', 'Lenguajes de programación'),
  tec('Rust', 'Lenguajes de programación'),
  tec('Scala', 'Lenguajes de programación'),
  tec('R', 'Lenguajes de programación'),
  tec('SQL', 'Lenguajes de programación', 'transact sql', 't sql', 'plsql', 'pl sql'),
  tec('Bash / Shell', 'Lenguajes de programación', 'bash', 'shell', 'powershell'),
  // Frontend y web
  tec('HTML y CSS', 'Frontend y web', 'html', 'css', 'html5', 'css3'),
  tec('React', 'Frontend y web', 'reactjs', 'react js'),
  tec('Angular', 'Frontend y web', 'angularjs'),
  tec('Vue.js', 'Frontend y web', 'vue', 'vuejs'),
  tec('Next.js', 'Frontend y web', 'nextjs'),
  tec('Nuxt', 'Frontend y web', 'nuxtjs'),
  tec('Svelte', 'Frontend y web'),
  tec('Redux', 'Frontend y web'),
  tec('Tailwind CSS', 'Frontend y web', 'tailwind'),
  tec('Bootstrap', 'Frontend y web'),
  tec('Sass', 'Frontend y web', 'scss'),
  tec('Webpack / Vite', 'Frontend y web', 'webpack', 'vite'),
  tec('WordPress', 'Frontend y web'),
  // Backend y frameworks
  tec('Node.js', 'Backend y frameworks', 'node', 'nodejs'),
  tec('Express', 'Backend y frameworks', 'expressjs'),
  tec('NestJS', 'Backend y frameworks', 'nest'),
  tec('Spring Boot', 'Backend y frameworks', 'spring', 'springboot'),
  tec('.NET', 'Backend y frameworks', 'dotnet', 'asp.net', 'net core'),
  tec('Django', 'Backend y frameworks'),
  tec('Flask', 'Backend y frameworks'),
  tec('FastAPI', 'Backend y frameworks'),
  tec('Laravel', 'Backend y frameworks'),
  tec('Ruby on Rails', 'Backend y frameworks', 'rails'),
  tec('GraphQL', 'Backend y frameworks'),
  tec('APIs REST', 'Backend y frameworks', 'rest', 'restful', 'api rest', 'apis'),
  tec('Microservicios', 'Backend y frameworks', 'microservicio', 'microservices'),
  tec('RabbitMQ / Kafka', 'Backend y frameworks', 'rabbitmq', 'kafka'),
  // Móvil
  tec('React Native', 'Móvil y multiplataforma'),
  tec('Flutter', 'Móvil y multiplataforma'),
  tec('Android (nativo)', 'Móvil y multiplataforma', 'android'),
  tec('iOS (nativo)', 'Móvil y multiplataforma', 'ios'),
  tec('Ionic', 'Móvil y multiplataforma'),
  tec('Xamarin / .NET MAUI', 'Móvil y multiplataforma', 'xamarin', 'maui'),
  // Bases de datos
  tec('PostgreSQL', 'Bases de datos', 'postgres'),
  tec('MySQL', 'Bases de datos', 'mariadb'),
  tec('SQL Server', 'Bases de datos', 'sqlserver', 'mssql'),
  tec('Oracle', 'Bases de datos'),
  tec('MongoDB', 'Bases de datos', 'mongo'),
  tec('Redis', 'Bases de datos'),
  tec('Firebase / Firestore', 'Bases de datos', 'firebase', 'firestore'),
  tec('Elasticsearch', 'Bases de datos', 'elastic'),
  tec('DynamoDB', 'Bases de datos'),
  tec('Cassandra', 'Bases de datos'),
  tec('Neo4j', 'Bases de datos'),
  // Cloud y DevOps
  tec('AWS', 'Cloud y DevOps', 'amazon web services'),
  tec('Microsoft Azure', 'Cloud y DevOps', 'azure'),
  tec('Google Cloud (GCP)', 'Cloud y DevOps', 'gcp', 'google cloud'),
  tec('Docker', 'Cloud y DevOps'),
  tec('Kubernetes', 'Cloud y DevOps', 'k8s'),
  tec('Terraform', 'Cloud y DevOps'),
  tec('Ansible', 'Cloud y DevOps'),
  tec('Jenkins', 'Cloud y DevOps'),
  tec('GitHub Actions', 'Cloud y DevOps'),
  tec('GitLab CI', 'Cloud y DevOps', 'gitlab'),
  tec('CI/CD', 'Cloud y DevOps', 'ci cd', 'cicd'),
  tec('Git', 'Cloud y DevOps', 'github', 'bitbucket'),
  tec('Linux', 'Cloud y DevOps'),
  tec('Prometheus / Grafana', 'Cloud y DevOps', 'prometheus', 'grafana'),
  tec('Serverless', 'Cloud y DevOps', 'lambda'),
  // Datos e IA
  tec('Power BI', 'Datos e inteligencia artificial', 'powerbi'),
  tec('Tableau', 'Datos e inteligencia artificial'),
  tec('Looker Studio', 'Datos e inteligencia artificial', 'looker', 'data studio'),
  tec('Excel avanzado', 'Datos e inteligencia artificial', 'excel'),
  tec('Pandas / NumPy', 'Datos e inteligencia artificial', 'pandas', 'numpy'),
  tec('Apache Spark', 'Datos e inteligencia artificial', 'spark', 'pyspark'),
  tec('Airflow', 'Datos e inteligencia artificial'),
  tec('ETL / Data Warehouse', 'Datos e inteligencia artificial', 'etl', 'data warehouse', 'dwh'),
  tec('dbt', 'Datos e inteligencia artificial'),
  tec('Databricks', 'Datos e inteligencia artificial'),
  tec('BigQuery', 'Datos e inteligencia artificial'),
  tec('Snowflake', 'Datos e inteligencia artificial'),
  tec('Machine Learning', 'Datos e inteligencia artificial', 'aprendizaje automatico', 'ml', 'scikit learn', 'sklearn'),
  tec('Deep Learning', 'Datos e inteligencia artificial', 'tensorflow', 'pytorch', 'keras'),
  tec('IA generativa y LLMs', 'Datos e inteligencia artificial', 'llm', 'llms', 'ia generativa', 'chatgpt', 'langchain', 'openai'),
  tec('Estadística', 'Datos e inteligencia artificial', 'estadistica'),
  // QA
  tec('Selenium', 'Calidad y pruebas (QA)'),
  tec('Cypress', 'Calidad y pruebas (QA)'),
  tec('Playwright', 'Calidad y pruebas (QA)'),
  tec('Jest / Vitest', 'Calidad y pruebas (QA)', 'jest', 'vitest'),
  tec('Postman', 'Calidad y pruebas (QA)'),
  tec('JMeter / pruebas de carga', 'Calidad y pruebas (QA)', 'jmeter', 'pruebas de carga'),
  tec('JUnit / TestNG', 'Calidad y pruebas (QA)', 'junit', 'testng'),
  tec('Appium', 'Calidad y pruebas (QA)'),
  tec('Pruebas manuales', 'Calidad y pruebas (QA)', 'testing manual', 'qa manual'),
  tec('BDD / Cucumber', 'Calidad y pruebas (QA)', 'bdd', 'cucumber', 'gherkin'),
  // Ciberseguridad
  tec('Pentesting', 'Ciberseguridad', 'ethical hacking', 'hacking etico', 'pruebas de penetracion'),
  tec('SIEM / SOC', 'Ciberseguridad', 'siem', 'soc', 'splunk'),
  tec('ISO 27001', 'Ciberseguridad', 'iso27001'),
  tec('OWASP', 'Ciberseguridad'),
  tec('Seguridad en la nube', 'Ciberseguridad', 'cloud security'),
  tec('Análisis forense', 'Ciberseguridad', 'forense', 'analisis forense'),
  tec('Firewalls / VPN', 'Ciberseguridad', 'firewall', 'firewalls', 'vpn'),
  // Diseño UX/UI
  tec('Figma', 'Diseño UX/UI'),
  tec('Adobe XD', 'Diseño UX/UI', 'xd'),
  tec('Investigación de usuarios', 'Diseño UX/UI', 'user research', 'ux research'),
  tec('Design Systems', 'Diseño UX/UI', 'sistemas de diseno'),
  tec('Adobe Creative Suite', 'Diseño UX/UI', 'photoshop', 'illustrator', 'adobe'),
  tec('Prototipado', 'Diseño UX/UI', 'wireframes', 'prototipos'),
  // Infraestructura y redes
  tec('Windows Server', 'Infraestructura y redes', 'active directory'),
  tec('Virtualización', 'Infraestructura y redes', 'vmware', 'hyper v', 'virtualbox'),
  tec('Cisco / Redes LAN-WAN', 'Infraestructura y redes', 'cisco', 'ccna', 'redes', 'lan', 'wan'),
  tec('Microsoft 365', 'Infraestructura y redes', 'office 365', 'o365'),
  tec('Mesa de ayuda / ITIL', 'Infraestructura y redes', 'itil', 'mesa de ayuda', 'help desk', 'soporte tecnico'),
  tec('Backup y recuperación', 'Infraestructura y redes', 'backup'),
  // ERP / low-code
  tec('Salesforce', 'ERP, CRM y low-code'),
  tec('SAP', 'ERP, CRM y low-code'),
  tec('Odoo', 'ERP, CRM y low-code'),
  tec('Dynamics 365', 'ERP, CRM y low-code', 'dynamics'),
  tec('Power Platform', 'ERP, CRM y low-code', 'power apps', 'power automate'),
  tec('RPA', 'ERP, CRM y low-code', 'uipath', 'automation anywhere'),
  tec('ServiceNow', 'ERP, CRM y low-code'),
  tec('HubSpot', 'ERP, CRM y low-code'),
  // Gestión
  tec('Scrum', 'Gestión y metodologías'),
  tec('Kanban', 'Gestión y metodologías'),
  tec('Jira', 'Gestión y metodologías'),
  tec('PMP / gestión de proyectos', 'Gestión y metodologías', 'pmp', 'pmi', 'gestion de proyectos'),
  tec('Arquitectura limpia / DDD', 'Gestión y metodologías', 'ddd', 'clean architecture', 'solid'),
  tec('Patrones de diseño', 'Gestión y metodologías', 'design patterns'),
  tec('Inglés técnico', 'Gestión y metodologías', 'ingles', 'english', 'bilingue'),
];

export const TECNOLOGIA_POR_ID: ReadonlyMap<string, Tecnologia> = new Map(TECNOLOGIAS.map((t) => [t.id, t]));
export const AREA_POR_ID: ReadonlyMap<string, AreaTecnica> = new Map(AREAS_TECNICAS.map((a) => [a.id, a]));

/** Área en la que suele caer una tecnología: sirve para completar el área de perfiles antiguos que solo listaban tecnologías. */
export const AREAS_POR_CATEGORIA: Partial<Record<CategoriaTecnologia, string[]>> = {
  'Frontend y web': ['frontend'],
  'Backend y frameworks': ['backend'],
  'Móvil y multiplataforma': ['movil'],
  'Bases de datos': ['bases-datos'],
  'Cloud y DevOps': ['devops-cloud'],
  'Datos e inteligencia artificial': ['datos-bi'],
  'Calidad y pruebas (QA)': ['qa'],
  Ciberseguridad: ['ciberseguridad'],
  'Diseño UX/UI': ['ux-ui'],
  'Infraestructura y redes': ['soporte-infra', 'redes'],
  'ERP, CRM y low-code': ['erp-crm'],
  'Gestión y metodologías': ['gestion-ti'],
};

// ─────────────────────────────── Disponibilidad ───────────────────────────────

export const MODALIDADES_DISPONIBLES = ['Presencial', 'Híbrido', 'Remoto'] as const;
export type ModalidadDisponible = (typeof MODALIDADES_DISPONIBLES)[number];

export const JORNADAS = ['Diurna', 'Nocturna', 'Medio tiempo', 'Turnos rotativos'] as const;
export type Jornada = (typeof JORNADAS)[number];

export const JORNADA_DESCRIPCION: Record<Jornada, string> = {
  Diurna: 'Tiempo completo, horario de día',
  Nocturna: 'Tiempo completo, horario de noche',
  'Medio tiempo': 'Media jornada (mañana o tarde)',
  'Turnos rotativos': 'Turnos que cambian por semana o fin de semana',
};

export const MOVILIDADES = [
  { id: 'solo-ciudad', nombre: 'Solo en mi ciudad', descripcion: 'No puede salir de su ciudad de residencia' },
  { id: 'viaja-ocasional', nombre: 'Puede viajar ocasionalmente', descripcion: 'Viajes puntuales dentro del país' },
  { id: 'viaja-frecuente', nombre: 'Disponibilidad total para viajar', descripcion: 'Viajes frecuentes, nacionales o internacionales' },
  { id: 'reubicacion', nombre: 'Puede reubicarse', descripcion: 'Dispuesto a cambiar de ciudad' },
] as const;
export type MovilidadId = (typeof MOVILIDADES)[number]['id'];
export const MOVILIDAD_POR_ID: ReadonlyMap<string, (typeof MOVILIDADES)[number]> = new Map(MOVILIDADES.map((m) => [m.id, m]));

// ─────────────────────────────── Experiencia ───────────────────────────────

/** Años de experiencia: el último valor significa «ese número o más». */
export const EXPERIENCIA_NIVELES = [
  { anios: 0, nombre: 'Menos de 1 año' },
  { anios: 1, nombre: '1 año' },
  { anios: 2, nombre: '2 años' },
  { anios: 3, nombre: '3 años' },
  { anios: 4, nombre: '4 años' },
  { anios: 5, nombre: '5 años o más' },
] as const;
export const EXPERIENCIA_MAXIMA = 5;

export function nombreExperiencia(anios: number | undefined): string {
  if (anios === undefined) return 'Sin dato';
  return EXPERIENCIA_NIVELES.find((n) => n.anios === Math.min(anios, EXPERIENCIA_MAXIMA))?.nombre ?? 'Sin dato';
}
