import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario, SelectorSegmentado } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { SelectorEmpresa } from '@/components/shared/formulario/SelectorEmpresa';
import {
  TEXT_LIMITS,
  NUMERIC_LIMITS,
  EMAIL_MAX_LENGTH,
  CELULAR_MAX_LENGTH,
  FECHA_TEXTO_MAX_LENGTH,
  clampNumber,
  isValidEmail,
  isValidCelular,
  isValidFechaDDMMYYYY,
} from '@/lib/validation';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import {
  ETAPAS_OPORTUNIDAD_TECH_LEAP,
  MODALIDADES_VINCULACION,
  CANALES_PROSPECCION_TECH_LEAP,
  EtapaOportunidadTechLeap,
  ModalidadVinculacion,
  CanalProspeccionTechLeap,
} from '../data/oportunidadesData';
import { crearOportunidadTechLeap } from '../data/oportunidadesStore';
import { useUsuariosAsignablesTechLeap } from '../hooks/useUsuariosAsignablesTechLeap';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';

interface CrearOportunidadTechLeapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CrearOportunidadTechLeapDialog({ open, onOpenChange }: CrearOportunidadTechLeapDialogProps) {
  const { empresas } = useData();
  const { currentUser } = useAuth();
  const puedeVerValores = usePermisosSensiblesTechLeap().valoresComerciales;
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState('');
  const [empresaId, setEmpresaId] = useState('');
  const [contactoNombre, setContactoNombre] = useState('');
  const [contactoEmail, setContactoEmail] = useState('');
  const [contactoTelefono, setContactoTelefono] = useState('');
  const [responsable, setResponsable] = useState(currentUser?.email || '');
  const [canalProspeccion, setCanalProspeccion] = useState<CanalProspeccionTechLeap | ''>('');
  const [modalidad, setModalidad] = useState<ModalidadVinculacion>('Staffing');
  const [valorEstimado, setValorEstimado] = useState<number>(0);
  const [cantidadPerfilesEstimada, setCantidadPerfilesEstimada] = useState<number>(1);
  const [etapa, setEtapa] = useState<EtapaOportunidadTechLeap>('Identificada');
  const [fechaEstimadaCierre, setFechaEstimadaCierre] = useState('');
  const [observaciones, setObservaciones] = useState('');
  // Los "obligatorio" solo se muestran después del primer intento de crear: marcar en rojo un
  // formulario recién abierto se siente como un regaño antes de que el usuario escriba nada.
  const [intentado, setIntentado] = useState(false);

  // Mismo criterio que TareaDialog.tsx: solo se puede asignar a quien realmente tiene acceso
  // al módulo (canAccessModule() en permissions.ts para los módulos propios de Tech Leap).
  const asignables = useUsuariosAsignablesTechLeap();

  const empresaSeleccionada = empresas.find((e) => e.id === empresaId);
  const emailInvalido = contactoEmail.trim().length > 0 && !isValidEmail(contactoEmail);
  const telefonoInvalido = contactoTelefono.trim().length > 0 && !isValidCelular(contactoTelefono);
  const fechaInvalida = fechaEstimadaCierre.trim().length > 0 && !isValidFechaDDMMYYYY(fechaEstimadaCierre);

  const obligatorio = (vacio: boolean) => intentado && vacio && 'Este campo es obligatorio.';
  const errores = {
    nombre: obligatorio(!nombre.trim()),
    empresa: obligatorio(!empresaId),
    contactoNombre: obligatorio(!contactoNombre.trim()),
    contactoEmail: obligatorio(!contactoEmail.trim()) || (emailInvalido && 'Revisa el formato: nombre@empresa.com'),
    contactoTelefono: telefonoInvalido && 'Solo números, espacios, "+" o "-" (7 a 20 caracteres).',
    responsable: obligatorio(!responsable),
    fecha: fechaInvalida && 'Usa el formato DD/MM/AAAA.',
  };

