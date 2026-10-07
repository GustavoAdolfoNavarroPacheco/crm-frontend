import { describe, expect, it } from 'vitest';
import { causaErrorRegistro, mensajeErrorRegistro } from './registroErrores';

const conCodigo = (code: string) => Object.assign(new Error('x'), { code });

describe('causaErrorRegistro', () => {
  it('permission-denied (las reglas niegan sobrescribir un documento existente) es un duplicado', () => {
    expect(causaErrorRegistro(conCodigo('permission-denied'), true)).toBe('duplicado');
    expect(causaErrorRegistro(conCodigo('firestore/permission-denied'), true)).toBe('duplicado');
    expect(causaErrorRegistro(conCodigo('already-exists'), true)).toBe('duplicado');
  });

  it('sin conexión, o errores de red, NO se presentan como duplicado', () => {
    expect(causaErrorRegistro(conCodigo('permission-denied'), false)).toBe('sin-conexion');
    expect(causaErrorRegistro(conCodigo('unavailable'), true)).toBe('sin-conexion');
    expect(causaErrorRegistro(conCodigo('deadline-exceeded'), true)).toBe('sin-conexion');
    expect(causaErrorRegistro(conCodigo('auth/network-request-failed'), true)).toBe('sin-conexion');
  });

  it('los errores propios con texto para la persona se reconocen como datos inválidos', () => {
    expect(causaErrorRegistro(new Error('La cédula es obligatoria.'), true)).toBe('invalido');
    expect(causaErrorRegistro(new Error('Formación no disponible.'), true)).toBe('invalido');
  });

  it('cualquier otra cosa es desconocida (no se inventa una causa)', () => {
    expect(causaErrorRegistro(conCodigo('resource-exhausted'), true)).toBe('desconocida');
    expect(causaErrorRegistro(new Error('boom'), true)).toBe('desconocida');
    expect(causaErrorRegistro('texto', true)).toBe('desconocida');
    expect(causaErrorRegistro(null, true)).toBe('desconocida');
  });
});

describe('mensajeErrorRegistro', () => {
  it('cada causa tiene un mensaje distinto y accionable', () => {
    expect(mensajeErrorRegistro(conCodigo('permission-denied'), true)).toBe('Ya existe un estudiante registrado con este documento.');
    expect(mensajeErrorRegistro(conCodigo('unavailable'), true)).toMatch(/conexión/);
    expect(mensajeErrorRegistro(new Error('La cédula es obligatoria.'), true)).toBe('La cédula es obligatoria.');
    expect(mensajeErrorRegistro(new Error('boom'), true)).toMatch(/Inténtalo de nuevo/);
  });

  it('el mensaje de «desconocida» nunca afirma que el documento esté duplicado', () => {
    expect(mensajeErrorRegistro(conCodigo('resource-exhausted'), true)).not.toMatch(/ya existe|duplicad/i);
  });
});
