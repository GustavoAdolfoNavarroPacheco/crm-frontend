import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Invariantes de `storage.rules` leídos como texto (no ejecutan las reglas; eso requiere el emulador de Storage, que necesita Java 21).
 * Lo que impiden: volver a dejar el bucket abierto a cualquier persona, y quitar la denegación por defecto.
 */
const reglas = readFileSync(join(process.cwd(), 'storage.rules'), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = reglas.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');

/** El texto de un bloque `match /ruta/...`, hasta su llave de cierre (sangría de 4 espacios). */
function bloque(ruta: string): string {
  const inicio = sinComentarios.indexOf(`match /${ruta}/`);
  if (inicio < 0) return '';
  const fin = sinComentarios.indexOf('\n    }', inicio);
  return sinComentarios.slice(inicio, fin);
}

describe('storage.rules', () => {
  it('no deja ninguna ruta abierta (`if true`)', () => {
    expect(sinComentarios).not.toMatch(/if\s+true\b/);
  });

  it('termina negando todo lo que no se nombró', () => {
    expect(sinComentarios).toMatch(/match \/\{otros=\*\*\} \{\s*allow read, write: if false;/);
  });

  it('toda regla de lectura o escritura exige una cuenta autorizada (salvo las que niegan)', () => {
    const permisos = [...sinComentarios.matchAll(/allow [a-z, ]+: if ([^;]+);/g)].map((m) => m[1]);
    expect(permisos.length).toBeGreaterThan(10);
    for (const condicion of permisos) {
      if (condicion === 'false') continue;
      expect(condicion, condicion).toMatch(/autorizado\(\)|conRol\(|techLeapCon\(/);
    }
  });

  it('cubre todas las carpetas que la app usa para subir archivos', () => {
    for (const carpeta of ['perfil', 'empresas', 'clientes', 'proyectos', 'ia-academy', 'tech-leap/candidatos', 'tech-leap/documentos-formalizacion', 'tech-leap/recaudos']) {
      expect(bloque(carpeta), carpeta).not.toBe('');
    }
  });

  it('los datos personales de candidatos solo los leen Operativo y Líderes (igual que firestore.rules)', () => {
    const candidatos = bloque('tech-leap/candidatos');
    expect(candidatos).toContain("techLeapCon(['Operativo', 'Líderes'])");
    expect(candidatos).not.toContain('Comercial');
  });
});
