/**
 * Detecta el caso en que HAY Internet pero algo del navegador (un bloqueador de anuncios o de rastreo, o la protección de privacidad)
 * corta las peticiones a Firestore: en la consola sale `net::ERR_BLOCKED_BY_CLIENT` y la web carga lenta (el SDK reintenta con esperas
 * crecientes) o no guarda (la escritura queda en cola sin llegar al servidor). Sin este aviso la persona ve «no me deja» sin saber por qué.
 *
 * Se hace UNA petición de prueba a la dirección que usa Firestore y otra a un recurso de Google que no está en ninguna lista de bloqueo:
 * solo si la primera falla y la segunda no, es un bloqueo (si fallan las dos, es la red, y de eso ya avisa «sin conexión»). Las peticiones
 * `no-cors` no leen la respuesta: basta con que no las bloqueen.
 */
const URL_FIRESTORE = 'https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel?VER=8';
const URL_REFERENCIA = 'https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg';

type Buscar = (url: string, opciones: RequestInit) => Promise<unknown>;

async function llega(buscar: Buscar, url: string): Promise<boolean> {
  try {
    await buscar(url, { mode: 'no-cors', cache: 'no-store' });
    return true;
  } catch {
    return false;
  }
}

export async function firestoreBloqueadoPorElNavegador(buscar: Buscar = (url, opciones) => fetch(url, opciones), enLinea: boolean = typeof navigator === 'undefined' || navigator.onLine !== false): Promise<boolean> {
  if (!enLinea) return false;
  const [firestore, referencia] = await Promise.all([llega(buscar, URL_FIRESTORE), llega(buscar, URL_REFERENCIA)]);
  return !firestore && referencia;
}

export const TITULO_BLOQUEO_FIRESTORE = 'Tu navegador está bloqueando la conexión con los datos';
export const DESCRIPCION_BLOQUEO_FIRESTORE =
  'Una extensión (bloqueador de anuncios o de rastreo) o la protección de privacidad impide cargar y guardar. Desactívala para este sitio y recarga la página.';
