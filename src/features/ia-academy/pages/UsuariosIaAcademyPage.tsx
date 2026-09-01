import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, Search, Plus, MoreVertical, ArrowUp, ArrowDown, ArrowUpDown, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { cn } from '@/lib/utils';
import {
  ROLES_USUARIO_IA_ACADEMY,
  ESTADOS_USUARIO_IA_ACADEMY,
  ROL_USUARIO_COLOR,
  ESTADO_USUARIO_COLOR,
  RolUsuarioIaAcademy,
  EstadoUsuarioIaAcademy,
} from '../data/usuariosIaAcademyData';
import { useUsuariosIaAcademy, addUsuario, updateUsuario, toggleEstadoUsuario, removeUsuario } from '../data/usuariosIaAcademyStore';

const PAGE_SIZE = 8;

type SortKey = 'nombre' | 'rol' | 'estado' | 'ultimoIngreso' | 'creado';
type SortDirection = 'asc' | 'desc';

const MES_ABREV = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// "27 de ago de 2026" -> timestamp (para ordenar cronológicamente, no alfabéticamente).
function parseFechaLarga(fecha: string): number {
  if (fecha === '—') return -Infinity;
  const match = fecha.match(/^(\d{2}) de (\w+) de (\d{4})$/);
  if (!match) return 0;
  const [, dd, mmm, yyyy] = match;
  const mes = MES_ABREV.indexOf(mmm);
  return new Date(Number(yyyy), mes, Number(dd)).getTime();
}

function SortableHead({
  label,
  sortKeyValue,
  activeSort,
  direction,
  onSort,
  className,
}: {
  label: string;
  sortKeyValue: SortKey;
  activeSort: SortKey | null;
  direction: SortDirection;
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const isActive = activeSort === sortKeyValue;
  const Icon = isActive ? (direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <TableHead className={cn('whitespace-nowrap', className)}>
      <button
        type="button"
        onClick={() => onSort(sortKeyValue)}
        className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
      >
        {label}
        <Icon className={cn('h-3 w-3', isActive ? 'opacity-100' : 'opacity-40')} />
      </button>
    </TableHead>
  );
}

interface FormErrors {
  nombre?: string;
  correo?: string;
}

export default function UsuariosIaAcademyPage() {
  const usuarios = useUsuariosIaAcademy();
  const [busqueda, setBusqueda] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('all');
  const [rolFiltro, setRolFiltro] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [rol, setRol] = useState<RolUsuarioIaAcademy>('Trainer');
  const [errors, setErrors] = useState<FormErrors>({});
  const [removeTarget, setRemoveTarget] = useState<{ id: string; nombre: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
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

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortKey === 'ultimoIngreso' || sortKey === 'creado') {
        return (parseFechaLarga(a[sortKey]) - parseFechaLarga(b[sortKey])) * dir;
      }
      return String(a[sortKey]).localeCompare(String(b[sortKey])) * dir;
    });
  }, [filtered, sortKey, sortDirection]);

  useEffect(() => setPage(1), [busqueda, estadoFiltro, rolFiltro]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, sorted.length);
  const pageItems = sorted.slice(startIndex, endIndex);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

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

  const handleEliminarUsuario = async () => {
    if (!removeTarget) return;
    setEliminando(true);
    try {
      await removeUsuario(removeTarget.id);
      toast.success('Usuario eliminado', { description: removeTarget.nombre });
      setRemoveTarget(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo eliminar el usuario', { description: message });
    } finally {
      setEliminando(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
        <GraduationCap className="h-3 w-3" />
        Administración
      </span>

      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight leading-tight text-foreground">Gestión de usuarios</h1>
          <p className="text-muted-foreground text-sm">Crea, edita y controla el acceso de administradores y trainers.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar..."
              className="h-9 pl-9 text-xs shadow-sm bg-card border-border"
            />
          </div>

          <Select value={estadoFiltro} onValueChange={setEstadoFiltro}>
            <SelectTrigger className="h-9 w-[130px] gap-1.5 border-border bg-card px-3 text-xs shadow-sm">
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
            <SelectTrigger className="h-9 w-[130px] gap-1.5 border-border bg-card px-3 text-xs shadow-sm">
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

          <Button size="sm" className="h-9 gap-1.5" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Nuevo usuario
          </Button>
        </div>
      </header>

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-popover/80">
              <TableRow>
                <SortableHead label="Usuario" sortKeyValue="nombre" activeSort={sortKey} direction={sortDirection} onSort={handleSort} />
                <SortableHead label="Rol" sortKeyValue="rol" activeSort={sortKey} direction={sortDirection} onSort={handleSort} />
                <SortableHead label="Estado" sortKeyValue="estado" activeSort={sortKey} direction={sortDirection} onSort={handleSort} />
                <SortableHead label="Último ingreso" sortKeyValue="ultimoIngreso" activeSort={sortKey} direction={sortDirection} onSort={handleSort} />
                <SortableHead label="Creado" sortKeyValue="creado" activeSort={sortKey} direction={sortDirection} onSort={handleSort} />
                <TableHead className="w-10 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Acciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageItems.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                    No se encontraron usuarios.
                  </TableCell>
                </TableRow>
              )}
              {pageItems.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="min-w-[200px]">
                    <p className="text-sm font-semibold text-foreground">{u.nombre}</p>
                    <p className="text-xs text-muted-foreground">{u.correo}</p>
                  </TableCell>
                  <TableCell>
                    <span className={cn('inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold', ROL_USUARIO_COLOR[u.rol])}>
                      {u.rol}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className={cn('inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold', ESTADO_USUARIO_COLOR[u.estado])}>
                      {u.estado}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{u.ultimoIngreso}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{u.creado}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label="Acciones del usuario"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => openEdit(u.id)}>Editar</DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={togglingId === u.id}
                          onSelect={() => handleToggleEstado(u.id, u.estado)}
                        >
                          {togglingId === u.id && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                          {u.estado === 'Activo' ? 'Desactivar' : 'Activar'}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onSelect={() => setRemoveTarget({ id: u.id, nombre: u.nombre })}
                        >
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <PaginationBar
          page={currentPage}
          totalPages={totalPages}
          totalItems={sorted.length}
          startIndex={startIndex}
          endIndex={endIndex}
          onPageChange={setPage}
          itemLabel="usuarios"
          compact
        />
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

      <Dialog open={!!removeTarget} onOpenChange={(open) => !open && !eliminando && setRemoveTarget(null)}>
        <DialogContent className="sm:max-w-[400px] min-w-0">
          <DialogHeader>
            <DialogTitle>Eliminar usuario</DialogTitle>
            <DialogDescription>
              ¿Eliminar a {removeTarget?.nombre} de la gestión de usuarios de IA Academy?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveTarget(null)} disabled={eliminando}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleEliminarUsuario} disabled={eliminando}>
              {eliminando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
