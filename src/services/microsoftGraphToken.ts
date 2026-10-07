// Token de acceso de Microsoft Graph de ESTA pestaña. Lo escribe AuthContext al conectar (o
// reconectar) la cuenta de Microsoft y lo lee microsoftGraphService para llamar a Graph desde
// los almacenes de datos, que no son componentes y no pueden usar `useAuth()`.
//
// Vive solo en memoria, igual que el token de Google: Firebase no entrega refresh token a una
// app sin backend, así que dura ~1 hora y tras recargar la página hay que reconectar. No se
// guarda en localStorage ni en Firestore a propósito: es una credencial con acceso al calendario
// de la persona.

let tokenGraph: string | null = null;

export function obtenerTokenGraph(): string | null {
  return tokenGraph;
}

export function establecerTokenGraph(token: string | null): void {
  tokenGraph = token;
}
