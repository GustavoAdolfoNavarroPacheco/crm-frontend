/** Un texto de una línea con puntos suspensivos, para las columnas de solo texto. */
export const TextoCelda = ({ children, apagado }: { children: string; apagado?: boolean }) => (
  <span className={apagado ? 'block truncate text-sm text-muted-foreground' : 'block truncate text-sm text-foreground'} title={children}>{children}</span>
);
