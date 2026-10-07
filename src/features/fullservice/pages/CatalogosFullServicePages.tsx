import { useMemo } from 'react';
import { GitBranch, Layers, UserRound } from 'lucide-react';
import { GestorCatalogo } from '@/components/shared/catalogo/GestorCatalogo';
import { usoPorId, usoPorNombre } from '@/components/shared/catalogo/usoCatalogo';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';

// Catálogos propios de FullService (antes en Configuración): Categorías de proyecto, Comerciales
// y Líneas de negocio. Los tres usan el administrador estándar de catálogos; lo que cambia es
// qué cuenta como "uso" de cada elemento.

/** Categorías de proyecto: uso = proyectos con esa categoría (se guarda el id). */
export function CategoriasFullServicePage() {
  const { categorias, proyectos, addCategoria, updateCategoria, deleteCategoria, estaCargada } = useData();
  const { canModify } = useAuth();
  const uso = useMemo(() => usoPorId(proyectos, (p) => p.categoriaId), [proyectos]);

  return (
    <GestorCatalogo
      items={categorias}
      uso={uso}
      icon={Layers}
      textos={{ singular: 'categoría', plural: 'categorías', nuevo: 'Nueva categoría', ejemplo: 'Ej: Desarrollo de software' }}
      unidadUso={['proyecto', 'proyectos']}
      consecuenciaEliminar={() => 'Si la eliminas, esos proyectos quedarán sin categoría.'}
      onAdd={addCategoria}
      onUpdate={updateCategoria}
      onDelete={deleteCategoria}
      soloLectura={!canModify}
      cargando={!estaCargada('categorias') || !estaCargada('proyectos')}
    />
  );
}

/** Comerciales y Líneas: las facturas guardan el NOMBRE como texto, no el id — renombrar o
 * eliminar no cambia las facturas ya registradas, y así se avisa. */
function useCatalogoDeFacturas(campo: 'comercial' | 'linea') {
  const { facturas, comerciales, lineas } = useData();
  const items = campo === 'comercial' ? comerciales : lineas;
  return useMemo(
    () => usoPorNombre(items, facturas, (f) => f[campo], (f) => f.valorTotal),
    [items, facturas, campo],
  );
}

const avisoRenombrar = (cantidad: string) => `Las ${cantidad} ya registradas conservan el nombre anterior.`;
const consecuenciaFacturas = () => 'Las facturas conservan el nombre, pero ya no podrá elegirse en facturas nuevas.';

export function ComercialesFullServicePage() {
  const { comerciales, addComercial, updateComercial, deleteComercial, estaCargada } = useData();
  const { canModify } = useAuth();
  const uso = useCatalogoDeFacturas('comercial');

  return (
    <GestorCatalogo
      items={comerciales}
      uso={uso}
      icon={UserRound}
      textos={{ singular: 'comercial', plural: 'comerciales', nuevo: 'Nuevo comercial', ejemplo: 'Nombre y apellido' }}
      unidadUso={['factura', 'facturas']}
      conValor
      avisoRenombrar={avisoRenombrar}
      consecuenciaEliminar={consecuenciaFacturas}
      onAdd={addComercial}
      onUpdate={updateComercial}
      onDelete={deleteComercial}
      soloLectura={!canModify}
      cargando={!estaCargada('comerciales') || !estaCargada('facturas')}
    />
  );
}

export function LineasFullServicePage() {
  const { lineas, addLinea, updateLinea, deleteLinea, estaCargada } = useData();
  const { canModify } = useAuth();
  const uso = useCatalogoDeFacturas('linea');

  return (
    <GestorCatalogo
      items={lineas}
      uso={uso}
      icon={GitBranch}
      textos={{ singular: 'línea', plural: 'líneas', nuevo: 'Nueva línea', ejemplo: 'Ej: Consultoría' }}
      unidadUso={['factura', 'facturas']}
      conValor
      avisoRenombrar={avisoRenombrar}
      consecuenciaEliminar={consecuenciaFacturas}
      onAdd={addLinea}
      onUpdate={updateLinea}
      onDelete={deleteLinea}
      soloLectura={!canModify}
      cargando={!estaCargada('lineas') || !estaCargada('facturas')}
    />
  );
}
