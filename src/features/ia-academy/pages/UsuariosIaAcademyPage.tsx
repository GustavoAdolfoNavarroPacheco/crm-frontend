import { useMemo, useState } from 'react';
import { Plus, AlertCircle, Loader2, UserCheck, UserX } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { ColumnConfig } from '@/types';
import {
  ROLES_USUARIO_IA_ACADEMY,
  ESTADOS_USUARIO_IA_ACADEMY,
  ROL_USUARIO_COLOR,
  ESTADO_USUARIO_COLOR,
  RolUsuarioIaAcademy,
  EstadoUsuarioIaAcademy,
  UsuarioIaAcademy,
} from '../data/usuariosIaAcademyData';
import { useUsuariosIaAcademyConEstado, addUsuario, updateUsuario, toggleEstadoUsuario, removeUsuario } from '../data/usuariosIaAcademyStore';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';

const MES_ABREV = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// "27 de ago de 2026" -> Date, para que ExcelTable pueda ordenar cronológicamente en vez de
// alfabéticamente (un string "dd de mmm de yyyy" no ordena bien como texto plano).
function parseFechaLarga(fecha: string): Date | null {
  if (fecha === '—') return null;
  const match = fecha.match(/^(\d{2}) de (\w+) de (\d{4})$/);
  if (!match) return null;
  const [, dd, mmm, yyyy] = match;
  const mes = MES_ABREV.indexOf(mmm);
  return new Date(Number(yyyy), mes, Number(dd));
}

type UsuarioRow = UsuarioIaAcademy & { ultimoIngresoDate: Date | null; creadoDate: Date | null };

const usuariosColumns: ColumnConfig<UsuarioRow>[] = [
  {
    key: 'nombre',
    header: 'Usuario',
    render: (_value, row) => (
      <div className="min-w-[180px]">
        <p className="font-semibold text-foreground truncate">{row.nombre}</p>
        <p className="text-xs text-muted-foreground truncate">{row.correo}</p>
      </div>
    ),
  },
  {
    key: 'rol',
    header: 'Rol',
    render: (value: RolUsuarioIaAcademy) => (
      <EtiquetaEstado estilo={ROL_USUARIO_COLOR[value]} punto={false}>{value}</EtiquetaEstado>
    ),
  },
  {
    key: 'estado',
    header: 'Estado',
    render: (value: EstadoUsuarioIaAcademy) => (
      <EtiquetaEstado estilo={ESTADO_USUARIO_COLOR[value]}>{value}</EtiquetaEstado>
    ),
  },
  {
    key: 'ultimoIngresoDate',
    header: 'Último ingreso',
    render: (_value, row) => row.ultimoIngreso,
  },
  {
    key: 'creadoDate',
    header: 'Creado',
    render: (_value, row) => row.creado,
  },
];

interface FormErrors {
  nombre?: string;
  correo?: string;
}

