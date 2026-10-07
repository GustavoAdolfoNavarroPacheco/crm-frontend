import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Guardia del sistema de diseño: en el código no se escriben colores literales (`#1d4ed8`, `rgb(...)`, `bg-[#464EB8]`);
 * todo color sale de los tokens HSL de `src/index.css` (`hsl(var(--primary))`, `bg-teams`…). Solo hay unos pocos lugares donde
 * un color fijo es lo correcto, y están listados aquí con su motivo. Un archivo nuevo con un color literal falla esta prueba:
 * o se usa un token, o se justifica aquí.
 */
const MOTIVOS: Record<string, string> = {
  'components/shared/ExcelTable.tsx': 'Sombras de las columnas fijas: negro con transparencia, igual que las sombras de Tailwind.',
  'features/hubux/components/GestionarEspaciosHubuxSheet.tsx': 'Sombra del panel lateral (negro con transparencia).',
  'features/hubux/components/GestionarFacturacionHubuxSheet.tsx': 'Sombra del panel lateral (negro con transparencia).',
  'features/hubux/components/HistorialAgendamientosHubux.tsx': 'Sombra del panel lateral (negro con transparencia).',
  'features/auth/pages/LoginPage.tsx': 'Logotipo oficial de Microsoft (colores de marca de un tercero, no deben cambiar) y sombra de texto.',
  'features/auth/components/GhostFibersBackground.tsx': 'Respaldo del fondo WebGL cuando no se puede leer el token: el shader necesita un valor concreto.',
  'features/ia-academy/data/certificadosData.ts': 'Verde institucional impreso en el certificado; no depende del tema de la app.',
  'features/ia-academy/data/microsoftGraphService.ts': 'Cuerpo HTML del correo del evento: los clientes de correo no entienden variables CSS.',
  'lib/qrColores.ts': 'Un QR debe ser oscuro sobre claro para leerse, también en modo oscuro; se dibuja en canvas.',
};

const SRC = join(process.cwd(), 'src');
// `(?<![A-Za-z])` y no `\b`: dentro de una clase de Tailwind (`shadow-[0_2px_4px_rgba(0,0,0,.1)]`) el `_` cuenta como letra.
const COLOR = /#[0-9a-fA-F]{3,8}\b|(?<![A-Za-z])rgba?\(|(?<![A-Za-z])hsla?\(\s*\d/;

function fuentes(dir: string, acumulado: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) fuentes(ruta, acumulado);
    else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\./.test(nombre)) acumulado.push(ruta);
  }
  return acumulado;
}

/** Líneas con un color literal, sin contar lo que está en comentarios. */
function lineasConColor(texto: string): number[] {
  const lineas: number[] = [];
  let enBloque = false;
  // `\r?\n`: en Windows las líneas terminan en \r\n y el `.` de las expresiones de abajo no cruza el `\r`.
  texto.split(/\r?\n/).forEach((linea, i) => {
    let l = linea;
    if (enBloque) {
      const fin = l.indexOf('*/');
      if (fin === -1) return;
      l = l.slice(fin + 2);
      enBloque = false;
    }
    l = l.replace(/\/\*.*?\*\//g, '');
    const inicio = l.indexOf('/*');
    if (inicio !== -1) {
      enBloque = true;
      l = l.slice(0, inicio);
    }
    l = l.replace(/(^|\s)\/\/.*$/, '$1');
    if (COLOR.test(l)) lineas.push(i + 1);
  });
  return lineas;
}

describe('colores fijos en el código', () => {
  const conColor = fuentes(SRC)
    .map((archivo) => ({ archivo: relative(SRC, archivo).split(sep).join('/'), lineas: lineasConColor(readFileSync(archivo, 'utf-8')) }))
    .filter((x) => x.lineas.length > 0);

  it('solo los archivos justificados llevan un color literal', () => {
    const sinJustificar = conColor.filter((x) => !(x.archivo in MOTIVOS)).map((x) => `${x.archivo}:${x.lineas.join(',')}`);
    expect(sinJustificar).toEqual([]);
  });

  it('la lista de excepciones no tiene archivos que ya no las necesitan', () => {
    const usados = new Set(conColor.map((x) => x.archivo));
    expect(Object.keys(MOTIVOS).filter((a) => !usados.has(a))).toEqual([]);
  });

  it('el detector encuentra colores (sanidad) e ignora los comentarios', () => {
    expect(lineasConColor("const a = '#1d4ed8';")).toEqual([1]);
    expect(lineasConColor('bg-[#464EB8]/10')).toEqual([1]);
    expect(lineasConColor("sombra: 'rgba(0,0,0,0.1)'")).toEqual([1]);
    expect(lineasConColor('shadow-[0_2px_5px_-2px_rgba(0,0,0,0.15)]')).toEqual([1]);
    expect(lineasConColor('const a = 1; // #1e3a8a\r\nconst b = 2;')).toEqual([]);
    expect(lineasConColor("const a = 1; // el hex #1d4ed8 ya no se usa")).toEqual([]);
    expect(lineasConColor('/* #1d4ed8\n   rgb(1,2,3) */\nconst b = 2;')).toEqual([]);
    expect(lineasConColor("const c = 'hsl(var(--primary))';")).toEqual([]);
  });
});
