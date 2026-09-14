import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  User,
  IdCard,
  Phone,
  Mail,
  Building2,
  Wallet,
  Briefcase,
  GraduationCap,
  ChevronsUpDown,
  X,
  Check,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { useData } from '@/contexts/DataContext';
import { useFormaciones } from '../../data/formacionesStore';
import { normalizeCedula, useEstudiantes } from '../../data/estudiantesStore';
import {
  Estudiante,
  EstadoPagoEstudiante,
  MetodoPagoEstudiante,
  ESTADOS_PAGO_ESTUDIANTE,
  METODOS_PAGO_ESTUDIANTE,
  ROLES_ESTUDIANTE,
} from '../../data/estudiantesData';

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{children}</p>;
}

/** "300000000" -> "$300.000.000" (separador de miles con punto, formato colombiano). */
function formatValorPago(digits: string): string {
  if (!digits) return '';
  return `$${Number(digits).toLocaleString('es-CO')}`;
}

export interface EstudianteFormData {
  nombre: string;
  cedula: string;
  telefono: string;
  correo: string;
  empresa: string;
  subCompania: string;
  plan: Estudiante['plan'];
  formacionNombre: string;
  formacionId: string | null;
  referenciaPago?: string;
  valorPago?: number;
  estadoPago: EstadoPagoEstudiante;
  metodoPago: MetodoPagoEstudiante;
  cargo?: string;
  rol?: string;
}

export interface EstudianteFormProps {
  mode: 'create' | 'edit';
  initialData?: Estudiante;
  isSubmitting?: boolean;
  onSubmit: (data: EstudianteFormData) => Promise<void>;
  onCancel: () => void;
}