  const resetForm = () => {
    setNombre('');
    setEmpresaId('');
    setContactoNombre('');
    setContactoEmail('');
    setContactoTelefono('');
    setResponsable(currentUser?.email || '');
    setCanalProspeccion('');
    setModalidad('Staffing');
    setValorEstimado(0);
    setCantidadPerfilesEstimada(1);
    setEtapa('Identificada');
    setFechaEstimadaCierre('');
    setObservaciones('');
    setIntentado(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!nombre.trim() || !empresaId || !contactoNombre.trim() || !contactoEmail.trim() || !responsable) {
      toast.error('Por favor completa los campos obligatorios (incluidos empresa y responsable).');
      return;
    }
    if (emailInvalido || telefonoInvalido || fechaInvalida) {
      toast.error('Revisa los campos marcados en rojo antes de continuar.');
      return;
    }

    try {
      setLoading(true);
      await crearOportunidadTechLeap({
        nombre: nombre.trim(),
        empresaId,
        empresaNombre: empresaSeleccionada?.nombre || '',
        contactoNombre: contactoNombre.trim(),
        contactoEmail: contactoEmail.trim(),
        contactoTelefono: contactoTelefono.trim() || undefined,
        responsable,
        canalProspeccion: canalProspeccion || undefined,
        modalidad,
        // Sin permiso sobre el valor estimado no se envía: la oportunidad se crea sin ese dato.
        ...(puedeVerValores ? { valorEstimado: Number(valorEstimado) || 0 } : {}),
        cantidadPerfilesEstimada: cantidadPerfilesEstimada ? Number(cantidadPerfilesEstimada) : undefined,
        etapa,
        fechaEstimadaCierre: fechaEstimadaCierre.trim() || '',
        observaciones: observaciones.trim() || undefined,
      }, currentUser?.email || 'Sistema');

      toast.success('Oportunidad creada exitosamente', {
        description: `"${nombre}" fue añadida al pipeline de Tech Leap.`,
      });

      resetForm();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      console.error('Error al crear oportunidad Tech Leap:', err);
      toast.error('Error al registrar la oportunidad', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      minimo
      titulo="Nueva oportunidad de vinculación"
      descripcion="Registra una empresa interesada en vincular talento. Podrás crear sus vacantes cuando la oportunidad se gane."
      onSubmit={handleSubmit}
      textoEnviar="Crear oportunidad"
      textoEnviando="Creando…"
      enviando={loading}
      deshabilitado={emailInvalido || telefonoInvalido || fechaInvalida}
    >
      <SeccionFormulario titulo="Información general">
        <CampoFormulario id="op-nombre" label="Nombre de la oportunidad" requerido error={errores.nombre}>
          <Input
            id="op-nombre"
            autoFocus
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: 3 desarrolladores backend Java"
            maxLength={TEXT_LIMITS.titulo}
            aria-invalid={!!errores.nombre}
            className={CONTROL}
          />
        </CampoFormulario>
        <FilaFormulario>
          <CampoFormulario id="op-empresa" label="Empresa" requerido error={errores.empresa}>
            <SelectorEmpresa id="op-empresa" valor={empresaId} onChange={setEmpresaId} invalido={!!errores.empresa} />
          </CampoFormulario>
          <CampoFormulario id="op-responsable" label="Responsable" requerido error={errores.responsable}>
            <Select value={responsable} onValueChange={setResponsable}>
              <SelectTrigger id="op-responsable" aria-invalid={!!errores.responsable} className={CONTROL_SELECT}>
                <SelectValue placeholder="Selecciona responsable" />
              </SelectTrigger>
              <SelectContent>
                {asignables.map((u) => <SelectItem key={u.id} value={u.email}>{u.nombre || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Contacto en la empresa">
        <FilaFormulario columnas={3}>
          <CampoFormulario id="op-contacto" label="Nombre" requerido error={errores.contactoNombre}>
            <Input
              id="op-contacto"
              value={contactoNombre}
              onChange={(e) => setContactoNombre(e.target.value)}
              placeholder="Ej: Carlos Gómez"
              maxLength={TEXT_LIMITS.nombreCorto}
              aria-invalid={!!errores.contactoNombre}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="op-correo" label="Correo" requerido error={errores.contactoEmail}>
            <Input
              id="op-correo"
              type="email"
              value={contactoEmail}
              onChange={(e) => setContactoEmail(e.target.value)}
              placeholder="carlos@empresa.com"
              maxLength={EMAIL_MAX_LENGTH}
              aria-invalid={!!errores.contactoEmail}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="op-telefono" label="Teléfono" error={errores.contactoTelefono}>
            <Input
              id="op-telefono"
              type="tel"
              value={contactoTelefono}
              onChange={(e) => setContactoTelefono(e.target.value)}
              placeholder="+57 300 123 4567"
              maxLength={CELULAR_MAX_LENGTH}
              aria-invalid={!!errores.contactoTelefono}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Detalles comerciales">
        <CampoFormulario id="op-modalidad" label="Modalidad">
          <SelectorSegmentado<ModalidadVinculacion> id="op-modalidad" etiqueta="Modalidad" opciones={MODALIDADES_VINCULACION} valor={modalidad} onChange={setModalidad} />
        </CampoFormulario>
        <FilaFormulario>
          <CampoFormulario id="op-etapa" label="Etapa inicial">
            <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidadTechLeap)}>
              <SelectTrigger id="op-etapa" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>
                {ETAPAS_OPORTUNIDAD_TECH_LEAP.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="op-canal" label="Canal de prospección">
            <Select value={canalProspeccion} onValueChange={(v) => setCanalProspeccion(v as CanalProspeccionTechLeap)}>
              <SelectTrigger id="op-canal" className={CONTROL_SELECT}><SelectValue placeholder="¿Cómo llegó el contacto?" /></SelectTrigger>
              <SelectContent>
                {CANALES_PROSPECCION_TECH_LEAP.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario columnas={puedeVerValores ? 3 : 2}>
          <CampoFormulario id="op-perfiles" label="Perfiles estimados">
            <Input
              id="op-perfiles"
              type="number"
              inputMode="numeric"
              min={1}
              max={NUMERIC_LIMITS.cantidadMaximo}
              value={cantidadPerfilesEstimada}
              onChange={(e) => setCantidadPerfilesEstimada(clampNumber(parseInt(e.target.value, 10) || 0, 1, NUMERIC_LIMITS.cantidadMaximo))}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          {puedeVerValores && (
            <CampoFormulario id="op-valor" label="Valor estimado (COP)">
              <CurrencyInput
                id="op-valor"
                value={valorEstimado}
                onChange={setValorEstimado}
                max={NUMERIC_LIMITS.montoMaximo}
                className={cn(CONTROL, 'font-medium tabular-nums')}
              />
            </CampoFormulario>
          )}
          <CampoFormulario id="op-cierre" label="Cierre estimado" error={errores.fecha}>
            <Input
              id="op-cierre"
              value={fechaEstimadaCierre}
              onChange={(e) => setFechaEstimadaCierre(e.target.value)}
              placeholder="DD/MM/AAAA"
              inputMode="numeric"
              maxLength={FECHA_TEXTO_MAX_LENGTH}
              aria-invalid={!!errores.fecha}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Notas">
        <CampoFormulario id="op-observaciones" label="Observaciones / alcance">
          <Textarea
            id="op-observaciones"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Detalles del requerimiento, condiciones o plazos…"
            maxLength={TEXT_LIMITS.comentarioLargo}
            className={CONTROL_AREA}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
