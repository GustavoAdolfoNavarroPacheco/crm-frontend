// Validación de los datos que el asistente quiere escribir. Es la única puerta: un dato que no pasa aquí no llega a Firestore.
// Cada entidad declara sus campos con un tipo; el validador devuelve el valor ya normalizado (el que se guarda) o un error que
// se le devuelve al modelo para que pregunte a la persona, con las opciones válidas cuando el campo es un enum.

const { normalizarTexto, numeroDeMonto, fechaDeTexto } = require('../comun');

const SOLO_DIGITOS = (v) => String(v || '').replace(/\D/g, '');
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Caracteres de control y de marcado que nunca deben entrar a un nombre o a una descripción. */
function limpiarTexto(valor) {
  return String(valor)
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Valida y normaliza el valor de UN campo. `def` es la definición del campo en la entidad. */
function validarValor(def, valor) {
  const etiqueta = def.etiqueta || 'El campo';
  const vacio = valor === undefined || valor === null || (typeof valor === 'string' && valor.trim() === '');
  if (vacio) return { ok: false, error: `${etiqueta} no puede quedar vacío.` };

  switch (def.tipo) {
    case 'referencia':
    case 'texto':
    case 'texto_largo': {
      const texto = limpiarTexto(valor);
      const min = def.min ?? 1;
      const max = def.max ?? (def.tipo === 'texto_largo' ? 1000 : 120);
      if (texto.length < min) return { ok: false, error: `${etiqueta} es muy corto (mínimo ${min} caracteres).` };
      if (texto.length > max) return { ok: false, error: `${etiqueta} es muy largo (máximo ${max} caracteres).` };
      return { ok: true, valor: texto };
    }
    case 'monto': {
      if (/^\s*-/.test(String(valor))) return { ok: false, error: `${etiqueta} no puede ser negativo.` };
      const n = numeroDeMonto(valor);
      if (n === null) return { ok: false, error: `${etiqueta} debe ser un número en pesos, sin texto (p. ej. 4500000).` };
      return { ok: true, valor: n };
    }
    case 'entero': {
      const n = Number(String(valor).trim());
      if (!Number.isInteger(n) || n < (def.min ?? 0) || (def.max !== undefined && n > def.max)) {
        return { ok: false, error: `${etiqueta} debe ser un número entero${def.max !== undefined ? ` entre ${def.min ?? 0} y ${def.max}` : ''}.` };
      }
      return { ok: true, valor: n };
    }
    case 'fecha': {
      const texto = String(valor).trim();
      // Una sola fecha concreta: «1 sept 2026», «2026-09-01», «5/8/2026» (día/mes/año). Un mes o un rango no sirven para guardar.
      const rango = fechaDeTexto(texto);
      if (!rango || rango.inicio !== rango.fin) return { ok: false, error: `${etiqueta} debe ser una fecha concreta (p. ej. 2026-09-01).` };
      return { ok: true, valor: rango.inicio };
    }
    case 'correo': {
      const correo = String(valor).trim().toLowerCase();
      if (!CORREO.test(correo)) return { ok: false, error: `${etiqueta} no parece un correo válido.` };
      return { ok: true, valor: correo };
    }
    case 'telefono': {
      const digitos = SOLO_DIGITOS(valor);
      if (digitos.length < 7 || digitos.length > 15) return { ok: false, error: `${etiqueta} debe tener entre 7 y 15 dígitos.` };
      return { ok: true, valor: digitos };
    }
    case 'nit': {
      const limpio = String(valor).trim().replace(/[^\d-]/g, '');
      if (SOLO_DIGITOS(limpio).length < 6) return { ok: false, error: `${etiqueta} debe tener al menos 6 dígitos.` };
      return { ok: true, valor: limpio };
    }
    case 'booleano': {
      const v = normalizarTexto(valor);
      if (['si', 'sí', 'true', 'yes', '1'].includes(v)) return { ok: true, valor: true };
      if (['no', 'false', '0'].includes(v)) return { ok: true, valor: false };
      return { ok: false, error: `${etiqueta} debe ser sí o no.` };
    }
    case 'enum': {
      // Se compara sin mayúsculas ni tildes, pero se guarda el valor EXACTO del CRM. Si no coincide con ninguno, se dan las opciones.
      const buscado = normalizarTexto(valor);
      const exacto = (def.valores || []).find((v) => normalizarTexto(v) === buscado);
      if (!exacto) return { ok: false, error: `${etiqueta} debe ser uno de: ${def.valores.join(', ')}.` };
      return { ok: true, valor: exacto };
    }
    default:
      return { ok: false, error: `Tipo de campo no soportado: ${def.tipo}.` };
  }
}

/**
 * Valida un registro completo (o parcial, para editar un solo campo). Devuelve `{ valores, errores }`: `valores` solo trae lo que
 * pasó la validación; `errores` lista TODO lo que hay que corregir, para que el modelo pregunte una sola vez.
 * Un campo que no existe en la entidad se rechaza: nunca se escribe un dato «por si acaso» fuera del esquema.
 */
function validarRegistro(campos, datos, { parcial = false } = {}) {
  const valores = {};
  const errores = [];
  const entrada = datos && typeof datos === 'object' && !Array.isArray(datos) ? datos : {};
  Object.keys(entrada).forEach((clave) => {
    if (!Object.prototype.hasOwnProperty.call(campos, clave)) {
      errores.push(`«${clave}» no es un campo válido. Campos: ${Object.keys(campos).join(', ')}.`);
    }
  });
  Object.entries(campos).forEach(([clave, def]) => {
    const presente = Object.prototype.hasOwnProperty.call(entrada, clave);
    if (!presente) {
      if (def.obligatorio && !parcial) errores.push(`Falta ${def.etiqueta || clave}.`);
      return;
    }
    const r = validarValor(def, entrada[clave]);
    if (r.ok) valores[clave] = r.valor;
    else errores.push(r.error);
  });
  return { valores, errores };
}

module.exports = { validarValor, validarRegistro, limpiarTexto };
