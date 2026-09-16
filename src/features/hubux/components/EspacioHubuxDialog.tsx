import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { TEXT_LIMITS, NUMERIC_LIMITS, clampNumber } from '@/lib/validation';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { TIPOS_ESPACIO_HUBUX, TipoEspacioHubux } from '../data/oportunidadesHubuxData';
import { crearEspacioHubux, actualizarEspacioHubux } from '../data/espaciosHubuxStore';

interface EspacioHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null crea un espacio nuevo; con un espacio, edita. */
  espacio: EspacioHubux | null;
}

export function EspacioHubuxDialog({ open, onOpenChange, espacio }: EspacioHubuxDialogProps) {
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoEspacioHubux>('Salón');
  const [capacidad, setCapacidad] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [activo, setActivo] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setNombre(espacio?.nombre || '');
      setTipo(espacio?.tipo || 'Salón');
      setCapacidad(espacio ? String(espacio.capacidad) : '');
      setUbicacion(espacio?.ubicacion || '');
      setObservaciones(espacio?.observaciones || '');
      setActivo(espacio?.activo ?? true);
    }
  }, [open, espacio]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !ubicacion.trim()) {
      toast.error('Por favor completa nombre y ubicación.');
      return;
    }

    const capacidadNum = clampNumber(Number(capacidad), 1, NUMERIC_LIMITS.cantidadMaximo);

    try {
      setLoading(true);
      const data = {
        nombre: nombre.trim(),
        tipo,
        capacidad: capacidadNum,
        ubicacion: ubicacion.trim(),
        observaciones: observaciones.trim() || undefined,
        activo,
      };
      if (espacio) {
        await actualizarEspacioHubux(espacio.id, data);
        toast.success('Espacio actualizado');
      } else {
        await crearEspacioHubux(data);
        toast.success('Espacio creado');
      }
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      toast.error('Error al guardar el espacio', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{espacio ? 'Editar Espacio' : 'Nuevo Espacio'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Nombre *</label>
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={TEXT_LIMITS.nombreCorto} autoFocus />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Tipo</label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoEspacioHubux)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_ESPACIO_HUBUX.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Capacidad *</label>
              <Input
                type="number"
                min={1}
                value={capacidad}
                onChange={(e) => setCapacidad(e.target.value)}
                placeholder="Personas"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Ubicación *</label>
            <Input value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} maxLength={TEXT_LIMITS.ubicacionLibre} placeholder="Ej. Formación – Zona franca" />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Observaciones</label>
            <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={TEXT_LIMITS.comentarioCorto} rows={2} placeholder="Ej. Agendamiento solo los fines de semana" />
          </div>

          <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
            <div>
              <p className="text-xs font-semibold text-foreground">Activo</p>
              <p className="text-[10px] text-muted-foreground">Un espacio inactivo no aparece en la grilla de Agendamiento.</p>
            </div>
            <Switch checked={activo} onCheckedChange={setActivo} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Guardando...' : espacio ? 'Guardar cambios' : 'Crear Espacio'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
