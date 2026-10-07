// Lectura (sin verificar la firma) de un custom token de Firebase, para mostrarle a quien hace QA a qué cuenta pertenece y
// cuánto le queda ANTES de enviarlo. Un custom token es un JWT: tres partes en base64url separadas por puntos, y la del
// medio es un JSON con `uid`, `iat` y `exp` (en segundos). Quien decide si vale es Firebase Auth; esto solo informa.

export type EstadoToken = 'vacio' | 'malformado' | 'vencido' | 'vigente';

export interface InfoToken {
  estado: EstadoToken;
  /** Cuenta a la que pertenece (`uid`). */
  uid?: string;
  /** Claims extra del token (p. ej. el rol que se le dio a la cuenta de QA), si los trae. */
  claims?: Record<string, unknown>;
  emitidoEn?: Date;
  venceEn?: Date;
  /** Segundos que faltan para que venza (negativo si ya venció). */
  segundosRestantes?: number;
}

function decodificarBase64Url(parte: string): string {
  const base64 = parte.replace(/-/g, '+').replace(/_/g, '/');
  const relleno = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binario = atob(relleno);
  return new TextDecoder().decode(Uint8Array.from(binario, (c) => c.charCodeAt(0)));
}

/** Lee el token. Acepta espacios y saltos de línea alrededor (al pegarlo suelen venir). */
export function leerCustomToken(texto: string, ahora: Date = new Date()): InfoToken {
  const token = texto.trim().replace(/\s+/g, '');
  if (!token) return { estado: 'vacio' };

  const partes = token.split('.');
  if (partes.length !== 3 || partes.some((p) => !p)) return { estado: 'malformado' };

  let carga: unknown;
  try {
    carga = JSON.parse(decodificarBase64Url(partes[1]));
  } catch {
    return { estado: 'malformado' };
  }
  if (typeof carga !== 'object' || carga === null) return { estado: 'malformado' };

  const { uid, iat, exp, claims } = carga as { uid?: unknown; iat?: unknown; exp?: unknown; claims?: unknown };
  if (typeof uid !== 'string' || !uid || typeof exp !== 'number') return { estado: 'malformado' };

  const segundosRestantes = Math.floor(exp - ahora.getTime() / 1000);
  return {
    estado: segundosRestantes > 0 ? 'vigente' : 'vencido',
    uid,
    claims: typeof claims === 'object' && claims !== null ? (claims as Record<string, unknown>) : undefined,
    emitidoEn: typeof iat === 'number' ? new Date(iat * 1000) : undefined,
    venceEn: new Date(exp * 1000),
    segundosRestantes,
  };
}

/** «58 min», «1 h 5 min», «menos de 1 min»; si ya venció, «hace 5 min». */
export function describirTiempo(segundos: number): string {
  const abs = Math.abs(segundos);
  const horas = Math.floor(abs / 3600);
  const minutos = Math.floor((abs % 3600) / 60);
  const texto = horas > 0 ? `${horas} h${minutos > 0 ? ` ${minutos} min` : ''}` : minutos > 0 ? `${minutos} min` : 'menos de 1 min';
  return segundos < 0 && texto !== 'menos de 1 min' ? `hace ${texto}` : texto;
}

/** Mensaje accionable para los errores de Firebase al canjear el token. */
export function mensajeErrorToken(err: unknown): string {
  const codigo = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (codigo) {
    case 'auth/invalid-custom-token':
      return 'Firebase no reconoce este token. Revisa que lo hayas copiado completo y que se haya emitido para este mismo proyecto.';
    case 'auth/custom-token-mismatch':
      return 'El token se emitió para otro proyecto de Firebase.';
    case 'auth/network-request-failed':
      return 'Sin conexión con Firebase. Revisa tu internet e inténtalo de nuevo.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Espera un momento antes de volver a probar.';
    default:
      return 'No se pudo iniciar sesión con este token. Pide uno nuevo (duran 1 h).';
  }
}
