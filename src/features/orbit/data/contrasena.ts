// Reglas de la contraseña y del usuario de WhatsApp Login. Son un espejo de functions/asistenteAreas/sesionPrivada.js: el servidor las vuelve a
// exigir, así que esto solo sirve para mostrar la fuerza mientras la persona escribe. Una contraseña se acepta únicamente en seguridad máxima
// (los cuatro requisitos, barra verde).

export type IdRequisito = 'longitud' | 'mayuscula' | 'numero' | 'simbolo';

export const REQUISITOS_CONTRASENA: { id: IdRequisito; texto: string }[] = [
  { id: 'longitud', texto: '8 o más caracteres' },
  { id: 'mayuscula', texto: 'Una mayúscula' },
  { id: 'numero', texto: 'Un número' },
  { id: 'simbolo', texto: 'Un símbolo' },
];

export const MAX_CONTRASENA = 128;

export function requisitosContrasena(contrasena: string): Record<IdRequisito, boolean> {
  return {
    longitud: contrasena.length >= 8,
    mayuscula: /\p{Lu}/u.test(contrasena),
    numero: /\p{N}/u.test(contrasena),
    simbolo: /[^\p{L}\p{N}\s]/u.test(contrasena),
  };
}

export type NivelContrasena = 'vacia' | 'debil' | 'aceptable' | 'fuerte';

export interface FuerzaContrasena {
  nivel: NivelContrasena;
  /** Cuántas de las tres barras se llenan. */
  barras: 0 | 1 | 2 | 3;
  etiqueta: string;
  cumplidos: number;
}

/** Vacía: sin barras. Hasta 1 requisito: Débil. 2 o 3: Aceptable. Los 4: Fuerte (el máximo, el único que se acepta). */
export function fuerzaContrasena(contrasena: string): FuerzaContrasena {
  if (contrasena.length === 0) return { nivel: 'vacia', barras: 0, etiqueta: 'Escribe una contraseña', cumplidos: 0 };
  const cumplidos = Object.values(requisitosContrasena(contrasena)).filter(Boolean).length;
  if (cumplidos >= 4) return { nivel: 'fuerte', barras: 3, etiqueta: 'Fuerte', cumplidos };
  if (cumplidos >= 2) return { nivel: 'aceptable', barras: 2, etiqueta: 'Aceptable', cumplidos };
  return { nivel: 'debil', barras: 1, etiqueta: 'Débil', cumplidos };
}

export const esContrasenaFuerte = (contrasena: string): boolean => contrasena.length <= MAX_CONTRASENA && fuerzaContrasena(contrasena).nivel === 'fuerte';

/** Usuario por defecto: el nombre que sale del correo. gabriela.pedraza@campuslands.com → GabrielaPedraza. */
export function usuarioPorDefecto(correo: string | undefined | null): string {
  const local = String(correo ?? '').split('@')[0];
  const nombre = local
    .split(/[._\-+]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join('');
  return nombre || 'Usuario';
}

/** Motivo por el que el usuario no sirve, o null si sirve. */
export function errorDeUsuario(usuario: string): string | null {
  const limpio = usuario.trim();
  if (limpio.length < 3 || limpio.length > 40) return 'El usuario debe tener entre 3 y 40 caracteres.';
  if (!/^[\p{L}\p{N}._-]+$/u.test(limpio)) return 'Solo letras, números, punto, guion y guion bajo.';
  return null;
}
