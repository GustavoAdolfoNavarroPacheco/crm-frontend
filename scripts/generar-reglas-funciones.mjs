// Empaqueta las reglas compartidas de Tech Leap (src/features/tech-leap/reglas) en un archivo
// CommonJS que las Cloud Functions pueden requerir: functions/reglasTechLeap.generado.js.
//
// Uso: npm run reglas:generar   (correrlo después de cambiar cualquier archivo de reglas/)
// La prueba reglasConsistencia.test.ts falla si el archivo generado quedó desactualizado.
import { buildSync } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ENTRADA = resolve(raiz, 'src/features/tech-leap/reglas/index.ts');
export const SALIDA = resolve(raiz, 'functions/reglasTechLeap.generado.js');

export const CABECERA = '// ARCHIVO GENERADO — NO EDITAR A MANO.\n'
  + '// Origen: src/features/tech-leap/reglas/ (fuente única de permisos, requisitos y alertas de Tech Leap).\n'
  + '// Para cambiar una regla: edita el .ts de origen y corre `npm run reglas:generar` en crm/frontend.\n';

export function empaquetar() {
  const resultado = buildSync({
    entryPoints: [ENTRADA],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    write: false,
    legalComments: 'none',
    banner: { js: CABECERA },
  });
  return resultado.outputFiles[0].text;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(SALIDA, empaquetar());
  console.log('Reglas generadas en', SALIDA);
}
