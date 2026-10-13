import { useMemo, useState } from 'react';
import { Plus, Trash2, Loader2, Pencil, UserCog, ArrowUpDown, Download, MoreVertical, Check } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { columnasVisibles } from '@/lib/preferenciasTabla';
import type { ColumnConfig } from '@/types';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable } from '@/components/shared/filtros/ControlesFiltro';
import { RoleSlug, ROLE_LABELS, ALL_ROLES, canEditUser, isCoordinadorOperacionesOnly } from '@/lib/permissions';

interface UserPermission {
    id: string;
    email: string;
    nombre?: string;
    roles: RoleSlug[];
    isCotizador: boolean;
    adminUsuariosIaAcademy?: boolean;
    adminUsuariosTechLeap?: boolean;
    createdAt?: Date;
}

// Colores de badge por rol (mismo estilo que usaban antes 'dev'/'fullservice'), ciclados
// para los roles nuevos — puramente visual, no afecta la lógica de permisos.
const ROLE_BADGE_CLASSES: Record<RoleSlug, string> = {
  dev: 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  ceo: 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  'coordinador-operaciones': 'border-orange-400/40 bg-orange-500/10 text-orange-700 dark:text-orange-300',
  fullservice: 'border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  'fullservice-desarrollo': 'border-indigo-400/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  'ia-academy': 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  'tech-leap': 'border-cyan-400/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
  formacion: 'border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300',
  'area-ti': 'border-blue-400/40 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  'area-cartera': 'border-teal-400/40 bg-teal-500/10 text-teal-700 dark:text-teal-300',
  'area-gerencia': 'border-lime-400/40 bg-lime-500/10 text-lime-700 dark:text-lime-300',
  hubux: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
};

const EMAIL_DOMAIN = '@campuslands.com';

// Convierte "Gustavo Navarro" en un usuario de correo tipo "gustavo.navarro"
// (solo minúsculas, sin acentos ni caracteres especiales).
function suggestEmailLocalPart(nombreCompleto: string): string {
  return nombreCompleto
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // quita acentos
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join('.')
    .replace(/[^a-z0-9.]/g, '');
}

type SortOption = 'date-desc' | 'date-asc' | 'name-asc' | 'name-desc';


// "john.doe@example.com" -> "John Doe"
function getDisplayName(email: string): string {
  const localPart = email.split('@')[0] || email;
  return localPart
    .split(/[.\-_]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || email;
}

function getUserDisplayName(user: UserPermission): string {
  return user.nombre?.trim() || getDisplayName(user.email || user.id);
}

function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Columnas de la tabla (para el botón «Vista»): «Usuario» identifica la fila y no se oculta; «Acción» siempre se muestra y no figura aquí. */
const COLUMNAS_VISTA_USUARIOS: ColumnConfig<unknown>[] = [
  { key: 'usuario', header: 'Usuario' },
  { key: 'permisos', header: 'Permisos' },
  { key: 'asignadoPor', header: 'Asignado Por' },
  { key: 'fechaAsignacion', header: 'Fecha Asignación' },
];

function formatAssignedDate(date?: Date): string {
  if (!date) return '—';
  return date.toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });
}

