import { useState, useEffect } from 'react';
import { User, Trash2, Edit3 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { cn } from '@/lib/utils';
import { Estudiante, EstadoEstudiante, PlanEstudiante, ESTADO_ESTUDIANTE_STYLES } from '../../data/estudiantesData';
import { updateEstudiante, deleteEstudiante } from '../../data/estudiantesStore';

interface DetalleEstudianteDialogProps {
  estudiante: Estudiante | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated?: () => void;
}

export function DetalleEstudianteDialog({
  estudiante,
  open,
  onOpenChange,
  onUpdated,
}: DetalleEstudianteDialogProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [nombre, setNombre] = useState('');
  const [cedula, setCedula] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [subCompania, setSubCompania] = useState('');
  const [estado, setEstado] = useState<EstadoEstudiante>('En formación');
  const [plan, setPlan] = useState<PlanEstudiante>('Odyssey');
  const [fechaFinalizacion, setFechaFinalizacion] = useState('');

  useEffect(() => {
    if (estudiante) {
      setNombre(estudiante.nombre);
      setCedula(estudiante.cedula);
      setTelefono(estudiante.telefono);
      setCorreo(estudiante.correo);
      setEmpresa(estudiante.empresa);
      setSubCompania(estudiante.subCompania);
      setEstado(estudiante.estado);
      setPlan(estudiante.plan);
      setFechaFinalizacion(estudiante.fechaFinalizacion ?? '');
      setIsEditing(false);
    }
  }, [estudiante]);

  if (!estudiante) return null;

  const handleSave = async () => {
    if (!nombre.trim() || !cedula.trim() || !correo.trim()) {
      toast.error('Campos requeridos', { description: 'Nombre, cédula y correo son obligatorios.' });
      return;
    }

    setIsSaving(true);
    try {
      // La cédula no se envía: es el id del documento (ver normalizeCedula() en
      // estudiantesStore.ts) y el campo de abajo es de solo lectura precisamente para que no
      // se pueda desincronizar el id del documento de su propio campo "cedula".
      await updateEstudiante(estudiante.id, {
        nombre: nombre.trim(),
        telefono: telefono.trim(),
        correo: correo.trim(),
        empresa: empresa.trim(),
        subCompania: subCompania.trim(),
        estado,
        plan,
        fechaFinalizacion: fechaFinalizacion.trim() || null,
      });

      toast.success('Estudiante actualizado', {
        description: 'Los cambios han sido guardados correctamente.',
      });

      setIsEditing(false);
      onUpdated?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo guardar', { description: message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteEstudiante(estudiante.id);
      toast.success('Estudiante eliminado', { description: `${estudiante.nombre} fue removido del listado.` });
      onOpenChange(false);
      onUpdated?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo eliminar', { description: message });
    }
  };

  const badgeStyle = ESTADO_ESTUDIANTE_STYLES[estudiante.estado]?.badge;

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                <User className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold">{estudiante.nombre}</DialogTitle>
                <DialogDescription className="text-xs">
                  Inscrito desde el {estudiante.inscritoDesde}
                </DialogDescription>
              </div>
            </div>
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                badgeStyle
              )}
            >
              {estudiante.estado}
            </span>
          </div>
        </DialogHeader>

        {isEditing ? (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Nombre Completo</Label>
              <Input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Cédula</Label>
                <Input value={cedula} disabled className="text-xs" title="La cédula no se puede editar una vez registrada." />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Teléfono</Label>
                <Input
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Correo Electrónico</Label>
              <Input
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Empresa</Label>
                <Input
                  value={empresa}
                  onChange={(e) => setEmpresa(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Sub Compañía</Label>
                <Input
                  value={subCompania}
                  onChange={(e) => setSubCompania(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Estado</Label>
                <Select value={estado} onValueChange={(v) => setEstado(v as EstadoEstudiante)}>
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="En formación" className="text-xs">En formación</SelectItem>
                    <SelectItem value="Inscrito" className="text-xs">Inscrito</SelectItem>
                    <SelectItem value="Formado" className="text-xs">Formado</SelectItem>
                    <SelectItem value="Sin iniciar" className="text-xs">Sin iniciar</SelectItem>
                    <SelectItem value="Retirado" className="text-xs">Retirado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Plan</Label>
                <Select value={plan} onValueChange={(v) => setPlan(v as PlanEstudiante)}>
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Odyssey" className="text-xs">Odyssey</SelectItem>
                    <SelectItem value="Booster" className="text-xs">Booster</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Fecha Finalización (opcional)</Label>
              <Input
                placeholder="Ej. 23/8/2026"
                value={fechaFinalizacion}
                onChange={(e) => setFechaFinalizacion(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3 py-2 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-card/60 p-3">
              <div className="space-y-0.5">
                <span className="text-[11px] text-muted-foreground">Cédula:</span>
                <p className="font-semibold text-foreground">{estudiante.cedula}</p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] text-muted-foreground">Teléfono:</span>
                <p className="font-semibold text-foreground">{estudiante.telefono || '—'}</p>
              </div>
              <div className="col-span-2 space-y-0.5 pt-1">
                <span className="text-[11px] text-muted-foreground">Correo:</span>
                <p className="font-semibold text-foreground break-all">{estudiante.correo}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-card/60 p-3">
              <div className="space-y-0.5">
                <span className="text-[11px] text-muted-foreground">Empresa:</span>
                <p className="font-semibold text-foreground">{estudiante.empresa}</p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] text-muted-foreground">Sub Compañía:</span>
                <p className="font-semibold text-foreground">{estudiante.subCompania}</p>
              </div>
              <div className="space-y-0.5 pt-1">
                <span className="text-[11px] text-muted-foreground">Plan:</span>
                <p className="font-semibold text-foreground">{estudiante.plan}</p>
              </div>
              <div className="space-y-0.5 pt-1">
                <span className="text-[11px] text-muted-foreground">Fecha finalización:</span>
                <p className="font-semibold text-foreground">{estudiante.fechaFinalizacion || '—'}</p>
              </div>
            </div>

            {estudiante.formacionNombre && (
              <div className="rounded-lg border border-border bg-card/60 p-3">
                <span className="text-[11px] text-muted-foreground">Formación Actual:</span>
                <p className="font-semibold text-foreground">{estudiante.formacionNombre}</p>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-2">
          {isEditing ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(false)}
                disabled={isSaving}
              >
                Cancelar
              </Button>
              <Button type="button" size="sm" onClick={handleSave} disabled={isSaving}>
                {isSaving ? 'Guardando...' : 'Guardar Cambios'}
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="gap-1.5"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cerrar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setIsEditing(true)}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar
                </Button>
              </div>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <ConfirmDialog
      open={confirmDeleteOpen}
      onOpenChange={setConfirmDeleteOpen}
      title="Eliminar estudiante"
      description={`¿Estás seguro de eliminar a "${estudiante.nombre}"? Esta acción no se puede deshacer.`}
      confirmLabel="Eliminar"
      onConfirm={handleDelete}
    />
    </>
  );
}
