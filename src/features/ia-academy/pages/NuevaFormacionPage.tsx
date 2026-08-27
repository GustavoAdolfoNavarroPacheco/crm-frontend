import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ClipboardList, Users, Paperclip, X, Check, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { addFormacion } from '../data/formacionesStore';
import { PlanFormacion, TipoOrganizacion, ModalidadFormacion, TIPOS_ORGANIZACION_FORMACION, MODALIDADES_FORMACION, PLAN_DEFAULTS } from '../data/formacionesData';

const ARCHIVO_ACCEPT = '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

interface FormErrors {
  titulo?: string;
  precio?: string;
  capacidad?: string;
}

/** Errores de campo, misma convención visual que ClienteDialog/otros formularios de la app. */
function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive flex items-center gap-1">
      <AlertTriangle className="h-3 w-3" />
      {message}
    </p>
  );
}

export default function NuevaFormacionPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [plan, setPlan] = useState<PlanFormacion | ''>('');
  const [modalidad, setModalidad] = useState<ModalidadFormacion | ''>('');
  const [tipoFormacion, setTipoFormacion] = useState<TipoOrganizacion | ''>('');
  const [precio, setPrecio] = useState('');
  const [capacidad, setCapacidad] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setArchivo(file);
    e.target.value = '';
  };

  const handleCancel = () => navigate('/formaciones');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: FormErrors = {};
    if (!titulo.trim()) nextErrors.titulo = 'El título es obligatorio.';

    const precioNum = Number(precio);
    if (!precio.trim()) nextErrors.precio = 'El precio es obligatorio.';
    else if (Number.isNaN(precioNum) || precioNum < 0) nextErrors.precio = 'Ingresa un valor numérico válido.';

    const capacidadNum = Number(capacidad);
    if (!capacidad.trim()) nextErrors.capacidad = 'La capacidad es obligatoria.';
    else if (!Number.isInteger(capacidadNum) || capacidadNum <= 0) nextErrors.capacidad = 'Ingresa un número entero mayor a 0.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const planFinal = plan || 'Booster';
    const defaults = PLAN_DEFAULTS[planFinal];

    addFormacion({
      nombre: titulo.trim(),
      descripcion: descripcion.trim(),
      estado: 'Pendiente',
      tipoOrganizacion: tipoFormacion || 'Empresa',
      empresa: null,
      plan: planFinal,
      modalidad: modalidad || undefined,
      dinero: precioNum,
      trainer: null,
      fechaInicio: null,
      fechaFin: null,
      horasRealizadas: 0,
      horasTotales: defaults.horasTotales,
      sesionesRealizadas: 0,
      sesionesTotales: defaults.sesionesTotales,
      personasActuales: 0,
      personasCapacidad: capacidadNum,
    });

    toast.success('Formación registrada', { description: `"${titulo.trim()}" quedó pendiente en el panel.` });
    navigate('/formaciones');
  };

  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <div className="w-full max-w-2xl">
        <button
          type="button"
          onClick={handleCancel}
          aria-label="Volver a Formaciones"
          title="Volver a Formaciones"
          className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      <Card className="w-full max-w-2xl shadow-sm overflow-hidden">
        <form onSubmit={handleSubmit}>
          <div className="flex items-center gap-2.5 border-b p-5 md:p-6">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ClipboardList className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-base md:text-lg font-bold text-foreground">Registrar nueva formación</h1>
              <p className="text-xs md:text-sm text-muted-foreground mt-0.5">
                Completa los campos obligatorios para que la formación quede disponible en el panel.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-4 p-5 md:p-6">
            <div className="space-y-1.5">
              <Label htmlFor="titulo">
                Título <span className="text-destructive">*</span>
              </Label>
              <Input
                id="titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Nombre de la formación"
                className={errors.titulo ? 'border-destructive focus-visible:ring-destructive' : undefined}
              />
              <FieldError message={errors.titulo} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="descripcion">Descripción</Label>
              <Textarea
                id="descripcion"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Describe brevemente la formación"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="plan">Plan</Label>
                <Select value={plan} onValueChange={(v) => setPlan(v as PlanFormacion)}>
                  <SelectTrigger id="plan">
                    <SelectValue placeholder="Seleccionar plan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Booster">Booster</SelectItem>
                    <SelectItem value="Odyssey">Odyssey</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="modalidad">Modalidad</Label>
                <Select value={modalidad} onValueChange={(v) => setModalidad(v as ModalidadFormacion)}>
                  <SelectTrigger id="modalidad">
                    <SelectValue placeholder="Seleccionar modalidad" />
                  </SelectTrigger>
                  <SelectContent>
                    {MODALIDADES_FORMACION.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="tipoFormacion">Tipo de formación</Label>
                <Select value={tipoFormacion} onValueChange={(v) => setTipoFormacion(v as TipoOrganizacion)}>
                  <SelectTrigger id="tipoFormacion">
                    <SelectValue placeholder="Seleccionar tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS_ORGANIZACION_FORMACION.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Estado</Label>
                <div className="flex h-10 items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground">
                  Pendiente
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="precio">
                  $ Precio (COP) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="precio"
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={precio}
                  onChange={(e) => setPrecio(e.target.value)}
                  placeholder="0"
                  className={errors.precio ? 'border-destructive focus-visible:ring-destructive' : undefined}
                />
                <FieldError message={errors.precio} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="capacidad">
                  Capacidad <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="capacidad"
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={capacidad}
                    onChange={(e) => setCapacidad(e.target.value)}
                    placeholder="0"
                    className={cn('pl-9', errors.capacidad && 'border-destructive focus-visible:ring-destructive')}
                  />
                </div>
                <FieldError message={errors.capacidad} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Propuesta</Label>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Formatos permitidos: PDF o DOCX.</p>
                  {archivo && <p className="text-xs font-medium text-foreground truncate mt-0.5">{archivo.name}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {archivo && (
                    <button
                      type="button"
                      onClick={() => setArchivo(null)}
                      className="text-xs text-muted-foreground hover:text-destructive"
                    >
                      Quitar
                    </button>
                  )}
                  <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => fileInputRef.current?.click()}>
                    <Paperclip className="h-3.5 w-3.5" />
                    Adjuntar
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ARCHIVO_ACCEPT}
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              Los campos obligatorios están marcados <span className="text-destructive">*</span>
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 border-t p-4 md:p-5">
            <button
              type="button"
              onClick={handleCancel}
              aria-label="Cancelar"
              title="Cancelar"
              className="flex h-10 w-10 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="submit"
              aria-label="Guardar formación"
              title="Guardar formación"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <Check className="h-4 w-4" />
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