// Muestra el motivo real (nuestros mensajes de permisos, o el de Firestore) en vez de un
// "no se pudo" genérico que no dice nada — y siempre deja el detalle completo en consola.
function describeUserActionError(error: unknown, fallback: string): string {
  console.error(error);
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Selector de rol — rediseño minimalista (feedback: la versión anterior tenía 3 secciones
 * separadas con encabezados largos (una de ellas para un solo rol), una casilla + una insignia
 * de texto + un ícono de color distinto por fila (llamaba la atención que "FullService" se
 * viera distinto a las demás) repetidos en cada fila para lo que es, en el fondo, una sola
 * lista de opciones. Ahora es una única lista de filas idénticas entre sí (mismo estilo, sin
 * ícono ni insignia) donde toda la fila es el control: un clic la selecciona, sin casilla de
 * verificación. Cada persona tiene un único rol (no varios a la vez): elegir uno reemplaza
 * cualquier otro ya elegido — por eso `selected` nunca tiene más de un elemento, aunque siga
 * siendo un arreglo para no tener que tocar el resto del sistema de permisos (que sigue
 * modelando `roles` como lista, por si hace falta volver a permitir más de uno).
 */
function RolePicker({
  roles, selected, onChange,
}: {
  roles: RoleSlug[];
  selected: RoleSlug[];
  onChange: (roles: RoleSlug[]) => void;
}) {
  const select = (role: RoleSlug) => {
    onChange(selected[0] === role ? [] : [role]);
  };

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <div className="divide-y divide-border/60">
        {roles.map((role) => {
          const checked = selected.includes(role);
          return (
            <button
              key={role}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => select(role)}
              className={cn(
                'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors',
                checked ? 'bg-primary/10' : 'hover:bg-muted/50'
              )}
            >
              <span className={cn('flex-1 truncate', checked ? 'font-medium text-foreground' : 'text-foreground/90')}>
                {ROLE_LABELS[role]}
              </span>
              {checked && <Check className="h-4 w-4 shrink-0 text-primary" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function UsuariosTab() {
  const { allowedUsers, addAllowedUser, updateAllowedUser, removeAllowedUser } = useData();
  const { canManageUsers, roles: currentUserRoles } = useAuth();

  const [newUserNombre, setNewUserNombre] = useState('');
  const [newPermissions, setNewPermissions] = useState<{ roles: RoleSlug[], isCotizador: boolean }>({
    roles: ['fullservice'],
    isCotizador: false
  });
  const [isSaving, setIsSaving] = useState(false);
  // Un Coordinador de Operaciones "puro" no puede otorgarle (ni conservarle) el rol CEO
  // a nadie — se le oculta esa opción del selector, coherente con firestore.rules.
  const selectableRoles = isCoordinadorOperacionesOnly(currentUserRoles)
    ? ALL_ROLES.filter((r) => r !== 'ceo')
    : ALL_ROLES;

  // Estado para edición de usuario
  const [editingUser, setEditingUser] = useState<UserPermission | null>(null);

  // Estado para edición de información (nombre)
  const [editingInfoUser, setEditingInfoUser] = useState<UserPermission | null>(null);
  const [editInfoNombre, setEditInfoNombre] = useState('');
  const [isSavingInfo, setIsSavingInfo] = useState(false);

  // Estados para la tabla de Usuarios y Roles
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('date-desc');
  const [roleFilter, setRoleFilter] = useState<Set<RoleSlug>>(new Set());
  const [cotizadorFilter, setCotizadorFilter] = useState(false);
  const [removeUserTarget, setRemoveUserTarget] = useState<string | null>(null);
  const [userPage, setUserPage] = useState(1);
  const vista = usePreferenciasTabla('configuracion:tabla:usuarios');
  const USERS_PER_PAGE = 10;

  const newUserEmailLocal = suggestEmailLocalPart(newUserNombre);
  const newUserEmail = newUserEmailLocal ? `${newUserEmailLocal}${EMAIL_DOMAIN}` : '';
  // Dos personas con el mismo nombre generarían el mismo correo (= mismo ID de documento):
  // sin este chequeo, dar de alta a la segunda sobrescribiría en silencio el acceso de la primera.
  // Mientras se guarda, el alta en curso ya figura en `allowedUsers` (Firestore la muestra en local antes de confirmarla):
  // no se valida como repetida hasta que el guardado termine.
  const newUserEmailTaken = !isSaving && !!newUserEmail
    && allowedUsers.some(u => (u.email || u.id).toLowerCase() === newUserEmail.toLowerCase());

  const handleAddAllowedUser = async () => {
    if (!newUserNombre.trim() || !newUserEmailLocal || newUserEmailTaken || isSaving) return;
    setIsSaving(true);
    try {
      await addAllowedUser(newUserEmail, newUserNombre, newPermissions);
      setNewUserNombre('');
      setNewPermissions({ roles: ['fullservice'], isCotizador: false });
      setIsAddDialogOpen(false);
      toast.success("Acceso Concedido", { description: `${newUserEmail} ya puede ingresar con su cuenta de Google o Microsoft de Campuslands.` });
    } catch (error) {
      toast.error("Error", { description: describeUserActionError(error, "No se pudo autorizar al usuario.") });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveUser = (email: string) => {
    setRemoveUserTarget(email);
  };

  const confirmRemoveUser = async () => {
    if (!removeUserTarget) return;
    const email = removeUserTarget;
    try {
      await removeAllowedUser(email);
      toast.success("Acceso Revocado", { description: "El usuario ya no tiene acceso al sistema." });
    } catch (error) {
      toast.error("Error", { description: describeUserActionError(error, "No se pudo revocar el acceso.") });
    }
  };

  const openEditInfoDialog = (user: UserPermission) => {
    setEditingInfoUser(user);
    setEditInfoNombre(getUserDisplayName(user));
  };

  const editInfoCanSave = !!editingInfoUser && !!editInfoNombre.trim();

  const handleSaveUserInfo = async () => {
    if (!editingInfoUser || !editInfoCanSave) return;
    setIsSavingInfo(true);
    try {
      const nombre = editInfoNombre.trim();
      if (nombre !== (editingInfoUser.nombre?.trim() || '')) {
        await updateAllowedUser(editingInfoUser.id, { nombre });
      }
      setEditingInfoUser(null);
      toast.success("Guardado", { description: "Información actualizada correctamente." });
    } catch (error) {
      toast.error("Error", { description: describeUserActionError(error, "No se pudo actualizar la información del usuario.") });
    } finally {
      setIsSavingInfo(false);
    }
  };

  const [isSavingPermissions, setIsSavingPermissions] = useState(false);

  const handleSavePermissions = async () => {
    if (!editingUser || editingUser.roles.length === 0) return;
    setIsSavingPermissions(true);
    try {
      await updateAllowedUser(editingUser.id, {
        roles: editingUser.roles,
        isCotizador: editingUser.isCotizador,
        // La marca solo tiene sentido con el rol de su área: si se le quita el rol, se apaga también.
        adminUsuariosIaAcademy: editingUser.roles.includes('ia-academy') && editingUser.adminUsuariosIaAcademy === true,
        adminUsuariosTechLeap: editingUser.roles.includes('tech-leap') && editingUser.adminUsuariosTechLeap === true,
      });
      setEditingUser(null);
      toast.success("Guardado", { description: "Permisos actualizados correctamente." });
    } catch (error) {
      toast.error("Error", { description: describeUserActionError(error, "No se pudieron actualizar los permisos.") });
    } finally {
      setIsSavingPermissions(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();

    return allowedUsers.filter(user => {
      const displayName = getUserDisplayName(user);
      const matchesSearch = !query
        || displayName.toLowerCase().includes(query)
        || (user.email || user.id).toLowerCase().includes(query);
      const matchesRole = roleFilter.size === 0 || user.roles.some(r => roleFilter.has(r));
      const matchesCotizador = !cotizadorFilter || user.isCotizador;
      return matchesSearch && matchesRole && matchesCotizador;
    });
  }, [allowedUsers, userSearch, roleFilter, cotizadorFilter]);

  const sortedUsers = useMemo(() => {
    const list = [...filteredUsers];
    list.sort((a, b) => {
      switch (sortOption) {
        case 'name-asc':
          return getUserDisplayName(a).localeCompare(getUserDisplayName(b));
        case 'name-desc':
          return getUserDisplayName(b).localeCompare(getUserDisplayName(a));
        case 'date-asc':
          return (a.createdAt?.getTime() || 0) - (b.createdAt?.getTime() || 0);
        case 'date-desc':
        default:
          return (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0);
      }
    });
    return list;
  }, [filteredUsers, sortOption]);

  const totalUserPages = Math.max(1, Math.ceil(sortedUsers.length / USERS_PER_PAGE));
  const currentUserPage = Math.min(userPage, totalUserPages);
  const userStartIndex = (currentUserPage - 1) * USERS_PER_PAGE;
  const userEndIndex = Math.min(userStartIndex + USERS_PER_PAGE, sortedUsers.length);
  const paginatedUsers = sortedUsers.slice(userStartIndex, userEndIndex);

  // Neutraliza inyección de fórmulas CSV (=, +, -, @ al inicio de una celda) antes de exportar.
  const csvSafe = (value: string): string => (/^[=+\-@]/.test(value) ? `'${value}` : value);

  const handleExportUsersCsv = () => {
    const header = ['Nombre', 'Correo', 'Rol', 'Acceso Cotizador', 'Fecha Asignacion'];
    const rows = sortedUsers.map(user => [
      csvSafe(getUserDisplayName(user)),
      user.email || user.id,
      user.roles.length > 0 ? user.roles.map(r => ROLE_LABELS[r]).join(' + ') : 'Sin rol',
      user.isCotizador ? 'Si' : 'No',
      formatAssignedDate(user.createdAt)
    ]);
    const csv = [header, ...rows].map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'usuarios_y_roles.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  // Vista elegida: qué columnas se dibujan y cuánto relleno llevan las filas.
  const columnasQueSeVen = columnasVisibles(COLUMNAS_VISTA_USUARIOS, vista.ocultas);
  const seVe = (clave: string) => columnasQueSeVen.some((c) => c.key === clave);
  const cabecera = vista.densidad === 'compacta' ? 'h-9' : '';
  const celda = vista.densidad === 'compacta' ? 'py-2' : '';

  return (
      <div className="h-full flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <FiltrosDesplegable
              activos={(userSearch.trim() ? 1 : 0) + (roleFilter.size > 0 ? 1 : 0) + (cotizadorFilter ? 1 : 0)}
              onLimpiar={() => { setUserSearch(''); setRoleFilter(new Set()); setCotizadorFilter(false); setUserPage(1); }}
            >
              <CampoFiltro etiqueta="Buscar">
                <BuscadorFiltro valor={userSearch} onChange={(v) => { setUserSearch(v); setUserPage(1); }} placeholder="Nombre o correo…" ancho="completo" />
              </CampoFiltro>
              <CampoFiltro etiqueta="Rol">
                <div className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-md border bg-card p-2.5">
                  {ALL_ROLES.map((r) => (
                    <label key={r} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                      <Checkbox
                        checked={roleFilter.has(r)}
                        onCheckedChange={(checked) => {
                          setRoleFilter((prev) => {
                            const next = new Set(prev);
                            if (checked) next.add(r); else next.delete(r);
                            return next;
                          });
                          setUserPage(1);
                        }}
                      />
                      {ROLE_LABELS[r]}
                    </label>
                  ))}
                </div>
              </CampoFiltro>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <Checkbox checked={cotizadorFilter} onCheckedChange={(checked) => { setCotizadorFilter(!!checked); setUserPage(1); }} />
                Solo con acceso Cotizador
              </label>
            </FiltrosDesplegable>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 gap-2 bg-card">
                  <ArrowUpDown className="h-4 w-4" />
                  Ordenar
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setSortOption('date-desc')}>Más recientes primero</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSortOption('date-asc')}>Más antiguos primero</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSortOption('name-asc')}>Nombre (A-Z)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSortOption('name-desc')}>Nombre (Z-A)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <MenuVistaTabla columnas={COLUMNAS_VISTA_USUARIOS} preferencias={vista} />
            <Button variant="outline" className="h-10 gap-2 bg-card" onClick={handleExportUsersCsv}>
              <Download className="h-4 w-4" />
              Exportar
            </Button>

            {canManageUsers && (
              <Button className="h-10 gap-2" onClick={() => setIsAddDialogOpen(true)}>
                <Plus className="h-4 w-4" />
                Agregar Usuario
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col bg-card rounded-lg border border-border overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow>
                  <TableHead className={cabecera}>Usuario</TableHead>
                  {seVe('permisos') && <TableHead className={cn('text-center', cabecera)}>Permisos</TableHead>}
                  {seVe('asignadoPor') && <TableHead className={cabecera}>Asignado Por</TableHead>}
                  {seVe('fechaAsignacion') && <TableHead className={cabecera}>Fecha Asignación</TableHead>}
                  <TableHead className={cn('w-10 text-right', cabecera)}>Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedUsers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={columnasQueSeVen.length + 1} className="text-center py-10 text-sm text-muted-foreground">
                      No se encontraron usuarios.
                    </TableCell>
                  </TableRow>
                )}
                {paginatedUsers.map(user => {
                  const displayName = getUserDisplayName(user);
                  const canEditThisUser = canEditUser(currentUserRoles, user.roles);
                  return (
                    <TableRow key={user.id}>
                      <TableCell className={celda}>
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0 font-bold text-xs shadow-xs overflow-hidden">
                            {user.fotoUrl ? (
                              <img src={user.fotoUrl} alt={displayName} className="h-full w-full object-cover" />
                            ) : (
                              getInitials(displayName)
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
                            <p className="text-xs text-muted-foreground truncate">{user.email || user.id}</p>
                          </div>
                        </div>
                      </TableCell>
                      {seVe('permisos') && (
                      <TableCell className={celda}>
                        <div className="flex flex-wrap justify-center gap-1.5">
                          {user.roles.map(r => (
                            <Badge key={r} variant="outline" title={ROLE_LABELS[r]} className={cn('w-28 justify-center rounded-md', ROLE_BADGE_CLASSES[r])}>
                              <span className="min-w-0 truncate">{ROLE_LABELS[r]}</span>
                            </Badge>
                          ))}
                          {user.isCotizador && (
                            <Badge variant="outline" className="w-28 justify-center rounded-md border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                              <span className="min-w-0 truncate">Cotizador</span>
                            </Badge>
                          )}
                          {user.roles.length === 0 && !user.isCotizador && (
                            <Badge variant="outline" className="w-28 justify-center rounded-md text-muted-foreground">
                              <span className="min-w-0 truncate">Sin permisos</span>
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      )}
                      {seVe('asignadoPor') && <TableCell className={cn('text-sm text-muted-foreground', celda)}>Admin</TableCell>}
                      {seVe('fechaAsignacion') && (
                        <TableCell className={cn('text-sm text-muted-foreground whitespace-nowrap', celda)}>
                          {formatAssignedDate(user.createdAt)}
                        </TableCell>
                      )}
                      <TableCell className={cn('text-right', celda)}>
                        {canManageUsers && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                disabled={!canEditThisUser}
                                title={canEditThisUser ? "Más acciones" : "No puedes editar al CEO"}
                                aria-label="Más acciones"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEditInfoDialog(user)}>
                                <UserCog className="h-3.5 w-3.5 mr-2" />
                                Editar Información
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setEditingUser(user)}>
                                <Pencil className="h-3.5 w-3.5 mr-2" />
                                Editar permisos
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => handleRemoveUser(user.id)}>
                                <Trash2 className="h-3.5 w-3.5 mr-2" />
                                Revocar acceso
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <PaginationBar
            page={currentUserPage}
            totalPages={totalUserPages}
            totalItems={sortedUsers.length}
            startIndex={userStartIndex}
            endIndex={userEndIndex}
            onPageChange={setUserPage}
            itemLabel="usuarios"
            compact
          />
        </div>

        {/* Modal de Nuevo Usuario */}
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogContent className="sm:max-w-[425px] min-w-0 max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Agregar Usuario</DialogTitle>
              <DialogDescription>Autoriza el acceso de un nuevo usuario al sistema.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-2 min-w-0">
              <div className="space-y-1.5 min-w-0">
                <Label htmlFor="new-user-nombre" className="text-xs">Nombre y apellido</Label>
                <Input
                  id="new-user-nombre"
                  name="new-user-nombre"
                  placeholder="Nombre y apellido"
                  value={newUserNombre}
                  onChange={(e) => setNewUserNombre(e.target.value)}
                  className="bg-background h-9"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <Label className="text-xs">Correo</Label>
                <p
                  className={cn(
                    "h-9 w-full min-w-0 flex items-center px-3 rounded-md border bg-muted/40 text-sm truncate",
                    newUserEmailTaken ? "text-destructive border-destructive/50" : "text-muted-foreground"
                  )}
                >
                  {newUserEmail || `nombre.apellido${EMAIL_DOMAIN}`}
                </p>
                {newUserEmailTaken && (
                  <p className="text-xs text-destructive">
                    Ya existe un usuario con este correo — edítalo desde la lista en vez de crear uno nuevo.
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Rol</Label>
                <RolePicker
                  roles={selectableRoles}
                  selected={newPermissions.roles}
                  onChange={(roles) => setNewPermissions({ ...newPermissions, roles })}
                />
                <p className="text-xs text-muted-foreground">
                  Cada usuario tiene un único rol asignado.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="perm-cot"
                  checked={newPermissions.isCotizador}
                  onCheckedChange={(checked) => setNewPermissions({...newPermissions, isCotizador: checked})}
                />
                <Label htmlFor="perm-cot" className="text-xs cursor-pointer">Acceso Cotizador</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
              <Button
                onClick={handleAddAllowedUser}
                disabled={
                  !newUserNombre.trim()
                  || !newUserEmailLocal
                  || newUserEmailTaken
                  || newPermissions.roles.length === 0
                  || isSaving
                }
              >
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
                Agregar Usuario
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal de Edición de Información (nombre y contraseña) */}
        {editingInfoUser && (
          <Dialog open={!!editingInfoUser} onOpenChange={(open) => !open && setEditingInfoUser(null)}>
            <DialogContent className="sm:max-w-[425px] min-w-0">
              <DialogHeader>
                <DialogTitle>Editar Información</DialogTitle>
                <DialogDescription className="break-all">
                  Modifica el nombre de {editingInfoUser.email || editingInfoUser.id}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-info-nombre" className="text-xs">Nombre</Label>
                  <Input
                    id="edit-info-nombre"
                    placeholder="Nombre del usuario"
                    value={editInfoNombre}
                    onChange={(e) => setEditInfoNombre(e.target.value)}
                    className="bg-background h-9"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditingInfoUser(null)}>Cancelar</Button>
                <Button onClick={handleSaveUserInfo} disabled={!editInfoCanSave || isSavingInfo}>
                  {isSavingInfo && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                  Guardar Cambios
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        {/* Modal de Edición de Permisos */}
        {editingUser && (
          <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
            <DialogContent className="sm:max-w-[425px] min-w-0">
              <DialogHeader>
                <DialogTitle>Editar Permisos</DialogTitle>
                <DialogDescription className="break-all">
                  Modifica los permisos para {editingUser.email || editingUser.id}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Rol</Label>
                  <RolePicker
                    roles={selectableRoles}
                    selected={editingUser.roles}
                    onChange={(roles) => setEditingUser({ ...editingUser, roles })}
                  />
                  <p className="text-xs text-muted-foreground">
                    Cada usuario tiene un único rol asignado.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                    <Switch
                        id="edit-perm-cot"
                        checked={editingUser.isCotizador}
                        onCheckedChange={(checked) => setEditingUser({...editingUser, isCotizador: checked})}
                    />
                    <Label htmlFor="edit-perm-cot" className="text-xs cursor-pointer">Acceso Cotizador</Label>
                </div>
                {editingUser.roles.includes('ia-academy') && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id="edit-perm-admin-ia"
                      checked={editingUser.adminUsuariosIaAcademy === true}
                      onCheckedChange={(checked) => setEditingUser({ ...editingUser, adminUsuariosIaAcademy: checked })}
                    />
                    <Label htmlFor="edit-perm-admin-ia" className="text-xs cursor-pointer">Administra «Usuarios» de IA Academy</Label>
                  </div>
                )}
                {editingUser.roles.includes('tech-leap') && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id="edit-perm-admin-tl"
                      checked={editingUser.adminUsuariosTechLeap === true}
                      onCheckedChange={(checked) => setEditingUser({ ...editingUser, adminUsuariosTechLeap: checked })}
                    />
                    <Label htmlFor="edit-perm-admin-tl" className="text-xs cursor-pointer">Administra «Usuarios» de Tech Leap</Label>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditingUser(null)}>Cancelar</Button>
                <Button disabled={editingUser.roles.length === 0 || isSavingPermissions} onClick={handleSavePermissions}>
                  {isSavingPermissions && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                  Guardar Cambios
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        <ConfirmDialog
          open={!!removeUserTarget}
          onOpenChange={(open) => { if (!open) setRemoveUserTarget(null); }}
          title="Revocar acceso"
          description={`¿Revocar acceso al usuario ${removeUserTarget}?`}
          confirmLabel="Revocar acceso"
          onConfirm={confirmRemoveUser}
        />
      </div>
  );
}
