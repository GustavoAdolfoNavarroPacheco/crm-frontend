// Número de WhatsApp de Orbit. La validación de aquí es un ESPEJO de normalizarCelular() en functions/asistenteAreas/perfil.js (la que manda): sirve
// para avisar al instante, antes de llamar al servidor. Si cambia una, debe cambiar la otra (las dos pruebas usan los mismos casos).

/** Cuántos dígitos como mínimo tiene un número guardado para darlo por registrado (los hay anteriores, sin indicativo de país). */
export const MIN_DIGITOS_REGISTRADO = 10;

export const soloDigitos = (valor: string): string => valor.replace(/\D/g, '');

/** ¿Este valor guardado cuenta como un número registrado? */
export const tieneCelularRegistrado = (celular: string | undefined | null): boolean => soloDigitos(celular ?? '').length >= MIN_DIGITOS_REGISTRADO;

export type ResultadoCelular = { digitos: string; error?: undefined } | { digitos?: undefined; error: string };

/**
 * Número que escribe la persona → dígitos con indicativo de país y sin símbolos, o el motivo por el que no sirve.
 * Un celular colombiano de 10 dígitos que empieza por 3 recibe el 57; cualquier otro debe traer su indicativo.
 */
export function normalizarCelular(valor: string): ResultadoCelular {
  let digitos = soloDigitos(valor);
  if (!digitos) return { error: 'Escribe tu número de celular.' };
  if (digitos.length === 10 && digitos.startsWith('3')) digitos = `57${digitos}`;
  if (digitos.startsWith('57') && !(digitos.length === 12 && digitos[2] === '3')) {
    return { error: 'Un celular colombiano tiene 10 dígitos y empieza por 3, por ejemplo 300 123 4567.' };
  }
  if (digitos.length < 11 || digitos.length > 15) {
    return { error: 'Escribe el número con su indicativo de país (de 11 a 15 dígitos), por ejemplo 57 300 123 4567.' };
  }
  return { digitos };
}

/** Para mostrarlo: «+57 300 123 4567» para un celular colombiano, «+» y los dígitos para cualquier otro. */
export function formatearCelular(valor: string | undefined | null): string {
  const digitos = soloDigitos(valor ?? '');
  if (!digitos) return '';
  const colombiano = digitos.length === 12 && digitos.startsWith('57') ? digitos : digitos.length === 10 && digitos.startsWith('3') ? `57${digitos}` : null;
  if (colombiano) return `+57 ${colombiano.slice(2, 5)} ${colombiano.slice(5, 8)} ${colombiano.slice(8)}`;
  return `+${digitos}`;
}
