import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FULL_ACCESS_ROLES, RESTRICTED_VIEW_ROLES } from './permissions';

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

describe('firestore.rules — formularios públicos (sin login)', () => {
  /** Bloque `match /<coleccion>/{...} { ... }` completo. */
  const bloque = (coleccion: string) => {
    const m = reglas.match(new RegExp(`match /${coleccion}/\\{[^}]+\\} \\{([\\s\\S]*?)\\n {4}\\}`));
    if (!m) throw new Error(`No se encontró match /${coleccion}/ en firestore.rules`);
    return m[1];
  };
  const clavesDe = (fragmento: string, metodo: 'hasOnly' | 'hasAll') => {
    const m = fragmento.match(new RegExp(`keys\\(\\)\\.${metodo}\\(\\[([\\s\\S]*?)\\]\\)`));
    if (!m) throw new Error(`Falta keys().${metodo}([...])`);
    return textosEntreComillas(m[1]).sort();
  };

  it('la encuesta pública solo acepta los campos que la página envía, con calificaciones en rango', () => {
    const b = bloque('ia_academy_encuestas');
    expect(clavesDe(b, 'hasOnly')).toEqual(
      [
        'formacionId', 'formacionNombre', 'sesionId', 'sesionNombre', 'estudianteNombre', 'estudianteDocumento',
        'estudianteCorreo', 'q1SatisfaccionGeneral', 'q2RelevanciaContenido', 'q3EnfoquePedagogico',
        'q4AplicabilidadPractica', 'q5RecomendacionNps', 'comentarios', 'puntuacionPromedio', 'fechaCreacion', 'createdAt',
      ].sort(),
    );
    expect(b).toMatch(/calificacionEnRango\(request\.resource\.data\.q5RecomendacionNps, 10\)/);
    for (const q of ['q1SatisfaccionGeneral', 'q2RelevanciaContenido', 'q3EnfoquePedagogico', 'q4AplicabilidadPractica']) {
      expect(b).toContain(`calificacionEnRango(request.resource.data.${q}, 5)`);
    }
    expect(b).toMatch(/textoPublicoOpcional\(request\.resource\.data, 'comentarios', 2000\)/);
  });

  it('el registro público de estudiantes solo crea inscritos nuevos, sin campos extra ni pagos', () => {
    const b = bloque('ia_academy_estudiantes');
    const permitidos = clavesDe(b, 'hasOnly');
    expect(permitidos).toEqual(
      [
        'cedula', 'nombre', 'telefono', 'correo', 'empresa', 'subCompania', 'estado', 'plan', 'formacionNombre',
        'inscritoDesde', 'fechaFinalizacion', 'formacionesCount', 'createdAt',
      ].sort(),
    );
    expect(permitidos).not.toContain('valorPago');
    expect(permitidos).not.toContain('estadoPago');
    expect(b).toContain("request.resource.data.estado == 'Inscrito'");
    expect(b).toContain("request.resource.data.plan in ['Odyssey', 'Booster']");
    expect(b).toContain('request.resource.data.cedula == cedula');
    // Solo se abre «create»: nunca update/delete para un visitante anónimo.
    expect(b.split('\n').filter((l) => /allow\s/.test(l)).every((l) => /allow create:/.test(l))).toBe(true);
  });

  it('los campos obligatorios están dentro de los permitidos', () => {
    for (const c of ['ia_academy_encuestas', 'ia_academy_estudiantes']) {
      const b = bloque(c);
      const permitidos = new Set(clavesDe(b, 'hasOnly'));
      for (const k of clavesDe(b, 'hasAll')) expect(permitidos.has(k)).toBe(true);
    }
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

  it('los roles de solo-vista de las reglas son exactamente los del frontend (incluido hubux)', () => {
    expect(textosEntreComillas(cuerpoDeFuncion('hasRestrictedView')).sort()).toEqual([...RESTRICTED_VIEW_ROLES].sort());
  });
});

describe('firestore.rules — marcas de administración del «Usuarios» de cada área', () => {
  it('no queda ningún correo escrito en las reglas: los administradores salen solo de las marcas', () => {
    expect(reglas).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}/);
  });

  it('cada función de administrador lee su marca de allowed_users', () => {
    expect(cuerpoDeFuncion('isTechLeapUsuariosAdmin')).toContain("requesterFlag('adminUsuariosTechLeap')");
    expect(cuerpoDeFuncion('isIaAcademyUsuariosAdmin')).toContain("requesterFlag('adminUsuariosIaAcademy')");
  });

  it("una marca ausente o que no sea exactamente `true` no cuenta (`.get(campo, false) == true`)", () => {
    expect(cuerpoDeFuncion('requesterFlag')).toMatch(/requesterDoc\(\)\.data\.get\(campo, false\) == true/);
  });

  it('ninguna vía de autoservicio puede escribir las marcas: solo se tocan campos de una lista cerrada', () => {
    // Un administrador de Tech Leap solo puede cambiar `funcionTechLeap`/`celular`; el autoservicio, `nombre`/`fotoUrl`.
    // Si alguien agregara una marca a estas listas, un administrador podría nombrar a otros (o a sí mismo).
    for (const funcion of ['esCambioSoloFuncionTechLeap', 'esCambioSoloPerfilPropio']) {
      expect(cuerpoDeFuncion(funcion)).not.toMatch(/adminUsuarios/);
    }
    expect(cuerpoDeFuncion('esCambioSoloFuncionTechLeap')).toMatch(/hasOnly\(\['funcionTechLeap', 'celular'\]\)/);
    expect(cuerpoDeFuncion('esCambioSoloPerfilPropio')).toMatch(/hasOnly\(\['nombre', 'fotoUrl'\]\)/);
  });

  it('las marcas se escriben solo con las reglas de gestión de usuarios (create/update de canManageUsers)', () => {
    const bloque = reglas.match(/match \/allowed_users\/\{email\} \{([\s\S]*?)\n {4}\}/)?.[1] ?? '';
    const escrituras = bloque.split('\n').filter((l) => /allow (create|update|write)/.test(l));
    // create (gestión) + update (gestión) + update (función Tech Leap, campos cerrados) + update (perfil propio, campos cerrados)
    expect(escrituras).toHaveLength(4);
    expect(escrituras.filter((l) => l.includes('canManageUsers()'))).toHaveLength(2);
  });
});
