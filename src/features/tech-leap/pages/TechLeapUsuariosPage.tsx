import { useMemo, useState } from 'react';
import { UserCog, Search, MessageCircle } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { columnasVisibles } from '@/lib/preferenciasTabla';
import { cn } from '@/lib/utils';
import type { ColumnConfig } from '@/types';
import { useData } from '@/contexts/DataContext';
import { FUNCIONES_TECH_LEAP, FuncionTechLeap } from '@/lib/permissions';

/** Deja solo dígitos, igual que soloDigitos() en functions/index.js — el celular se guarda y se
 * compara siempre sin "+", espacios ni guiones. */
const soloDigitos = (valor: string) => valor.replace(/\D/g, '');

/** Columnas de la tabla (para el botón «Vista»): «Usuario» identifica la fila y no se oculta. */
const COLUMNAS_VISTA_USUARIOS: ColumnConfig<unknown>[] = [
  { key: 'usuario', header: 'Usuario' },
  { key: 'funcion', header: 'Función en Tech Leap' },
  { key: 'celular', header: 'Celular (WhatsApp)' },
];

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
  const vista = usePreferenciasTabla('tech-leap:tabla:usuarios');
  const [busqueda, setBusqueda] = useState('');
  const [guardandoId, setGuardandoId] = useState<string | null>(null);
  // Edición local del celular antes de guardar (en blur/Enter) — un onChange que escribiera a
  // Firestore en cada tecla saturaría al usuario de repaints y de escrituras. Se inicializa
  // perezosamente desde `u.celular` la primera vez que se toca cada fila.
  const [celularEditado, setCelularEditado] = useState<Record<string, string>>({});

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

  const handleGuardarCelular = async (u: (typeof usuariosTechLeap)[number]) => {
    const valor = soloDigitos(celularEditado[u.id] ?? u.celular ?? '');
    if (valor === (u.celular || '')) return; // Sin cambios reales — evita una escritura de más.
    setGuardandoId(u.id);
    try {
      await updateAllowedUser(u.id, { celular: valor || null });
      toast.success('Celular actualizado');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo actualizar el celular', { description: message });
    } finally {
      setGuardandoId(null);
    }
  };

  // Vista elegida: qué columnas se dibujan y cuánto relleno llevan las filas.
  const columnasQueSeVen = columnasVisibles(COLUMNAS_VISTA_USUARIOS, vista.ocultas);
  const seVe = (clave: string) => columnasQueSeVen.some((c) => c.key === clave);
  const cabecera = vista.densidad === 'compacta' ? 'h-9' : '';
  const celda = vista.densidad === 'compacta' ? 'py-2' : '';

  return (
    <div className="flex flex-col gap-4">
      <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
        <UserCog className="h-3 w-3" />
        Administración
      </span>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o correo..."
            className="pl-9 bg-card"
          />
        </div>
        <MenuVistaTabla columnas={COLUMNAS_VISTA_USUARIOS} preferencias={vista} />
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-popover/80">
              <TableRow>
                <TableHead className={cn('text-xs font-semibold uppercase tracking-wide text-muted-foreground', cabecera)}>Usuario</TableHead>
                {seVe('funcion') && <TableHead className={cn('w-[220px] text-xs font-semibold uppercase tracking-wide text-muted-foreground', cabecera)}>Función en Tech Leap</TableHead>}
                {seVe('celular') && <TableHead className={cn('w-[200px] text-xs font-semibold uppercase tracking-wide text-muted-foreground', cabecera)}>Celular (WhatsApp)</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtrados.length === 0 && (
                <TableRow>
                  <TableCell colSpan={columnasQueSeVen.length} className="py-10 text-center text-sm text-muted-foreground">
                    No se encontraron personas con acceso a Tech Leap.
                  </TableCell>
                </TableRow>
              )}
              {filtrados.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className={celda}>
                    <p className="text-sm font-semibold text-foreground">{u.nombre || u.email}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </TableCell>
                  {seVe('funcion') && (
                  <TableCell className={celda}>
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
                  )}
                  {seVe('celular') && (
                  <TableCell className={celda}>
                    <div className="relative">
                      <MessageCircle className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={celularEditado[u.id] ?? u.celular ?? ''}
                        onChange={(e) => setCelularEditado((prev) => ({ ...prev, [u.id]: soloDigitos(e.target.value) }))}
                        onBlur={() => handleGuardarCelular(u)}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        placeholder="573001234567"
                        disabled={guardandoId === u.id}
                        className="h-8 pl-8 text-xs tabular-nums"
                        inputMode="numeric"
                      />
                    </div>
                  </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        La función determina qué documentos de formalización (cotizaciones, contratos, acuerdos) puede aprobar o rechazar cada persona dentro del área.
        El celular (con indicativo de país, sin "+" ni espacios — ej. 573001234567) habilita a esa persona a preguntarle al ChatBot del área por WhatsApp.
      </p>
    </div>
  );
}
