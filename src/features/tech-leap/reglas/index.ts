// Punto de entrada de las reglas compartidas de Tech Leap. Este archivo (y todo lo que importa)
// debe seguir siendo TypeScript PURO: sin React, sin Firebase, sin alias "@/". Así se puede
// empaquetar tal cual para las Cloud Functions (npm run reglas:generar →
// functions/reglasTechLeap.generado.js) y la web y el servidor ejecutan exactamente el mismo código.

export * from './fechas';
export * from './permisos';
export * from './requisitos';
export * from './alertas';
export * from './candidatos';
