import { describe, expect, it } from 'vitest';
import { errorDeUsuario, esContrasenaFuerte, fuerzaContrasena, requisitosContrasena, usuarioPorDefecto } from './contrasena';

describe('fuerza de la contraseña', () => {
  it('vacía: sin barras y con la invitación a escribir', () => {
    expect(fuerzaContrasena('')).toMatchObject({ nivel: 'vacia', barras: 0, etiqueta: 'Escribe una contraseña' });
  });

  it('8 o más caracteres y un número (2 requisitos) es Aceptable, con dos barras', () => {
    expect(fuerzaContrasena('segura2026')).toMatchObject({ nivel: 'aceptable', barras: 2, etiqueta: 'Aceptable', cumplidos: 2 });
  });

  it('con un solo requisito es Débil', () => {
    expect(fuerzaContrasena('abc')).toMatchObject({ nivel: 'debil', barras: 1, etiqueta: 'Débil' });
  });

  it('con los cuatro requisitos es Fuerte, con las tres barras: el máximo', () => {
    expect(fuerzaContrasena('Segura#2026')).toMatchObject({ nivel: 'fuerte', barras: 3, etiqueta: 'Fuerte', cumplidos: 4 });
  });

  it('solo se acepta en seguridad máxima', () => {
    expect(esContrasenaFuerte('Segura2026')).toBe(false);
    expect(esContrasenaFuerte('Segura#2026')).toBe(true);
    expect(esContrasenaFuerte(`A#1${'x'.repeat(130)}`)).toBe(false);
  });

  it('cada requisito se evalúa por separado (con tildes y eñes)', () => {
    expect(requisitosContrasena('Ñandú#1')).toEqual({ longitud: false, mayuscula: true, numero: true, simbolo: true });
  });
});

describe('usuario de WhatsApp Login', () => {
  it('por defecto sale del correo: gabriela.pedraza@campuslands.com → GabrielaPedraza', () => {
    expect(usuarioPorDefecto('gabriela.pedraza@campuslands.com')).toBe('GabrielaPedraza');
    expect(usuarioPorDefecto('ANA@x.com')).toBe('Ana');
    expect(usuarioPorDefecto(undefined)).toBe('Usuario');
  });

  it('valida largo y caracteres', () => {
    expect(errorDeUsuario('ab')).not.toBeNull();
    expect(errorDeUsuario('con espacio')).not.toBeNull();
    expect(errorDeUsuario('GabrielaPedraza')).toBeNull();
  });
});