export function EstudianteForm({
  mode,
  initialData,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: EstudianteFormProps) {
  const formaciones = useFormaciones();
  const estudiantes = useEstudiantes();
  const { empresas } = useData();
  const empresasOrdenadas = useMemo(
    () => [...empresas].sort((a, b) => a.nombre.localeCompare(b.nombre)),
    [empresas],
  );

  const [nombre, setNombre] = useState(initialData?.nombre ?? '');
  const [cedula, setCedula] = useState(initialData?.cedula ?? '');
  const [telefono, setTelefono] = useState(initialData?.telefono ?? '');
  const [correo, setCorreo] = useState(initialData?.correo ?? '');

  const [referenciaPago, setReferenciaPago] = useState(initialData?.referenciaPago ?? '');
  const [valorPago, setValorPago] = useState(initialData?.valorPago ? String(initialData.valorPago) : '');
  const valorPagoRef = useRef<HTMLInputElement>(null);
  const [estadoPago, setEstadoPago] = useState<EstadoPagoEstudiante>(initialData?.estadoPago ?? 'Pendiente');
  const [metodoPago, setMetodoPago] = useState<MetodoPagoEstudiante>(initialData?.metodoPago ?? 'Transferencia');

  const [cargo, setCargo] = useState(initialData?.cargo ?? '');
  const [rol, setRol] = useState(initialData?.rol ?? '');
  const [empresa, setEmpresa] = useState('');
  const [empresaOpen, setEmpresaOpen] = useState(false);
  const [empresaPersonalizada, setEmpresaPersonalizada] = useState('');
  const [subCompania, setSubCompania] = useState(initialData?.subCompania ?? 'No aplica');

  const [formacionId, setFormacionId] = useState(initialData?.formacionId ?? '');

  // En modo edición, initialData (y la lista de empresas conocidas) puede llegar después del
  // primer render — este efecto resincroniza todos los campos cuando eso ocurre, igual que
  // FormacionForm.tsx. También resuelve si la empresa guardada corresponde a una empresa
  // conocida (Select normal) o es texto libre (rama "Otra empresa...").
  useEffect(() => {
    if (!initialData) return;
    setNombre(initialData.nombre);
    setCedula(initialData.cedula);
    setTelefono(initialData.telefono);
    setCorreo(initialData.correo);
    setReferenciaPago(initialData.referenciaPago ?? '');
    setValorPago(initialData.valorPago ? String(initialData.valorPago) : '');
    setEstadoPago(initialData.estadoPago ?? 'Pendiente');
    setMetodoPago(initialData.metodoPago ?? 'Transferencia');
    setCargo(initialData.cargo ?? '');
    setRol(initialData.rol ?? '');
    setSubCompania(initialData.subCompania || 'No aplica');
    setFormacionId(initialData.formacionId ?? '');

    const empresaConocida = empresas.find((e) => e.nombre === initialData.empresa);
    setEmpresa(empresaConocida ? empresaConocida.nombre : initialData.empresa ? 'otra' : '');
    setEmpresaPersonalizada(empresaConocida ? '' : initialData.empresa ?? '');
  }, [initialData, empresas]);

  // El valor formateado ("$300.000.000") cambia de longitud en cada tecla, así que el navegador
  // no puede adivinar dónde va el cursor — sin esto, el cursor salta al reformatearse y los
  // dígitos se insertan fuera de orden. Como este campo es un monto total (se escribe de
  // izquierda a derecha, no se edita en medio), fijar el cursor al final tras cada cambio es
  // suficiente y evita traer una librería de máscaras solo para este input.
  useEffect(() => {
    valorPagoRef.current?.setSelectionRange(valorPagoRef.current.value.length, valorPagoRef.current.value.length);
  }, [valorPago]);

  const handleFormacionChange = (id: string) => {
    setFormacionId(id);
    const seleccionada = formaciones.find((f) => f.id === id);
    if (seleccionada) setValorPago(String(seleccionada.dinero));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre.trim()) {
      toast.error('Nombre obligatorio', { description: 'Por favor ingresa el nombre del estudiante.' });
      return;
    }
    if (!cedula.trim()) {
      toast.error('Documento obligatorio', { description: 'Por favor ingresa el número de documento.' });
      return;
    }
    if (!telefono.trim()) {
      toast.error('Teléfono obligatorio', { description: 'Por favor ingresa un número de teléfono.' });
      return;
    }
    if (!correo.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      toast.error('Correo inválido', { description: 'Ingresa un correo electrónico con un formato válido.' });
      return;
    }
    const cedulaKey = normalizeCedula(cedula);
    const cedulaDuplicada = estudiantes.some(
      (est) => normalizeCedula(est.cedula) === cedulaKey && est.id !== initialData?.id,
    );
    if (cedulaDuplicada) {
      toast.error('Documento duplicado', { description: 'Ya existe un estudiante registrado con esta cédula.' });
      return;
    }

    const empresaFinal = empresa === 'otra' ? empresaPersonalizada.trim() || 'Empresa Independiente' : empresa;
    const formacionSeleccionada = formaciones.find((f) => f.id === formacionId);

    await onSubmit({
      nombre: nombre.trim(),
      cedula: cedula.trim(),
      telefono: telefono.trim(),
      correo: correo.trim(),
      empresa: empresaFinal,
      subCompania: subCompania.trim() || 'No aplica',
      plan: formacionSeleccionada?.plan ?? initialData?.plan ?? 'Odyssey',
      formacionNombre: formacionSeleccionada?.nombre || initialData?.formacionNombre || 'Formación General',
      formacionId: formacionSeleccionada?.id || null,
      referenciaPago: referenciaPago.trim() || undefined,
      valorPago: valorPago.trim() ? Number(valorPago) : undefined,
      estadoPago,
      metodoPago,
      cargo: cargo.trim() || undefined,
      rol: rol || undefined,
    });
  };

  return (
    <div className="flex flex-col items-center justify-center lg:flex-1 lg:min-h-0">
      <Card className="w-full max-w-6xl shadow-sm overflow-hidden border border-border flex flex-col">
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
              <User className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-base md:text-lg font-bold text-foreground">
                {mode === 'create' ? 'Información del Estudiante' : `Editar estudiante: ${initialData?.nombre ?? ''}`}
              </h1>
              <p className="text-xs md:text-sm text-muted-foreground mt-0.5">
                {mode === 'create' ? 'Completa todos los campos requeridos' : 'Modifica los datos del estudiante'}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-6 p-5 md:p-8">
            <div className="space-y-3">
              <SectionTitle>Información Personal</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="nombre">
                    Nombre completo <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="nombre"
                      placeholder="Ej. Laura Victoria Jaimes Carrillo"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cedula">
                    Documento de identidad <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <IdCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="cedula"
                      placeholder="Ej. 1098753837"
                      value={cedula}
                      onChange={(e) => setCedula(e.target.value)}
                      className="pl-9"
                      required
                      disabled={mode === 'edit'}
                      title={mode === 'edit' ? 'La cédula no se puede editar una vez registrada.' : undefined}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="telefono">
                    Teléfono <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="telefono"
                      placeholder="Ej. 3008078854"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="correo">
                    Email <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="correo"
                      type="email"
                      placeholder="Ej. usuario@empresa.com.co"
                      value={correo}
                      onChange={(e) => setCorreo(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <SectionTitle>Información de Pago</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="referenciaPago">
                    Referencia de pago
                  </Label>
                  <Input
                    id="referenciaPago"
                    placeholder="Ej. REF-00123"
                    value={referenciaPago}
                    onChange={(e) => setReferenciaPago(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="valorPago">
                    Valor total del pago
                  </Label>
                  <div className="relative">
                    <Wallet className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      ref={valorPagoRef}
                      id="valorPago"
                      type="text"
                      inputMode="numeric"
                      placeholder="$0"
                      value={formatValorPago(valorPago)}
                      onChange={(e) => setValorPago(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))}
                      className="pl-9"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Se precarga con el valor de la formación seleccionada.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label>Estado</Label>
                  <Select value={estadoPago} onValueChange={(val) => setEstadoPago(val as EstadoPagoEstudiante)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona estado" />
                    </SelectTrigger>
                    <SelectContent>
                      {ESTADOS_PAGO_ESTUDIANTE.map((e) => (
                        <SelectItem key={e} value={e}>
                          {e}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Método</Label>
                  <Select value={metodoPago} onValueChange={(val) => setMetodoPago(val as MetodoPagoEstudiante)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona método" />
                    </SelectTrigger>
                    <SelectContent>
                      {METODOS_PAGO_ESTUDIANTE.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <SectionTitle>Información Profesional</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cargo">
                    Profesión/Cargo
                  </Label>
                  <div className="relative">
                    <Briefcase className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="cargo"
                      placeholder="Ej. Analista de Datos"
                      value={cargo}
                      onChange={(e) => setCargo(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Rol</Label>
                  <Select value={rol} onValueChange={setRol}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona un rol" />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES_ESTUDIANTE.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Empresa</Label>
                  <Popover open={empresaOpen} onOpenChange={setEmpresaOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={empresaOpen}
                        className="w-full min-w-0 justify-between font-normal"
                      >
                        <span className="truncate">
                          {empresa === 'otra' ? 'Otra empresa...' : empresa || 'Seleccionar empresa'}
                        </span>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Buscar empresa..." />
                        <CommandList>
                          <CommandEmpty>
                            No se encontraron empresas.
                          </CommandEmpty>
                          <CommandGroup>
                            {empresasOrdenadas.map((emp) => (
                              <CommandItem
                                key={emp.id}
                                value={emp.nombre}
                                onSelect={() => {
                                  setEmpresa(emp.nombre);
                                  setEmpresaOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    'mr-2 h-4 w-4 shrink-0',
                                    empresa === emp.nombre ? 'opacity-100' : 'opacity-0',
                                  )}
                                />
                                {emp.nombre}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                          <CommandGroup>
                            <CommandItem
                              value="otra"
                              onSelect={() => {
                                setEmpresa('otra');
                                setEmpresaOpen(false);
                              }}
                            >
                              <Check
                                className={cn('mr-2 h-4 w-4 shrink-0', empresa === 'otra' ? 'opacity-100' : 'opacity-0')}
                              />
                              Otra empresa...
                            </CommandItem>
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>

                {empresa === 'otra' ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="empresaPersonalizada">
                      Nombre de la empresa
                    </Label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="empresaPersonalizada"
                        placeholder="Ingresa el nombre de la empresa"
                        value={empresaPersonalizada}
                        onChange={(e) => setEmpresaPersonalizada(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="subCompania">
                      Sub-Compañía
                    </Label>
                    <Input
                      id="subCompania"
                      placeholder="Ej. Soliplast / No aplica"
                      value={subCompania}
                      onChange={(e) => setSubCompania(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <SectionTitle>Selecciona una Formación</SectionTitle>
              <div className="relative">
                <GraduationCap className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Select value={formacionId} onValueChange={handleFormacionChange}>
                  <SelectTrigger className="pl-9">
                    <SelectValue placeholder="Selecciona una formación" />
                  </SelectTrigger>
                  <SelectContent>
                    {formaciones.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              Los campos obligatorios están marcados <span className="text-destructive">*</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t p-5 md:p-6 bg-card">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
              className="gap-1.5"
            >
              <X className="h-4 w-4" />
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting} className="gap-1.5">
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {mode === 'create' ? 'Guardar Estudiante' : 'Actualizar Estudiante'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
