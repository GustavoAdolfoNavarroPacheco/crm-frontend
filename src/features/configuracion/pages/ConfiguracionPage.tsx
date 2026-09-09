import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Plus, Trash2, Loader2, Target, ShieldCheck, Pencil, UserCog,
  Search, ArrowUpDown, SlidersHorizontal, Download, MoreVertical,
  Eye, TriangleAlert, Building2, Settings,
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useData } from '@/contexts/DataContext';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { CatalogManager } from '@/features/configuracion/components/CatalogManager';
import { CategoriasSectoresManager } from '@/features/configuracion/components/CategoriasSectoresManager';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { PaginationBar } from '@/components/ui/pagination-bar';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import {
  RoleSlug, ROLE_LABELS, ALL_ROLES, FULL_ACCESS_ROLES, RESTRICTED_VIEW_ROLES,
  FuncionTechLeap, FUNCIONES_TECH_LEAP,
  canEditUser, isCoordinadorOperacionesOnly
} from '@/lib/permissions';

const meses = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const availableYears = ['2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030'];

interface UserPermission {
    id: string;
    email: string;
    nombre?: string;
    roles: RoleSlug[];
    isCotizador: boolean;
    funcionTechLeap?: FuncionTechLeap;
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

// Muestra el motivo real (nuestros mensajes de permisos, o el de Firestore) en vez de un
// "no se pudo" genérico que no dice nada — y siempre deja el detalle completo en consola.
function describeUserActionError(error: unknown, fallback: string): string {
  console.error(error);
  return error instanceof Error && error.message ? error.message : fallback;
}

// Selector de varios roles a la vez (multi-rol). Cada fila muestra su propio nivel de
// acceso (no hay que recordar en qué columna/grupo estaba) y al final se ve, en una sola
// frase, qué va a poder hacer el usuario con la combinación elegida — así no hay que
// adivinar el resultado de marcar varias casillas a la vez.
function RolePicker({
  roles, selected, onChange,
}: {
  roles: RoleSlug[];
  selected: RoleSlug[];
  onChange: (roles: RoleSlug[]) => void;
}) {
  const toggle = (role: RoleSlug, checked: boolean) => {
    onChange(checked ? [...selected, role] : selected.filter(r => r !== role));
  };

  const fullAccess = roles.filter(r => FULL_ACCESS_ROLES.includes(r));
  // FullService es un área más (como IA Academy): acceso total a sus propios módulos
  // (Proyectos, Facturación, Cartera, Proyección), no a todo el sistema — por eso no cae en
  // ninguno de los otros dos grupos y necesita el suyo.
  const fullServiceRoles = roles.filter(r => r === 'fullservice');
  const restrictedView = roles.filter(r => RESTRICTED_VIEW_ROLES.includes(r) && r !== 'fullservice');

  const renderRow = (role: RoleSlug) => {
    const isFull = FULL_ACCESS_ROLES.includes(role);
    const isFullService = role === 'fullservice';
    const checked = selected.includes(role);
    return (
      <label
        key={role}
        htmlFor={`role-${role}`}
        className={cn(
          'flex items-center justify-between gap-3 rounded-md border px-2.5 py-2 cursor-pointer transition-colors',
          checked ? 'border-primary/40 bg-primary/5' : 'border-transparent hover:bg-muted/50'
        )}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Checkbox id={`role-${role}`} checked={checked} onCheckedChange={(c) => toggle(role, !!c)} />
          <span className="text-sm truncate">{ROLE_LABELS[role]}</span>
        </span>
        <Badge
          variant="outline"
          className={cn(
            'text-[9px] uppercase font-bold shrink-0 gap-1',
            isFull && 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
            isFullService && 'border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-300',
            !isFull && !isFullService && 'border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
          )}
        >
          {isFull && <ShieldCheck className="h-2.5 w-2.5" />}
          {isFullService && <Building2 className="h-2.5 w-2.5" />}
          {!isFull && !isFullService && <Eye className="h-2.5 w-2.5" />}
          {isFull ? 'Acceso total' : isFullService ? 'Área: control total' : 'Solo lectura'}
        </Badge>
      </label>
    );
  };

  const effectiveFullAccess = selected.some(r => FULL_ACCESS_ROLES.includes(r));
  const effectiveFullService = !effectiveFullAccess && selected.includes('fullservice');
  const effectiveRestrictedView = !effectiveFullAccess && !effectiveFullService && selected.some(r => RESTRICTED_VIEW_ROLES.includes(r));

  return (
    <div className="space-y-2.5">
      <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
        {fullAccess.length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-wide px-0.5">Acceso total a todo el sistema</p>
            <div className="space-y-1">{fullAccess.map(renderRow)}</div>
          </div>
        )}
        {fullServiceRoles.length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-wide px-0.5">Área con control total de sus propios módulos</p>
            <div className="space-y-1">{fullServiceRoles.map(renderRow)}</div>
          </div>
        )}
        {restrictedView.length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-wide px-0.5">Solo ver Empresas, Métricas Empresas y Usuarios</p>
            <div className="space-y-1">{restrictedView.map(renderRow)}</div>
          </div>
        )}
      </div>

      {/* Resultado en una frase: evita tener que deducir qué gana la combinación elegida. */}
      <div
        className={cn(
          'flex items-start gap-2 rounded-md border px-2.5 py-2 text-xs',
          effectiveFullAccess && 'border-amber-400/30 bg-amber-500/5 text-amber-700 dark:text-amber-300',
          effectiveFullService && 'border-violet-400/30 bg-violet-500/5 text-violet-700 dark:text-violet-300',
          effectiveRestrictedView && 'border-sky-400/30 bg-sky-500/5 text-sky-700 dark:text-sky-300',
          !effectiveFullAccess && !effectiveFullService && !effectiveRestrictedView && 'border-destructive/30 bg-destructive/5 text-destructive'
        )}
      >
        {effectiveFullAccess && <ShieldCheck className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
        {effectiveFullService && <Building2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
        {effectiveRestrictedView && <Eye className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
        {!effectiveFullAccess && !effectiveFullService && !effectiveRestrictedView && <TriangleAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
        <span>
          {effectiveFullAccess && 'Con estos roles: acceso total a todas las secciones, incluida la gestión de usuarios.'}
          {effectiveFullService && 'Con estos roles: control total de Proyectos, Facturación, Cartera y Proyección (su propia área), más Empresas y Métricas Empresas.'}
          {effectiveRestrictedView && 'Con estos roles: solo puede ver Empresas, Métricas > Empresas y Usuarios (sin editar nada).'}
          {!effectiveFullAccess && !effectiveFullService && !effectiveRestrictedView && 'Sin roles seleccionados: no tendrá acceso a ningún módulo del sistema.'}
        </span>
      </div>
    </div>
  );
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
    allowedUsers, addAllowedUser, updateAllowedUser, removeAllowedUser,
    proyectos, empresas
  } = useData();
  const { canModify, canManageUsers, hasRestrictedView, roles: currentUserRoles } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { tab } = useParams<{ tab: string }>();
  const requestedTabIsValid = (VALID_TABS as readonly string[]).includes(tab || '');
  // "usuarios" es visible para quien gestiona usuarios o tiene un rol de solo-vista
  // (lectura); el resto de las pestañas (catálogos) son exclusivas de acceso total.
  const canAccessTab = (t: string) => (t === 'usuarios' ? (canManageUsers || hasRestrictedView) : canModify);
  const defaultTab = canModify ? 'categorias' : 'usuarios';
  const activeTab = requestedTabIsValid && canAccessTab(tab || '') ? (tab as string) : defaultTab;

  // Redirige la URL (no solo el contenido mostrado) si el usuario actual no puede
  // acceder a la pestaña solicitada.
  useEffect(() => {
    if (tab && !canAccessTab(tab)) {
      navigate(`/configuracion/${defaultTab}`, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, canModify, canManageUsers, hasRestrictedView, navigate]);

  // Conteo de uso en tiempo real para Categorías y Sectores
  const proyectosCountByCategoria = useMemo(() => {
    const map: Record<string, number> = {};
    proyectos.forEach(p => {
      if (p.categoriaId) map[p.categoriaId] = (map[p.categoriaId] || 0) + 1;
    });
    return map;
  }, [proyectos]);

  const empresasCountBySector = useMemo(() => {
    const map: Record<string, number> = {};
    empresas.forEach(e => {
      if (e.sector) map[e.sector] = (map[e.sector] || 0) + 1;
    });
    return map;
  }, [empresas]);

  // Estados para Nueva Meta
  const [newMetaMes, setNewMetaMes] = useState('1'); // Febrero por defecto
  const [newMetaAnio, setNewMetaAnio] = useState('2026');
  const [newMetaTipo, setNewMetaTipo] = useState<'facturacion' | 'recaudo'>('facturacion');
  const [newMetaValor, setNewMetaValor] = useState(0);
  const [deleteMetaTarget, setDeleteMetaTarget] = useState<{ id: string; label: string } | null>(null);

  const [newUserNombre, setNewUserNombre] = useState('');
  const [newPermissions, setNewPermissions] = useState<{ roles: RoleSlug[], isCotizador: boolean, funcionTechLeap?: FuncionTechLeap }>({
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
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [removeUserTarget, setRemoveUserTarget] = useState<string | null>(null);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [userPage, setUserPage] = useState(1);
  const USERS_PER_PAGE = 8;

  const newUserEmailLocal = suggestEmailLocalPart(newUserNombre);
  const newUserEmail = newUserEmailLocal ? `${newUserEmailLocal}${EMAIL_DOMAIN}` : '';
  // Dos personas con el mismo nombre generarían el mismo correo (= mismo ID de documento):
  // sin este chequeo, dar de alta a la segunda sobrescribiría en silencio el acceso de la primera.
  const newUserEmailTaken = !!newUserEmail
    && allowedUsers.some(u => (u.email || u.id).toLowerCase() === newUserEmail.toLowerCase());

  const handleAddAllowedUser = async () => {
    if (!newUserNombre.trim() || !newUserEmailLocal || newUserEmailTaken) return;
    setIsSaving(true);
    try {
      await addAllowedUser(newUserEmail, newUserNombre, newPermissions);
      setNewUserNombre('');
      setNewPermissions({ roles: ['fullservice'], isCotizador: false, funcionTechLeap: undefined });
      setIsAddDialogOpen(false);
      toast({
        title: "Acceso Concedido",
        description: `${newUserEmail} ya puede ingresar con su cuenta de Google o Microsoft de Campuslands.`,
      });
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: describeUserActionError(error, "No se pudo autorizar al usuario.") });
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

  const handleRemoveUser = (email: string) => {
    setRemoveUserTarget(email);
  };

  const confirmRemoveUser = async () => {
    if (!removeUserTarget) return;
    const email = removeUserTarget;
    try {
      await removeAllowedUser(email);
      setSelectedUserIds(prev => {
        const next = new Set(prev);
        next.delete(email);
        return next;
      });
      toast({ title: "Acceso Revocado", description: "El usuario ya no tiene acceso al sistema." });
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: describeUserActionError(error, "No se pudo revocar el acceso.") });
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
      toast({ title: "Guardado", description: "Información actualizada correctamente." });
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: describeUserActionError(error, "No se pudo actualizar la información del usuario.") });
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
        funcionTechLeap: editingUser.roles.includes('tech-leap') ? (editingUser.funcionTechLeap ?? null) : null,
      });
      setEditingUser(null);
      toast({ title: "Guardado", description: "Permisos actualizados correctamente." });
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: describeUserActionError(error, "No se pudieron actualizar los permisos.") });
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

  // Las filas de un usuario con rol CEO que el actor (Coordinador de Operaciones "puro")
  // no puede editar quedan fuera de la selección masiva y de "seleccionar todos".
  const editablePaginatedUsers = paginatedUsers.filter(u => canEditUser(currentUserRoles, u.roles));
  const allVisibleSelected = editablePaginatedUsers.length > 0 && editablePaginatedUsers.every(u => selectedUserIds.has(u.id));

  const toggleSelectAllVisible = (checked: boolean) => {
    setSelectedUserIds(prev => {
      const next = new Set(prev);
      editablePaginatedUsers.forEach(u => checked ? next.add(u.id) : next.delete(u.id));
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

  const handleBulkDelete = () => {
    if (selectedUserIds.size === 0) return;
    setBulkDeleteConfirmOpen(true);
  };

  const confirmBulkDelete = async () => {
    try {
      await Promise.all(Array.from(selectedUserIds).map(id => removeAllowedUser(id)));
      toast({ title: "Acceso Revocado", description: "Los usuarios seleccionados ya no tienen acceso al sistema." });
      setSelectedUserIds(new Set());
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: describeUserActionError(error, "No se pudo revocar el acceso de algunos usuarios.") });
    }
  };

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

  return (
    <div className="flex flex-col h-full gap-4 overflow-hidden">
      <PageHeader icon={Settings} title="Configuración" description="Gestione los catálogos del sistema" />

      <Tabs
        value={activeTab}
        onValueChange={(v) => navigate(`/configuracion/${v}`)}
        className="flex-1 min-h-0 flex flex-col"
      >
        <div className="flex-1 min-h-0 overflow-hidden">
          <TabsContent value="categorias" className="h-full m-0">
            <CategoriasSectoresManager
              categorias={categorias}
              sectores={sectores}
              proyectosCountByCategoria={proyectosCountByCategoria}
              empresasCountBySector={empresasCountBySector}
              onAddCategoria={addCategoria}
              onUpdateCategoria={updateCategoria}
              onDeleteCategoria={deleteCategoria}
              onAddSector={addSector}
              onUpdateSector={updateSector}
              onDeleteSector={deleteSector}
              isReadOnly={!canModify}
            />
          </TabsContent>

          <TabsContent value="sectores" className="h-full m-0">
            <CategoriasSectoresManager
              categorias={categorias}
              sectores={sectores}
              proyectosCountByCategoria={proyectosCountByCategoria}
              empresasCountBySector={empresasCountBySector}
              onAddCategoria={addCategoria}
              onUpdateCategoria={updateCategoria}
              onDeleteCategoria={deleteCategoria}
              onAddSector={addSector}
              onUpdateSector={updateSector}
              onDeleteSector={deleteSector}
              isReadOnly={!canModify}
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

          <TabsContent value="comerciales" className="h-full m-0">
            <CatalogManager
              title="Comerciales"
              placeholder="Nuevo comercial..."
              items={comerciales}
              onAdd={addComercial}
              onUpdate={updateComercial}
              onDelete={deleteComercial}
              isReadOnly={!canModify}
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
              isReadOnly={!canModify}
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
                  {canManageUsers && (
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
                    <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
                      <DropdownMenuLabel>Rol y permisos</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {ALL_ROLES.map(r => (
                        <DropdownMenuCheckboxItem
                          key={r}
                          checked={roleFilter.has(r)}
                          onCheckedChange={(checked) => {
                            setRoleFilter(prev => {
                              const next = new Set(prev);
                              if (checked) next.add(r); else next.delete(r);
                              return next;
                            });
                            setUserPage(1);
                          }}
                        >
                          Rol {ROLE_LABELS[r]}
                        </DropdownMenuCheckboxItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuCheckboxItem
                        checked={cotizadorFilter}
                        onCheckedChange={(checked) => { setCotizadorFilter(!!checked); setUserPage(1); }}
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

                {canManageUsers && selectedUserIds.size > 0 && (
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
                        {canManageUsers && (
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
                        const canEditThisUser = canEditUser(currentUserRoles, user.roles);
                        return (
                          <TableRow key={user.id}>
                            {canManageUsers && (
                              <TableCell>
                                <Checkbox
                                  checked={selectedUserIds.has(user.id)}
                                  onCheckedChange={(checked) => toggleSelectUser(user.id, !!checked)}
                                  disabled={!canEditThisUser}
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
                                {user.roles.map(r => (
                                  <Badge key={r} variant="outline" className={ROLE_BADGE_CLASSES[r]}>
                                    {ROLE_LABELS[r]}
                                  </Badge>
                                ))}
                                {user.isCotizador && (
                                  <Badge variant="outline" className="border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                    Cotizador
                                  </Badge>
                                )}
                                {user.roles.length === 0 && !user.isCotizador && (
                                  <Badge variant="outline" className="text-muted-foreground">Sin permisos</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">Admin</TableCell>
                            <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                              {formatAssignedDate(user.createdAt)}
                            </TableCell>
                            <TableCell className="text-right">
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
              </CardContent>

              {/* Modal de Nuevo Usuario */}
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogContent className="sm:max-w-[425px] min-w-0">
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
                      <Label className="text-xs">Roles</Label>
                      <RolePicker
                        roles={selectableRoles}
                        selected={newPermissions.roles}
                        onChange={(roles) => setNewPermissions({ ...newPermissions, roles })}
                      />
                      <p className="text-xs text-muted-foreground">
                        Un usuario puede tener varios roles a la vez; sus permisos son la unión de todos ellos.
                      </p>
                    </div>
                    {newPermissions.roles.includes('tech-leap') && (
                      <div className="space-y-1.5">
                        <Label className="text-xs">Función en Tech Leap</Label>
                        <Select
                          value={newPermissions.funcionTechLeap ?? 'none'}
                          onValueChange={(v) => setNewPermissions({ ...newPermissions, funcionTechLeap: v === 'none' ? undefined : (v as FuncionTechLeap) })}
                        >
                          <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Sin asignar" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Sin asignar</SelectItem>
                            {FUNCIONES_TECH_LEAP.map((f) => <SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Determina qué documentos de formalización puede aprobar dentro del área.
                        </p>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-4">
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
                        <Label className="text-xs">Roles</Label>
                        <RolePicker
                          roles={selectableRoles}
                          selected={editingUser.roles}
                          onChange={(roles) => setEditingUser({ ...editingUser, roles })}
                        />
                        <p className="text-xs text-muted-foreground">
                          Un usuario puede tener varios roles a la vez; sus permisos son la unión de todos ellos.
                        </p>
                      </div>
                      {editingUser.roles.includes('tech-leap') && (
                        <div className="space-y-1.5">
                          <Label className="text-xs">Función en Tech Leap</Label>
                          <Select
                            value={editingUser.funcionTechLeap ?? 'none'}
                            onValueChange={(v) => setEditingUser({ ...editingUser, funcionTechLeap: v === 'none' ? undefined : (v as FuncionTechLeap) })}
                          >
                            <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Sin asignar" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Sin asignar</SelectItem>
                              {FUNCIONES_TECH_LEAP.map((f) => <SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <p className="text-xs text-muted-foreground">
                            Determina qué documentos de formalización puede aprobar dentro del área.
                          </p>
                        </div>
                      )}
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

              <ConfirmDialog
                open={bulkDeleteConfirmOpen}
                onOpenChange={setBulkDeleteConfirmOpen}
                title="Revocar acceso"
                description={`¿Revocar acceso a ${selectedUserIds.size} usuario(s) seleccionado(s)?`}
                confirmLabel="Revocar acceso"
                onConfirm={confirmBulkDelete}
              />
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
                {canModify && (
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
                            {canModify && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                                onClick={() => setDeleteMetaTarget({ id: meta.id, label: `${meses[parseInt(meta.mes)]} ${meta.anio} (${meta.tipo === 'facturacion' ? 'Facturación' : 'Recaudo'})` })}
                                title="Eliminar meta"
                                aria-label="Eliminar meta"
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

              <ConfirmDialog
                open={!!deleteMetaTarget}
                onOpenChange={(open) => { if (!open) setDeleteMetaTarget(null); }}
                title="Eliminar meta"
                description={`¿Está seguro de eliminar la meta "${deleteMetaTarget?.label}"?`}
                confirmLabel="Eliminar"
                onConfirm={() => { if (deleteMetaTarget) deleteMeta(deleteMetaTarget.id); }}
              />
            </Card>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
