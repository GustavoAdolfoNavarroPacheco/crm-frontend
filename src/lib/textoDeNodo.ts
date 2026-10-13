/**
 * Texto visible de un nodo de React: cadenas, números y, de forma recursiva, el contenido de sus elementos (los íconos no tienen texto
 * y no aportan nada). Sirve para nombrar una columna cuyo encabezado lleva un ícono —`<span><Hash />NIT</span>` → «NIT»— y para comparar
 * lo que muestra una celda con lo que se filtra, sin depender de cómo esté dibujada.
 */
export function textoDeNodo(nodo: unknown): string {
  if (typeof nodo === 'string') return nodo;
  if (typeof nodo === 'number') return String(nodo);
  if (typeof nodo === 'boolean') return '';
  if (nodo === null || nodo === undefined) return '';

  if (Array.isArray(nodo)) return nodo.map(textoDeNodo).join('');

  const hijos = (nodo as { props?: { children?: unknown } }).props?.children;
  if (hijos) return Array.isArray(hijos) ? hijos.map(textoDeNodo).join('') : textoDeNodo(hijos);

  if (typeof nodo === 'object') return '';

  return String(nodo);
}
