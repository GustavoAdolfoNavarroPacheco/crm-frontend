import { describe, expect, it } from 'vitest';
import type { UserPermission } from '@/contexts/DataContext';
import { MAX_LIDERES_POR_AREA } from '@/lib/permissions';
import { correoPropuesto, formatearFecha, formatearIngreso, iniciales, nombreDeQuienAsigno, nombreDeUsuario, parteLocalDeCorreo } from './formatoUsuarios';
import { ordenarUsuarios } from './ordenUsuarios';
import { csvSeguro, usuariosACsv } from './exportarUsuarios';
import { esDelArea, esLiderDeArea, lideresDeArea, lugaresLibresDeLider, personasDelArea } from './lideres';

const persona = (id: string, extra: Partial<UserPermission> = {}): UserPermission => ({ id, email: id, roles: ['ia-academy'], isCotizador: false, ...extra });

describe('formato de personas', () => {
  it('el nombre guardado manda; sin él se arma con el correo', () => {
    expect(nombreDeUsuario(persona('ana.gomez@campuslands.com', { nombre: ' Ana Gómez ' }))).toBe('Ana Gómez');
    expect(nombreDeUsuario(persona('juan.perez_ruiz@campuslands.com'))).toBe('Juan Perez Ruiz');
    expect(nombreDeUsuario(persona('x@campuslands.com', { nombre: '   ' }))).toBe('X');
  });

  it('las iniciales son dos letras, con tolerancia a nombres vacíos o de una palabra', () => {
    expect(iniciales('Ana María Gómez')).toBe('AG');
    expect(iniciales('Ana')).toBe('AN');
    expect(iniciales('   ')).toBe('?');
  });

  it('el correo propuesto sale del nombre, sin acentos ni símbolos', () => {
    expect(parteLocalDeCorreo('  José  Ángel Núñez ')).toBe('jose.angel.nunez');
    expect(correoPropuesto('Ana Gómez')).toBe('ana.gomez@campuslands.com');
    expect(correoPropuesto('***')).toBe('');
    expect(correoPropuesto('')).toBe('');
  });

  it('las fechas son cortas y sin puntos; sin fecha, un guion o «Aún no ingresa»', () => {
    const fecha = new Date(2026, 9, 19, 9, 7);
    expect(formatearFecha(fecha)).toBe('19 oct 2026');
    expect(formatearIngreso(fecha)).toBe('19 oct 2026, 9:07 a. m.');
    expect(formatearIngreso(new Date(2026, 0, 5, 0, 5))).toBe('5 ene 2026, 12:05 a. m.');
    expect(formatearIngreso(new Date(2026, 0, 5, 12, 30))).toBe('5 ene 2026, 12:30 p. m.');
    expect(formatearIngreso(new Date(2026, 0, 5, 23, 59))).toBe('5 ene 2026, 11:59 p. m.');
    expect(formatearFecha(undefined)).toBe('—');
    expect(formatearFecha(new Date('no es una fecha'))).toBe('—');
    expect(formatearIngreso(undefined)).toBe('Aún no ingresa');
  });

  it('quién asignó: su nombre si está en la lista, el correo legible si no, y «—» en las cuentas viejas', () => {
    const todos = [persona('ceo@campuslands.com', { nombre: 'Carlos Ruiz', roles: ['ceo'] })];
    expect(nombreDeQuienAsigno({ asignadoPor: 'CEO@campuslands.com' }, todos)).toBe('Carlos Ruiz');
    expect(nombreDeQuienAsigno({ asignadoPor: 'otra.persona@campuslands.com' }, todos)).toBe('Otra Persona');
    expect(nombreDeQuienAsigno({}, todos)).toBe('—');
  });
});

