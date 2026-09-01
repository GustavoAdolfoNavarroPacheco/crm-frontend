import { useState } from 'react';
import { UserPlus, User, IdCard, Phone, Mail, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFormaciones } from '../../data/formacionesStore';
import { addEstudiante, normalizeCedula, useEstudiantes } from '../../data/estudiantesStore';
import { EstadoEstudiante, PlanEstudiante } from '../../data/estudiantesData';

interface CrearEstudianteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void;
}

const EMPRESAS_SUGERIDAS = [
  'Soliplast',
  'Cajasan',
  'Campuslands',
  'Fenalco',
  'Alafecha',
  'Megamall',
  'FullService',
  'Comfenalco',
];

export function CrearEstudianteDialog({ open, onOpenChange, onCreated }: CrearEstudianteDialogProps) {
  const formaciones = useFormaciones();
  const estudiantes = useEstudiantes();

  const [nombre, setNombre] = useState('');
  const [cedula, setCedula] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [empresa, setEmpresa] = useState('Soliplast');
  const [empresaPersonalizada, setEmpresaPersonalizada] = useState('');
  const [subCompania, setSubCompania] = useState('No aplica');
  const [estado, setEstado] = useState<EstadoEstudiante>('En formación');
  const [plan, setPlan] = useState<PlanEstudiante>('Odyssey');
  const [formacionId, setFormacionId] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  const resetForm = () => {
    setNombre('');
    setCedula('');
    setTelefono('');
    setCorreo('');
    setEmpresa('Soliplast');
    setEmpresaPersonalizada('');
    setSubCompania('No aplica');
    setEstado('En formación');
    setPlan('Odyssey');
    setFormacionId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre.trim()) {
      toast.error('Nombre obligatorio', { description: 'Por favor ingresa el nombre del estudiante.' });
      return;
    }
    if (!cedula.trim()) {
      toast.error('Cédula obligatoria', { description: 'Por favor ingresa el número de documento.' });
      return;
    }
    if (!correo.trim()) {
      toast.error('Correo obligatorio', { description: 'Por favor ingresa un correo electrónico válido.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      toast.error('Correo inválido', { description: 'Ingresa un correo electrónico con un formato válido.' });
      return;
    }
    const cedulaKey = normalizeCedula(cedula);
    if (estudiantes.some((e) => normalizeCedula(e.cedula) === cedulaKey)) {
      toast.error('Documento duplicado', { description: 'Ya existe un estudiante registrado con esta cédula.' });
      return;
    }

    const empresaFinal = empresa === 'otra' ? empresaPersonalizada.trim() || 'Empresa Independiente' : empresa;
    const formacionSeleccionada = formaciones.find((f) => f.id === formacionId);

    setIsSubmitting(true);
    try {
      await addEstudiante({
        nombre: nombre.trim(),
        cedula: cedula.trim(),
        telefono: telefono.trim() || 'N/A',
        correo: correo.trim(),
        empresa: empresaFinal,
        subCompania: subCompania.trim() || 'No aplica',
        estado,
        plan,
        formacionNombre: formacionSeleccionada?.nombre || 'Formación General',
        formacionId: formacionSeleccionada?.id || null,
      });

      toast.success('Estudiante registrado', {
        description: `${nombre.trim()} ha sido añadido exitosamente.`,
      });

      resetForm();
      onOpenChange(false);
      onCreated?.();
    } catch {
      toast.error('Error al registrar', { description: 'No se pudo guardar el estudiante.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle>Nuevo Estudiante</DialogTitle>
              <DialogDescription className="text-xs">
                Registra un nuevo participante en las formaciones de IA Academy.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="nombre" className="text-xs font-semibold">
              Nombre Completo <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="nombre"
                placeholder="Ej. Laura Victoria Jaimes Carrillo"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="pl-9 text-xs"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cedula" className="text-xs font-semibold">
                Cédula / Documento <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <IdCard className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="cedula"
                  placeholder="Ej. 1098753837"
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  className="pl-9 text-xs"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="telefono" className="text-xs font-semibold">
                Teléfono
              </Label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="telefono"
                  placeholder="Ej. 3008078854"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  className="pl-9 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="correo" className="text-xs font-semibold">
              Correo Electrónico <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="correo"
                type="email"
                placeholder="Ej. usuario@empresa.com.co"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                className="pl-9 text-xs"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Empresa</Label>
              <Select value={empresa} onValueChange={setEmpresa}>
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="Seleccionar empresa" />
                </SelectTrigger>
                <SelectContent>
                  {EMPRESAS_SUGERIDAS.map((emp) => (
                    <SelectItem key={emp} value={emp} className="text-xs">
                      {emp}
                    </SelectItem>
                  ))}
                  <SelectItem value="otra" className="text-xs">
                    Otra empresa...
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="subCompania" className="text-xs font-semibold">
                Sub Compañía
              </Label>
              <Input
                id="subCompania"
                placeholder="Ej. Soliplast / No aplica"
                value={subCompania}
                onChange={(e) => setSubCompania(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          {empresa === 'otra' && (
            <div className="space-y-1.5">
              <Label htmlFor="empresaPersonalizada" className="text-xs font-semibold">
                Nombre de la Empresa
              </Label>
              <div className="relative">
                <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="empresaPersonalizada"
                  placeholder="Ingresa el nombre de la empresa"
                  value={empresaPersonalizada}
                  onChange={(e) => setEmpresaPersonalizada(e.target.value)}
                  className="pl-9 text-xs"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Estado Inicial</Label>
              <Select value={estado} onValueChange={(val) => setEstado(val as EstadoEstudiante)}>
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
              <Select value={plan} onValueChange={(val) => setPlan(val as PlanEstudiante)}>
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
            <Label className="text-xs font-semibold">Formación Asignada</Label>
            <Select value={formacionId} onValueChange={setFormacionId}>
              <SelectTrigger className="text-xs">
                <SelectValue placeholder="Seleccionar formación (opcional)" />
              </SelectTrigger>
              <SelectContent>
                {formaciones.map((f) => (
                  <SelectItem key={f.id} value={f.id} className="text-xs">
                    {f.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              Guardar Estudiante
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
