export type Bloque =
  | { tipo: 'titulo'; texto: string }
  | { tipo: 'parrafo'; texto: string }
  | { tipo: 'espacio' }
  | { tipo: 'vineta'; texto: string }
  | { tipo: 'numero'; n: string; texto: string }
  | { tipo: 'datos'; filas: { etiqueta: string; valor: string }[] };

/** Convierte el texto del asistente en bloques: títulos de sección, listas, filas "Etiqueta: valor"
 * (agrupadas en un panel) y párrafos. */
export function analizarTexto(texto: string): Bloque[] {
  const bloques: Bloque[] = [];
  texto.split('\n').forEach((crudo) => {
    const linea = crudo.trimEnd();
    if (!linea.trim()) { bloques.push({ tipo: 'espacio' }); return; }

    const titulo = linea.match(/^\s*(?:#{1,4}\s+)?\*\*([^*]{2,60}?)\*\*:?\s*$/) || linea.match(/^\s*#{1,4}\s+(.{2,60}?):?\s*$/) || linea.match(/^\s*([^:.!?¿¡\d-][^:.!?]{1,50}):\s*$/);
    if (titulo) { bloques.push({ tipo: 'titulo', texto: titulo[1].trim() }); return; }

    const num = linea.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (num) { bloques.push({ tipo: 'numero', n: num[1], texto: num[2] }); return; }

    const viñeta = linea.match(/^\s*[-*•]\s+(.*)$/);
    const cuerpo = viñeta ? viñeta[1] : linea.trim();
    const kv = cuerpo.match(/^\*{0,2}([^:*"“]{2,30}?)\*{0,2}:\*{0,2}\s+(.+)$/);
    if (kv && kv[1].trim().split(/\s+/).length <= 4) {
      const fila = { etiqueta: kv[1].trim(), valor: kv[2].trim() };
      const previo = bloques[bloques.length - 1];
      if (previo && previo.tipo === 'datos') previo.filas.push(fila);
      else bloques.push({ tipo: 'datos', filas: [fila] });
      return;
    }
    bloques.push(viñeta ? { tipo: 'vineta', texto: viñeta[1] } : { tipo: 'parrafo', texto: linea.trim() });
  });
  // Espacios sobrantes al inicio/fin o repetidos.
  return bloques.filter((b, i, arr) => !(b.tipo === 'espacio' && (i === 0 || i === arr.length - 1 || arr[i - 1].tipo === 'espacio')));
}
