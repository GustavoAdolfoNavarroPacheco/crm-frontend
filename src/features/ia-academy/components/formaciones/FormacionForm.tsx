import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  ChevronsUpDown,
  ClipboardList,
  ExternalLink,
  FileText,
  Loader2,
  Paperclip,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { useData } from '@/contexts/DataContext';
import {
  Formacion,
  PlanFormacion,
  TipoOrganizacion,
  ModalidadFormacion,
  EstadoFormacion,
  ESTADOS_FORMACION,
  TIPOS_ORGANIZACION_FORMACION,
  MODALIDADES_FORMACION,
  PLAN_DEFAULTS,
  TRAINERS_FORMACION,
} from '../../data/formacionesData';

const ARCHIVO_ACCEPT =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

interface FormErrors {
  titulo?: string;
  precio?: string;
  capacidad?: string;
  empresa?: string;
  archivo?: string;
}

/** "300000000" -> "$300.000.000" (separador de miles con punto, formato colombiano). */
function formatPrecio(digits: string): string {
  if (!digits) return '';
  return `$${Number(digits).toLocaleString('es-CO')}`;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive flex items-center gap-1 mt-1">
      <AlertTriangle className="h-3 w-3 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

export interface FormacionFormProps {
  mode: 'create' | 'edit';
  initialData?: Formacion;
  isSubmitting?: boolean;
  onSubmit: (
    formData: {
      nombre: string;
      descripcion: string;
      estado: EstadoFormacion;
      tipoOrganizacion: TipoOrganizacion;
      empresa: string | null;
      empresaId: string | null;
      plan: PlanFormacion;
      modalidad?: ModalidadFormacion;
      dinero: number;
      trainer: string | null;
      personasCapacidad: number;
      horasTotales: number;
      sesionesTotales: number;
    },
    newFile?: File | null,
    removeOldFile?: boolean,
  ) => Promise<void>;
  onCancel: () => void;
}

export function FormacionForm({
  mode,
  initialData,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: FormacionFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { empresas } = useData();

  const [titulo, setTitulo] = useState(initialData?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(initialData?.descripcion ?? '');
  const [plan, setPlan] = useState<PlanFormacion | ''>(initialData?.plan ?? (mode === 'create' ? 'Booster' : ''));
  const [modalidad, setModalidad] = useState<ModalidadFormacion | ''>(initialData?.modalidad ?? 'Presencial');
  const [tipoFormacion, setTipoFormacion] = useState<TipoOrganizacion | ''>(initialData?.tipoOrganizacion ?? 'Empresa');
  const [empresaId, setEmpresaId] = useState(initialData?.empresaId ?? '');
  const [empresaOpen, setEmpresaOpen] = useState(false);
  const [estado, setEstado] = useState<EstadoFormacion>(initialData?.estado ?? 'Pendiente');
  const [trainer, setTrainer] = useState<string>(initialData?.trainer ?? 'none');
  const [precio, setPrecio] = useState(initialData?.dinero ? String(initialData.dinero) : '');
  const precioRef = useRef<HTMLInputElement>(null);
  const [capacidad, setCapacidad] = useState(initialData?.personasCapacidad ? String(initialData.personasCapacidad) : '');
  const [horasTotales, setHorasTotales] = useState(initialData?.horasTotales ?? 8);
  const [sesionesTotales, setSesionesTotales] = useState(initialData?.sesionesTotales ?? 4);

  // Gestión de archivo
  const [archivo, setArchivo] = useState<File | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  const empresaSeleccionada = empresas.find((e) => e.id === empresaId);

  // El valor formateado ("$300.000.000") cambia de longitud en cada tecla, así que el navegador
  // no puede adivinar dónde va el cursor — sin esto, el cursor salta al reformatearse y los
  // dígitos se insertan fuera de orden. Como este campo es un monto total (se escribe de
  // izquierda a derecha, no se edita en medio), fijar el cursor al final tras cada cambio es
  // suficiente y evita traer una librería de máscaras solo para este input.
  useEffect(() => {
    precioRef.current?.setSelectionRange(precioRef.current.value.length, precioRef.current.value.length);
  }, [precio]);

  useEffect(() => {
    if (initialData) {
      setTitulo(initialData.nombre);
      setDescripcion(initialData.descripcion ?? '');
      setPlan(initialData.plan);
      setModalidad(initialData.modalidad ?? 'Presencial');
      setTipoFormacion(initialData.tipoOrganizacion);
      setEmpresaId(initialData.empresaId ?? '');
      setEstado(initialData.estado);
      setTrainer(initialData.trainer ?? 'none');
      setPrecio(initialData.dinero ? String(initialData.dinero) : '');
      setCapacidad(initialData.personasCapacidad ? String(initialData.personasCapacidad) : '');
      setHorasTotales(initialData.horasTotales ?? 8);
      setSesionesTotales(initialData.sesionesTotales ?? 4);
    }
  }, [initialData]);

  // Al cambiar de plan en modo create (o si no se han personalizado horas/sesiones), sincronizar defaults
  const handlePlanChange = (selectedPlan: PlanFormacion) => {
    setPlan(selectedPlan);
    const defaults = PLAN_DEFAULTS[selectedPlan];
    if (defaults && mode === 'create') {
      setHorasTotales(defaults.horasTotales);
      setSesionesTotales(defaults.sesionesTotales);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        archivo: 'El archivo excede el tamaño máximo permitido de 15 MB.',
      }));
      e.target.value = '';
      return;
    }

    setErrors((prev) => ({ ...prev, archivo: undefined }));
    setArchivo(file);
    setRemoveExistingFile(false);
    e.target.value = '';
  };

  const handleRemoveNewFile = () => {
    setArchivo(null);
    setErrors((prev) => ({ ...prev, archivo: undefined }));
  };

  const handleRemoveExistingFile = () => {
    setRemoveExistingFile(true);
    setArchivo(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const tipoFinal = tipoFormacion || 'Empresa';
    const nextErrors: FormErrors = {};

    if (!titulo.trim()) nextErrors.titulo = 'El título es obligatorio.';

    const precioNum = Number(precio);
    if (!precio.trim()) nextErrors.precio = 'El precio es obligatorio.';
    else if (Number.isNaN(precioNum) || precioNum < 0) nextErrors.precio = 'Ingresa un valor numérico válido.';

    const capacidadNum = Number(capacidad);
    if (!capacidad.trim()) nextErrors.capacidad = 'La capacidad es obligatoria.';
    else if (!Number.isInteger(capacidadNum) || capacidadNum <= 0) nextErrors.capacidad = 'Ingresa un número entero mayor a 0.';

    if (tipoFinal === 'Empresa' && !empresaId) nextErrors.empresa = 'Selecciona la empresa correspondiente.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const planFinal = plan || 'Booster';
    const defaults = PLAN_DEFAULTS[planFinal];
    const finalHoras = horasTotales > 0 ? horasTotales : defaults.horasTotales;
    const finalSesiones = sesionesTotales > 0 ? sesionesTotales : defaults.sesionesTotales;

    await onSubmit(
      {
        nombre: titulo.trim(),
        descripcion: descripcion.trim(),
        estado: mode === 'create' ? 'Pendiente' : estado,
        tipoOrganizacion: tipoFinal,
        empresa: tipoFinal === 'Empresa' ? (empresaSeleccionada?.nombre ?? initialData?.empresa ?? null) : null,
        empresaId: tipoFinal === 'Empresa' ? empresaId || null : null,
        plan: planFinal,
        modalidad: modalidad || undefined,
        dinero: precioNum,
        trainer: trainer && trainer !== 'none' ? trainer : null,
        personasCapacidad: capacidadNum,
        horasTotales: finalHoras,
        sesionesTotales: finalSesiones,
      },
      archivo,
      removeExistingFile,
    );
  };

  const hasExistingProposal = Boolean(initialData?.propuestaUrl && !removeExistingFile);

  return (
    <Card className="w-full max-w-3xl shadow-sm overflow-hidden border border-border flex flex-col">
      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="flex shrink-0 items-center gap-3 border-b p-5 md:p-6 bg-card">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Volver"
            title="Volver"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors hover:bg-accent disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ClipboardList className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-base md:text-lg font-bold text-foreground">
              {mode === 'create' ? 'Registrar nueva formación' : `Editar formación: ${initialData?.nombre ?? ''}`}
            </h1>
            <p className="text-xs md:text-sm text-muted-foreground mt-0.5">
              {mode === 'create'
                ? 'Completa los campos obligatorios para que la formación quede disponible en el panel.'
                : 'Modifica los datos, estado, trainer o propuesta de la formación.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-5 p-5 md:p-8">
          <div className="space-y-2">
            <Label htmlFor="titulo">
              Título <span className="text-destructive">*</span>
            </Label>
            <Input
              id="titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Nombre de la formación"
              disabled={isSubmitting}
              className={errors.titulo ? 'border-destructive focus-visible:ring-destructive' : undefined}
            />
            <FieldError message={errors.titulo} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="descripcion">Descripción</Label>
            <Textarea
              id="descripcion"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Describe brevemente la formación y sus objetivos"
              rows={3}
              disabled={isSubmitting}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="plan">Plan</Label>
              <Select
                value={plan}
                onValueChange={(v) => handlePlanChange(v as PlanFormacion)}
                disabled={isSubmitting}
              >
                <SelectTrigger id="plan">
                  <SelectValue placeholder="Seleccionar plan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Booster">Booster (8h / 4 ses)</SelectItem>
                  <SelectItem value="Odyssey">Odyssey (16h / 6 ses)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="modalidad">Modalidad</Label>
              <Select
                value={modalidad}
                onValueChange={(v) => setModalidad(v as ModalidadFormacion)}
                disabled={isSubmitting}
              >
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

            <div className="space-y-2">
              <Label htmlFor="tipoFormacion">Tipo de formación</Label>
              <Select
                value={tipoFormacion}
                onValueChange={(v) => {
                  setTipoFormacion(v as TipoOrganizacion);
                  if (v === 'Natural') setEmpresaId('');
                }}
                disabled={isSubmitting}
              >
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

            <div className="space-y-2">
              <Label htmlFor="estadoFormacion">Estado</Label>
              {mode === 'create' ? (
                <div className="flex h-10 items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground">
                  Pendiente
                </div>
              ) : (
                <Select
                  value={estado}
                  onValueChange={(v) => setEstado(v as EstadoFormacion)}
                  disabled={isSubmitting}
                >
                  <SelectTrigger id="estadoFormacion">
                    <SelectValue placeholder="Seleccionar estado" />
                  </SelectTrigger>
                  <SelectContent>
                    {ESTADOS_FORMACION.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          {tipoFormacion !== 'Natural' && (
            <div className="space-y-2">
              <Label htmlFor="empresaSelect">
                Empresa <span className="text-destructive">*</span>
              </Label>
              <Popover open={empresaOpen} onOpenChange={setEmpresaOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="empresaSelect"
                    type="button"
                    variant="outline"
                    role="combobox"
                    disabled={isSubmitting}
                    aria-expanded={empresaOpen}
                    className={cn(
                      'w-full min-w-0 justify-between font-normal',
                      errors.empresa && 'border-destructive focus-visible:ring-destructive',
                    )}
                  >
                    <span className="truncate">
                      {empresaSeleccionada
                        ? empresaSeleccionada.nombre
                        : initialData?.empresa
                          ? initialData.empresa
                          : 'Seleccionar empresa...'}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Buscar por nombre o NIT..." />
                    <CommandList>
                      <CommandEmpty>No se encontraron empresas.</CommandEmpty>
                      <CommandGroup heading="Empresas">
                        {[...empresas]
                          .sort((a, b) => a.nombre.localeCompare(b.nombre))
                          .map((e) => (
                            <CommandItem
                              key={e.id}
                              value={`${e.nombre} ${e.nit}`}
                              onSelect={() => {
                                setEmpresaId(e.id);
                                setEmpresaOpen(false);
                              }}
                            >
                              <div className="flex items-center w-full min-w-0">
                                <Check
                                  className={cn(
                                    'mr-2 h-4 w-4 shrink-0',
                                    empresaId === e.id ? 'opacity-100' : 'opacity-0',
                                  )}
                                />
                                <span className="mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                  <Building2 className="h-4 w-4" />
                                </span>
                                <div className="flex flex-col min-w-0">
                                  <span className="font-medium truncate">{e.nombre}</span>
                                  <span className="text-xs text-muted-foreground truncate">NIT: {e.nit}</span>
                                </div>
                              </div>
                            </CommandItem>
                          ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <FieldError message={errors.empresa} />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="trainer">Trainer responsable</Label>
              <Select value={trainer} onValueChange={setTrainer} disabled={isSubmitting}>
                <SelectTrigger id="trainer">
                  <SelectValue placeholder="Seleccionar trainer" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin asignar</SelectItem>
                  {TRAINERS_FORMACION.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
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
                  disabled={isSubmitting}
                  className={cn('pl-9', errors.capacidad && 'border-destructive focus-visible:ring-destructive')}
                />
              </div>
              <FieldError message={errors.capacidad} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="precio">
                $ Precio (COP) <span className="text-destructive">*</span>
              </Label>
              <Input
                ref={precioRef}
                id="precio"
                type="text"
                inputMode="numeric"
                value={formatPrecio(precio)}
                onChange={(e) => setPrecio(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))}
                placeholder="$0"
                disabled={isSubmitting}
                className={errors.precio ? 'border-destructive focus-visible:ring-destructive' : undefined}
              />
              <FieldError message={errors.precio} />
            </div>
          </div>

          {mode === 'edit' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="horasTotales">Horas meta</Label>
                <Input
                  id="horasTotales"
                  type="number"
                  min="1"
                  value={horasTotales}
                  onChange={(e) => setHorasTotales(Number(e.target.value) || 0)}
                  disabled={isSubmitting}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sesionesTotales">Sesiones meta</Label>
                <Input
                  id="sesionesTotales"
                  type="number"
                  min="1"
                  value={sesionesTotales}
                  onChange={(e) => setSesionesTotales(Number(e.target.value) || 0)}
                  disabled={isSubmitting}
                />
              </div>
            </div>
          )}

          {/* Adjunto de propuesta */}
          <div className="space-y-2">
            <Label>Propuesta comercial</Label>
            <div className="flex flex-col gap-3 rounded-lg border border-dashed p-4 bg-muted/20">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Formatos permitidos: PDF o DOCX (Máx. 15 MB).</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSubmitting}
                    className="gap-1.5 h-8 text-xs"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    {hasExistingProposal || archivo ? 'Cambiar archivo' : 'Adjuntar propuesta'}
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

              {/* Archivo actual en Storage */}
              {hasExistingProposal && !archivo && (
                <div className="flex items-center justify-between gap-2 rounded-md border bg-card px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-primary shrink-0" />
                    <span className="font-medium text-foreground truncate">
                      {initialData?.propuestaNombre ?? 'Propuesta adjunta'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {initialData?.propuestaUrl && (
                      <a
                        href={initialData.propuestaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-primary hover:bg-primary/10 transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Ver
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleRemoveExistingFile}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-destructive hover:bg-destructive/10 transition-colors"
                      title="Eliminar propuesta actual"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Quitar
                    </button>
                  </div>
                </div>
              )}

              {/* Archivo nuevo seleccionado pendiente de subir */}
              {archivo && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium text-emerald-800 dark:text-emerald-200 truncate">{archivo.name}</p>
                      <p className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80">
                        {(archivo.size / 1024 / 1024).toFixed(2)} MB · Listo para subir
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveNewFile}
                    disabled={isSubmitting}
                    className="text-xs text-muted-foreground hover:text-destructive shrink-0 px-1"
                  >
                    Quitar
                  </button>
                </div>
              )}

              <FieldError message={errors.archivo} />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Los campos obligatorios están marcados <span className="text-destructive">*</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t p-5 md:p-6 bg-card">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting} className="gap-1.5">
            <X className="h-4 w-4" />
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting} className="gap-1.5">
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {mode === 'create' ? 'Guardar formación' : 'Actualizar formación'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
