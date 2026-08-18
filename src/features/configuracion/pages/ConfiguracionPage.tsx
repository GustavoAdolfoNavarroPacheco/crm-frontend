import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Plus, Trash2, Loader2, Target, ShieldCheck, Pencil, UserCog,
  Search, ArrowUpDown, SlidersHorizontal, Download, MoreVertical
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useData } from '@/contexts/DataContext';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { CatalogManager } from '@/features/configuracion/components/CatalogManager';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { PaginationBar } from '@/components/ui/pagination-bar';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';

const meses = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const availableYears = ['2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030'];

interface UserPermission {
    id: string;
    email: string;
    nombre?: string;
    modifyLocal: boolean;
    modifyInternational: boolean;
    isCotizador: boolean;
    createdAt?: Date;
}

type SortOption = 'date-desc' | 'date-asc' | 'name-asc' | 'name-desc';

const VALID_TABS = ['categorias', 'sectores', 'ciudades', 'estados', 'comerciales', 'lineas', 'metas', 'usuarios'] as const;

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

function formatAssignedDate(date?: Date): string {
  if (!date) return '—';
  return date.toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });
}

export default function ConfiguracionPage() {
  const {
    categorias, addCategoria, updateCategoria, deleteCategoria,
    sectores, addSector, updateSector, deleteSector,
    ciudades, addCiudad, updateCiudad, deleteCiudad,
    estados, addEstado, updateEstado, deleteEstado,
    comerciales, addComercial, updateComercial, deleteComercial,
    lineas, addLinea, updateLinea, deleteLinea,
    metas, addMeta, deleteMeta,
    allowedUsers, addAllowedUser, updateAllowedUser, removeAllowedUser, sendPasswordReset
  } = useData();
  const { isMarianaOrHector } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { tab } = useParams<{ tab: string }>();
  const activeTab = (VALID_TABS as readonly string[]).includes(tab || '') ? (tab as string) : 'categorias';

  // Estados para Nueva Meta
  const [newMetaMes, setNewMetaMes] = useState('1'); // Febrero por defecto
  const [newMetaAnio, setNewMetaAnio] = useState('2026');
  const [newMetaTipo, setNewMetaTipo] = useState<'facturacion' | 'recaudo'>('facturacion');
  const [newMetaValor, setNewMetaValor] = useState(0);

  const [newUserNombre, setNewUserNombre] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPasswordConfirm, setNewUserPasswordConfirm] = useState('');
  const [newPermissions, setNewPermissions] = useState({
    modifyLocal: false,
    modifyInternational: false,
    isCotizador: false
  });
  const [isSaving, setIsSaving] = useState(false);

  // Estado para edición de usuario
  const [editingUser, setEditingUser] = useState<UserPermission | null>(null);

  // Estado para edición de información (nombre + contraseña)
  const [editingInfoUser, setEditingInfoUser] = useState<UserPermission | null>(null);
  const [editInfoNombre, setEditInfoNombre] = useState('');
  const [editInfoPassword, setEditInfoPassword] = useState('');
  const [editInfoPasswordConfirm, setEditInfoPasswordConfirm] = useState('');
  const [isSavingInfo, setIsSavingInfo] = useState(false);

  // Estados para la tabla de Usuarios y Roles
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('date-desc');
  const [permissionFilter, setPermissionFilter] = useState<{ modifyLocal: boolean; isCotizador: boolean }>({
    modifyLocal: false,
    isCotizador: false
  });
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [userPage, setUserPage] = useState(1);
  const USERS_PER_PAGE = 8;

  const newUserPasswordMismatch = !!newUserPassword && !!newUserPasswordConfirm && newUserPassword !== newUserPasswordConfirm;

  const handleAddAllowedUser = async () => {
    if (!newUserNombre.trim() || !newUserEmail.trim() || !newUserEmail.includes('@') || !newUserPassword.trim()) return;
    if (newUserPassword !== newUserPasswordConfirm) return;
    setIsSaving(true);
    try {
      const result = await addAllowedUser(newUserEmail, newUserPassword, newUserNombre, newPermissions);
      const authorizedEmail = newUserEmail;
      setNewUserNombre('');
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserPasswordConfirm('');
      setNewPermissions({ modifyLocal: false, modifyInternational: false, isCotizador: false });
      setIsAddDialogOpen(false);
      if (result.passwordReset) {
        toast({
          title: "Cuenta ya existente",
          description: `${authorizedEmail} ya tenía una cuenta creada, así que no se pudo establecer la contraseña ingresada. Se le envió un correo para que la restablezca.`,
        });
      } else {
        toast({ title: "Acceso Concedido", description: `El usuario ${authorizedEmail} ahora puede ingresar.` });
      }
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo autorizar al usuario." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddMeta = async () => {
    if (newMetaValor <= 0) return;
    setIsSaving(true);
    try {
      await addMeta({
        mes: newMetaMes,
        anio: newMetaAnio,
        tipo: newMetaTipo,
        valor: newMetaValor
      });
      setNewMetaValor(0);
      toast({ title: "Agregado", description: "La meta ha sido guardada." });
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo agregar la meta." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveUser = async (email: string) => {
    if (confirm(`¿Revocar acceso al usuario ${email}?`)) {
      try {
        await removeAllowedUser(email);
        setSelectedUserIds(prev => {
          const next = new Set(prev);
          next.delete(email);
          return next;
        });
        toast({ title: "Acceso Revocado", description: "El usuario ya no tiene acceso al sistema." });
      } catch (error) {
        toast({ variant: "destructive", title: "Error", description: "No se pudo revocar el acceso." });
      }
    }
  };

  // Abre el modal de "Editar Información" precargando solo el nombre; los
  // campos de contraseña arrancan vacíos (en blanco = no cambiar).
  const openEditInfoDialog = (user: UserPermission) => {
    setEditingInfoUser(user);
    setEditInfoNombre(getUserDisplayName(user));
    setEditInfoPassword('');
    setEditInfoPasswordConfirm('');
  };

  const editInfoWantsPasswordChange = !!editInfoPassword || !!editInfoPasswordConfirm;
  const editInfoPasswordMismatch = editInfoWantsPasswordChange && editInfoPassword !== editInfoPasswordConfirm;
  const editInfoCanSave = !!editingInfoUser
    && !!editInfoNombre.trim()
    && !editInfoPasswordMismatch
    && (!editInfoWantsPasswordChange || (!!editInfoPassword.trim() && !!editInfoPasswordConfirm.trim()));

  const handleSaveUserInfo = async () => {
    if (!editingInfoUser || !editInfoCanSave) return;
    setIsSavingInfo(true);
    const email = editingInfoUser.email || editingInfoUser.id;
    try {
      const nombre = editInfoNombre.trim();
      // Solo el nombre: no se tocan permisos ni ningún otro dato del usuario.
      if (nombre !== (editingInfoUser.nombre?.trim() || '')) {
        await updateAllowedUser(editingInfoUser.id, { nombre });
      }
      if (editInfoWantsPasswordChange) {
        await sendPasswordReset(email);
      }
      setEditingInfoUser(null);
      toast({
        title: "Guardado",
        description: editInfoWantsPasswordChange
          ? `Información actualizada. Se envió un correo a ${email} para establecer la nueva contraseña.`
          : "Información actualizada correctamente.",
      });
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo actualizar la información del usuario." });
    } finally {
      setIsSavingInfo(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();
    const activeFilters = Object.entries(permissionFilter).filter(([, v]) => v).map(([k]) => k);

    return allowedUsers.filter(user => {
      const displayName = getUserDisplayName(user);
      const matchesSearch = !query
        || displayName.toLowerCase().includes(query)
        || (user.email || user.id).toLowerCase().includes(query);
      const matchesFilter = activeFilters.length === 0
        || activeFilters.some(key => (user as any)[key]);
      return matchesSearch && matchesFilter;
    });
  }, [allowedUsers, userSearch, permissionFilter]);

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

  const allVisibleSelected = paginatedUsers.length > 0 && paginatedUsers.every(u => selectedUserIds.has(u.id));

  const toggleSelectAllVisible = (checked: boolean) => {
    setSelectedUserIds(prev => {
      const next = new Set(prev);
      paginatedUsers.forEach(u => checked ? next.add(u.id) : next.delete(u.id));
      return next;
    });
  };

  const toggleSelectUser = (id: string, checked: boolean) => {
    setSelectedUserIds(prev => {
      const next = new Set(prev);
      checked ? next.add(id) : next.delete(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedUserIds.size === 0) return;
    if (!confirm(`¿Revocar acceso a ${selectedUserIds.size} usuario(s) seleccionado(s)?`)) return;
    try {
      await Promise.all(Array.from(selectedUserIds).map(id => removeAllowedUser(id)));
      toast({ title: "Acceso Revocado", description: "Los usuarios seleccionados ya no tienen acceso al sistema." });
      setSelectedUserIds(new Set());
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo revocar el acceso de algunos usuarios." });
    }
  };

  const handleExportUsersCsv = () => {
    const header = ['Nombre', 'Correo', 'Puede Modificar', 'Acceso Cotizador', 'Asignado Por', 'Fecha Asignacion'];
    const rows = sortedUsers.map(user => [
      getUserDisplayName(user),
      user.email || user.id,
      user.modifyLocal ? 'Si' : 'No',
      user.isCotizador ? 'Si' : 'No',
      'Admin',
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

  return (
    <div className="flex flex-col h-full gap-4 overflow-hidden">
      <div className="shrink-0">
        <h2 className="text-xl md:text-2xl font-bold text-foreground">Configuración</h2>
        <p className="text-xs md:text-sm text-muted-foreground">Gestione los catálogos del sistema</p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => navigate(`/configuracion/${v}`)}
        className="flex-1 min-h-0 flex flex-col"
      >
        <div className="flex-1 min-h-0 overflow-hidden">
          <TabsContent value="categorias" className="h-full m-0">
            <CatalogManager
              title="Categorías de Proyectos"
              placeholder="Nueva categoría..."
              items={categorias}
              onAdd={addCategoria}
              onUpdate={updateCategoria}
              onDelete={deleteCategoria}
              isReadOnly={isMarianaOrHector}
            />
          </TabsContent>

          <TabsContent value="sectores" className="h-full m-0">
            <CatalogManager
              title="Sectores Empresariales"
              placeholder="Nuevo sector..."
              items={sectores}
              onAdd={addSector}
              onUpdate={updateSector}
              onDelete={deleteSector}
              isReadOnly={isMarianaOrHector}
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
              isReadOnly={isMarianaOrHector}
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
              isReadOnly={isMarianaOrHector}
            />
          </TabsContent>

          <TabsContent value="comerciales" className="h-full m-0">
            <CatalogManager
              title="Comerciales"
              placeholder="Nuevo comercial..."
              items={comerciales}
              onAdd={addComercial}
              onUpdate={updateComercial}
              onDelete={deleteComercial}
              isReadOnly={isMarianaOrHector}
            />
          </TabsContent>

          <TabsContent value="lineas" className="h-full m-0">
            <CatalogManager
              title="Líneas de Negocio"
              placeholder="Nueva línea..."
              items={lineas}
              onAdd={addLinea}
              onUpdate={updateLinea}
              onDelete={deleteLinea}
              isReadOnly={isMarianaOrHector}
            />
          </TabsContent>

          <TabsContent value="usuarios" className="h-full m-0">
            <Card className="h-full flex flex-col overflow-hidden">
              <CardHeader className="py-4 px-6 shrink-0 border-b space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <CardTitle className="flex items-center gap-2 text-base font-semibold">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    Usuarios y Roles
                  </CardTitle>
                  {!isMarianaOrHector && (
                    <Button size="sm" className="h-9" onClick={() => setIsAddDialogOpen(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Agregar Usuario
                    </Button>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por nombre o correo..."
                      value={userSearch}
                      onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
                      className="bg-background h-9 pl-8"
                    />
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-9">
                        <ArrowUpDown className="h-3.5 w-3.5 mr-2" />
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

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-9">
                        <SlidersHorizontal className="h-3.5 w-3.5 mr-2" />
                        Filtrar
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Permisos</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuCheckboxItem
                        checked={permissionFilter.modifyLocal}
                        onCheckedChange={(checked) => { setPermissionFilter(p => ({ ...p, modifyLocal: !!checked })); setUserPage(1); }}
                      >
                        Puede Modificar
                      </DropdownMenuCheckboxItem>
                      <DropdownMenuCheckboxItem
                        checked={permissionFilter.isCotizador}
                        onCheckedChange={(checked) => { setPermissionFilter(p => ({ ...p, isCotizador: !!checked })); setUserPage(1); }}
                      >
                        Acceso Cotizador
                      </DropdownMenuCheckboxItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Button variant="outline" size="sm" className="h-9" onClick={handleExportUsersCsv}>
                    <Download className="h-3.5 w-3.5 mr-2" />
                    Exportar
                  </Button>
                </div>

                {!isMarianaOrHector && selectedUserIds.size > 0 && (
                  <div className="flex items-center justify-between bg-destructive/10 border border-destructive/30 rounded-lg px-3 py-2">
                    <span className="text-xs font-medium text-destructive">
                      {selectedUserIds.size} usuario(s) seleccionado(s)
                    </span>
                    <Button variant="destructive" size="sm" className="h-7 text-xs" onClick={handleBulkDelete}>
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                      Revocar acceso
                    </Button>
                  </div>
                )}
              </CardHeader>

              <CardContent className="flex-1 min-h-0 flex flex-col p-0 overflow-hidden">
                <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
                  <Table>
                    <TableHeader className="sticky top-0 bg-card z-10">
                      <TableRow>
                        {!isMarianaOrHector && (
                          <TableHead className="w-10">
                            <Checkbox
                              checked={allVisibleSelected}
                              onCheckedChange={(checked) => toggleSelectAllVisible(!!checked)}
                              aria-label="Seleccionar todos"
                            />
                          </TableHead>
                        )}
                        <TableHead>Usuario</TableHead>
                        <TableHead>Permisos</TableHead>
                        <TableHead>Asignado Por</TableHead>
                        <TableHead>Fecha Asignación</TableHead>
                        <TableHead className="w-10 text-right">Acción</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedUsers.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-10 text-sm text-muted-foreground">
                            No se encontraron usuarios.
                          </TableCell>
                        </TableRow>
                      )}
                      {paginatedUsers.map(user => {
                        const displayName = getUserDisplayName(user);
                        return (
                          <TableRow key={user.id}>
                            {!isMarianaOrHector && (
                              <TableCell>
                                <Checkbox
                                  checked={selectedUserIds.has(user.id)}
                                  onCheckedChange={(checked) => toggleSelectUser(user.id, !!checked)}
                                  aria-label={`Seleccionar ${displayName}`}
                                />
                              </TableCell>
                            )}
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0 font-bold text-xs shadow-sm">
                                  {getInitials(displayName)}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
                                  <p className="text-xs text-muted-foreground truncate">{user.email || user.id}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1.5">
                                {user.modifyLocal && (
                                  <Badge variant="outline" className="border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-300">
                                    Puede Modificar
                                  </Badge>
                                )}
                                {user.isCotizador && (
                                  <Badge variant="outline" className="border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                    Cotizador
                                  </Badge>
                                )}
                                {!user.modifyLocal && !user.isCotizador && (
                                  <Badge variant="outline" className="text-muted-foreground">Sin permisos</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">Admin</TableCell>
                            <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                              {formatAssignedDate(user.createdAt)}
                            </TableCell>
                            <TableCell className="text-right">
                              {!isMarianaOrHector && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8">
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
              </CardContent>

              {/* Modal de Nuevo Usuario */}
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogContent className="sm:max-w-[425px]">
                  <DialogHeader>
                    <DialogTitle>Agregar Usuario</DialogTitle>
                    <CardDescription>Autoriza el acceso de un nuevo usuario al sistema.</CardDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="new-user-nombre" className="text-xs">Nombre</Label>
                      <Input
                        id="new-user-nombre"
                        placeholder="Nombre del usuario"
                        value={newUserNombre}
                        onChange={(e) => setNewUserNombre(e.target.value)}
                        className="bg-background h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="new-user-email" className="text-xs">Correo</Label>
                      <Input
                        id="new-user-email"
                        placeholder="correo@ejemplo.com"
                        value={newUserEmail}
                        onChange={(e) => setNewUserEmail(e.target.value)}
                        className="bg-background h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="new-user-password" className="text-xs">Contraseña</Label>
                      <PasswordInput
                        id="new-user-password"
                        placeholder="Contraseña"
                        value={newUserPassword}
                        onChange={(e) => setNewUserPassword(e.target.value)}
                        className="bg-background h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="new-user-password-confirm" className="text-xs">Confirmar contraseña</Label>
                      <PasswordInput
                        id="new-user-password-confirm"
                        placeholder="Repita la contraseña"
                        value={newUserPasswordConfirm}
                        onChange={(e) => setNewUserPasswordConfirm(e.target.value)}
                        className="bg-background h-9"
                        aria-invalid={newUserPasswordMismatch}
                      />
                      {newUserPasswordMismatch && (
                        <p className="text-xs text-destructive">Las contraseñas no coinciden.</p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-4">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="perm-local"
                          checked={newPermissions.modifyLocal}
                          onCheckedChange={(checked) => setNewPermissions({...newPermissions, modifyLocal: !!checked})}
                        />
                        <Label htmlFor="perm-local" className="text-xs cursor-pointer">Puede Modificar</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="perm-cot"
                          checked={newPermissions.isCotizador}
                          onCheckedChange={(checked) => setNewPermissions({...newPermissions, isCotizador: !!checked})}
                        />
                        <Label htmlFor="perm-cot" className="text-xs cursor-pointer">Acceso Cotizador</Label>
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
                    <Button
                      onClick={handleAddAllowedUser}
                      disabled={
                        !newUserNombre.trim()
                        || !newUserEmail.trim()
                        || !newUserPassword.trim()
                        || !newUserPasswordConfirm.trim()
                        || newUserPassword !== newUserPasswordConfirm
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
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>Editar Información</DialogTitle>
                      <CardDescription>
                        Modifica el nombre y la contraseña de {editingInfoUser.email || editingInfoUser.id}
                      </CardDescription>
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
                      <div className="space-y-1.5">
                        <Label htmlFor="edit-info-password" className="text-xs">Nueva contraseña</Label>
                        <PasswordInput
                          id="edit-info-password"
                          placeholder="Dejar en blanco para no cambiar"
                          value={editInfoPassword}
                          onChange={(e) => setEditInfoPassword(e.target.value)}
                          className="bg-background h-9"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="edit-info-password-confirm" className="text-xs">Confirmar nueva contraseña</Label>
                        <PasswordInput
                          id="edit-info-password-confirm"
                          placeholder="Repita la nueva contraseña"
                          value={editInfoPasswordConfirm}
                          onChange={(e) => setEditInfoPasswordConfirm(e.target.value)}
                          className="bg-background h-9"
                          aria-invalid={editInfoPasswordMismatch}
                        />
                        {editInfoPasswordMismatch && (
                          <p className="text-xs text-destructive">Las contraseñas no coinciden.</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Se enviará un correo al usuario para que establezca la nueva contraseña.
                        </p>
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
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>Editar Permisos</DialogTitle>
                      <CardDescription>
                        Modifica los permisos para {editingUser.email || editingUser.id}
                      </CardDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="flex items-center gap-2">
                          <Checkbox
                              id="edit-perm-local"
                              checked={editingUser.modifyLocal}
                              onCheckedChange={(checked) => setEditingUser({...editingUser, modifyLocal: !!checked})}
                          />
                          <Label htmlFor="edit-perm-local" className="text-sm cursor-pointer">Puede Modificar</Label>
                      </div>
                      <div className="flex items-center gap-2">
                          <Checkbox
                              id="edit-perm-cot"
                              checked={editingUser.isCotizador}
                              onCheckedChange={(checked) => setEditingUser({...editingUser, isCotizador: !!checked})}
                          />
                          <Label htmlFor="edit-perm-cot" className="text-sm cursor-pointer">Acceso Cotizador</Label>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setEditingUser(null)}>Cancelar</Button>
                      <Button onClick={async () => {
                          await updateAllowedUser(editingUser.id, {
                              modifyLocal: editingUser.modifyLocal,
                              modifyInternational: editingUser.modifyInternational,
                              isCotizador: editingUser.isCotizador
                          });
                          setEditingUser(null);
                          toast({ title: "Guardado", description: "Permisos actualizados correctamente." });
                      }}>Guardar Cambios</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="metas" className="h-full m-0">
            <Card className="h-full flex flex-col">
              <CardHeader className="py-3 px-6 shrink-0 border-b">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Target className="h-4 w-4 text-primary" />
                  Gestión de Metas
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 min-h-0 space-y-6 p-6 overflow-hidden flex flex-col">
                {!isMarianaOrHector && (
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end bg-muted/30 p-4 rounded-lg border shrink-0">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase text-muted-foreground">Año</label>
                      <Select value={newMetaAnio} onValueChange={setNewMetaAnio}>
                        <SelectTrigger className="bg-background h-9 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {availableYears.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase text-muted-foreground">Mes</label>
                      <Select value={newMetaMes} onValueChange={setNewMetaMes}>
                        <SelectTrigger className="bg-background h-9 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {meses.map((m, i) => <SelectItem key={i} value={i.toString()}>{m}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase text-muted-foreground">Tipo</label>
                      <Select value={newMetaTipo} onValueChange={(v: any) => setNewMetaTipo(v)}>
                        <SelectTrigger className="bg-background h-9 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="facturacion">Facturación</SelectItem>
                          <SelectItem value="recaudo">Recaudo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase text-muted-foreground">Valor</label>
                      <CurrencyInput
                        value={newMetaValor}
                        onChange={setNewMetaValor}
                        className="bg-background h-9 text-xs"
                      />
                    </div>
                    <Button size="sm" onClick={handleAddMeta} disabled={newMetaValor <= 0 || isSaving} className="w-full h-9">
                      {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                      Definir
                    </Button>
                  </div>
                )}

                <div className="flex-1 min-h-0 flex flex-col gap-2">
                  <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest shrink-0">Metas Definidas</h4>
                  <div className="flex-1 min-h-0 overflow-y-auto pr-2 custom-scrollbar">
                    {metas.length === 0 ? (
                      <p className="text-center py-8 text-muted-foreground bg-muted/10 rounded-lg border border-dashed text-sm">No hay metas definidas aún.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-4">
                        {metas.sort((a, b) => {
                          if (a.anio !== b.anio) return b.anio.localeCompare(a.anio);
                          return parseInt(b.mes) - parseInt(a.mes);
                        }).map(meta => (
                          <div key={meta.id} className="flex items-center justify-between p-3 border rounded-lg bg-background hover:shadow-sm transition-all group">
                            <div>
                              <p className="font-bold text-sm capitalize">
                                {meses[parseInt(meta.mes)]} {meta.anio}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className={cn(
                                  "text-[9px] uppercase font-bold px-1.5 py-0.5 rounded",
                                  meta.tipo === 'facturacion' ? "bg-primary/20 text-primary" : "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                )}>
                                  {meta.tipo === 'facturacion' ? 'Facturación' : 'Recaudo'}
                                </span>
                                <span className="text-sm font-mono font-medium">
                                  ${meta.valor.toLocaleString('es-CO')}
                                </span>
                              </div>
                            </div>
                            {!isMarianaOrHector && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => deleteMeta(meta.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
