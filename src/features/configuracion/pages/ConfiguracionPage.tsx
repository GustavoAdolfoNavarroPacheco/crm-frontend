import { useCallback, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Settings, Building2 } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { CatalogManager } from '@/features/configuracion/components/CatalogManager';
import { GestorCatalogo } from '@/components/shared/catalogo/GestorCatalogo';
import { usoPorId } from '@/components/shared/catalogo/usoCatalogo';
import { UsuariosConCredencialesTab } from '../components/UsuariosConCredencialesTab';

// Categorías, Comerciales, Líneas y Metas se trasladaron a FullService (/fullservice/...).
const VALID_TABS = ['sectores', 'ciudades', 'estados', 'usuarios'] as const;

export default function ConfiguracionPage() {
  const {
    sectores, addSector, updateSector, deleteSector,
    ciudades, addCiudad, updateCiudad, deleteCiudad,
    estados, addEstado, updateEstado, deleteEstado,
    empresas, estaCargada
  } = useData();
  const { canModify, canManageUsers, hasRestrictedView } = useAuth();
  const navigate = useNavigate();
  const { tab } = useParams<{ tab: string }>();
  const requestedTabIsValid = (VALID_TABS as readonly string[]).includes(tab || '');
  // "usuarios" es visible para quien gestiona usuarios o tiene un rol de solo-vista
  // (lectura); el resto de las pestañas (catálogos) son exclusivas de acceso total.
  const canAccessTab = useCallback(
    (t: string) => (t === 'usuarios' ? (canManageUsers || hasRestrictedView) : canModify),
    [canManageUsers, hasRestrictedView, canModify],
  );
  const defaultTab = canModify ? 'sectores' : 'usuarios';
  const activeTab = requestedTabIsValid && canAccessTab(tab || '') ? (tab as string) : defaultTab;

  // Redirige la URL (no solo el contenido mostrado) si el usuario actual no puede
  // acceder a la pestaña solicitada.
  useEffect(() => {
    if (tab && !canAccessTab(tab)) {
      navigate(`/configuracion/${defaultTab}`, { replace: true });
    }
  }, [tab, canAccessTab, defaultTab, navigate]);

  // Uso de cada sector: empresas que lo tienen asignado.
  const usoSectores = useMemo(() => usoPorId(empresas, (e) => e.sector), [empresas]);

  return (
    <div className="flex flex-col h-full gap-4 overflow-hidden">
      <PageHeader icon={Settings} title="Configuración" description="Gestione los catálogos del sistema" />

      <Tabs
        value={activeTab}
        onValueChange={(v) => navigate(`/configuracion/${v}`)}
        className="flex-1 min-h-0 flex flex-col"
      >
        <div className="flex-1 min-h-0 overflow-hidden">
          {/* Sectores: único catálogo que queda en Configuración (lo usan Empresas de todas
              las áreas). El contenido desplaza dentro de la pestaña: la página no tiene scroll. */}
          <TabsContent value="sectores" className="h-full m-0 overflow-y-auto custom-scrollbar">
            <GestorCatalogo
              items={sectores}
              uso={usoSectores}
              icon={Building2}
              textos={{ singular: 'sector', plural: 'sectores', nuevo: 'Nuevo sector', ejemplo: 'Ej: Tecnología' }}
              unidadUso={['empresa', 'empresas']}
              consecuenciaEliminar={() => 'Si lo eliminas, esas empresas quedarán sin sector.'}
              onAdd={addSector}
              onUpdate={updateSector}
              onDelete={deleteSector}
              soloLectura={!canModify}
              cargando={!estaCargada('sectores') || !estaCargada('empresas')}
            />
          </TabsContent>

          <TabsContent value="ciudades" className="h-full m-0">
            <CatalogManager
              title="Ciudades"
              placeholder="Nueva ciudad..."
              items={ciudades}
              onAdd={addCiudad}
              onUpdate={updateCiudad}
              onDelete={deleteCiudad}
              isReadOnly={!canModify}
            />
          </TabsContent>

          <TabsContent value="estados" className="h-full m-0">
            <CatalogManager
              title="Estados de Proyecto"
              placeholder="Nuevo estado..."
              items={estados}
              onAdd={addEstado}
              onUpdate={updateEstado}
              onDelete={deleteEstado}
              isReadOnly={!canModify}
            />
          </TabsContent>

          <TabsContent value="usuarios" className="h-full m-0">
            <UsuariosConCredencialesTab />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
