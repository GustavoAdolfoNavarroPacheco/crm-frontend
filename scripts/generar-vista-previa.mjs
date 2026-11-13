// Dibuja las imágenes de la vista previa del enlace (public/vista-previa/*.png, 1200×630) a partir de
// src/lib/vistaPreviaPaginas.json, con los colores de la paleta Cobalto (la misma del acceso) y Poppins.
//
// Se corre a mano cuando cambian los textos o la marca; los PNG se guardan en el repositorio, así la compilación
// no depende de tener un navegador. Necesita Google Chrome o Microsoft Edge instalado.
//   Uso:  node scripts/generar-vista-previa.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const RAIZ = resolve(import.meta.dirname, '..');
const PUBLIC = join(RAIZ, 'public');
const SALIDA = join(PUBLIC, 'vista-previa');
const datos = JSON.parse(readFileSync(join(RAIZ, 'src/lib/vistaPreviaPaginas.json'), 'utf8'));

const NAVEGADORES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const navegador = NAVEGADORES.find((n) => existsSync(n));
if (!navegador) {
  console.error('No encontré Chrome ni Edge. Instala uno de los dos para dibujar las imágenes.');
  process.exit(1);
}

const url = (archivo) => pathToFileURL(join(PUBLIC, archivo)).href;
const escapar = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Valores de la paleta Cobalto de src/index.css (--background 224 62% 7%, --foreground 214 100% 98%, azul de módulo 205 92% 50%).
const plantilla = ({ etiqueta, encabezado, descripcion, grande }) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<style>
  @font-face { font-family: 'Poppins'; font-weight: 400; src: url('${url('fonts/static/Poppins-Regular.ttf')}'); }
  @font-face { font-family: 'Poppins'; font-weight: 600; src: url('${url('fonts/static/Poppins-SemiBold.ttf')}'); }
  @font-face { font-family: 'Poppins'; font-weight: 700; src: url('${url('fonts/static/Poppins-Bold.ttf')}'); }
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body {
    font-family: 'Poppins', sans-serif; color: hsl(214 100% 98%);
    background:
      radial-gradient(900px 520px at 88% 8%, hsl(205 92% 50% / 0.30), transparent 70%),
      radial-gradient(700px 460px at 0% 110%, hsl(211 85% 42% / 0.28), transparent 70%),
      hsl(224 62% 7%);
    padding: 64px 72px; display: flex; flex-direction: column; justify-content: space-between;
  }
  .logo { height: 44px; width: auto; align-self: flex-start; filter: brightness(0) invert(1); }
  .centro { max-width: 980px; }
  .etiqueta { font-size: 22px; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: hsl(205 92% 62%); }
  h1 {
    margin-top: 18px; text-wrap: balance; font-weight: 700; line-height: 1.08; letter-spacing: -.01em; font-size: ${grande ? '84px' : '62px'};
    background: linear-gradient(100deg, hsl(214 100% 98%) 30%, hsl(205 92% 62%)); -webkit-background-clip: text; background-clip: text; color: transparent;
  }
  .descripcion { margin-top: 22px; font-size: 30px; line-height: 1.4; color: hsl(214 40% 82%); max-width: 860px; text-wrap: balance; }
  .pie { height: 6px; width: 140px; border-radius: 3px; background: linear-gradient(90deg, hsl(205 92% 50%), hsl(152 60% 45%)); }
</style></head>
<body>
  <img class="logo" src="${url('campuslands-texto.svg')}" alt="">
  <div class="centro">
    <div class="etiqueta">${escapar(etiqueta)}</div>
    <h1>${escapar(encabezado)}</h1>
    <p class="descripcion">${escapar(descripcion)}</p>
  </div>
  <div class="pie"></div>
</body></html>`;

mkdirSync(SALIDA, { recursive: true });
const temporal = join(tmpdir(), `vista-previa-${process.pid}`);
mkdirSync(temporal, { recursive: true });

const hechas = new Set();
for (const p of datos.paginas) {
  if (hechas.has(p.imagen) || !p.encabezado) continue; // las páginas sin encabezado (p. ej. /login) reutilizan la imagen general
  hechas.add(p.imagen);
  const html = join(temporal, `${p.imagen}.html`);
  const png = join(SALIDA, `${p.imagen}.png`);
  writeFileSync(html, plantilla({ etiqueta: p.etiqueta, encabezado: p.encabezado, descripcion: p.subtitulo ?? p.descripcion, grande: p.imagen !== 'general' }));
  execFileSync(navegador, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630', '--virtual-time-budget=4000', `--screenshot=${png}`, pathToFileURL(html).href], { stdio: 'ignore' });
  console.log('✔', png);
}
rmSync(temporal, { recursive: true, force: true });
