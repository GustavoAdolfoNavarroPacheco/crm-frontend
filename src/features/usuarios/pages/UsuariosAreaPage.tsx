import { useMemo, useState, type ReactNode } from 'react';
import { Loader2, MoreVertical, Plus, ShieldCheck, ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { CampoFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { useAuth } from '@/contexts/AuthContext';
import { useData, type UserPermission } from '@/contexts/DataContext';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { MAX_LIDERES_POR_AREA, puedeAdministrarUsuariosDeArea, type AreaUsuariosId } from '@/lib/permissions';
import { BarraUsuarios } from '../components/BarraUsuarios';
import { DialogoAgregarUsuarioArea } from '../components/DialogoAgregarUsuarioArea';
import { columnasEstandarUsuarios, columnasParaVista, columnasQueSeVen } from '../components/columnasUsuarios';
import { TablaUsuarios, type ColumnaTablaUsuarios } from '../components/TablaUsuarios';
import { descargarUsuariosCsv } from '../data/exportarUsuarios';
import { nombreDeUsuario } from '../data/formatoUsuarios';
import { definicionDeArea, esLiderDeArea, lugaresLibresDeLider, personasDelArea } from '../data/lideres';
import { ordenarUsuarios, type OrdenUsuarios } from '../data/ordenUsuarios';
import { useAsignarLider } from '../data/useAsignarLider';

interface UsuariosAreaPageProps {
  area: AreaUsuariosId;
  /** Columnas propias del área (la función, el celular…): van entre «Permisos» y «Asignado por». */
  columnasPropias?: ColumnaTablaUsuarios[];
  /** Nota al pie con lo que es propio del área. */
  nota?: ReactNode;
}

/**
 * «Usuarios» de un área (IA Academy, Tech Leap, FullService o Hubux): las personas con el rol del área, en la misma tabla que usa Configuración.
 * Todas las personas del área VEN la lista. Agregar gente solo lo hace un líder del área —y solo en la suya— o DEV, CEO o Coordinador de
 * Operaciones; estos últimos además nombran a los líderes (hasta MAX_LIDERES_POR_AREA por área).
 */
export function UsuariosAreaPage({ area, columnasPropias = [], nota }: UsuariosAreaPageProps) {
  const { allowedUsers, estaCargada } = useData();
  const { roles, admins, canManageUsers } = useAuth();
  const { asignar, ocupado } = useAsignarLider();
  const definicion = definicionDeArea(area);

  const [busqueda, setBusqueda] = useState('');
  const [soloLideres, setSoloLideres] = useState(false);
  const [orden, setOrden] = useState<OrdenUsuarios>('asignacion-desc');
  const [agregando, setAgregando] = useState(false);
  const vista = usePreferenciasTabla(`${area}:tabla:usuarios`);

  const puedeAgregar = puedeAdministrarUsuariosDeArea(roles, admins, area);
  const delArea = useMemo(() => personasDelArea(allowedUsers, area), [allowedUsers, area]);
  const lugaresLibres = lugaresLibresDeLider(allowedUsers, area);

  const filtradas = useMemo(() => {
    const consulta = busqueda.trim().toLowerCase();
    return delArea.filter((u) => {
      const coincide = !consulta || nombreDeUsuario(u).toLowerCase().includes(consulta) || (u.email || u.id).toLowerCase().includes(consulta);
      return coincide && (!soloLideres || esLiderDeArea(u, area));
    });
  }, [delArea, busqueda, soloLideres, area]);
  const ordenadas = useMemo(() => ordenarUsuarios(filtradas, orden), [filtradas, orden]);

  const todasLasColumnas = useMemo(() => columnasEstandarUsuarios(allowedUsers, columnasPropias), [allowedUsers, columnasPropias]);
  const columnas = columnasQueSeVen(todasLasColumnas, vista.ocultas);

  // Nombrar o quitar líderes: solo DEV, CEO y Coordinador de Operaciones. El resto de roles no ve la columna «Acción».
  const acciones = canManageUsers
    ? (u: UserPermission) => {
        const esLider = esLiderDeArea(u, area);
        const sinLugar = !esLider && lugaresLibres === 0;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Más acciones de ${nombreDeUsuario(u)}`} disabled={ocupado === u.id}>
                {ocupado === u.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <MoreVertical className="h-4 w-4" aria-hidden="true" />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {esLider ? (
                <DropdownMenuItem onClick={() => void asignar(u, area, false)}>
                  <ShieldOff className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                  Quitar liderazgo
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem disabled={sinLugar} onClick={() => void asignar(u, area, true)} title={sinLugar ? `${definicion.nombre} ya tiene ${MAX_LIDERES_POR_AREA} líderes` : undefined}>
                  <ShieldCheck className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                  Nombrar líder
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      }
    : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <BarraUsuarios
        busqueda={busqueda}
        onBusqueda={setBusqueda}
        filtrosActivos={(busqueda.trim() ? 1 : 0) + (soloLideres ? 1 : 0)}
        onLimpiar={() => { setBusqueda(''); setSoloLideres(false); }}
        filtrosExtra={
          <CampoFiltro etiqueta="Liderazgo">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <Checkbox checked={soloLideres} onCheckedChange={(marcado) => setSoloLideres(!!marcado)} />
              Solo líderes del área
            </label>
          </CampoFiltro>
        }
        orden={orden}
        onOrden={setOrden}
        columnasVista={columnasParaVista(todasLasColumnas)}
        vista={vista}
        onExportar={() => descargarUsuariosCsv(ordenadas, allowedUsers, `usuarios_${definicion.id}.csv`)}
        agregar={puedeAgregar && (
          <Button className="h-10 gap-2" onClick={() => setAgregando(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Agregar usuario
          </Button>
        )}
      />

      <TablaUsuarios
        usuarios={ordenadas}
        columnas={columnas}
        densidad={vista.densidad}
        acciones={acciones}
        textoVacio={delArea.length === 0 ? `Aún no hay personas en ${definicion.nombre}.` : 'No se encontraron usuarios con esos filtros.'}
        cargando={!estaCargada('allowed_users')}
        reinicioPaginacion={`${busqueda}|${soloLideres}|${orden}`}
        nombreTabla={`Usuarios de ${definicion.nombre}`}
      />

      {nota && <div className="shrink-0 text-xs text-muted-foreground">{nota}</div>}

      {puedeAgregar && <DialogoAgregarUsuarioArea area={area} abierto={agregando} onCerrar={() => setAgregando(false)} />}
    </div>
  );
}
