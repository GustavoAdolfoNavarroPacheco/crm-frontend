// Catálogo de países, para toda empresa fuera de Colombia (que sigue usando el catálogo
// DIVIPOLA propio en `colombiaDivipola.ts`).
//
// Importante: se importa directo del submódulo `country-state-city/lib/country`, nunca del
// paquete raíz (`country-state-city`) — el punto de entrada del paquete (`lib/index.js`)
// importa también `state.js`/`city.js`, que no usamos. Para Departamento/Estado/Provincia y
// Ciudad fuera de Colombia se usa `MAJOR_CITIES`, una lista curada a mano (10 ciudades
// principales por país, cada una con su departamento/estado/provincia) — el departamento ya
// no es un selector independiente: se completa automáticamente al elegir la ciudad.
//
// Nombres en español: `country-state-city` solo trae nombres de país en inglés; se traducen
// con el catálogo oficial de `i18n-iso-countries` (ISO 3166-1 → español).

export interface WorldCountry {
  isoCode: string;
  name: string;
}

export interface MajorCity {
  name: string;
  state: string;
}

export const COLOMBIA_ISO = 'CO';

// 10 ciudades principales por país (capital primero), con su departamento/estado/provincia,
// para los países más relevantes para el negocio. Lista curada a mano — no pretende ser
// exhaustiva; cualquier otra ciudad se puede escribir a mano en el campo de Ciudad (en ese
// caso el departamento queda sin completar).
export const MAJOR_CITIES: Record<string, MajorCity[]> = {
  // Latinoamérica
  MX: [
    { name: 'Ciudad de México', state: 'Ciudad de México' },
    { name: 'Guadalajara', state: 'Jalisco' },
    { name: 'Monterrey', state: 'Nuevo León' },
    { name: 'Puebla', state: 'Puebla' },
    { name: 'Tijuana', state: 'Baja California' },
    { name: 'Cancún', state: 'Quintana Roo' },
    { name: 'León', state: 'Guanajuato' },
    { name: 'Mérida', state: 'Yucatán' },
    { name: 'Ciudad Juárez', state: 'Chihuahua' },
    { name: 'Hermosillo', state: 'Sonora' },
  ],
  PA: [
    { name: 'Ciudad de Panamá', state: 'Panamá' },
    { name: 'Colón', state: 'Colón' },
    { name: 'David', state: 'Chiriquí' },
    { name: 'La Chorrera', state: 'Panamá Oeste' },
    { name: 'Santiago de Veraguas', state: 'Veraguas' },
    { name: 'Chitré', state: 'Herrera' },
    { name: 'Penonomé', state: 'Coclé' },
    { name: 'Las Tablas', state: 'Los Santos' },
    { name: 'Changuinola', state: 'Bocas del Toro' },
    { name: 'La Palma', state: 'Darién' },
  ],
  PE: [
    { name: 'Lima', state: 'Lima' },
    { name: 'Arequipa', state: 'Arequipa' },
    { name: 'Trujillo', state: 'La Libertad' },
    { name: 'Cusco', state: 'Cusco' },
    { name: 'Chiclayo', state: 'Lambayeque' },
    { name: 'Piura', state: 'Piura' },
    { name: 'Huancayo', state: 'Junín' },
    { name: 'Chimbote', state: 'Áncash' },
    { name: 'Ica', state: 'Ica' },
    { name: 'Iquitos', state: 'Loreto' },
  ],
  EC: [
    { name: 'Quito', state: 'Pichincha' },
    { name: 'Guayaquil', state: 'Guayas' },
    { name: 'Cuenca', state: 'Azuay' },
    { name: 'Manta', state: 'Manabí' },
    { name: 'Machala', state: 'El Oro' },
    { name: 'Ambato', state: 'Tungurahua' },
    { name: 'Riobamba', state: 'Chimborazo' },
    { name: 'Babahoyo', state: 'Los Ríos' },
    { name: 'Ibarra', state: 'Imbabura' },
    { name: 'Santa Elena', state: 'Santa Elena' },
  ],
  CL: [
    { name: 'Santiago', state: 'Región Metropolitana' },
    { name: 'Valparaíso', state: 'Valparaíso' },
    { name: 'Concepción', state: 'Biobío' },
    { name: 'Temuco', state: 'Araucanía' },
    { name: 'Puerto Montt', state: 'Los Lagos' },
    { name: 'La Serena', state: 'Coquimbo' },
    { name: 'Talca', state: 'Maule' },
    { name: 'Antofagasta', state: 'Antofagasta' },
    { name: 'Rancagua', state: "O'Higgins" },
    { name: 'Iquique', state: 'Tarapacá' },
  ],
  AR: [
    { name: 'Buenos Aires', state: 'Ciudad Autónoma de Buenos Aires' },
    { name: 'Córdoba', state: 'Córdoba' },
    { name: 'Rosario', state: 'Santa Fe' },
    { name: 'Mendoza', state: 'Mendoza' },
    { name: 'San Miguel de Tucumán', state: 'Tucumán' },
    { name: 'La Plata', state: 'Buenos Aires' },
    { name: 'Mar del Plata', state: 'Buenos Aires' },
    { name: 'Salta', state: 'Salta' },
    { name: 'Resistencia', state: 'Chaco' },
    { name: 'Posadas', state: 'Misiones' },
  ],
  BR: [
    { name: 'São Paulo', state: 'São Paulo' },
    { name: 'Río de Janeiro', state: 'Río de Janeiro' },
    { name: 'Brasília', state: 'Distrito Federal' },
    { name: 'Salvador', state: 'Bahía' },
    { name: 'Belo Horizonte', state: 'Minas Gerais' },
    { name: 'Curitiba', state: 'Paraná' },
    { name: 'Recife', state: 'Pernambuco' },
    { name: 'Fortaleza', state: 'Ceará' },
    { name: 'Manaos', state: 'Amazonas' },
    { name: 'Porto Alegre', state: 'Río Grande del Sur' },
  ],
  UY: [
    { name: 'Montevideo', state: 'Montevideo' },
    { name: 'Punta del Este', state: 'Maldonado' },
    { name: 'Ciudad de la Costa', state: 'Canelones' },
    { name: 'Colonia del Sacramento', state: 'Colonia' },
    { name: 'Salto', state: 'Salto' },
    { name: 'Paysandú', state: 'Paysandú' },
    { name: 'Rocha', state: 'Rocha' },
    { name: 'Rivera', state: 'Rivera' },
    { name: 'Tacuarembó', state: 'Tacuarembó' },
    { name: 'San José de Mayo', state: 'San José' },
  ],
  PY: [
    { name: 'Asunción', state: 'Asunción' },
    { name: 'Ciudad del Este', state: 'Alto Paraná' },
    { name: 'Encarnación', state: 'Itapúa' },
    { name: 'Coronel Oviedo', state: 'Caaguazú' },
    { name: 'San Lorenzo', state: 'Central' },
    { name: 'Luque', state: 'Central' },
    { name: 'Concepción', state: 'Concepción' },
    { name: 'Villarrica', state: 'Guairá' },
    { name: 'Pedro Juan Caballero', state: 'Amambay' },
    { name: 'Caacupé', state: 'Cordillera' },
  ],
  BO: [
    { name: 'La Paz', state: 'La Paz' },
    { name: 'Santa Cruz de la Sierra', state: 'Santa Cruz' },
    { name: 'Cochabamba', state: 'Cochabamba' },
    { name: 'Sucre', state: 'Chuquisaca' },
    { name: 'Oruro', state: 'Oruro' },
    { name: 'Potosí', state: 'Potosí' },
    { name: 'Tarija', state: 'Tarija' },
    { name: 'Trinidad', state: 'Beni' },
    { name: 'Cobija', state: 'Pando' },
    { name: 'El Alto', state: 'La Paz' },
  ],
  VE: [
    { name: 'Caracas', state: 'Distrito Capital' },
    { name: 'Maracaibo', state: 'Zulia' },
    { name: 'Valencia', state: 'Carabobo' },
    { name: 'Barquisimeto', state: 'Lara' },
    { name: 'Maracay', state: 'Aragua' },
    { name: 'Ciudad Guayana', state: 'Bolívar' },
    { name: 'San Cristóbal', state: 'Táchira' },
    { name: 'Barcelona', state: 'Anzoátegui' },
    { name: 'Maturín', state: 'Monagas' },
    { name: 'Puerto La Cruz', state: 'Anzoátegui' },
  ],
  CR: [
    { name: 'San José', state: 'San José' },
    { name: 'Alajuela', state: 'Alajuela' },
    { name: 'Cartago', state: 'Cartago' },
    { name: 'Heredia', state: 'Heredia' },
    { name: 'Liberia', state: 'Guanacaste' },
    { name: 'Puntarenas', state: 'Puntarenas' },
    { name: 'Limón', state: 'Limón' },
    { name: 'Desamparados', state: 'San José' },
    { name: 'San Isidro de Pérez Zeledón', state: 'San José' },
    { name: 'Ciudad Quesada', state: 'Alajuela' },
  ],
  GT: [
    { name: 'Ciudad de Guatemala', state: 'Guatemala' },
    { name: 'Quetzaltenango', state: 'Quetzaltenango' },
    { name: 'Escuintla', state: 'Escuintla' },
    { name: 'Cobán', state: 'Alta Verapaz' },
    { name: 'San Marcos', state: 'San Marcos' },
    { name: 'Huehuetenango', state: 'Huehuetenango' },
    { name: 'Flores', state: 'Petén' },
    { name: 'Puerto Barrios', state: 'Izabal' },
    { name: 'Chimaltenango', state: 'Chimaltenango' },
    { name: 'Antigua Guatemala', state: 'Sacatepéquez' },
  ],
  HN: [
    { name: 'Tegucigalpa', state: 'Francisco Morazán' },
    { name: 'San Pedro Sula', state: 'Cortés' },
    { name: 'La Ceiba', state: 'Atlántida' },
    { name: 'El Progreso', state: 'Yoro' },
    { name: 'Choloma', state: 'Cortés' },
    { name: 'Choluteca', state: 'Choluteca' },
    { name: 'Comayagua', state: 'Comayagua' },
    { name: 'Santa Rosa de Copán', state: 'Copán' },
    { name: 'Juticalpa', state: 'Olancho' },
    { name: 'Danlí', state: 'El Paraíso' },
  ],
  NI: [
    { name: 'Managua', state: 'Managua' },
    { name: 'León', state: 'León' },
    { name: 'Chinandega', state: 'Chinandega' },
    { name: 'Masaya', state: 'Masaya' },
    { name: 'Granada', state: 'Granada' },
    { name: 'Matagalpa', state: 'Matagalpa' },
    { name: 'Estelí', state: 'Estelí' },
    { name: 'Jinotega', state: 'Jinotega' },
    { name: 'Rivas', state: 'Rivas' },
    { name: 'Jinotepe', state: 'Carazo' },
  ],
  SV: [
    { name: 'San Salvador', state: 'San Salvador' },
    { name: 'Santa Ana', state: 'Santa Ana' },
    { name: 'San Miguel', state: 'San Miguel' },
    { name: 'Soyapango', state: 'San Salvador' },
    { name: 'Santa Tecla', state: 'La Libertad' },
    { name: 'Sonsonate', state: 'Sonsonate' },
    { name: 'Usulután', state: 'Usulután' },
    { name: 'Ahuachapán', state: 'Ahuachapán' },
    { name: 'Cojutepeque', state: 'Cuscatlán' },
    { name: 'La Unión', state: 'La Unión' },
  ],
  DO: [
    { name: 'Santo Domingo', state: 'Distrito Nacional' },
    { name: 'Santiago de los Caballeros', state: 'Santiago' },
    { name: 'Puerto Plata', state: 'Puerto Plata' },
    { name: 'Punta Cana', state: 'La Altagracia' },
    { name: 'San Cristóbal', state: 'San Cristóbal' },
    { name: 'La Vega', state: 'La Vega' },
    { name: 'San Francisco de Macorís', state: 'Duarte' },
    { name: 'San Pedro de Macorís', state: 'San Pedro de Macorís' },
    { name: 'Moca', state: 'Espaillat' },
    { name: 'Barahona', state: 'Barahona' },
  ],
  CU: [
    { name: 'La Habana', state: 'La Habana' },
    { name: 'Santiago de Cuba', state: 'Santiago de Cuba' },
    { name: 'Camagüey', state: 'Camagüey' },
    { name: 'Holguín', state: 'Holguín' },
    { name: 'Santa Clara', state: 'Villa Clara' },
    { name: 'Matanzas', state: 'Matanzas' },
    { name: 'Pinar del Río', state: 'Pinar del Río' },
    { name: 'Cienfuegos', state: 'Cienfuegos' },
    { name: 'Bayamo', state: 'Granma' },
    { name: 'Guantánamo', state: 'Guantánamo' },
  ],
  PR: [
    { name: 'San Juan', state: 'Puerto Rico' },
    { name: 'Bayamón', state: 'Puerto Rico' },
    { name: 'Carolina', state: 'Puerto Rico' },
    { name: 'Ponce', state: 'Puerto Rico' },
    { name: 'Caguas', state: 'Puerto Rico' },
    { name: 'Guaynabo', state: 'Puerto Rico' },
    { name: 'Mayagüez', state: 'Puerto Rico' },
    { name: 'Trujillo Alto', state: 'Puerto Rico' },
    { name: 'Arecibo', state: 'Puerto Rico' },
    { name: 'Fajardo', state: 'Puerto Rico' },
  ],
  // Norteamérica
  US: [
    { name: 'Nueva York', state: 'Nueva York' },
    { name: 'Los Ángeles', state: 'California' },
    { name: 'Chicago', state: 'Illinois' },
    { name: 'Houston', state: 'Texas' },
    { name: 'Miami', state: 'Florida' },
    { name: 'San Francisco', state: 'California' },
    { name: 'Washington D.C.', state: 'Distrito de Columbia' },
    { name: 'Boston', state: 'Massachusetts' },
    { name: 'Seattle', state: 'Washington' },
    { name: 'Dallas', state: 'Texas' },
  ],
  CA: [
    { name: 'Toronto', state: 'Ontario' },
    { name: 'Vancouver', state: 'Columbia Británica' },
    { name: 'Montreal', state: 'Quebec' },
    { name: 'Ottawa', state: 'Ontario' },
    { name: 'Calgary', state: 'Alberta' },
    { name: 'Edmonton', state: 'Alberta' },
    { name: 'Winnipeg', state: 'Manitoba' },
    { name: 'Ciudad de Quebec', state: 'Quebec' },
    { name: 'Hamilton', state: 'Ontario' },
    { name: 'Halifax', state: 'Nueva Escocia' },
  ],
  // Europa
  ES: [
    { name: 'Madrid', state: 'Comunidad de Madrid' },
    { name: 'Barcelona', state: 'Cataluña' },
    { name: 'Valencia', state: 'Comunidad Valenciana' },
    { name: 'Sevilla', state: 'Andalucía' },
    { name: 'Bilbao', state: 'País Vasco' },
    { name: 'Zaragoza', state: 'Aragón' },
    { name: 'Málaga', state: 'Andalucía' },
    { name: 'Murcia', state: 'Región de Murcia' },
    { name: 'Las Palmas de Gran Canaria', state: 'Canarias' },
    { name: 'Palma de Mallorca', state: 'Illes Balears' },
  ],
  PT: [
    { name: 'Lisboa', state: 'Lisboa' },
    { name: 'Oporto', state: 'Oporto' },
    { name: 'Braga', state: 'Braga' },
    { name: 'Coimbra', state: 'Coimbra' },
    { name: 'Faro', state: 'Faro' },
    { name: 'Setúbal', state: 'Setúbal' },
    { name: 'Aveiro', state: 'Aveiro' },
    { name: 'Funchal', state: 'Madeira' },
    { name: 'Évora', state: 'Évora' },
    { name: 'Viseu', state: 'Viseu' },
  ],
  FR: [
    { name: 'París', state: 'Isla de Francia' },
    { name: 'Marsella', state: 'Provenza-Alpes-Costa Azul' },
    { name: 'Lyon', state: 'Auvernia-Ródano-Alpes' },
    { name: 'Toulouse', state: 'Occitania' },
    { name: 'Niza', state: 'Provenza-Alpes-Costa Azul' },
    { name: 'Nantes', state: 'Países del Loira' },
    { name: 'Estrasburgo', state: 'Gran Este' },
    { name: 'Burdeos', state: 'Nueva Aquitania' },
    { name: 'Lille', state: 'Altos de Francia' },
    { name: 'Rennes', state: 'Bretaña' },
  ],
  DE: [
    { name: 'Berlín', state: 'Berlín' },
    { name: 'Múnich', state: 'Baviera' },
    { name: 'Fráncfort', state: 'Hesse' },
    { name: 'Hamburgo', state: 'Hamburgo' },
    { name: 'Colonia', state: 'Renania del Norte-Westfalia' },
    { name: 'Stuttgart', state: 'Baden-Wurtemberg' },
    { name: 'Düsseldorf', state: 'Renania del Norte-Westfalia' },
    { name: 'Leipzig', state: 'Sajonia' },
    { name: 'Dortmund', state: 'Renania del Norte-Westfalia' },
    { name: 'Hannover', state: 'Baja Sajonia' },
  ],
  IT: [
    { name: 'Roma', state: 'Lacio' },
    { name: 'Milán', state: 'Lombardía' },
    { name: 'Nápoles', state: 'Campania' },
    { name: 'Turín', state: 'Piamonte' },
    { name: 'Palermo', state: 'Sicilia' },
    { name: 'Génova', state: 'Liguria' },
    { name: 'Bolonia', state: 'Emilia-Romaña' },
    { name: 'Florencia', state: 'Toscana' },
    { name: 'Venecia', state: 'Véneto' },
    { name: 'Bari', state: 'Apulia' },
  ],
  GB: [
    { name: 'Londres', state: 'Inglaterra' },
    { name: 'Mánchester', state: 'Inglaterra' },
    { name: 'Birmingham', state: 'Inglaterra' },
    { name: 'Glasgow', state: 'Escocia' },
    { name: 'Liverpool', state: 'Inglaterra' },
    { name: 'Edimburgo', state: 'Escocia' },
    { name: 'Leeds', state: 'Inglaterra' },
    { name: 'Bristol', state: 'Inglaterra' },
    { name: 'Cardiff', state: 'Gales' },
    { name: 'Belfast', state: 'Irlanda del Norte' },
  ],
  NL: [
    { name: 'Ámsterdam', state: 'Holanda Septentrional' },
    { name: 'Róterdam', state: 'Holanda Meridional' },
    { name: 'La Haya', state: 'Holanda Meridional' },
    { name: 'Utrecht', state: 'Utrecht' },
    { name: 'Eindhoven', state: 'Brabante Septentrional' },
    { name: 'Tilburgo', state: 'Brabante Septentrional' },
    { name: 'Groningen', state: 'Groninga' },
    { name: 'Almere', state: 'Flevolandia' },
    { name: 'Breda', state: 'Brabante Septentrional' },
    { name: 'Nimega', state: 'Güeldres' },
  ],
  CH: [
    { name: 'Zúrich', state: 'Zúrich' },
    { name: 'Ginebra', state: 'Ginebra' },
    { name: 'Basilea', state: 'Basilea-Ciudad' },
    { name: 'Berna', state: 'Berna' },
    { name: 'Lausana', state: 'Vaud' },
    { name: 'Winterthur', state: 'Zúrich' },
    { name: 'Lucerna', state: 'Lucerna' },
    { name: 'San Galo', state: 'San Galo' },
    { name: 'Lugano', state: 'Tesino' },
    { name: 'Biel/Bienne', state: 'Berna' },
  ],
  IE: [
    { name: 'Dublín', state: 'Leinster' },
    { name: 'Cork', state: 'Munster' },
    { name: 'Limerick', state: 'Munster' },
    { name: 'Galway', state: 'Connacht' },
    { name: 'Waterford', state: 'Munster' },
    { name: 'Drogheda', state: 'Leinster' },
    { name: 'Dundalk', state: 'Leinster' },
    { name: 'Swords', state: 'Leinster' },
    { name: 'Bray', state: 'Leinster' },
    { name: 'Navan', state: 'Leinster' },
  ],
  // Asia / Oceanía
  IN: [
    { name: 'Nueva Delhi', state: 'Delhi' },
    { name: 'Bombay', state: 'Maharashtra' },
    { name: 'Bangalore', state: 'Karnataka' },
    { name: 'Calcuta', state: 'Bengala Occidental' },
    { name: 'Chennai', state: 'Tamil Nadu' },
    { name: 'Hyderabad', state: 'Telangana' },
    { name: 'Pune', state: 'Maharashtra' },
    { name: 'Ahmedabad', state: 'Guyarat' },
    { name: 'Jaipur', state: 'Rajastán' },
    { name: 'Lucknow', state: 'Uttar Pradesh' },
  ],
  CN: [
    { name: 'Pekín', state: 'Pekín' },
    { name: 'Shanghái', state: 'Shanghái' },
    { name: 'Cantón', state: 'Guangdong' },
    { name: 'Shenzhen', state: 'Guangdong' },
    { name: 'Chengdú', state: 'Sichuan' },
    { name: 'Chongqing', state: 'Chongqing' },
    { name: 'Tianjin', state: 'Tianjin' },
    { name: 'Wuhan', state: 'Hubei' },
    { name: "Xi'an", state: 'Shaanxi' },
    { name: 'Hangzhou', state: 'Zhejiang' },
  ],
  JP: [
    { name: 'Tokio', state: 'Tokio' },
    { name: 'Osaka', state: 'Osaka' },
    { name: 'Yokohama', state: 'Kanagawa' },
    { name: 'Nagoya', state: 'Aichi' },
    { name: 'Sapporo', state: 'Hokkaidō' },
    { name: 'Fukuoka', state: 'Fukuoka' },
    { name: 'Kobe', state: 'Hyōgo' },
    { name: 'Kioto', state: 'Kioto' },
    { name: 'Kawasaki', state: 'Kanagawa' },
    { name: 'Saitama', state: 'Saitama' },
  ],
  AU: [
    { name: 'Sídney', state: 'Nueva Gales del Sur' },
    { name: 'Melbourne', state: 'Victoria' },
    { name: 'Brisbane', state: 'Queensland' },
    { name: 'Perth', state: 'Australia Occidental' },
    { name: 'Adelaida', state: 'Australia Meridional' },
    { name: 'Gold Coast', state: 'Queensland' },
    { name: 'Canberra', state: 'Territorio de la Capital Australiana' },
    { name: 'Newcastle', state: 'Nueva Gales del Sur' },
    { name: 'Wollongong', state: 'Nueva Gales del Sur' },
    { name: 'Hobart', state: 'Tasmania' },
  ],
  AE: [
    { name: 'Dubái', state: 'Dubái' },
    { name: 'Abu Dabi', state: 'Abu Dabi' },
    { name: 'Sharjah', state: 'Sharjah' },
    { name: 'Al Ain', state: 'Abu Dabi' },
    { name: 'Ajman', state: 'Ajman' },
    { name: 'Ras al-Jaima', state: 'Ras al-Jaima' },
    { name: 'Fujaira', state: 'Fujaira' },
    { name: 'Umm al-Quwain', state: 'Umm al-Quwain' },
    { name: 'Khor Fakkan', state: 'Sharjah' },
    { name: 'Dibba Al-Fujairah', state: 'Fujaira' },
  ],
  IL: [
    { name: 'Tel Aviv', state: 'Distrito de Tel Aviv' },
    { name: 'Jerusalén', state: 'Distrito de Jerusalén' },
    { name: 'Haifa', state: 'Distrito de Haifa' },
    { name: 'Rishon LeZion', state: 'Distrito Central' },
    { name: 'Petaj Tikva', state: 'Distrito Central' },
    { name: 'Ashdod', state: 'Distrito Sur' },
    { name: 'Netanya', state: 'Distrito Central' },
    { name: 'Beerseba', state: 'Distrito Sur' },
    { name: 'Holon', state: 'Distrito de Tel Aviv' },
    { name: 'Bnei Brak', state: 'Distrito de Tel Aviv' },
  ],
  SG: [
    { name: 'Singapur (Centro)', state: 'Singapur' },
    { name: 'Jurong', state: 'Singapur' },
    { name: 'Tampines', state: 'Singapur' },
    { name: 'Woodlands', state: 'Singapur' },
    { name: 'Sengkang', state: 'Singapur' },
    { name: 'Punggol', state: 'Singapur' },
    { name: 'Bishan', state: 'Singapur' },
    { name: 'Bedok', state: 'Singapur' },
    { name: 'Yishun', state: 'Singapur' },
    { name: 'Ang Mo Kio', state: 'Singapur' },
  ],
};

