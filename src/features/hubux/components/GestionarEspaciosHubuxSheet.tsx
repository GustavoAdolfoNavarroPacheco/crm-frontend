import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { actualizarEspacioHubux, eliminarEspacioHubux } from '../data/espaciosHubuxStore';
import { EspacioHubuxDialog } from './EspacioHubuxDialog';

interface GestionarEspaciosHubuxSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  espacios: EspacioHubux[];
}

export function GestionarEspaciosHubuxSheet({ open, onOpenChange, espacios }: GestionarEspaciosHubuxSheetProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [espacioEditar, setEspacioEditar] = useState<EspacioHubux | null>(null);
  const [espacioEliminar, setEspacioEliminar] = useState<EspacioHubux | null>(null);

  const abrirCrear = () => {
    setEspacioEditar(null);
    setDialogOpen(true);
  };

  const abrirEditar = (espacio: EspacioHubux) => {
    setEspacioEditar(espacio);
    setDialogOpen(true);
  };

  const handleToggleActivo = async (espacio: EspacioHubux) => {
    try {
      await actualizarEspacioHubux(espacio.id, { activo: !espacio.activo });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar el espacio', { description: message });
    }
  };

  const handleEliminar = async () => {
    if (!espacioEliminar) return;
    try {
      await eliminarEspacioHubux(espacioEliminar.id);
      toast.success(`Espacio "${espacioEliminar.nombre}" eliminado`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar el espacio', { description: message });
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg overflow-y-auto custom-scrollbar dark:bg-zinc-900 shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1),inset_0_6px_10px_-4px_rgba(0,0,0,0.35)]"
          style={{ top: '4rem', height: 'calc(100% - 4rem)' }}
          // Mismo ajuste que GestionarFacturacionHubuxSheet: el panel no debe cubrir la barra
          // superior (top) ni oscurecer el sidebar colapsado (left, ver comentario allá).
          overlayStyle={{ top: '4rem', height: 'calc(100% - 4rem)', left: '3.5rem' }}
        >
          <SheetHeader>
            <SheetTitle>Gestionar Espacios</SheetTitle>
          </SheetHeader>

          <div className="mt-4 flex flex-col gap-3">
            <Button type="button" onClick={abrirCrear} className="gap-1.5 self-start">
              <Plus className="h-4 w-4" />
              Nuevo Espacio
            </Button>

            {espacios.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">Sin espacios registrados todavía.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {espacios.map((espacio) => (
                  <div key={espacio.id} className="flex items-center gap-2 rounded-lg border border-border bg-card p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{espacio.nombre}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {espacio.tipo} · {espacio.capacidad} pers. · {espacio.ubicacion}
                      </p>
                      {!!espacio.observaciones && (
                        <p className="text-[11px] italic text-amber-700 dark:text-amber-400">{espacio.observaciones}</p>
                      )}
                    </div>
                    <Switch checked={espacio.activo} onCheckedChange={() => handleToggleActivo(espacio)} title="Activo" />
                    <Button type="button" size="icon" variant="ghost" onClick={() => abrirEditar(espacio)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setEspacioEliminar(espacio)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <EspacioHubuxDialog open={dialogOpen} onOpenChange={setDialogOpen} espacio={espacioEditar} />

      <ConfirmDialog
        open={!!espacioEliminar}
        onOpenChange={(v) => !v && setEspacioEliminar(null)}
        title="Eliminar espacio"
        description={`¿Estás segura de eliminar "${espacioEliminar?.nombre}"? Los agendamientos que ya tenga no se eliminan, pero dejarán de mostrar el nombre del espacio.`}
        onConfirm={handleEliminar}
      />
    </>
  );
}
