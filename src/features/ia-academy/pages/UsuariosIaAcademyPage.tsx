import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, AlertCircle, Loader2, UserCheck, UserX, Settings, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ColumnConfig } from '@/types';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { useData } from '@/contexts/DataContext';
import { RoleSlug, ROLE_LABELS } from '@/lib/permissions';
import {
  ROLES_USUARIO_IA_ACADEMY,
  ESTADOS_USUARIO_IA_ACADEMY,
  ROL_USUARIO_COLOR,
  ESTADO_USUARIO_COLOR,
  RolUsuarioIaAcademy,
  EstadoUsuarioIaAcademy,
  UsuarioIaAcademy,
} from '../data/usuariosIaAcademyData';
import { useUsuariosIaAcademy, addUsuario, updateUsuario, toggleEstadoUsuario, removeUsuario } from '../data/usuariosIaAcademyStore';

const MES_ABREV = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// Roles con acceso amplio a toda la app: alguien con uno de estos roles NO debe listarse aquí
// aunque también tenga 'ia-academy' asignado — este apartado es para el equipo propio del área.
const ROLES_EXCLUIDOS_DE_ACCESO: RoleSlug[] = ['ceo', 'dev', 'coordinador-operaciones'];

type VistaUsuarios = 'acceso' | 'roster';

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

