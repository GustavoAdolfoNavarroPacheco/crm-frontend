import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';

/**
 * `xlsx` en el registro de npm quedó congelado en 0.18.5, con dos fallas de severidad alta: contaminación de prototipo
 * (corregida en 0.20.2) y denegación de servicio por expresión regular (0.19.3). Las versiones corregidas solo las publica
 * SheetJS en cdn.sheetjs.com, por eso `package.json` apunta a esa URL. Esta prueba falla si alguien vuelve a la de npm.
 */
const aNumeros = (v: string) => v.split('.').map(Number);
const esMenor = (a: string, b: string) => {
  const [x, y] = [aNumeros(a), aNumeros(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i];
  return false;
};

describe('xlsx', () => {
  it('es una versión sin las fallas conocidas (≥ 0.20.2)', () => {
    expect(esMenor(XLSX.version, '0.20.2')).toBe(false);
  });

  it('escribe y vuelve a leer un libro de Excel con el mismo contenido (como las importaciones de la app)', () => {
    const hoja = XLSX.utils.json_to_sheet([
      { Nombre: 'Ana Pérez', Documento: '1098765432', Correo: 'ana@campuslands.com' },
      { Nombre: 'Luis Gómez', Documento: '1010101010', Correo: 'luis@campuslands.com' },
    ]);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Estudiantes');
    const buffer = XLSX.write(libro, { type: 'array', bookType: 'xlsx' });

    const leido = XLSX.read(buffer, { type: 'array' });
    expect(leido.SheetNames).toEqual(['Estudiantes']);
    const filas = XLSX.utils.sheet_to_json<Record<string, string>>(leido.Sheets['Estudiantes']);
    expect(filas).toEqual([
      { Nombre: 'Ana Pérez', Documento: '1098765432', Correo: 'ana@campuslands.com' },
      { Nombre: 'Luis Gómez', Documento: '1010101010', Correo: 'luis@campuslands.com' },
    ]);
  });

  it('leer un libro no modifica los prototipos de los objetos (contaminación de prototipo)', () => {
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([['__proto__', 'polluted'], ['a', 'b']]), 'H');
    XLSX.read(XLSX.write(libro, { type: 'array', bookType: 'xlsx' }), { type: 'array' });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
