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

/** Bloque `match /allowed_users_privado/{email} { ... }` de firestore.rules (datos personales de cada persona). */
const bloquePrivado = () => reglas.match(/match \/allowed_users_privado\/\{email\} \{([\s\S]*?)\n {4}\}/)?.[1] ?? '';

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
    // El autoservicio solo toca `nombre`/`fotoUrl` y el último ingreso; ninguna lista de autoservicio incluye marcas de líder.
    for (const funcion of ['esCambioSoloPerfilPropio', 'esCambioSoloUltimoIngreso']) {
      expect(cuerpoDeFuncion(funcion)).not.toMatch(/adminUsuarios/);
    }
    expect(cuerpoDeFuncion('esCambioSoloPerfilPropio')).toMatch(/hasOnly\(\['nombre', 'fotoUrl'\]\)/);
    expect(cuerpoDeFuncion('cambiaCamposPrivados')).toContain("affectedKeys().hasAny(['celular', 'funcionTechLeap', 'funcionRedCampus'])");
  });

  const bloqueUsuarios = () => reglas.match(/match \/allowed_users\/\{email\} \{([\s\S]*?)\n {4}\}/)?.[1] ?? '';
  const MARCAS = ['adminUsuariosIaAcademy', 'adminUsuariosTechLeap', 'adminUsuariosFullService', 'adminUsuariosHubux', 'adminUsuariosRedCampus'];

  it('las reglas de escritura de allowed_users son exactamente las esperadas (gestión, líder de área y autoservicio)', () => {
    const escrituras = bloqueUsuarios().split('\n').filter((l) => /allow (create|update|write)/.test(l));
    // create (gestión) + create (líder de área) + update (gestión) + update (solo marcas de líder) + update (perfil propio, campos
    // cerrados) + update (último ingreso propio, campo cerrado). La función Tech Leap y el celular van en allowed_users_privado.
    expect(escrituras).toHaveLength(6);
    expect(escrituras.filter((l) => l.includes('canManageUsers()'))).toHaveLength(2);
    expect(escrituras.filter((l) => l.includes('esCambioDeMarcasDeLider()'))).toHaveLength(1);
    expect(escrituras.filter((l) => l.includes('esAltaDeLiderDeArea(email)'))).toHaveLength(1);
  });

  it('las marcas de líder no entran por el alta ni por la edición general: solo por el cambio de «solo marcas» de quien gestiona usuarios', () => {
    expect(cuerpoDeFuncion('tocaMarcasDeLider')).toContain('affectedKeys().hasAny(');
    expect(cuerpoDeFuncion('traeMarcasDeLider')).toContain('keys().hasAny(');
    for (const funcion of ['tocaMarcasDeLider', 'traeMarcasDeLider']) {
      expect(textosEntreComillas(cuerpoDeFuncion(funcion)).sort()).toEqual([...MARCAS].sort());
    }
    const bloque = bloqueUsuarios();
    // El alta de quien gestiona no trae marcas; su edición no las toca.
    expect(bloque).toMatch(/allow create: if canManageUsers\(\)[\s\S]*?&& !traeMarcasDeLider\(\)/);
    expect(bloque).toMatch(/allow update: if canManageUsers\(\)[\s\S]*?&& !tocaMarcasDeLider\(\)/);
  });

  it('nombrar o quitar un líder: lo hace quien gestiona usuarios y el cambio trae SOLO las marcas, cada una verdadera/falsa y con el rol de su área', () => {
    const cuerpo = cuerpoDeFuncion('esCambioDeMarcasDeLider');
    expect(cuerpo).toContain('canManageUsers()');
    expect(cuerpo).toContain('tocaMarcasDeLider()');
    expect(cuerpo).toContain("('ceo' in resource.data.roles)");
    // Lista cerrada: el cambio no puede incluir el rol ni ningún otro dato.
    const soloMarcas = cuerpo.match(/affectedKeys\(\)\.hasOnly\(([^)]*)\)/)?.[1] ?? '';
    expect(textosEntreComillas(soloMarcas).sort()).toEqual([...MARCAS].sort());
    const pares: [string, string][] = [
      ['adminUsuariosIaAcademy', 'ia-academy'], ['adminUsuariosTechLeap', 'tech-leap'], ['adminUsuariosFullService', 'fullservice'],
      ['adminUsuariosHubux', 'hubux'], ['adminUsuariosRedCampus', 'red-campus'],
    ];
    for (const [marca, rol] of pares) expect(cuerpo).toContain(`marcaDeLiderValida('${marca}', '${rol}')`);
    const valida = cuerpoDeFuncion('marcaDeLiderValida');
    expect(valida).toContain('is bool');
    expect(valida).toContain("rol in resource.data.get('roles', [])");
    expect(bloqueUsuarios()).toMatch(/allow update: if esCambioDeMarcasDeLider\(\);/);
  });

  it('un líder solo crea: personas con UN rol —el de su área—, sin marcas ni otros permisos, y con él como quien las asignó', () => {
    const cuerpo = cuerpoDeFuncion('esAltaDeLiderDeArea');
    // Lista cerrada de campos: no cabe `celular`, `funcionTechLeap`, ninguna marca ni `ultimoIngreso`.
    expect(cuerpo).toContain("hasOnly(['email', 'nombre', 'roles', 'isCotizador', 'createdAt', 'asignadoPor'])");
    expect(cuerpo).not.toMatch(/adminUsuarios|celular|funcionTechLeap|ultimoIngreso/);
    expect(cuerpo).toContain('d.roles.size() == 1');
    expect(cuerpo).toContain('requesterRoles().hasAny([d.roles[0]])');
    expect(cuerpo).toContain('lideraAreaConRol(d.roles[0])');
    expect(cuerpo).toContain('d.isCotizador == false');
    expect(cuerpo).toContain('d.asignadoPor == requesterEmail()');
    // Es una regla de `create`: un documento que ya existe no se modifica por esta vía.
    expect(bloqueUsuarios()).toMatch(/allow create: if esAltaDeLiderDeArea\(email\);/);
  });

  it('cada área lleva su rol con su marca (el rol y la marca van juntos; una marca suelta no vale)', () => {
    const cuerpo = cuerpoDeFuncion('lideraAreaConRol');
    const pares: [string, string][] = [
      ['ia-academy', 'adminUsuariosIaAcademy'],
      ['tech-leap', 'adminUsuariosTechLeap'],
      ['fullservice', 'adminUsuariosFullService'],
      ['hubux', 'adminUsuariosHubux'],
    ];
    for (const [rol, marca] of pares) expect(cuerpo).toContain(`rol == '${rol}' && requesterFlag('${marca}')`);
  });

  it('el último ingreso y quién asignó no los inventa quien gestiona usuarios; el primero lo marca cada quien con la hora del servidor', () => {
    expect(cuerpoDeFuncion('tocaRegistrosDeAcceso')).toContain("hasAny(['ultimoIngreso', 'asignadoPor'])");
    expect(bloqueUsuarios()).toMatch(/allow update: if canManageUsers\(\)[\s\S]*?&& !tocaRegistrosDeAcceso\(\)/);
    expect(bloqueUsuarios()).toMatch(/allow create: if canManageUsers\(\)[\s\S]*?&& !\('ultimoIngreso' in request\.resource\.data\)[\s\S]*?&& asignadoPorEsQuienCrea\(\)/);
    const cuerpo = cuerpoDeFuncion('esCambioSoloUltimoIngreso');
    expect(cuerpo).toContain("hasOnly(['ultimoIngreso'])");
    expect(cuerpo).toContain('request.resource.data.ultimoIngreso == request.time');
    expect(bloqueUsuarios()).toMatch(/allow update: if request\.auth != null && requesterEmail\(\) == email && esCambioSoloUltimoIngreso\(\);/);
  });

  it('ver la lista de usuarios: gestión, roles de solo-vista y FullService (para el «Usuarios» de su área)', () => {
    const cuerpo = cuerpoDeFuncion('puedeVerUsuarios');
    expect(cuerpo).toContain('canManageUsers()');
    expect(cuerpo).toContain('hasRestrictedView()');
    expect(cuerpo).toContain("hasAny(['fullservice'])");
    expect(bloqueUsuarios()).toContain('allow list: if puedeVerUsuarios();');
  });
});

