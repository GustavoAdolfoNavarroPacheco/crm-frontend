import { useEffect, useRef, type ReactNode } from 'react';
import { Settings } from 'lucide-react';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { useFilasQueCaben } from '@/hooks/useFilasQueCaben';
import type { DensidadTabla } from '@/lib/preferenciasTabla';
import { cn } from '@/lib/utils';
import type { UserPermission } from '@/contexts/DataContext';
import { ALTO_TABLA_USUARIOS } from '../data/altosTabla';
import { iniciales, nombreDeUsuario } from '../data/formatoUsuarios';
import { IndicadorLiderArea } from './IndicadorLiderArea';

/** Margen que se le resta al espacio medido: evita que medio píxel de redondeo de los bordes saque una barra de desplazamiento de la nada. */
const MARGEN_SEGURIDAD = 2;

export interface ColumnaTablaUsuarios {
  key: string;
  header: string;
  /** Ancho fijo en px. Sin ancho, la columna se estira con el espacio que sobre (solo una: la de «Usuario»). */
  ancho?: number;
  /** Centra el encabezado y el contenido de la columna (por ejemplo, las etiquetas de estado). */
  centrada?: boolean;
  /** El contenido de la celda. `compacta` avisa si la densidad es la compacta (filas más bajas). */
  render: (usuario: UserPermission, compacta: boolean) => ReactNode;
}

interface TablaUsuariosProps {
  /** Ya filtradas y ordenadas: la tabla solo las pagina y las dibuja. */
  usuarios: UserPermission[];
  /** Las columnas que se ven, en orden. La de acciones no va aquí (ver `acciones`). */
  columnas: ColumnaTablaUsuarios[];
  densidad: DensidadTabla;
  /** El contenido de la última columna, «Acción». Sin esto, la tabla no la lleva. */
  acciones?: (usuario: UserPermission) => ReactNode;
  textoVacio: string;
  cargando?: boolean;
  /** Cambia cuando cambia un filtro o el orden: la tabla vuelve a la primera página. */
  reinicioPaginacion: string;
  etiquetaItems?: string;
  nombreTabla: string;
}

const ANCHO_ACCION = 72;
const ANCHO_MINIMO_USUARIO = 260;

/** Avatar + nombre + correo: la celda que identifica a la persona en todas las listas de «Usuarios». */
export function CeldaUsuario({ usuario, compacta }: { usuario: UserPermission; compacta?: boolean }) {
  const nombre = nombreDeUsuario(usuario);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-xs font-bold text-primary shadow-xs', compacta ? 'h-8 w-8' : 'h-9 w-9')}>
        {usuario.fotoUrl ? <img src={usuario.fotoUrl} alt={nombre} className="h-full w-full object-cover" /> : iniciales(nombre)}
      </div>
      <div className="min-w-0 leading-tight">
        <div className="flex min-w-0 items-center gap-1.5">
          <p className="truncate text-sm font-semibold text-foreground">{nombre}</p>
          <IndicadorLiderArea usuario={usuario} />
        </div>
        <p className="truncate text-xs text-muted-foreground">{usuario.email || usuario.id}</p>
      </div>
    </div>
  );
}

/**
 * La tabla de «Usuarios», igual en Configuración y en las cuatro áreas: columnas separadas por líneas verticales grises suaves, encabezados
 * alineados con su contenido, filas de alto fijo y una paginación que cuenta las filas que caben en el alto disponible.
 */
export function TablaUsuarios({ usuarios, columnas, densidad, acciones, textoVacio, cargando, reinicioPaginacion, etiquetaItems = 'usuarios', nombreTabla }: TablaUsuariosProps) {
  const alto = ALTO_TABLA_USUARIOS[densidad];
  const paginacion = useFilasQueCaben({ alturaFila: alto.fila, alturaEncabezado: alto.encabezado + MARGEN_SEGURIDAD, total: usuarios.length });
  const { reiniciar } = paginacion;

  // Un filtro u orden nuevo vuelve a la primera página (no a la misma posición de una lista distinta). La primera pasada no cuenta.
  const clavePrevia = useRef(reinicioPaginacion);
  useEffect(() => {
    if (clavePrevia.current === reinicioPaginacion) return;
    clavePrevia.current = reinicioPaginacion;
    reiniciar();
  }, [reinicioPaginacion, reiniciar]);

  const visibles = usuarios.slice(paginacion.desde, paginacion.hasta);
  const anchoMinimo = ANCHO_MINIMO_USUARIO + columnas.reduce((suma, c) => suma + (c.ancho ?? 0), 0) + (acciones ? ANCHO_ACCION : 0);
  // Las líneas verticales separan columnas; la última no lleva.
  const divisor = 'border-r border-border/60 last:border-r-0';
  const celda = cn('px-4 py-0 align-middle', divisor);
  const compacta = densidad === 'compacta';

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div ref={paginacion.contenedor} className="min-h-0 flex-1 overflow-x-auto overflow-y-auto custom-scrollbar">
        <table aria-label={nombreTabla} className="w-full table-fixed border-collapse text-sm" style={{ minWidth: anchoMinimo }}>
          <colgroup>
            {columnas.map((c) => <col key={c.key} style={c.ancho ? { width: c.ancho } : undefined} />)}
            {acciones && <col style={{ width: ANCHO_ACCION }} />}
          </colgroup>
          <thead className="bg-card">
            <tr className="border-b border-border" style={{ height: alto.encabezado }}>
              {columnas.map((c) => (
                <th key={c.key} scope="col" className={cn(celda, c.centrada ? 'text-center' : 'text-left', 'text-xs font-semibold uppercase tracking-wide text-muted-foreground')}>
                  <span className="block truncate">{c.header}</span>
                </th>
              ))}
              {acciones && (
                <th scope="col" className={cn(celda, 'text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground')}>
                  <Settings className="mx-auto h-4 w-4" aria-hidden="true" />
                  <span className="sr-only">Acción</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {visibles.map((u) => (
              <tr key={u.id} className="border-b border-border/60 transition-colors even:bg-muted/30 hover:bg-muted/50" style={{ height: alto.fila }}>
                {columnas.map((c) => (
                  <td key={c.key} className={cn(celda, 'overflow-hidden', c.centrada && 'text-center')}>{c.render(u, compacta)}</td>
                ))}
                {acciones && <td className={cn(celda, 'text-center')}>{acciones(u)}</td>}
              </tr>
            ))}
            {visibles.length === 0 && (
              <tr style={{ height: alto.fila * 2 }}>
                <td colSpan={columnas.length + (acciones ? 1 : 0)} className="px-4 text-center text-sm text-muted-foreground">
                  {cargando ? 'Cargando usuarios…' : textoVacio}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={paginacion.pagina}
        totalPages={paginacion.totalPaginas}
        totalItems={usuarios.length}
        startIndex={paginacion.desde}
        endIndex={paginacion.hasta}
        onPageChange={paginacion.irAPagina}
        itemLabel={etiquetaItems}
        compact
      />
    </div>
  );
}
