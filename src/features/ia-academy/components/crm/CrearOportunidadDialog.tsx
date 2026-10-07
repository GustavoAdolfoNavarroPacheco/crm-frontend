import React, { useState } from 'react';
import { BriefcaseBusiness, UserRoundSearch } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import {
  TEXT_LIMITS,
  NUMERIC_LIMITS,
  EMAIL_MAX_LENGTH,
  CELULAR_MAX_LENGTH,
  FECHA_TEXTO_MAX_LENGTH,
  isValidEmail,
  isValidCelular,
  isValidFechaDDMMYYYY,
} from '@/lib/validation';
import {
  ETAPAS_OPORTUNIDAD,
  PROBABILIDADES_OPORTUNIDAD,
  EtapaOportunidad,
  ProbabilidadOportunidad,
  ContactoCrm,
} from '../../data/crmOportunidadesData';
import { crearOportunidad } from '../../data/crmOportunidadesStore';

interface CrearOportunidadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contactosExistentes?: ContactoCrm[];
}

export function CrearOportunidadDialog({
  open,
  onOpenChange,
  contactosExistentes = [],
}: CrearOportunidadDialogProps) {
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [contactoNombre, setContactoNombre] = useState('');
  const [contactoEmail, setContactoEmail] = useState('');
  const [contactoTelefono, setContactoTelefono] = useState('');
  const [valorEstimado, setValorEstimado] = useState<number>(10000000);
  const [etapa, setEtapa] = useState<EtapaOportunidad>('Identificación');
  const [probabilidad, setProbabilidad] = useState<ProbabilidadOportunidad>('Media');
  const [plan, setPlan] = useState('In-Company');
  const [horasEstimadas, setHorasEstimadas] = useState<number>(20);
  const [personasCount, setPersonasCount] = useState<number>(15);
  const [fechaEstimadaCierre, setFechaEstimadaCierre] = useState('');
  const [observaciones, setObservaciones] = useState('');
  // Errores de "obligatorio" solo tras el primer intento de crear.
  const [intentado, setIntentado] = useState(false);

  const handleSeleccionarContactoExistente = (contactoId: string) => {
    const c = contactosExistentes.find((item) => item.id === contactoId);
    if (c) {
      setContactoNombre(c.nombre);
      setContactoEmail(c.correo);
      setContactoTelefono(c.telefono || '');
      if (!empresa) setEmpresa(c.empresa);
    }
  };

  const emailInvalido = contactoEmail.trim().length > 0 && !isValidEmail(contactoEmail);
  const telefonoInvalido = contactoTelefono.trim().length > 0 && !isValidCelular(contactoTelefono);
  const fechaInvalida = fechaEstimadaCierre.trim().length > 0 && !isValidFechaDDMMYYYY(fechaEstimadaCierre);

  const obligatorio = (vacio: boolean) => intentado && vacio && 'Este campo es obligatorio.';
  const errores = {
    nombre: obligatorio(!nombre.trim()),
    empresa: obligatorio(!empresa.trim()),
    contactoNombre: obligatorio(!contactoNombre.trim()),
    contactoEmail: obligatorio(!contactoEmail.trim()) || (emailInvalido && 'Revisa el formato: nombre@empresa.com'),
    contactoTelefono: telefonoInvalido && 'Solo números, espacios, "+" o "-" (7 a 20 caracteres).',
    fecha: fechaInvalida && 'Usa el formato DD/MM/AAAA.',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!nombre.trim() || !empresa.trim() || !contactoNombre.trim() || !contactoEmail.trim()) {
      toast.error('Por favor completa los campos obligatorios.');
      return;
    }
    if (emailInvalido || telefonoInvalido || fechaInvalida) {
      toast.error('Revisa los campos marcados en rojo antes de continuar.');
      return;
    }

    try {
      setLoading(true);
      await crearOportunidad({
        nombre: nombre.trim(),
        empresa: empresa.trim(),
        contactoNombre: contactoNombre.trim(),
        contactoEmail: contactoEmail.trim(),
        contactoTelefono: contactoTelefono.trim() || undefined,
        valorEstimado: Number(valorEstimado) || 0,
        etapa,
        probabilidad,
        plan: plan.trim() || 'In-Company',
        horasEstimadas: Number(horasEstimadas) || 20,
        personasCount: Number(personasCount) || 10,
        fechaEstimadaCierre: fechaEstimadaCierre.trim() || '',
        observaciones: observaciones.trim() || undefined,
      });

      toast.success('Oportunidad creada exitosamente', {
        description: `"${nombre}" fue añadida al pipeline comercial.`,
      });

      setNombre('');
      setEmpresa('');
      setContactoNombre('');
      setContactoEmail('');
      setContactoTelefono('');
      setValorEstimado(10000000);
      setEtapa('Identificación');
      setProbabilidad('Media');
      setObservaciones('');
      setIntentado(false);
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      console.error('Error al crear oportunidad:', err);
      toast.error('Error al registrar la oportunidad', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={BriefcaseBusiness}
      titulo="Nueva oportunidad comercial"
      descripcion="Registra un posible cliente de formación para seguirlo en el pipeline."
      onSubmit={handleSubmit}
      textoEnviar="Crear oportunidad"
      textoEnviando="Creando…"
      enviando={loading}
      deshabilitado={emailInvalido || telefonoInvalido || fechaInvalida}
    >
      <SeccionFormulario titulo="Información general">
        <FilaFormulario>
          <CampoFormulario id="iaop-nombre" label="Nombre de la oportunidad" requerido error={errores.nombre}>
            <Input
              id="iaop-nombre"
              autoFocus
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Taller IA generativa para líderes"
              maxLength={TEXT_LIMITS.titulo}
              aria-invalid={!!errores.nombre}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="iaop-empresa" label="Empresa cliente" requerido error={errores.empresa}>
            <Input
              id="iaop-empresa"
              value={empresa}
              onChange={(e) => setEmpresa(e.target.value)}
              placeholder="Ej: Ecopetrol"
              maxLength={TEXT_LIMITS.nombreCorto}
              aria-invalid={!!errores.empresa}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Contacto">
        {contactosExistentes.length > 0 && (
          <CampoFormulario id="iaop-directorio" label="Usar un contacto guardado" ayuda="Llena nombre, correo y teléfono por ti; puedes ajustarlos después.">
            <Select onValueChange={handleSeleccionarContactoExistente}>
              <SelectTrigger id="iaop-directorio" className={CONTROL_SELECT}>
                <span className="flex! min-w-0 items-center gap-2">
                  <UserRoundSearch className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <SelectValue placeholder="Buscar en el directorio de contactos" />
                </span>
              </SelectTrigger>
              <SelectContent>
                {contactosExistentes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre} · {c.empresa}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
        )}
        <FilaFormulario columnas={3}>
          <CampoFormulario id="iaop-contacto" label="Nombre" requerido error={errores.contactoNombre}>
            <Input
              id="iaop-contacto"
              value={contactoNombre}
              onChange={(e) => setContactoNombre(e.target.value)}
              placeholder="Ej: Carlos Gómez"
              maxLength={TEXT_LIMITS.nombreCorto}
              aria-invalid={!!errores.contactoNombre}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="iaop-correo" label="Correo" requerido error={errores.contactoEmail}>
            <Input
              id="iaop-correo"
              type="email"
              value={contactoEmail}
              onChange={(e) => setContactoEmail(e.target.value)}
              placeholder="carlos@empresa.com"
              maxLength={EMAIL_MAX_LENGTH}
              aria-invalid={!!errores.contactoEmail}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="iaop-telefono" label="Teléfono" error={errores.contactoTelefono}>
            <Input
              id="iaop-telefono"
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

      <SeccionFormulario titulo="Negocio">
        <FilaFormulario columnas={3}>
          <CampoFormulario id="iaop-valor" label="Valor estimado (COP)" requerido>
            <CurrencyInput
              id="iaop-valor"
              value={valorEstimado}
              onChange={setValorEstimado}
              max={NUMERIC_LIMITS.montoMaximo}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="iaop-etapa" label="Etapa inicial">
            <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidad)}>
              <SelectTrigger id="iaop-etapa" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>
                {ETAPAS_OPORTUNIDAD.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="iaop-probabilidad" label="Probabilidad">
            <Select value={probabilidad} onValueChange={(v) => setProbabilidad(v as ProbabilidadOportunidad)}>
              <SelectTrigger id="iaop-probabilidad" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>
                {PROBABILIDADES_OPORTUNIDAD.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario>
          <CampoFormulario id="iaop-plan" label="Plan / formato">
            <Input
              id="iaop-plan"
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              placeholder="In-Company"
              maxLength={TEXT_LIMITS.cargo}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="iaop-cierre" label="Cierre estimado" error={errores.fecha}>
            <Input
              id="iaop-cierre"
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
        <FilaFormulario>
          <CampoFormulario id="iaop-horas" label="Horas de formación">
            <Input
              id="iaop-horas"
              type="number"
              inputMode="numeric"
              min={1}
              max={NUMERIC_LIMITS.cantidadMaximo}
              value={horasEstimadas}
              onChange={(e) => setHorasEstimadas(Number(e.target.value))}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="iaop-personas" label="Participantes">
            <Input
              id="iaop-personas"
              type="number"
              inputMode="numeric"
              min={1}
              max={NUMERIC_LIMITS.cantidadMaximo}
              value={personasCount}
              onChange={(e) => setPersonasCount(Number(e.target.value))}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Notas">
        <CampoFormulario id="iaop-observaciones" label="Observaciones / alcance">
          <Textarea
            id="iaop-observaciones"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Necesidades del cliente, requerimientos técnicos o plazos…"
            maxLength={TEXT_LIMITS.comentarioLargo}
            className={CONTROL_AREA}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
