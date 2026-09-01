import { useEffect, useState } from 'react';
import { Save, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { TRAINERS_FORMACION } from '../../data/formacionesData';
import { Masterclass } from '../../data/solicitudesData';
import { useMasterclass, updateMasterclass } from '../../data/solicitudesStore';

interface MasterclassDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface FormErrors {
  nombre?: string;
  trainer?: string;
}

export function MasterclassDialog({ open, onOpenChange }: MasterclassDialogProps) {
  const masterclass = useMasterclass();
  const [nombre, setNombre] = useState('');
  const [url, setUrl] = useState('');
  const [trainer, setTrainer] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNombre(masterclass.nombre);
    setUrl(masterclass.url);
    setTrainer(masterclass.trainer);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleGuardar = async () => {
    const nextErrors: FormErrors = {};
    if (!nombre.trim()) nextErrors.nombre = 'El nombre es obligatorio.';
    if (!trainer) nextErrors.trainer = 'Selecciona un trainer.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const data: Masterclass = { nombre: nombre.trim(), url: url.trim(), trainer };
    setGuardando(true);
    try {
      await updateMasterclass(data);
      toast.success('Masterclass guardada', { description: data.nombre });
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo guardar la masterclass', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !guardando && onOpenChange(next)}>
      <DialogContent className="sm:max-w-[420px] min-w-0">
        <DialogHeader>
          <DialogTitle>Modificar Masterclass</DialogTitle>
          <DialogDescription>La fecha es fija: miércoles a la 1:00 PM, hora Colombia.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="masterclass-nombre" className="text-xs">
              Nombre <span className="text-destructive">*</span>
            </Label>
            <Input
              id="masterclass-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre de la masterclass"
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
            <Label htmlFor="masterclass-url" className="text-xs">
              URL de la clase
            </Label>
            <Input id="masterclass-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="masterclass-trainer" className="text-xs">
              Trainer <span className="text-destructive">*</span>
            </Label>
            <Select value={trainer} onValueChange={setTrainer}>
              <SelectTrigger id="masterclass-trainer" className={errors.trainer ? 'border-destructive focus-visible:ring-destructive' : undefined}>
                <SelectValue placeholder="Selecciona un trainer" />
              </SelectTrigger>
              <SelectContent>
                {TRAINERS_FORMACION.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.trainer && (
              <p className="flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="h-3 w-3" />
                {errors.trainer}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button size="sm" className="gap-1.5" onClick={handleGuardar} disabled={guardando}>
            {guardando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Guardar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
