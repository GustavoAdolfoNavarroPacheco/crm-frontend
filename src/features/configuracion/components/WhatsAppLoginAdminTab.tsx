import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyRound, Loader2, LockOpen, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useData } from '@/contexts/DataContext';
import { nombreDeUsuario } from '@/features/usuarios/data/formatoUsuarios';
import {
  desbloquearWhatsAppLogin, listarWhatsAppLogin, restablecerWhatsAppLogin, type RegistroWhatsAppLogin,
} from '@/features/orbit/data/whatsappLoginStore';

const hora = (ms: number) => new Date(ms).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
const fecha = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

function Estado({ registro, ahora }: { registro: RegistroWhatsAppLogin | undefined; ahora: number }) {
  if (!registro) return <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Sin configurar</span>;
  if (registro.bloqueadoHasta && registro.bloqueadoHasta > ahora) {
    return <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">Bloqueado hasta las {hora(registro.bloqueadoHasta)}</span>;
  }
  return <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">Configurado</span>;
}

/**
 * Pestaña «WhatsApp Login Credenciales» de Usuarios (solo DEV, CEO y Coordinador de Operaciones; el servidor lo vuelve a exigir). Muestra el
 * usuario de WhatsApp Login de cada persona y su estado. Las contraseñas NO se pueden ver: el servidor las guarda con hash. Si alguien las
 * olvida, se restablecen aquí y la persona pone unas nuevas en los ajustes de Orbit; si se bloquearon por intentos fallidos, se desbloquean.
 */
export function WhatsAppLoginAdminTab() {
  const { allowedUsers } = useData();
  const [registros, setRegistros] = useState<RegistroWhatsAppLogin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [aRestablecer, setARestablecer] = useState<{ email: string; nombre: string } | null>(null);
  const [trabajando, setTrabajando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setRegistros((await listarWhatsAppLogin()).registros);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las credenciales.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);

  const porCorreo = useMemo(() => new Map((registros ?? []).map((r) => [r.email.toLowerCase(), r])), [registros]);
  const filas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return allowedUsers
      .filter((u) => u.roles.length > 0)
      .map((u) => ({ email: u.email.toLowerCase(), nombre: nombreDeUsuario(u) }))
      .filter((u) => !texto || u.nombre.toLowerCase().includes(texto) || u.email.includes(texto))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [allowedUsers, busqueda]);

  const desbloquear = async (email: string) => {
    setTrabajando(email);
    try {
      await desbloquearWhatsAppLogin(email);
      toast.success('WhatsApp Login desbloqueado');
      await cargar();
    } catch (err) {
      toast.error('No se pudo desbloquear', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setTrabajando(null);
    }
  };

  const restablecer = async () => {
    if (!aRestablecer) return;
    try {
      await restablecerWhatsAppLogin(aRestablecer.email);
      toast.success('WhatsApp Login restablecido', { description: `${aRestablecer.nombre} deberá configurarlo de nuevo en los ajustes de Orbit.` });
      await cargar();
    } catch (err) {
      toast.error('No se pudo restablecer', { description: err instanceof Error ? err.message : 'Error desconocido' });
      throw err; // El diálogo se queda abierto si falla.
    }
  };

  const ahora = Date.now();

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre o correo…" aria-label="Buscar persona" className="pl-9" />
        </div>
        <Button type="button" variant="outline" onClick={() => { void cargar(); }} disabled={cargando}>
          <RefreshCw className={cargando ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" /> Actualizar
        </Button>
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Las contraseñas no se pueden ver: se guardan con hash. Si alguien olvida las suyas, restablécelas; esa persona pone unas nuevas en los ajustes de Orbit.
      </p>

      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-border bg-card custom-scrollbar">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Persona</TableHead>
                <TableHead>Usuario de WhatsApp Login</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Actualizado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cargando && !registros ? (
                <TableRow><TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" aria-hidden="true" />Cargando…</TableCell></TableRow>
              ) : filas.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">No hay personas que coincidan.</TableCell></TableRow>
              ) : filas.map((u) => {
                const registro = porCorreo.get(u.email);
                const bloqueado = !!registro && !!registro.bloqueadoHasta && registro.bloqueadoHasta > ahora;
                return (
                  <TableRow key={u.email}>
                    <TableCell>
                      <div className="font-medium text-foreground">{u.nombre}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{registro ? registro.usuario : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell><Estado registro={registro} ahora={ahora} /></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fecha(registro?.actualizadoEn ?? null)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {bloqueado && (
                          <Button type="button" size="sm" variant="outline" disabled={trabajando === u.email} onClick={() => { void desbloquear(u.email); }}>
                            <LockOpen className="h-3.5 w-3.5" aria-hidden="true" /> Desbloquear
                          </Button>
                        )}
                        {registro && (
                          <Button type="button" size="sm" variant="outline" disabled={trabajando === u.email} onClick={() => setARestablecer({ email: u.email, nombre: u.nombre })}>
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restablecer
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        open={aRestablecer !== null}
        onOpenChange={(abierto) => { if (!abierto) setARestablecer(null); }}
        title="Restablecer WhatsApp Login"
        description={`Se borrarán el usuario y la contraseña de ${aRestablecer?.nombre ?? ''} y se cerrarán sus sesiones privadas. Tendrá que configurarlos de nuevo en los ajustes de Orbit.`}
        confirmLabel="Restablecer"
        onConfirm={restablecer}
      />
    </div>
  );
}
