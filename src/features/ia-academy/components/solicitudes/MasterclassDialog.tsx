import { useEffect, useState } from 'react';
import { CalendarClock, Presentation } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CampoFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { TEXT_LIMITS } from '@/lib/validation';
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
    // Foto al ABRIR: si la masterclass cambia en Firestore con el diálogo abierto, no debe borrar lo que se está editando.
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
    <FormularioDialogo
      open={open}
      onOpenChange={(next) => !guardando && onOpenChange(next)}
      icon={Presentation}
      titulo="Modificar masterclass"
      descripcion="Actualiza el tema, el enlace y quién la dicta esta semana."
      tamano="sm"
      onSubmit={(e) => {
        e.preventDefault();
        handleGuardar();
      }}
      textoEnviar="Guardar cambios"
      enviando={guardando}
    >
      <SeccionFormulario titulo="Masterclass">
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-sm">
          <CalendarClock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="text-muted-foreground">
            Fecha fija: <span className="font-medium text-foreground">miércoles, 1:00 p. m.</span> (hora Colombia)
          </span>
        </div>
        <CampoFormulario id="masterclass-nombre" label="Nombre" requerido error={errors.nombre}>
          <Input
            id="masterclass-nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: IA para equipos de ventas"
            maxLength={TEXT_LIMITS.titulo}
            aria-invalid={!!errors.nombre}
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="masterclass-trainer" label="Trainer" requerido error={errors.trainer}>
          <Select value={trainer} onValueChange={setTrainer}>
            <SelectTrigger id="masterclass-trainer" aria-invalid={!!errors.trainer} className={CONTROL_SELECT}>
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
        </CampoFormulario>
        <CampoFormulario id="masterclass-url" label="Enlace de la clase" ayuda="El link de Meet, Zoom o Teams al que entran los asistentes.">
          <Input
            id="masterclass-url"
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
            className={CONTROL}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