function formatFechaCorta(date?: Date): string {
  if (!date) return '—';
  return date.toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });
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
      <span className={cn('inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold', ROL_USUARIO_COLOR[value])}>
        {value}
      </span>
    ),
  },
  {
    key: 'estado',
    header: 'Estado',
    render: (value: EstadoUsuarioIaAcademy) => (
      <span className={cn('inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold', ESTADO_USUARIO_COLOR[value])}>
        {value}
      </span>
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

/** Fila de la vista "Acceso real": personas de allowed_users con el rol global 'ia-academy'. */
interface AccesoRow {
  id: string;
  nombre: string;
  correo: string;
  roles: RoleSlug[];
  creadoDate: Date | null;
}

const accesoColumns: ColumnConfig<AccesoRow>[] = [
  {
    key: 'nombre',
    header: 'Usuario',
    render: (_value, row) => (
      <div className="min-w-[180px]">
        <p className="font-semibold text-foreground truncate">{row.nombre || row.correo}</p>
        <p className="text-xs text-muted-foreground truncate">{row.correo}</p>
      </div>
    ),
  },
  {
    key: 'roles',
    header: 'Rol',
    render: (roles: RoleSlug[]) => (
      <div className="flex flex-wrap gap-1">
        {roles.map((r) => (
          <span
            key={r}
            className={cn(
              'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold',
              r === 'ia-academy'
                ? 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                : 'border-border bg-muted text-muted-foreground',
            )}
          >
            {ROLE_LABELS[r]}
          </span>
        ))}
      </div>
    ),
  },
  {
    key: 'creadoDate',
    header: 'Asignado desde',
    render: (value: Date | null) => formatFechaCorta(value ?? undefined),
  },
];

export default function UsuariosIaAcademyPage() {
  const navigate = useNavigate();
  const [vista, setVista] = useState<VistaUsuarios>('acceso');
  const vistaSwitchRef = useRef<HTMLDivElement>(null);
  const vistaIndicator = useHorizontalSlidingIndicator(vistaSwitchRef, vista);

  // --- Vista "Acceso real": personas con el rol global 'ia-academy' en allowed_users ---
  const { allowedUsers } = useData();
  const [busquedaAcceso, setBusquedaAcceso] = useState('');

  const accesoRows: AccesoRow[] = useMemo(() => {
    const q = busquedaAcceso.trim().toLowerCase();
    return allowedUsers
      .filter(
        (u) =>
          u.roles?.includes('ia-academy') &&
          !u.roles.some((r) => ROLES_EXCLUIDOS_DE_ACCESO.includes(r)),
      )
      .filter(
        (u) =>
          q === '' ||
          (u.nombre ?? '').toLowerCase().includes(q) ||
          (u.email ?? u.id).toLowerCase().includes(q),
      )
      .map((u) => ({
        id: u.id,
        nombre: u.nombre ?? '',
        correo: u.email ?? u.id,
        roles: u.roles,
        creadoDate: u.createdAt ?? null,
      }));
  }, [allowedUsers, busquedaAcceso]);

  // --- Vista "Roster": trainers/admins propios del área (ia_academy_usuarios) ---
  // Esta colección alimenta trainerScope.ts (qué formaciones/estudiantes ve cada trainer) y
  // es independiente del acceso real a la app — por eso sigue con su propio CRUD completo.
  const usuarios = useUsuariosIaAcademy();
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
    <div className="flex flex-col h-full gap-4">
      {/* El título "Gestión de usuarios" ya no se repite aquí: lo muestra la barra superior
          (TopNavbar). Dos vistas distintas comparten esta página: "Acceso real" (quién tiene
          hoy el rol global 'ia-academy' en Configuración — de solo lectura, se administra desde
          allá) y "Roster de trainers" (la lista propia del área que alimenta trainerScope.ts
          para restringir qué ve cada trainer — mantiene su CRUD completo, es independiente del
          acceso real a la app). */}
      <div
        ref={vistaSwitchRef}
        className="relative flex h-10 w-fit shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm"
      >
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 rounded-md bg-primary transition-[left,width] duration-300 ease-out"
          style={{ left: vistaIndicator.style.left, width: vistaIndicator.style.width, opacity: vistaIndicator.style.opacity }}
        />
        <button
          type="button"
          ref={(el) => vistaIndicator.registerItem('acceso', el)}
          onClick={() => setVista('acceso')}
          aria-pressed={vista === 'acceso'}
          className={cn(
            'relative z-10 flex h-full items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors',
            vista === 'acceso' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <ShieldCheck className="h-4 w-4" />
          Acceso Real ({accesoRows.length})
        </button>
        <button
          type="button"
          ref={(el) => vistaIndicator.registerItem('roster', el)}
          onClick={() => setVista('roster')}
          aria-pressed={vista === 'roster'}
          className={cn(
            'relative z-10 flex h-full items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors',
            vista === 'roster' ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Users className="h-4 w-4" />
          Roster de Trainers
        </button>
      </div>

      {vista === 'acceso' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="relative min-w-[220px] max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busquedaAcceso}
                onChange={(e) => setBusquedaAcceso(e.target.value)}
                placeholder="Buscar por nombre o correo..."
                className="pl-9 bg-card"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              className="gap-1.5 bg-card"
              onClick={() => navigate('/configuracion/usuarios')}
            >
              <Settings className="h-4 w-4" />
              Gestionar en Configuración
            </Button>
          </div>

          <p className="text-xs text-muted-foreground -mt-2">
            Personas con el rol "IA Academy" asignado en Configuración (excluye CEO, DEV y Coordinador de Operaciones).
            Para agregar, cambiar el rol o quitar acceso, hazlo desde Configuración → Usuarios.
          </p>

          <div className="flex-1 min-h-0">
            <ExcelTable
              data={accesoRows}
              columns={accesoColumns}
              headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
              headerInverted
            />
          </div>
        </>
      ) : (
        <>
          {/* Toolbar unificada en una sola fila, mismo patrón que Empresas: buscador y
              filtros a la izquierda (blancos, alto por defecto h-10), acción a la derecha. */}
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[180px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar..."
                  className="pl-9 bg-card"
                />
              </div>

              <Select value={estadoFiltro} onValueChange={setEstadoFiltro}>
                <SelectTrigger className="w-[130px] bg-card">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {ESTADOS_USUARIO_IA_ACADEMY.map((e) => (
                    <SelectItem key={e} value={e}>
                      {e}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={rolFiltro} onValueChange={setRolFiltro}>
                <SelectTrigger className="w-[130px] bg-card">
                  <SelectValue placeholder="Rol" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {ROLES_USUARIO_IA_ACADEMY.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button className="gap-1.5" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Nuevo usuario
            </Button>
          </div>

          <div className="flex-1 min-h-0">
            <ExcelTable
              data={rows}
              columns={usuariosColumns}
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
        </>
      )}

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