export default function UsuariosIaAcademyPage() {
  const { datos: usuarios, cargando } = useUsuariosIaAcademyConEstado();
  const vista = usePreferenciasTabla('ia-academy:tabla:usuarios');
  const [busqueda, setBusqueda] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('all');
  const [rolFiltro, setRolFiltro] = useState('all');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [rol, setRol] = useState<RolUsuarioIaAcademy>('Trainer');
  const [errors, setErrors] = useState<FormErrors>({});
  const [guardando, setGuardando] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return usuarios.filter((u) => {
      const matchEstado = estadoFiltro === 'all' || u.estado === estadoFiltro;
      const matchRol = rolFiltro === 'all' || u.rol === rolFiltro;
      const matchBusqueda = q === '' || u.nombre.toLowerCase().includes(q) || u.correo.toLowerCase().includes(q);
      return matchEstado && matchRol && matchBusqueda;
    });
  }, [usuarios, busqueda, estadoFiltro, rolFiltro]);

  // Fechas derivadas para que ExcelTable (que ordena por el valor crudo de la celda) pueda
  // ordenar "Último ingreso"/"Creado" cronológicamente en vez de alfabéticamente.
  const rows: UsuarioRow[] = useMemo(
    () =>
      filtered.map((u) => ({
        ...u,
        ultimoIngresoDate: parseFechaLarga(u.ultimoIngreso),
        creadoDate: parseFechaLarga(u.creado),
      })),
    [filtered],
  );

  const openCreate = () => {
    setEditingId(null);
    setNombre('');
    setCorreo('');
    setRol('Trainer');
    setErrors({});
    setDialogOpen(true);
  };

  const openEdit = (id: string) => {
    const u = usuarios.find((x) => x.id === id);
    if (!u) return;
    setEditingId(id);
    setNombre(u.nombre);
    setCorreo(u.correo);
    setRol(u.rol);
    setErrors({});
    setDialogOpen(true);
  };

  const handleGuardar = async () => {
    const nextErrors: FormErrors = {};
    if (!nombre.trim()) nextErrors.nombre = 'El nombre es obligatorio.';
    if (!correo.trim()) nextErrors.correo = 'El correo es obligatorio.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) nextErrors.correo = 'Ingresa un correo válido.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setGuardando(true);
    try {
      if (editingId) {
        await updateUsuario(editingId, { nombre: nombre.trim(), correo: correo.trim().toLowerCase(), rol });
        toast.success('Usuario actualizado', { description: nombre.trim() });
      } else {
        await addUsuario({ nombre: nombre.trim(), correo: correo.trim().toLowerCase(), rol });
        toast.success('Usuario creado', { description: nombre.trim() });
      }
      setDialogOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error(editingId ? 'No se pudo actualizar el usuario' : 'No se pudo crear el usuario', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const handleToggleEstado = async (id: string, estadoActual: EstadoUsuarioIaAcademy) => {
    setTogglingId(id);
    try {
      await toggleEstadoUsuario(id, estadoActual);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo actualizar el estado del usuario', { description: message });
    } finally {
      setTogglingId(null);
    }
  };

  // La confirmación ya la muestra ExcelTable (ConfirmDialog integrado) antes de llamar esto.
  const handleEliminarUsuario = async (usuario: UsuarioIaAcademy) => {
    try {
      await removeUsuario(usuario.id);
      toast.success('Usuario eliminado', { description: usuario.nombre });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo eliminar el usuario', { description: message });
    }
  };

  return (
    <div className="flex flex-col h-full gap-4 min-w-fit">
      {/* El título "Gestión de usuarios" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). Toolbar unificada en una sola fila, mismo patrón que Empresas: buscador y
          filtros a la izquierda (blancos, alto por defecto h-10), acción a la derecha. */}
      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <FiltrosDesplegable
            activos={(busqueda.trim() ? 1 : 0) + (estadoFiltro !== 'all' ? 1 : 0) + (rolFiltro !== 'all' ? 1 : 0)}
            onLimpiar={() => { setBusqueda(''); setEstadoFiltro('all'); setRolFiltro('all'); }}
          >
            <CampoFiltro etiqueta="Buscar">
              <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Nombre o correo…" ancho="completo" />
            </CampoFiltro>
            <CampoFiltro etiqueta="Estado">
              <SelectorFiltro
                valor={estadoFiltro}
                onChange={setEstadoFiltro}
                valorTodos="all"
                todos="Todos los estados"
                etiqueta="Filtrar por estado"
                opciones={ESTADOS_USUARIO_IA_ACADEMY.map((e) => ({ value: e, label: e }))}
                ancho="w-full"
              />
            </CampoFiltro>
            <CampoFiltro etiqueta="Rol">
              <SelectorFiltro
                valor={rolFiltro}
                onChange={setRolFiltro}
                valorTodos="all"
                todos="Todos los roles"
                etiqueta="Filtrar por rol"
                opciones={ROLES_USUARIO_IA_ACADEMY.map((r) => ({ value: r, label: r }))}
                ancho="w-full"
              />
            </CampoFiltro>
          </FiltrosDesplegable>

          <div className="flex flex-wrap items-center gap-2">
            <MenuVistaTabla columnas={usuariosColumns} preferencias={vista} />
            <Button className="gap-1.5" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Nuevo usuario
            </Button>
          </div>
        </div>
      </StickyToolbar>

      <div className="flex-1 min-h-0">
        {cargando ? (
          <EsqueletoTabla filas={8} columnas={6} />
        ) : (
          <div className="h-full animate-in fade-in-0 duration-500">
            <ExcelTable
              data={rows}
              columns={usuariosColumns}
              vista={vista}
              onEdit={(u) => openEdit(u.id)}
              onDelete={handleEliminarUsuario}
              deleteConfirmTitle="Eliminar usuario"
              deleteConfirmDescription={(u) => `¿Eliminar a ${u.nombre} de la gestión de usuarios de IA Academy?`}
              headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
              headerInverted
              renderExtraActions={(u) => (
                <DropdownMenuItem
                  className="cursor-pointer gap-2"
                  disabled={togglingId === u.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleEstado(u.id, u.estado);
                  }}
                >
                  {togglingId === u.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : u.estado === 'Activo' ? (
                    <UserX className="h-3.5 w-3.5 text-muted-foreground" />
                  ) : (
                    <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>{u.estado === 'Activo' ? 'Desactivar' : 'Activar'}</span>
                </DropdownMenuItem>
              )}
            />
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[440px] min-w-0">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Editar usuario' : 'Nuevo usuario'}</DialogTitle>
            <DialogDescription>Crea un usuario con rol Admin o Trainer.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="usuario-nombre" className="text-xs">Nombre</Label>
              <Input
                id="usuario-nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Nombre completo"
                className={errors.nombre ? 'border-destructive focus-visible:ring-destructive' : undefined}
              />
              {errors.nombre && (
                <p className="flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="h-3 w-3" />
                  {errors.nombre}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="usuario-correo" className="text-xs">Correo</Label>
              <Input
                id="usuario-correo"
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="nombre.apellido@campuslands.com"
                className={errors.correo ? 'border-destructive focus-visible:ring-destructive' : undefined}
              />
              {errors.correo && (
                <p className="flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="h-3 w-3" />
                  {errors.correo}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="usuario-rol" className="text-xs">Rol</Label>
              <Select value={rol} onValueChange={(v) => setRol(v as RolUsuarioIaAcademy)}>
                <SelectTrigger id="usuario-rol">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES_USUARIO_IA_ACADEMY.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button onClick={handleGuardar} disabled={guardando}>
              {guardando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar usuario
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
