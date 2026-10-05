import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FULL_ACCESS_ROLES, RESTRICTED_VIEW_ROLES, TECH_LEAP_USUARIOS_ADMIN_EMAILS } from './permissions';

/**
 * Pruebas ESTÁTICAS de `firestore.rules`: leen el archivo como texto y fijan invariantes de seguridad y de coherencia
 * con el frontend. No sustituyen a las pruebas con el emulador de Firestore (que requieren Java y no corren aquí):
 * detectan, sin infraestructura, los errores más baratos de cometer al editar las reglas.
 */
// Vitest se ejecuta desde la raíz del frontend (donde viven `firestore.rules` y `src/`).
const RAIZ = process.cwd();
const reglas = readFileSync(join(RAIZ, 'firestore.rules'), 'utf-8');

/** Cuerpo de `function nombre() { ... }` (hasta la llave de cierre a la misma indentación). */
function cuerpoDeFuncion(nombre: string): string {
  const m = reglas.match(new RegExp(`function ${nombre}\\([^)]*\\) \\{([\\s\\S]*?)\\n    \\}`));
  if (!m) throw new Error(`No se encontró la función ${nombre}() en firestore.rules`);
  return m[1];
}
/** Textos entre comillas simples dentro de un fragmento. */
const textosEntreComillas = (fragmento: string) => [...fragmento.matchAll(/'([^']+)'/g)].map((m) => m[1]);

function archivosFuente(dir: string, acumulado: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) archivosFuente(ruta, acumulado);
    else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\./.test(nombre)) acumulado.push(ruta);
  }
  return acumulado;
}

describe('firestore.rules — seguridad', () => {
  it('termina con la regla que deniega todo lo no declarado', () => {
    expect(reglas).toMatch(/match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}\s*\}\s*\}\s*$/);
  });

  it('nunca abre escritura a cualquiera: ningún write/create/update/delete con `if true`', () => {
    const abiertas = reglas.split('\n').filter((l) => /allow\s+[^:]*(write|create|update|delete)[^:]*:\s*if true/.test(l));
    expect(abiertas).toEqual([]);
  });

  it('la lectura pública (`allow get: if true`) existe solo en las 3 colecciones de las páginas públicas', () => {
    const colecciones: string[] = [];
    for (const m of reglas.matchAll(/match \/([a-z_]+)\/\{[^}]+\} \{([\s\S]*?)\n {4}\}/g)) {
      if (/allow get: if true/.test(m[2])) colecciones.push(m[1]);
    }
    expect(colecciones.sort()).toEqual(['ia_academy_asistencia', 'ia_academy_formaciones', 'ia_academy_sesiones']);
    // Y ninguna otra línea con `if true` fuera de esas (p. ej. un `allow list`).
    expect(reglas.match(/if true/g)).toHaveLength(3);
  });
});

describe('firestore.rules — cobertura de colecciones', () => {
  it('toda colección que el código usa está cubierta por una regla explícita o por las listas genéricas', () => {
    const usadas = new Set<string>();
    for (const archivo of archivosFuente(join(RAIZ, 'src'))) {
      const texto = readFileSync(archivo, 'utf-8');
      for (const m of texto.matchAll(/\bconst\s+[A-Z_]*COLLECTION[A-Z_]*\s*=\s*['"]([a-z0-9_]+)['"]/g)) usadas.add(m[1]);
      for (const m of texto.matchAll(/\b(?:collection|doc)\(\s*db\s*,\s*['"]([a-z0-9_]+)['"]/g)) usadas.add(m[1]);
    }
    expect(usadas.size).toBeGreaterThan(15); // sanidad: el escáner sí encuentra las colecciones
    const sinRegla = [...usadas].filter((c) => !reglas.includes(`'${c}'`) && !reglas.includes(`match /${c}/`));
    expect(sinRegla).toEqual([]);
  });
});

describe('firestore.rules — coherencia con src/lib/permissions.ts', () => {
  it('los roles de acceso total son los mismos', () => {
    expect(textosEntreComillas(cuerpoDeFuncion('hasFullAccess')).sort()).toEqual([...FULL_ACCESS_ROLES].sort());
  });

  it('los administradores de Tech Leap (por correo) son los mismos', () => {
    expect(textosEntreComillas(cuerpoDeFuncion('isTechLeapUsuariosAdmin')).sort()).toEqual([...TECH_LEAP_USUARIOS_ADMIN_EMAILS].sort());
  });

  it('los roles de solo-vista de las reglas coinciden con los del frontend, salvo la divergencia conocida', () => {
    // DIVERGENCIA CONOCIDA (auditoría 2026-10-05): el frontend trata a `hubux` como rol de solo-vista (ve «Usuarios» y
    // DataContext lista `allowed_users`), pero `hasRestrictedView()` de las reglas no lo incluye, así que a un usuario
    // solo-hubux le deniegan esa lectura. Cuando se decida corregirlo (agregar 'hubux' a la regla, desplegarla), vaciar
    // esta lista: la prueba fallará si la divergencia cambia sin que se actualice aquí.
    const divergenciaConocida = ['hubux'];
    const enReglas = textosEntreComillas(cuerpoDeFuncion('hasRestrictedView')).sort();
    const esperado = RESTRICTED_VIEW_ROLES.filter((r) => !divergenciaConocida.includes(r)).sort();
    expect(enReglas).toEqual(esperado);
    expect(RESTRICTED_VIEW_ROLES).toEqual(expect.arrayContaining(divergenciaConocida));
  });
});
