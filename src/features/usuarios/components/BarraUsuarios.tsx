import type { ReactNode } from 'react';
import { ArrowUpDown, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable } from '@/components/shared/filtros/ControlesFiltro';
import type { PreferenciasTablaControl } from '@/hooks/usePreferenciasTabla';
import type { ColumnConfig } from '@/types';
import { OPCIONES_ORDEN_USUARIOS, type OrdenUsuarios } from '../data/ordenUsuarios';

interface BarraUsuariosProps {
  busqueda: string;
  onBusqueda: (valor: string) => void;
  /** Filtros propios de la lista (p. ej. por rol en Configuración), dentro del mismo desplegable que la búsqueda. */
  filtrosExtra?: ReactNode;
  /** Cuántos filtros hay aplicados (la búsqueda cuenta), para el contador del botón. */
  filtrosActivos: number;
  onLimpiar: () => void;
  orden: OrdenUsuarios;
  onOrden: (orden: OrdenUsuarios) => void;
  columnasVista: ColumnConfig<unknown>[];
  vista: PreferenciasTablaControl;
  onExportar: () => void;
  /** El botón «Agregar usuario», si quien mira puede agregar. */
  agregar?: ReactNode;
}

/** La barra de herramientas de «Usuarios»: filtros, orden, vista, exportar y agregar. La misma en Configuración y en las cuatro áreas. */
export function BarraUsuarios({ busqueda, onBusqueda, filtrosExtra, filtrosActivos, onLimpiar, orden, onOrden, columnasVista, vista, onExportar, agregar }: BarraUsuariosProps) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <FiltrosDesplegable activos={filtrosActivos} onLimpiar={onLimpiar}>
          <CampoFiltro etiqueta="Buscar">
            <BuscadorFiltro valor={busqueda} onChange={onBusqueda} placeholder="Nombre o correo…" ancho="completo" />
          </CampoFiltro>
          {filtrosExtra}
        </FiltrosDesplegable>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10 gap-2 bg-card">
              <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
              Ordenar
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {OPCIONES_ORDEN_USUARIOS.map((o) => (
              <DropdownMenuItem key={o.valor} onClick={() => onOrden(o.valor)} className={o.valor === orden ? 'font-medium text-primary' : undefined}>
                {o.etiqueta}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <MenuVistaTabla columnas={columnasVista} preferencias={vista} />
        <Button variant="outline" className="h-10 gap-2 bg-card" onClick={onExportar}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Exportar
        </Button>
        {agregar}
      </div>
    </div>
  );
}
