/**
 * Fondo decorativo del panel de acceso (el lado claro del login): un disco azul suave arriba a la derecha, otro abajo y dos curvas
 * finas (azul y verde) que cruzan el panel. Es solo adorno: no recibe clics y los lectores de pantalla lo ignoran.
 * Los colores salen de los tokens `--acceso-*` de index.css, así que debe ir dentro de un contenedor `.acceso-claro`.
 */
export function FondoAcceso() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 600 900"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
    >
      <defs>
        <linearGradient id="acceso-disco-arriba" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'hsl(var(--acceso-azul) / 0.04)' }} />
          <stop offset="1" style={{ stopColor: 'hsl(var(--acceso-azul) / 0.28)' }} />
        </linearGradient>
        <linearGradient id="acceso-disco-abajo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'hsl(var(--acceso-azul) / 0.03)' }} />
          <stop offset="1" style={{ stopColor: 'hsl(var(--acceso-azul) / 0.2)' }} />
        </linearGradient>
      </defs>

      {/* Disco de arriba, con un trazo azul fino en su borde. */}
      <circle cx="560" cy="-40" r="330" fill="url(#acceso-disco-arriba)" />
      <circle cx="560" cy="-40" r="330" strokeWidth="1.2" style={{ stroke: 'hsl(var(--acceso-azul) / 0.55)' }} />

      {/* Disco de abajo. */}
      <circle cx="650" cy="1000" r="340" fill="url(#acceso-disco-abajo)" />

      {/* Curvas finas: verde y azul, de abajo a la izquierda hacia la derecha. */}
      <path d="M-40 860 C 170 790, 400 650, 660 590" strokeWidth="1.2" strokeLinecap="round" style={{ stroke: 'hsl(var(--acceso-verde) / 0.7)' }} />
      <path d="M-40 900 C 190 840, 420 710, 660 660" strokeWidth="1" strokeLinecap="round" style={{ stroke: 'hsl(var(--acceso-azul) / 0.35)' }} />
    </svg>
  );
}
