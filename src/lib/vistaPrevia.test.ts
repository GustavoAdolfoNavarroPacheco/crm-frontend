import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALTO_IMAGEN, ANCHO_IMAGEN, PAGINAS_VISTA_PREVIA, aplicarVistaPrevia, archivoDePagina, escaparAtributo, etiquetasVistaPrevia, urlAbsoluta } from './vistaPrevia';

const RAIZ = process.cwd();
const SITIO = 'https://ejemplo.test';
const html = (cuerpo = '<title>x</title>') => `<head>\n  <!-- vista-previa:inicio -->\n  ${cuerpo}\n  <!-- vista-previa:fin -->\n</head>`;
const pagina = { ruta: '/tech-leap', imagen: 'tech-leap', titulo: 'Tech Leap · CRM', descripcion: 'Talento "a la medida" & más' };

describe('vista previa del enlace', () => {
  it('escapa lo que va dentro de un atributo, para que un texto con comillas o < no rompa la etiqueta', () => {
    expect(escaparAtributo('a "b" & <c>')).toBe('a &quot;b&quot; &amp; &lt;c&gt;');
    const etiquetas = etiquetasVistaPrevia(pagina, SITIO);
    expect(etiquetas).toContain('content="Talento &quot;a la medida&quot; &amp; más"');
  });

  it('las direcciones son absolutas y la imagen apunta a /vista-previa/<imagen>.png (las vistas previas ignoran las relativas)', () => {
    const etiquetas = etiquetasVistaPrevia(pagina, SITIO);
    expect(etiquetas).toContain('<meta property="og:url" content="https://ejemplo.test/tech-leap/" />');
    expect(etiquetas).toContain('<link rel="canonical" href="https://ejemplo.test/tech-leap/" />');
    expect(etiquetas).toContain('<meta property="og:image" content="https://ejemplo.test/vista-previa/tech-leap.png" />');
    expect(etiquetas).toContain('<meta name="twitter:image" content="https://ejemplo.test/vista-previa/tech-leap.png" />');
    expect(etiquetas).toContain(`<meta property="og:image:width" content="${ANCHO_IMAGEN}" />`);
    expect(etiquetas).toContain(`<meta property="og:image:height" content="${ALTO_IMAGEN}" />`);
    expect(urlAbsoluta('/', 'https://ejemplo.test/')).toBe('https://ejemplo.test/');
  });

  it('reemplaza solo el bloque entre las marcas y conserva el resto del HTML', () => {
    const resultado = aplicarVistaPrevia(`<html>${html()}<body>contenido</body></html>`, pagina, SITIO);
    expect(resultado).toContain('<title>Tech Leap · CRM</title>');
    expect(resultado).not.toContain('<title>x</title>');
    expect(resultado).toContain('<body>contenido</body>');
    expect(resultado.match(/vista-previa:inicio/g)).toHaveLength(1);
  });

  it('es idempotente: aplicar una página sobre el resultado de otra deja solo la última', () => {
    const una = aplicarVistaPrevia(html(), PAGINAS_VISTA_PREVIA[0], SITIO);
    const otra = aplicarVistaPrevia(una, pagina, SITIO);
    expect(otra.match(/<title>/g)).toHaveLength(1);
    expect(otra).toContain('Tech Leap · CRM');
    expect(otra).not.toContain(PAGINAS_VISTA_PREVIA[0].titulo + '</title>');
  });

  it('falla con un mensaje claro si el HTML no tiene las marcas, en vez de publicar sin vista previa', () => {
    expect(() => aplicarVistaPrevia('<head></head>', pagina, SITIO)).toThrow(/vista-previa:inicio/);
  });

  it('cada página se escribe en <ruta>/index.html, salvo la general, que es el propio index.html', () => {
    expect(archivoDePagina({ ...pagina, ruta: '/' })).toBeNull();
    expect(archivoDePagina(pagina)).toBe('tech-leap/index.html');
  });
});

describe('páginas configuradas', () => {
  it('hay una página general y las rutas no se repiten', () => {
    const rutas = PAGINAS_VISTA_PREVIA.map((p) => p.ruta);
    expect(rutas).toContain('/');
    expect(new Set(rutas).size).toBe(rutas.length);
  });

  it('cada título y descripción caben en la tarjeta sin que el programa los recorte', () => {
    for (const p of PAGINAS_VISTA_PREVIA) {
      expect(p.titulo.length, p.ruta).toBeLessThanOrEqual(60);
      expect(p.descripcion.length, p.ruta).toBeGreaterThanOrEqual(30);
      expect(p.descripcion.length, p.ruta).toBeLessThanOrEqual(110);
    }
  });

  it('cada imagen existe en public/vista-previa, es un PNG de 1200×630 y no es pesada', () => {
    for (const imagen of new Set(PAGINAS_VISTA_PREVIA.map((p) => p.imagen))) {
      const ruta = join(RAIZ, 'public', 'vista-previa', `${imagen}.png`);
      expect(existsSync(ruta), `falta ${ruta}; corre: node scripts/generar-vista-previa.mjs`).toBe(true);
      const b = readFileSync(ruta);
      expect(b.subarray(1, 4).toString(), imagen).toBe('PNG');
      expect(b.readUInt32BE(16), `${imagen} ancho`).toBe(ANCHO_IMAGEN);
      expect(b.readUInt32BE(20), `${imagen} alto`).toBe(ALTO_IMAGEN);
      expect(b.length, `${imagen} pesa demasiado para WhatsApp (límite práctico 300 KB)`).toBeLessThan(300 * 1024);
    }
  });

  it('index.html conserva las marcas que usa el plugin de compilación', () => {
    const indexHtml = readFileSync(join(RAIZ, 'index.html'), 'utf8');
    expect(indexHtml).toContain('<!-- vista-previa:inicio -->');
    expect(indexHtml).toContain('<!-- vista-previa:fin -->');
  });
});