describe('orden de la lista', () => {
  const a = persona('a@x.com', { nombre: 'Ana', createdAt: new Date(2026, 0, 1), ultimoIngreso: new Date(2026, 5, 1) });
  const b = persona('b@x.com', { nombre: 'Beto', createdAt: new Date(2026, 2, 1) });
  const c = persona('c@x.com', { nombre: 'Carla', createdAt: new Date(2026, 1, 1), ultimoIngreso: new Date(2026, 8, 1) });
  const ids = (lista: UserPermission[]) => lista.map((u) => u.id);

  it('por asignación, por último ingreso y por nombre', () => {
    expect(ids(ordenarUsuarios([a, b, c], 'asignacion-desc'))).toEqual(['b@x.com', 'c@x.com', 'a@x.com']);
    expect(ids(ordenarUsuarios([a, b, c], 'asignacion-asc'))).toEqual(['a@x.com', 'c@x.com', 'b@x.com']);
    expect(ids(ordenarUsuarios([a, b, c], 'ingreso-desc'))).toEqual(['c@x.com', 'a@x.com', 'b@x.com']);
    expect(ids(ordenarUsuarios([c, a, b], 'nombre-asc'))).toEqual(['a@x.com', 'b@x.com', 'c@x.com']);
    expect(ids(ordenarUsuarios([a, b, c], 'nombre-desc'))).toEqual(['c@x.com', 'b@x.com', 'a@x.com']);
  });

  it('no modifica la lista original', () => {
    const original = [c, a, b];
    ordenarUsuarios(original, 'nombre-asc');
    expect(ids(original)).toEqual(['c@x.com', 'a@x.com', 'b@x.com']);
  });
});

describe('exportar a CSV', () => {
  it('neutraliza las fórmulas y escapa las comillas', () => {
    expect(csvSeguro('=SUMA(A1)')).toBe("'=SUMA(A1)");
    expect(csvSeguro('Ana')).toBe('Ana');
    const u = persona('a@x.com', { nombre: '=cmd|"x"', createdAt: new Date(2026, 0, 1) });
    const csv = usuariosACsv([u], [u]);
    expect(csv.slice(1).startsWith('"Nombre"')).toBe(true);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain(`"'=cmd|""x"""`);
    expect(csv).toContain('"Aún no ingresa"');
  });
});

describe('líderes de área', () => {
  const lider = (id: string, extra: Partial<UserPermission> = {}) => persona(id, { adminUsuariosIaAcademy: true, ...extra });

  it('es del área quien tiene el rol del área', () => {
    expect(esDelArea(persona('a'), 'ia-academy')).toBe(true);
    expect(esDelArea(persona('a'), 'hubux')).toBe(false);
  });

  it('lidera con la marca Y el rol del área; una marca suelta no cuenta', () => {
    expect(esLiderDeArea(lider('a'), 'ia-academy')).toBe(true);
    expect(esLiderDeArea(persona('a'), 'ia-academy')).toBe(false);
    expect(esLiderDeArea(persona('a', { roles: ['hubux'], adminUsuariosIaAcademy: true }), 'ia-academy')).toBe(false);
    expect(esLiderDeArea(lider('a'), 'hubux')).toBe(false);
  });

  it('cuenta los lugares libres, sin bajar de cero', () => {
    expect(lugaresLibresDeLider([], 'ia-academy')).toBe(MAX_LIDERES_POR_AREA);
    expect(lugaresLibresDeLider([lider('a'), lider('b')], 'ia-academy')).toBe(MAX_LIDERES_POR_AREA - 2);
    const demasiados = Array.from({ length: MAX_LIDERES_POR_AREA + 2 }, (_, i) => lider(`l${i}`));
    expect(lugaresLibresDeLider(demasiados, 'ia-academy')).toBe(0);
    expect(lideresDeArea([...demasiados, persona('x')], 'ia-academy')).toHaveLength(MAX_LIDERES_POR_AREA + 2);
  });

  it('las personas del área van con los líderes primero y después por nombre', () => {
    const lista = [persona('z@x.com', { nombre: 'Zoe' }), persona('h@x.com', { roles: ['hubux'], nombre: 'Hugo' }), lider('m@x.com', { nombre: 'Mía' }), persona('a@x.com', { nombre: 'Ana' })];
    expect(personasDelArea(lista, 'ia-academy').map((u) => u.id)).toEqual(['m@x.com', 'a@x.com', 'z@x.com']);
  });
});