describe('firestore.rules — datos sensibles de Tech Leap (G-01)', () => {
  /** Bloque `match /coleccion/{docId} { ... }` completo (hasta su llave de cierre a la misma indentación). */
  const bloqueMatch = (coleccion: string) => {
    const m = reglas.match(new RegExp(`match /${coleccion}/\\{docId\\} \\{([\\s\\S]*?)\\n {4}\\}`));
    if (!m) throw new Error(`No se encontró match /${coleccion}/{docId} en firestore.rules`);
    return m[1];
  };

  it('los helpers de lectura sensible existen con su nombre exacto y exigen acceso a Tech Leap', () => {
    for (const nombre of [
      'puedeVerValoresComercialesRules', 'puedeVerSalarioVacanteRules', 'puedeVerValoresVinculacionRules',
      'puedeVerDatosPersonalesCandidatoRules', 'puedeVerDocumentosFormalizacionRules',
    ]) {
      expect(cuerpoDeFuncion(nombre)).toContain('hasTechLeapAccess()');
    }
  });

  it('valores, salario, datos personales y cédulas no se leen con el permiso genérico de Tech Leap', () => {
    for (const coleccion of [
      'tech_leap_oportunidades_valores', 'tech_leap_vacantes_salario', 'tech_leap_vinculaciones_valores',
      'tech_leap_candidatos_datos', 'tech_leap_candidatos_cedulas', 'tech_leap_facturas', 'tech_leap_recaudos',
      'tech_leap_documentos_formalizacion',
    ]) {
      expect(bloqueMatch(coleccion), coleccion).not.toMatch(/allow read(, create)?: if hasTechLeapAccess\(\);/);
    }
  });

  it('cada colección sensible lee con su helper', () => {
    expect(bloqueMatch('tech_leap_oportunidades_valores')).toContain('allow read: if puedeVerValoresComercialesRules();');
    expect(bloqueMatch('tech_leap_vacantes_salario')).toContain('allow read: if puedeVerSalarioVacanteRules();');
    expect(bloqueMatch('tech_leap_vinculaciones_valores')).toContain('allow read: if puedeVerValoresVinculacionRules();');
    expect(bloqueMatch('tech_leap_candidatos_datos')).toContain('allow read: if puedeVerDatosPersonalesCandidatoRules();');
    expect(bloqueMatch('tech_leap_candidatos_cedulas')).toContain('allow read: if puedeVerDatosPersonalesCandidatoRules();');
    expect(bloqueMatch('tech_leap_facturas')).toContain('allow read: if puedeVerValoresVinculacionRules();');
    expect(bloqueMatch('tech_leap_recaudos')).toContain('allow read: if puedeVerValoresVinculacionRules();');
  });

  it('documentos de formalización: lectura y creación restringidas; el alta nace en Borrador y el tipo no cambia (G-03/G-07 pendientes)', () => {
    const b = bloqueMatch('tech_leap_documentos_formalizacion');
    expect(b).toContain('allow read: if puedeVerDocumentosFormalizacionRules();');
    expect(b).toContain("allow create: if puedeVerDocumentosFormalizacionRules() && request.resource.data.estado == 'Borrador';");
    expect(b).toContain('allow delete: if hasTechLeapAccess()');
    expect(b).toContain('estadoBloqueadoDocumentoTechLeap(resource.data.estado)');
    expect(b).toContain("request.resource.data.estado in ['Borrador', 'En revisión', 'Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado']");
    expect(b).toContain('allow update: if hasTechLeapAccess()');
    expect(b).toContain('request.resource.data.tipo == resource.data.tipo');
  });

  it('el índice de cédulas solo se crea: nunca se actualiza y su alta exige únicamente candidatoId', () => {
    const b = bloqueMatch('tech_leap_candidatos_cedulas');
    expect(b).toContain('allow update: if false;');
    expect(b).toContain("request.resource.data.keys().hasOnly(['candidatoId'])");
  });

  it('la función Tech Leap se cambia solo en allowed_users_privado: nadie se la cambia a sí mismo, solo se asignan funciones del área y «Líderes» solo la asigna un Líder o acceso total', () => {
    const priv = bloquePrivado();
    expect(priv).toMatch(/allow update: if request\.auth != null\s*&& request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\.hasOnly\(\['funcionTechLeap', 'funcionRedCampus'\]\)/);
    expect(priv).toMatch(/funcionTechLeapAsignable\(request\.resource\.data\.get\('funcionTechLeap', null\)\)/);
    expect(priv).toMatch(/puedeAsignarFuncionTechLeap\(request\.resource\.data\.get\('funcionTechLeap', null\)\)/);
    // Cada líder de área solo toca la función de SU área; quien gestiona usuarios, cualquiera (puedeCambiarFuncionesDe).
    expect(priv).toMatch(/puedeCambiarFuncionesDe\(email, request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\)/);
    const cambia = cuerpoDeFuncion('puedeCambiarFuncionesDe');
    expect(cambia).toContain('canManageUsers()');
    expect(cambia).toContain("camposQueCambian.hasOnly(['funcionTechLeap']) && esLiderTechLeapDe(email)");
    expect(cambia).toContain("camposQueCambian.hasOnly(['funcionRedCampus']) && esLiderRedCampusDe(email)");
    expect(cuerpoDeFuncion('esLiderTechLeapDe')).toContain('requesterEmail() != email');
    expect(cuerpoDeFuncion('puedeAsignarFuncionTechLeap')).toContain("funcion != 'Líderes' || requesterFuncionTechLeap() == 'Líderes' || hasFullAccess()");
  });

  it('la función de Red Campus sigue las mismas reglas: solo en allowed_users_privado, nadie se la cambia a sí mismo y «Líder» solo la asigna un Líder o acceso total', () => {
    const priv = bloquePrivado();
    expect(priv).toMatch(/funcionRedCampusAsignable\(request\.resource\.data\.get\('funcionRedCampus', null\)\)/);
    expect(priv).toMatch(/puedeAsignarFuncionRedCampus\(request\.resource\.data\.get\('funcionRedCampus', null\)\)/);
    expect(cuerpoDeFuncion('esLiderRedCampusDe')).toContain('requesterEmail() != email');
    expect(cuerpoDeFuncion('esLiderRedCampusDe')).toContain("requesterFlag('adminUsuariosRedCampus')");
    expect(cuerpoDeFuncion('puedeAsignarFuncionRedCampus')).toContain("funcion != 'Líder' || requesterFuncionRedCampus() == 'Líder' || hasFullAccess()");
  });
});