export function getMajorCities(countryIsoCode: string): MajorCity[] {
  return MAJOR_CITIES[countryIsoCode] || [];
}

export interface WorldCountriesApi {
  getAllCountries: () => WorldCountry[];
  getCountryByCode: (isoCode: string) => WorldCountry | undefined;
}

/** Forma del JSON de nombres de países de i18n-iso-countries (según el empaquetado puede venir bajo `default`). */
type NombresPaises = { countries?: Record<string, string | string[]> };

let cachedCountries: Promise<WorldCountriesApi> | null = null;

export function loadWorldCountries(): Promise<WorldCountriesApi> {
  if (!cachedCountries) {
    cachedCountries = Promise.all([
      import('country-state-city/lib/country'),
      import('i18n-iso-countries/langs/es.json'),
    ]).then(([countryModule, esNamesModule]) => {
      const Country = countryModule.default;
      // i18n-iso-countries a veces trae más de un nombre oficial para un mismo país (ej. Irán:
      // ["Irán", "República Islámica de Irán"]) — en esos casos se usa el primero.
      const nombresEs = esNamesModule as unknown as NombresPaises & { default?: NombresPaises };
      const esCountryNamesRaw: Record<string, string | string[]> = nombresEs.default?.countries || nombresEs.countries || {};
      const esCountryNames: Record<string, string> = Object.fromEntries(
        Object.entries(esCountryNamesRaw).map(([code, name]) => [code, Array.isArray(name) ? name[0] : name])
      );

      const translateCountry = (c: { isoCode: string; name: string }): WorldCountry => ({
        isoCode: c.isoCode,
        name: esCountryNames[c.isoCode] || c.name,
      });

      return {
        getAllCountries: () =>
          Country.getAllCountries().map(translateCountry).sort((a, b) => a.name.localeCompare(b.name, 'es')),
        getCountryByCode: (isoCode: string) => {
          const c = Country.getCountryByCode(isoCode);
          return c ? translateCountry(c) : undefined;
        },
      };
    });
  }
  return cachedCountries;
}
