import { useEffect, useRef, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import {
  CampoFormulario,
  FilaFormulario,
  FormularioPagina,
  SeccionFormulario,
  SelectorSegmentado,
  SelectorTarjetas,
} from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { SelectorEmpresa } from '@/components/shared/formulario/SelectorEmpresa';
import { ZonaArchivo } from '@/components/shared/formulario/ZonaArchivo';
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

/** Datos que entrega el formulario al guardar (las páginas de crear y editar completan el resto). */
export interface FormacionFormData {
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
}

export interface FormacionFormProps {
  mode: 'create' | 'edit';
  initialData?: Formacion;
  isSubmitting?: boolean;
  onSubmit: (
    formData: FormacionFormData,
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
  const { empresas } = useData();

  const [titulo, setTitulo] = useState(initialData?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(initialData?.descripcion ?? '');
  const [plan, setPlan] = useState<PlanFormacion | ''>(initialData?.plan ?? (mode === 'create' ? 'Booster' : ''));
  const [modalidad, setModalidad] = useState<ModalidadFormacion | ''>(initialData?.modalidad ?? 'Presencial');
  const [tipoFormacion, setTipoFormacion] = useState<TipoOrganizacion | ''>(initialData?.tipoOrganizacion ?? 'Empresa');
  const [empresaId, setEmpresaId] = useState(initialData?.empresaId ?? '');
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

  const handleArchivo = (file: File) => {
    const extension = file.name.toLowerCase().split('.').pop() ?? '';
    if (!['pdf', 'doc', 'docx'].includes(extension)) {
      setErrors((prev) => ({ ...prev, archivo: 'Solo se aceptan archivos PDF, DOC o DOCX.' }));
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        archivo: 'El archivo excede el tamaño máximo permitido de 15 MB.',
      }));
      return;
    }

    setErrors((prev) => ({ ...prev, archivo: undefined }));
    setArchivo(file);
    setRemoveExistingFile(false);
  };

  // Quita el archivo nuevo si lo hay; si no, marca la propuesta ya guardada para borrarla.
  const handleQuitarArchivo = () => {
    if (archivo) {
      setArchivo(null);
      setErrors((prev) => ({ ...prev, archivo: undefined }));
      return;
    }
    setRemoveExistingFile(true);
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
    <FormularioPagina
      icon={ClipboardList}
      titulo={mode === 'create' ? 'Nueva formación' : `Editar formación`}
      descripcion={
        mode === 'create'
          ? 'Registra la formación; después podrás programar sus sesiones y agregar estudiantes.'
          : initialData?.nombre
      }
      onSubmit={handleSubmit}
      onCancelar={onCancel}
      textoEnviar={mode === 'create' ? 'Guardar formación' : 'Guardar cambios'}
      enviando={isSubmitting}
    >
      <SeccionFormulario titulo="Información general">
        <CampoFormulario id="titulo" label="Título" requerido error={errors.titulo}>
          <Input
            id="titulo"
            autoFocus={mode === 'create'}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ej: IA generativa para equipos comerciales"
            maxLength={TEXT_LIMITS.titulo}
            disabled={isSubmitting}
            aria-invalid={!!errors.titulo}
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="descripcion" label="Descripción">
          <Textarea
            id="descripcion"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Describe brevemente la formación y sus objetivos…"
            maxLength={TEXT_LIMITS.comentarioLargo}
            disabled={isSubmitting}
            className={CONTROL_AREA}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Cliente">
        <CampoFormulario id="tipoFormacion" label="Tipo de formación" ayuda="Empresa: la paga una organización. Natural: la paga una persona.">
          <SelectorSegmentado<TipoOrganizacion>
            id="tipoFormacion"
            etiqueta="Tipo de formación"
            opciones={TIPOS_ORGANIZACION_FORMACION}
            valor={tipoFormacion || 'Empresa'}
            onChange={(v) => {
              setTipoFormacion(v);
              if (v === 'Natural') {
                setEmpresaId('');
                setErrors((prev) => ({ ...prev, empresa: undefined }));
              }
            }}
          />
        </CampoFormulario>
        {tipoFormacion !== 'Natural' && (
          <CampoFormulario id="empresaSelect" label="Empresa" requerido error={errors.empresa}>
            <SelectorEmpresa
              id="empresaSelect"
              valor={empresaId}
              onChange={(v) => {
                setEmpresaId(v);
                setErrors((prev) => ({ ...prev, empresa: undefined }));
              }}
              invalido={!!errors.empresa}
              disabled={isSubmitting}
              nombreRespaldo={initialData?.empresa ?? undefined}
            />
          </CampoFormulario>
        )}
      </SeccionFormulario>

      <SeccionFormulario titulo="Programa">
        <CampoFormulario id="plan" label="Plan" ayuda={mode === 'create' ? 'Las horas y sesiones meta se ajustan al plan.' : undefined}>
          <SelectorTarjetas<PlanFormacion>
            id="plan"
            etiqueta="Plan"
            valor={plan}
            onChange={handlePlanChange}
            disabled={isSubmitting}
            opciones={(Object.keys(PLAN_DEFAULTS) as PlanFormacion[]).map((p) => ({
              valor: p,
              titulo: p,
              detalle: `${PLAN_DEFAULTS[p].horasTotales} horas · ${PLAN_DEFAULTS[p].sesionesTotales} sesiones`,
            }))}
          />
        </CampoFormulario>
        <FilaFormulario>
          <CampoFormulario id="modalidad" label="Modalidad">
            <SelectorSegmentado<ModalidadFormacion>
              id="modalidad"
              etiqueta="Modalidad"
              opciones={MODALIDADES_FORMACION}
              valor={modalidad || 'Presencial'}
              onChange={setModalidad}
            />
          </CampoFormulario>
          <CampoFormulario id="estadoFormacion" label="Estado" ayuda={mode === 'create' ? 'Toda formación nueva empieza en Pendiente.' : undefined}>
            {mode === 'create' ? (
              <div id="estadoFormacion" className="flex h-10 items-center rounded-md border border-border bg-muted/40 px-3 text-sm text-muted-foreground">
                Pendiente
              </div>
            ) : (
              <Select value={estado} onValueChange={(v) => setEstado(v as EstadoFormacion)} disabled={isSubmitting}>
                <SelectTrigger id="estadoFormacion" className={CONTROL_SELECT}>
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
          </CampoFormulario>
        </FilaFormulario>
        {mode === 'edit' && (
          <FilaFormulario>
            <CampoFormulario id="horasTotales" label="Horas meta">
              <Input
                id="horasTotales"
                type="number"
                inputMode="numeric"
                min="1"
                value={horasTotales}
                onChange={(e) => setHorasTotales(Number(e.target.value) || 0)}
                disabled={isSubmitting}
                className={cn(CONTROL, 'tabular-nums')}
              />
            </CampoFormulario>
            <CampoFormulario id="sesionesTotales" label="Sesiones meta">
              <Input
                id="sesionesTotales"
                type="number"
                inputMode="numeric"
                min="1"
                value={sesionesTotales}
                onChange={(e) => setSesionesTotales(Number(e.target.value) || 0)}
                disabled={isSubmitting}
                className={cn(CONTROL, 'tabular-nums')}
              />
            </CampoFormulario>
          </FilaFormulario>
        )}
      </SeccionFormulario>

      <SeccionFormulario titulo="Operación">
        <FilaFormulario columnas={3}>
          <CampoFormulario id="trainer" label="Trainer responsable">
            <Select value={trainer} onValueChange={setTrainer} disabled={isSubmitting}>
              <SelectTrigger id="trainer" className={CONTROL_SELECT}>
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
          </CampoFormulario>
          <CampoFormulario id="capacidad" label="Capacidad" requerido error={errors.capacidad}>
            <Input
              id="capacidad"
              type="number"
              min="1"
              inputMode="numeric"
              value={capacidad}
              onChange={(e) => setCapacidad(e.target.value)}
              placeholder="Ej: 25"
              disabled={isSubmitting}
              aria-invalid={!!errors.capacidad}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="precio" label="Precio (COP)" requerido error={errors.precio}>
            <Input
              ref={precioRef}
              id="precio"
              type="text"
              inputMode="numeric"
              value={formatPrecio(precio)}
              onChange={(e) => setPrecio(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))}
              placeholder="$0"
              disabled={isSubmitting}
              aria-invalid={!!errors.precio}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Propuesta comercial">
        <CampoFormulario id="propuesta" label="Documento de la propuesta" error={errors.archivo}>
          <ZonaArchivo
            id="propuesta"
            archivo={
              archivo
                ? { nombre: archivo.name, detalle: `Se subirá al guardar · ${(archivo.size / 1024 / 1024).toFixed(2)} MB` }
                : hasExistingProposal
                  ? { nombre: initialData?.propuestaNombre ?? 'Propuesta adjunta', detalle: 'Guardada · clic para abrir', url: initialData?.propuestaUrl ?? undefined }
                  : null
            }
            onSeleccionar={handleArchivo}
            onQuitar={handleQuitarArchivo}
            accept={ARCHIVO_ACCEPT}
            formatos="PDF, DOC o DOCX · máximo 15 MB"
            disabled={isSubmitting}
            invalido={!!errors.archivo}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioPagina>
  );
}
