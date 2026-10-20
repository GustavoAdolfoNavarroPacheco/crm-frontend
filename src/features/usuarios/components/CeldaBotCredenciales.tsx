import { useState } from 'react';
import { ChevronDown, LockOpen, RotateCcw } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  desbloquearWhatsAppLogin, restablecerWhatsAppLogin, type RegistroWhatsAppLogin,
} from '@/features/orbit/data/whatsappLoginStore';

const fecha = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const hora = (ms: number) => new Date(ms).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });

interface CeldaBotCredencialesProps {
  nombre: string;
  /** Las credenciales de WhatsApp Login de la persona; sin ellas, «Sin configurar». */
  registro: RegistroWhatsAppLogin | undefined;
  /** Se llama tras restablecer o desbloquear, para volver a leer la lista. */
  onCambio: () => void | Promise<void>;
}

/**
 * Columna «Bot Credenciales» de Usuarios (la ven DEV, CEO y Coordinador de Operaciones). Dice si la persona configuró su WhatsApp Login; si lo
 * hizo, al tocar «Configurado» se ve su usuario, cuándo se actualizó y se pueden restablecer. La contraseña no se muestra nunca: el servidor la
 * guarda con hash.
 */
export function CeldaBotCredenciales({ nombre, registro, onCambio }: CeldaBotCredencialesProps) {
  const [abierto, setAbierto] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [trabajando, setTrabajando] = useState(false);

  if (!registro) return <div className="flex justify-center"><Badge variant="outline" className="text-muted-foreground">Sin configurar</Badge></div>;

  const bloqueado = registro.bloqueadoHasta !== null && registro.bloqueadoHasta > Date.now();

  const desbloquear = async () => {
    setTrabajando(true);
    try {
      await desbloquearWhatsAppLogin(registro.email);
      toast.success('WhatsApp Login desbloqueado');
      setAbierto(false);
      await onCambio();
    } catch (err) {
      toast.error('No se pudo desbloquear', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setTrabajando(false);
    }
  };

  const restablecer = async () => {
    try {
      await restablecerWhatsAppLogin(registro.email);
      toast.success('Credenciales restablecidas', { description: `${nombre} podrá registrar unas nuevas en los ajustes de Orbit.` });
      setAbierto(false);
      await onCambio();
    } catch (err) {
      toast.error('No se pudo restablecer', { description: err instanceof Error ? err.message : 'Error desconocido' });
      throw err; // El diálogo se queda abierto si falla.
    }
  };

  return (
    <div className="flex justify-center">
      <Popover open={abierto} onOpenChange={setAbierto}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/15 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-500/40 dark:text-emerald-300"
          >
            Configurado
            <ChevronDown className="h-3 w-3" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="center" sideOffset={8} className="w-64 overflow-hidden p-0">
          <dl className="space-y-3 px-4 py-4">
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">Usuario de WhatsApp Login</dt>
              <dd className="truncate text-sm font-medium text-foreground">{registro.usuario}</dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">Actualizado</dt>
              <dd className="text-sm font-medium text-foreground">{fecha(registro.actualizadoEn)}</dd>
            </div>
          </dl>
          {bloqueado && registro.bloqueadoHasta !== null && (
            <p className="mx-4 mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
              Bloqueado por intentos fallidos hasta las {hora(registro.bloqueadoHasta)}.
            </p>
          )}
          <div className="flex flex-col gap-2 border-t border-border bg-muted/30 p-3">
            {bloqueado && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={trabajando}
                onClick={() => { void desbloquear(); }}
                className="w-full border border-amber-500/30 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 hover:text-amber-700 dark:text-amber-400"
              >
                <LockOpen className="h-3.5 w-3.5" aria-hidden="true" /> Desbloquear
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={trabajando}
              onClick={() => setConfirmar(true)}
              className="w-full border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restablecer
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <ConfirmDialog
        open={confirmar}
        onOpenChange={setConfirmar}
        title="Restablecer credenciales"
        description={`Se borrarán el usuario y la contraseña de WhatsApp Login de ${nombre} y se cerrarán sus sesiones privadas. Tendrá que registrarlos de nuevo en los ajustes de Orbit.`}
        confirmLabel="Restablecer"
        onConfirm={restablecer}
      />
    </div>
  );
}
