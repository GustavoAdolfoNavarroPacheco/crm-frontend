import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Check, ChevronsUpDown, GraduationCap, UserPlus } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS, EMAIL_MAX_LENGTH, CELULAR_MAX_LENGTH } from '@/lib/validation';
import {
  CampoFormulario,
  FilaFormulario,
  FormularioPagina,
  SeccionFormulario,
  SelectorSegmentado,
} from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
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
  // Errores de "obligatorio" solo tras el primer intento de guardar.
  const [intentado, setIntentado] = useState(false);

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

  const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim());
  // Mientras se guarda, el estudiante nuevo ya figura en `estudiantes` (Firestore lo muestra en local antes de confirmarlo)
  // y se marcaría a sí mismo como duplicado: la cédula repetida solo se valida fuera del envío.
  const cedulaDuplicada =
    !isSubmitting &&
    cedula.trim().length > 0 &&
    estudiantes.some((est) => normalizeCedula(est.cedula) === normalizeCedula(cedula) && est.id !== initialData?.id);
  const obligatorio = (vacio: boolean) => intentado && vacio && 'Este campo es obligatorio.';
  const errores = {
    nombre: obligatorio(!nombre.trim()),
    cedula: obligatorio(!cedula.trim()) || (cedulaDuplicada && 'Ya existe un estudiante registrado con este documento.'),
    telefono: obligatorio(!telefono.trim()),
    correo: obligatorio(!correo.trim()) || (correo.trim().length > 0 && !correoValido && 'Revisa el formato: nombre@empresa.com'),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Un segundo envío (Enter mientras se guarda) intentaría registrar al mismo estudiante otra vez.
    if (isSubmitting) return;
    setIntentado(true);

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
    if (!correo.trim() || !correoValido) {
      toast.error('Correo inválido', { description: 'Ingresa un correo electrónico con un formato válido.' });
      return;
    }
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
    <FormularioPagina
      icon={UserPlus}
      titulo={mode === 'create' ? 'Nuevo estudiante' : 'Editar estudiante'}
      descripcion={mode === 'create' ? 'Registra a la persona y, si ya la sabes, la formación que tomará.' : initialData?.nombre}
      onSubmit={handleSubmit}
      onCancelar={onCancel}
      textoEnviar={mode === 'create' ? 'Guardar estudiante' : 'Guardar cambios'}
      enviando={isSubmitting}
    >
      <SeccionFormulario titulo="Datos personales">
        <FilaFormulario>
          <CampoFormulario id="nombre" label="Nombre completo" requerido error={errores.nombre}>
            <Input
              id="nombre"
              autoFocus={mode === 'create'}
              placeholder="Ej: Laura Victoria Jaimes Carrillo"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={TEXT_LIMITS.nombreCorto}
              aria-invalid={!!errores.nombre}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario
            id="cedula"
            label="Documento de identidad"
            requerido
            error={errores.cedula}
            ayuda={mode === 'edit' ? 'El documento no se puede cambiar una vez registrado.' : undefined}
          >
            <Input
              id="cedula"
              placeholder="Ej: 1098753837"
              inputMode="numeric"
              value={cedula}
              onChange={(e) => setCedula(e.target.value)}
              maxLength={TEXT_LIMITS.identificador}
              disabled={mode === 'edit'}
              aria-invalid={!!errores.cedula}
              className={cn(CONTROL, 'tabular-nums disabled:bg-muted/40 disabled:opacity-100 disabled:text-muted-foreground')}
            />
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario>
          <CampoFormulario id="telefono" label="Teléfono" requerido error={errores.telefono}>
            <Input
              id="telefono"
              type="tel"
              placeholder="Ej: 300 807 8854"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              maxLength={CELULAR_MAX_LENGTH}
              aria-invalid={!!errores.telefono}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="correo" label="Correo" requerido error={errores.correo}>
            <Input
              id="correo"
              type="email"
              placeholder="Ej: usuario@empresa.com.co"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              maxLength={EMAIL_MAX_LENGTH}
              aria-invalid={!!errores.correo}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Formación">
        <CampoFormulario id="formacion" label="Formación que tomará" ayuda="Al elegirla se precarga su valor en el pago.">
          <Select value={formacionId} onValueChange={handleFormacionChange}>
            <SelectTrigger id="formacion" className={CONTROL_SELECT}>
              <span className="flex! min-w-0 items-center gap-2">
                <GraduationCap className="h-4 w-4 shrink-0 text-muted-foreground" />
                <SelectValue placeholder="Selecciona una formación" />
              </span>
            </SelectTrigger>
            <SelectContent>
              {formaciones.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Pago">
        <FilaFormulario>
          <CampoFormulario id="valorPago" label="Valor total">
            <Input
              ref={valorPagoRef}
              id="valorPago"
              type="text"
              inputMode="numeric"
              placeholder="$0"
              value={formatValorPago(valorPago)}
              onChange={(e) => setValorPago(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="referenciaPago" label="Referencia de pago">
            <Input
              id="referenciaPago"
              placeholder="Ej: REF-00123"
              value={referenciaPago}
              onChange={(e) => setReferenciaPago(e.target.value)}
              maxLength={TEXT_LIMITS.identificador}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
        <CampoFormulario id="estadoPago" label="Estado del pago">
          <SelectorSegmentado<EstadoPagoEstudiante>
            id="estadoPago"
            etiqueta="Estado del pago"
            opciones={ESTADOS_PAGO_ESTUDIANTE}
            valor={estadoPago}
            onChange={setEstadoPago}
          />
        </CampoFormulario>
        <CampoFormulario id="metodoPago" label="Método de pago">
          <Select value={metodoPago} onValueChange={(val) => setMetodoPago(val as MetodoPagoEstudiante)}>
            <SelectTrigger id="metodoPago" className={cn(CONTROL_SELECT, 'sm:max-w-[50%]')}>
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
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Perfil profesional">
        <FilaFormulario>
          <CampoFormulario id="cargo" label="Profesión o cargo">
            <Input
              id="cargo"
              placeholder="Ej: Analista de datos"
              value={cargo}
              onChange={(e) => setCargo(e.target.value)}
              maxLength={TEXT_LIMITS.cargo}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="rol" label="Rol">
            <Select value={rol} onValueChange={setRol}>
              <SelectTrigger id="rol" className={CONTROL_SELECT}>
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
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario>
          <CampoFormulario id="empresa" label="Empresa">
            <Popover open={empresaOpen} onOpenChange={setEmpresaOpen}>
              <PopoverTrigger asChild>
                <Button
                  id="empresa"
                  type="button"
                  variant="outline"
                  role="combobox"
                  aria-expanded={empresaOpen}
                  className={cn(CONTROL, 'w-full min-w-0 justify-between px-3 font-normal hover:bg-background', !empresa && 'text-muted-foreground')}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{empresa === 'otra' ? 'Otra empresa…' : empresa || 'Buscar empresa…'}</span>
                  </span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-(--radix-popover-trigger-width) min-w-[260px] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Buscar empresa…" className="text-sm" />
                  <CommandList>
                    <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No se encontraron empresas.</CommandEmpty>
                    <CommandGroup>
                      {empresasOrdenadas.map((emp) => (
                        <CommandItem
                          key={emp.id}
                          value={emp.nombre}
                          onSelect={() => {
                            setEmpresa(emp.nombre);
                            setEmpresaOpen(false);
                          }}
                          className="gap-2.5 py-2"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                            <Building2 className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">{emp.nombre}</span>
                          <Check className={cn('h-4 w-4 shrink-0 text-primary', empresa === emp.nombre ? 'opacity-100' : 'opacity-0')} />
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
                        className="gap-2.5 py-2"
                      >
                        <span className="min-w-0 flex-1 text-sm">Otra empresa (escribir el nombre)</span>
                        <Check className={cn('h-4 w-4 shrink-0 text-primary', empresa === 'otra' ? 'opacity-100' : 'opacity-0')} />
                      </CommandItem>
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </CampoFormulario>
          {empresa === 'otra' ? (
            <CampoFormulario id="empresaPersonalizada" label="Nombre de la empresa">
              <Input
                id="empresaPersonalizada"
                autoFocus
                placeholder="Ingresa el nombre de la empresa"
                value={empresaPersonalizada}
                onChange={(e) => setEmpresaPersonalizada(e.target.value)}
                maxLength={TEXT_LIMITS.nombreCorto}
                className={CONTROL}
              />
            </CampoFormulario>
          ) : (
            <CampoFormulario id="subCompania" label="Sub-compañía" ayuda='Escribe "No aplica" si no corresponde.'>
              <Input
                id="subCompania"
                placeholder="Ej: Soliplast"
                value={subCompania}
                onChange={(e) => setSubCompania(e.target.value)}
                maxLength={TEXT_LIMITS.nombreCorto}
                className={CONTROL}
              />
            </CampoFormulario>
          )}
        </FilaFormulario>
      </SeccionFormulario>
    </FormularioPagina>
  );
}
