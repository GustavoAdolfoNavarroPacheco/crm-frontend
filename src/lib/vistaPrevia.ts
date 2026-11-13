// Vista previa del enlace (la tarjeta que WhatsApp, Teams, Slack o el correo dibujan al pegar una dirección de la web).
//
// Esos programas NO ejecutan JavaScript: leen solo el HTML que el servidor entrega. Como la web es una sola página (todo
// pasa por `index.html`), sin esto cualquier enlace mostraría la misma tarjeta. Al compilar, `vite.config.ts` usa este
// módulo para escribir una copia de `index.html` por cada área, con su propio título, descripción e imagen; el hosting
// sirve la copia de cada área y, para cualquier otra dirección, el `index.html` general.
//
// Los textos viven en `vistaPreviaPaginas.json`, que también lee `scripts/generar-vista-previa.mjs` para dibujar las imágenes:
// así el título de la tarjeta y el de la imagen nunca se desincronizan. Este módulo no importa nada de la app (lo carga
// `vite.config.ts`, donde no existe el alias `@/`).

import datos from './vistaPreviaPaginas.json';

export interface PaginaVistaPrevia {
  ruta: string;
  /** Nombre del archivo en `public/vista-previa/` (sin extensión). */
  imagen: string;
  titulo: string;
  descripcion: string;
  /** Solo para dibujar la imagen. */
  etiqueta?: string;
  encabezado?: string;
  subtitulo?: string;
}

export const SITIO: string = datos.sitio;
export const NOMBRE_SITIO: string = datos.nombreSitio;
export const PAGINAS_VISTA_PREVIA: PaginaVistaPrevia[] = datos.paginas;

/** Tamaño recomendado por Facebook/WhatsApp/LinkedIn para la tarjeta grande. */
export const ANCHO_IMAGEN = 1200;
export const ALTO_IMAGEN = 630;

const INICIO = '<!-- vista-previa:inicio -->';
const FIN = '<!-- vista-previa:fin -->';

/** Escapa un texto para ponerlo dentro de un atributo HTML entre comillas dobles. */
export function escaparAtributo(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Dirección absoluta de una ruta: las vistas previas ignoran las direcciones relativas. */
export function urlAbsoluta(ruta: string, sitio: string = SITIO): string {
  const base = sitio.replace(/\/+$/, '');
  return ruta === '/' ? `${base}/` : `${base}${ruta.startsWith('/') ? ruta : `/${ruta}`}/`;
}

/** Las etiquetas del `<head>` de una página. Texto sin HTML: todo se escapa. */
export function etiquetasVistaPrevia(pagina: PaginaVistaPrevia, sitio: string = SITIO): string {
  const t = escaparAtributo(pagina.titulo);
  const d = escaparAtributo(pagina.descripcion);
  const url = escaparAtributo(urlAbsoluta(pagina.ruta, sitio));
  const imagen = escaparAtributo(`${sitio.replace(/\/+$/, '')}/vista-previa/${pagina.imagen}.png`);
  const alt = escaparAtributo(`${pagina.titulo}. ${pagina.descripcion}`);
  return [
    `<title>${escaparAtributo(pagina.titulo)}</title>`,
    `<meta name="description" content="${d}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:site_name" content="${escaparAtributo(NOMBRE_SITIO)}" />`,
    `<meta property="og:locale" content="es_CO" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${imagen}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="${ANCHO_IMAGEN}" />`,
    `<meta property="og:image:height" content="${ALTO_IMAGEN}" />`,
    `<meta property="og:image:alt" content="${alt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    `<meta name="twitter:image" content="${imagen}" />`,
  ].join('\n  ');
}

/** Reemplaza, en el HTML de `index.html`, el bloque entre las marcas por las etiquetas de `pagina`. */
export function aplicarVistaPrevia(html: string, pagina: PaginaVistaPrevia, sitio: string = SITIO): string {
  const i = html.indexOf(INICIO);
  const f = html.indexOf(FIN);
  if (i === -1 || f === -1 || f < i) throw new Error('index.html no tiene el bloque <!-- vista-previa:inicio --> … <!-- vista-previa:fin -->.');
  return `${html.slice(0, i + INICIO.length)}\n  ${etiquetasVistaPrevia(pagina, sitio)}\n  ${html.slice(f)}`;
}

/** Ruta del archivo que se escribe en la carpeta de salida para cada página (la general es el propio `index.html`). */
export function archivoDePagina(pagina: PaginaVistaPrevia): string | null {
  return pagina.ruta === '/' ? null : `${pagina.ruta.replace(/^\/+/, '')}/index.html`;
}
