import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Guardia contra errores tragados: una promesa rechazada con `.catch(() => {})` (o `=> undefined`/`null`) desaparece sin
 * rastro —ni consola ni aviso—, y quien depura (o el usuario, si la acción era suya) nunca se entera. Si un fallo es de
 * verdad ignorable, se registra con `console.warn(...)` y un texto que diga qué falló. (Los `try/catch` alrededor de
 * `localStorage` son otra cosa: llevan un comentario que explica el respaldo.)
 */
const SRC = join(process.cwd(), 'src');

function fuentes(dir: string, acumulado: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) fuentes(ruta, acumulado);
    else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\./.test(nombre)) acumulado.push(ruta);
  }
  return acumulado;
}

describe('promesas sin error silenciado', () => {
  it('ningún `.catch()` tiene un manejador vacío', () => {
    const vacio = /\.catch\(\s*\(\s*\w*\s*\)\s*=>\s*(\{\s*\}|undefined|null|void 0)\s*\)/;
    const hallazgos: string[] = [];
    for (const archivo of fuentes(SRC)) {
      readFileSync(archivo, 'utf-8').split('\n').forEach((linea, i) => {
        if (vacio.test(linea)) hallazgos.push(`${relative(SRC, archivo)}:${i + 1}  ${linea.trim()}`);
      });
    }
    expect(hallazgos).toEqual([]);
  });
});