describe('firestore.rules — número de WhatsApp y preferencias de Orbit', () => {
  const bloque = (coleccion: string) => {
    const m = reglas.match(new RegExp(`match /${coleccion}/\\{docId\\} \\{([\\s\\S]*?)\\n {4}\\}`));
    if (!m) throw new Error(`No se encontró match /${coleccion}/{docId} en firestore.rules`);
    return m[1];
  };

  it('el celular es personal: no vive en allowed_users y nadie lo escribe desde el cliente (solo orbitRegistrarCelular, con Admin SDK)', () => {
    const bloqueUsuarios = reglas.slice(reglas.indexOf('match /allowed_users/{email}'), reglas.indexOf('// --- Datos personales de cada persona'));
    // `create` de quien gestiona usuarios no admite el campo; su `update` cierra el cambio de celular y de función.
    expect(bloqueUsuarios).toMatch(/allow create: if canManageUsers\(\)[\s\S]*?&& !\('celular' in request\.resource\.data\)/);
    expect(bloqueUsuarios).toMatch(/allow update: if canManageUsers\(\)[\s\S]*?&& !selfLosingUserManagement\(email\)\s*&& !cambiaCamposPrivados\(\)/);
    // El documento privado: el alta y la edición solo permiten la función, nunca el celular.
    const reglasPrivado = bloquePrivado().split('\n').filter((l) => /allow (create|update)|hasOnly/.test(l));
    expect(reglasPrivado.join('\n')).not.toMatch(/celular/);
  });

  it('ninguna vía del cliente abre el celular: ni el líder de Tech Leap, ni quien gestiona, ni el autoservicio', () => {
    expect(cuerpoDeFuncion('esCambioSoloPerfilPropio')).not.toMatch(/celular/);
    expect(bloquePrivado()).not.toMatch(/hasOnly\(\[[^\]]*celular/);
    expect(bloquePrivado()).toMatch(/allow read: if request\.auth != null\s*&& \(requesterEmail\(\) == email \|\| canManageUsers\(\) \|\| requesterRoles\(\)\.hasAny\(\['tech-leap', 'red-campus'\]\)\)/);
  });

  it('las preferencias de Orbit solo se leen (las propias) y nunca se escriben desde el cliente', () => {
    const b = bloque('chatbot_preferencias');
    expect(b).toContain('allow read: if request.auth != null && resource.data.usuarioEmail == requesterEmail();');
    expect(b).not.toMatch(/allow (write|create|update|delete)/);
  });
});

describe('firestore.rules — Orbit, el asistente general', () => {
  const bloque = (coleccion: string) => {
    const m = reglas.match(new RegExp(`match /${coleccion}/\\{docId\\} \\{([\\s\\S]*?)\\n {4}\\}`));
    if (!m) throw new Error(`No se encontró match /${coleccion}/{docId} en firestore.rules`);
    return m[1];
  };

  it('la conversación se lee con el acceso a CUALQUIERA de las cuatro áreas, y el correo del mensaje debe ser el de quien lo lee', () => {
    const cuerpo = cuerpoDeFuncion('hasOrbitAccess');
    for (const acceso of ['hasTechLeapAccess()', 'hasFullServiceAccess()', 'hasIaAcademyAccess()', 'hasHubuxAccess()']) expect(cuerpo).toContain(acceso);
    expect(bloque('tech_leap_chatbot_mensajes')).toContain('allow read: if hasOrbitAccess() && resource.data.usuarioEmail == requesterEmail();');
  });

  it('el cliente nunca escribe: solo hay `allow read` en las conversaciones, y las colecciones de los asistentes por área ya no tienen regla', () => {
    expect(bloque('tech_leap_chatbot_mensajes')).not.toMatch(/allow (write|create|update|delete)/);
    expect(reglas).not.toMatch(/match \/chatbot_areas_mensajes/);
    expect(reglas).not.toMatch(/match \/chatbot_areas_bloqueos/);
    // Tampoco las cuela la regla genérica de colecciones: no están en ninguna de sus listas.
    expect(reglas.split('\n').filter((linea) => !linea.trim().startsWith('//') && /chatbot_areas_(mensajes|bloqueos)/.test(linea))).toEqual([]);
  });

  it('las áreas de las reglas son exactamente las del servidor (functions/asistenteAreas): si se agrega una, se agrega en los dos lados', () => {
    const dirAreas = join(RAIZ, 'functions', 'asistenteAreas', 'areas');
    const idsServidor = [
      'tech-leap',
      ...readdirSync(dirAreas)
        .filter((nombre) => nombre.endsWith('.js'))
        .map((nombre) => /const ID = '([^']+)'/.exec(readFileSync(join(dirAreas, nombre), 'utf-8'))?.[1]),
    ].sort();
    const accesosEnReglas = [...cuerpoDeFuncion('hasOrbitAccess').matchAll(/has(\w+)Access\(\)/g)].map((m) => m[1]).sort();
    expect(idsServidor).toEqual(['fullservice', 'hubux', 'ia-academy', 'tech-leap']);
    expect(accesosEnReglas).toEqual(['FullService', 'Hubux', 'IaAcademy', 'TechLeap']);
  });
});

