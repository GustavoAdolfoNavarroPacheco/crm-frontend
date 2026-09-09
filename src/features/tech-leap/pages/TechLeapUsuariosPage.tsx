import { useMemo, useState } from 'react';
import { UserCog, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { useData } from '@/contexts/DataContext';
import { FUNCIONES_TECH_LEAP, FuncionTechLeap } from '@/lib/permissions';

/** Apartado de Usuarios exclusivo de Tech Leap (§9.1 de la especificación) — mismo patrón que
 * Usuarios de IA Academy: visible solo para los admins del área (por correo, no por rol) más
 * DEV/CEO/Coordinador de Operaciones (ver canAccessModule 'usuarios-tech-leap'). A diferencia
 * de Usuarios de IA Academy (que administra un roster propio, separado de `allowed_users`),
 * aquí SÍ se edita `allowed_users` directamente — porque `funcionTechLeap` es un permiso real
 * (determina qué documentos puede aprobar cada quien, ver documentosFormalizacionData.ts), no
 * un dato informativo. Firestore rules autoriza este único campo, y solo sobre personas que ya
 * tengan el rol 'tech-leap' — ver `esCambioSoloFuncionTechLeap` en firestore.rules. Crear,
 * revocar o cambiar roles sigue siendo exclusivo de Configuración > Usuarios. */
export default function TechLeapUsuariosPage() {
  const { allowedUsers, updateAllowedUser } = useData();
  const [busqueda, setBusqueda] = useState('');
  const [guardandoId, setGuardandoId] = useState<string | null>(null);

  const usuariosTechLeap = useMemo(
    () => allowedUsers.filter((u) => u.roles.includes('tech-leap')),
    [allowedUsers],
  );

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return usuariosTechLeap;
    return usuariosTechLeap.filter((u) => (u.nombre || '').toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [usuariosTechLeap, busqueda]);

  const handleCambiarFuncion = async (id: string, funcion: FuncionTechLeap | 'none') => {
    setGuardandoId(id);
    try {
      await updateAllowedUser(id, { funcionTechLeap: funcion === 'none' ? null : funcion });
      toast.success('Función actualizada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo actualizar la función', { description: message });
    } finally {
      setGuardandoId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
        <UserCog className="h-3 w-3" />
        Administración
      </span>

      <div className="relative w-full max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre o correo..."
          className="pl-9 bg-card"
        />
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-popover/80">
              <TableRow>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Usuario</TableHead>
                <TableHead className="w-[240px] text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Función en Tech Leap</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtrados.length === 0 && (
                <TableRow>
                  <TableCell colSpan={2} className="py-10 text-center text-sm text-muted-foreground">
                    No se encontraron personas con acceso a Tech Leap.
                  </TableCell>
                </TableRow>
              )}
              {filtrados.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <p className="text-sm font-semibold text-foreground">{u.nombre || u.email}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={u.funcionTechLeap ?? 'none'}
                      onValueChange={(v) => handleCambiarFuncion(u.id, v as FuncionTechLeap | 'none')}
                      disabled={guardandoId === u.id}
                    >
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Sin asignar" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sin asignar</SelectItem>
                        {FUNCIONES_TECH_LEAP.map((f) => <SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        La función determina qué documentos de formalización (cotizaciones, contratos, acuerdos) puede aprobar o rechazar cada persona dentro del área.
      </p>
    </div>
  );
}
