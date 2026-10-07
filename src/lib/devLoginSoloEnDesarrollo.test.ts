import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * El acceso de QA por token (features/auth/pages/DevLoginPage.tsx) es solo para desarrollo y se borra al pasar a
 * producción. Mientras exista, esta prueba garantiza que SOLO se monta tras el guard `import.meta.env.DEV`: Vite elimina esa
 * rama en el build, así que la página y su ruta no llegan a producción. (El CI comprueba además el build real.)
 */
const app = readFileSync(join(process.cwd(), 'src', 'App.tsx'), 'utf-8');

describe('DevLoginPage', () => {
  it('se importa solo si import.meta.env.DEV, y de forma diferida', () => {
    const importaciones = app.split('\n').filter((l) => l.includes('DevLoginPage') && l.includes('import('));
    expect(importaciones).toHaveLength(1);
    expect(importaciones[0]).toMatch(/import\.meta\.env\.DEV\s*\?/);
    expect(importaciones[0]).toMatch(/:\s*null/);
  });

  it('no hay ningún import estático de la página', () => {
    expect(app).not.toMatch(/^import\s+.*DevLoginPage/m);
  });

  it('su ruta solo existe si la página existe (`DevLoginPage && <Route …>`)', () => {
    const rutas = app.split('\n').filter((l) => l.includes('/dev-login'));
    expect(rutas).toHaveLength(1);
    expect(rutas[0]).toMatch(/\{DevLoginPage\s*&&\s*<Route/);
  });
});