describe('firestore.rules — historial de Tech Leap (G-02)', () => {
  it('tech_leap_historial sale de la lista genérica y tiene su propia regla: solo lectura y alta; nunca editar ni borrar', () => {
    expect(textosEntreComillas(cuerpoDeFuncion('isTechLeapCollection'))).not.toContain('tech_leap_historial');
    const m = reglas.match(/match \/tech_leap_historial\/\{docId\} \{([\s\S]*?)\n {4}\}/)?.[1] ?? '';
    expect(m).toContain('allow update, delete: if false;');
    expect(m).toMatch(/allow read: if hasTechLeapAccess\(\);/);
    expect(m).toContain("request.resource.data.responsable.lower() == requesterEmail()");
    expect(m).not.toMatch(/allow (write|update|delete)(?!, delete: if false)/);
  });
});

describe('firestore.rules — WhatsApp Login y Sesión Privada de Orbit', () => {
  it('las credenciales, las sesiones y su auditoría NO tienen regla: solo el servidor (Admin SDK) las lee y escribe, y lo demás se niega por defecto', () => {
    for (const coleccion of ['whatsapp_login', 'orbit_sesiones_privadas', 'whatsapp_login_auditoria']) {
      expect(reglas, `${coleccion} no debe aparecer en las reglas`).not.toContain(coleccion);
    }
    expect(reglas).toMatch(/match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  });
});
