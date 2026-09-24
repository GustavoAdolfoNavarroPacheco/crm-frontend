// Cálculos puros de los catálogos (Categorías, Comerciales, Líneas, Sectores): cuánto se usa
// cada elemento y qué nombres ya existen. Sin Firestore, para poder probarlos aislados.

export interface ItemCatalogo {
  id: string;
  nombre: string;
}

export interface UsoCatalogo {
  /** Registros que usan el elemento (proyectos, facturas, empresas…). */
  cantidad: number;
  /** Suma de dinero de esos registros, cuando aplica (p. ej. facturado por comercial). */
  valor?: number;
}

/** Nombre comparable: sin espacios sobrantes, sin mayúsculas ni tildes. */
export function normalizarNombre(nombre: string | undefined | null): string {
  return (nombre ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** Uso por id: para registros que guardan el id del elemento (proyecto.categoriaId, empresa.sector). */
export function usoPorId<T>(registros: T[], idDe: (registro: T) => string | undefined | null): Map<string, UsoCatalogo> {
  const uso = new Map<string, UsoCatalogo>();
  registros.forEach((r) => {
    const id = idDe(r);
    if (!id) return;
    const actual = uso.get(id) ?? { cantidad: 0 };
    uso.set(id, { cantidad: actual.cantidad + 1 });
  });
  return uso;
}

/**
 * Uso por nombre: para registros que guardan el NOMBRE del elemento como texto (factura.comercial,
 * factura.linea). Se compara normalizado para no perder "Juan Pérez" vs "juan perez". Devuelve el
 * uso indexado por el id del elemento del catálogo.
 */
export function usoPorNombre<T>(
  items: ItemCatalogo[],
  registros: T[],
  nombreDe: (registro: T) => string | undefined | null,
  valorDe: (registro: T) => number,
): Map<string, UsoCatalogo> {
  const idPorNombre = new Map(items.map((i) => [normalizarNombre(i.nombre), i.id]));
  const uso = new Map<string, UsoCatalogo>();
  registros.forEach((r) => {
    const id = idPorNombre.get(normalizarNombre(nombreDe(r)));
    if (!id) return;
    const actual = uso.get(id) ?? { cantidad: 0, valor: 0 };
    uso.set(id, { cantidad: actual.cantidad + 1, valor: (actual.valor ?? 0) + (valorDe(r) || 0) });
  });
  return uso;
}

/** ¿Ya hay otro elemento con este nombre? (`excluirId`: el que se está editando). */
export function nombreRepetido(items: ItemCatalogo[], nombre: string, excluirId?: string): ItemCatalogo | undefined {
  const buscado = normalizarNombre(nombre);
  if (!buscado) return undefined;
  return items.find((i) => i.id !== excluirId && normalizarNombre(i.nombre) === buscado);
}
