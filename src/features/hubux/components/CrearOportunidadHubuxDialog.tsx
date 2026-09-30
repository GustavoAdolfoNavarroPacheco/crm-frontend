import { useState } from 'react';
import { PartyPopper } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  CampoFormulario,
  FilaFormulario,
  FormularioDialogo,
  SeccionFormulario,
  SelectorSegmentado,
} from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import {
  TEXT_LIMITS,
  NUMERIC_LIMITS,
  CELULAR_MAX_LENGTH,
  isValidCelular,
  dateInputMaxYearsFromNow,
  FECHA_HISTORICA_MIN,
} from '@/lib/validation';
import {
  ETAPAS_OPORTUNIDAD_HUBUX,
  TIPOS_ESPACIO_HUBUX,
  EtapaOportunidadHubux,
  TipoEspacioHubux,
} from '../data/oportunidadesHubuxData';
import { crearOportunidadHubux } from '../data/oportunidadesHubuxStore';

interface CrearOportunidadHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FECHA_EVENTO_MAX = dateInputMaxYearsFromNow(2);

export function CrearOportunidadHubuxDialog({ open, onOpenChange }: CrearOportunidadHubuxDialogProps) {
  const [cliente, setCliente] = useState('');
  const [contacto, setContacto] = useState('');
  const [contactoTelefono, setContactoTelefono] = useState('');
  const [tipoEspacio, setTipoEspacio] = useState<TipoEspacioHubux>('Salón');
  const [etapa, setEtapa] = useState<EtapaOportunidadHubux>('Prospecto');
  const [valor, setValor] = useState(0);
  const [fechaEvento, setFechaEvento] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [loading, setLoading] = useState(false);
  // Errores de "obligatorio" solo tras el primer intento de crear.
  const [intentado, setIntentado] = useState(false);

  const telefonoInvalido = contactoTelefono.trim().length > 0 && !isValidCelular(contactoTelefono);
  const errores = {
    cliente: intentado && !cliente.trim() && 'Este campo es obligatorio.',
    telefono: telefonoInvalido && 'Solo números, espacios, "+" o "-" (7 a 20 caracteres).',
  };

  const resetForm = () => {
    setCliente('');
    setContacto('');
    setContactoTelefono('');
    setTipoEspacio('Salón');
    setEtapa('Prospecto');
    setValor(0);
    setFechaEvento('');
    setObservaciones('');
    setIntentado(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!cliente.trim()) {
      toast.error('Por favor ingresa el cliente.');
      return;
    }
    if (telefonoInvalido) {
      toast.error('Revisa el teléfono de contacto antes de continuar.');
      return;
    }

    try {
      setLoading(true);
      await crearOportunidadHubux({
        cliente: cliente.trim(),
        contacto: contacto.trim() || undefined,
        contactoTelefono: contactoTelefono.trim() || undefined,
        tipoEspacio,
        etapa,
        valor: Number(valor) || 0,
        fechaEvento: fechaEvento || undefined,
        observaciones: observaciones.trim() || undefined,
      });

      toast.success('Oportunidad creada', {
        description: `"${cliente}" fue añadida al pipeline de Hubux.`,
      });

      resetForm();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      console.error('Error al crear oportunidad Hubux:', err);
      toast.error('Error al registrar la oportunidad', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={PartyPopper}
      titulo="Nueva oportunidad"
      descripcion="Registra a quien quiere usar un espacio de Hubux para seguirlo hasta facturar."
      onSubmit={handleSubmit}
      textoEnviar="Crear oportunidad"
      textoEnviando="Creando…"
      enviando={loading}
      deshabilitado={telefonoInvalido}
    >
      <SeccionFormulario titulo="Cliente">
        <CampoFormulario id="hop-cliente" label="Cliente" requerido error={errores.cliente}>
          <Input
            id="hop-cliente"
            autoFocus
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
            maxLength={TEXT_LIMITS.nombreCorto}
            placeholder="Empresa o persona que agenda el espacio"
            aria-invalid={!!errores.cliente}
            className={CONTROL}
          />
        </CampoFormulario>
        <FilaFormulario>
          <CampoFormulario id="hop-contacto" label="Contacto">
            <Input
              id="hop-contacto"
              value={contacto}
              onChange={(e) => setContacto(e.target.value)}
              maxLength={TEXT_LIMITS.nombreCorto}
              placeholder="Nombre de quien coordina"
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="hop-telefono" label="Teléfono" error={errores.telefono}>
            <Input
              id="hop-telefono"
              type="tel"
              value={contactoTelefono}
              onChange={(e) => setContactoTelefono(e.target.value)}
              maxLength={CELULAR_MAX_LENGTH}
              placeholder="300 000 0000"
              aria-invalid={!!errores.telefono}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Evento">
        <CampoFormulario id="hop-tipo" label="Tipo de espacio" requerido>
          <SelectorSegmentado<TipoEspacioHubux>
            id="hop-tipo"
            etiqueta="Tipo de espacio"
            opciones={TIPOS_ESPACIO_HUBUX}
            valor={tipoEspacio}
            onChange={setTipoEspacio}
          />
        </CampoFormulario>
        <FilaFormulario columnas={3}>
          <CampoFormulario id="hop-fecha" label="Fecha del evento">
            <InputFecha
              id="hop-fecha"
              value={fechaEvento}
              onChange={(e) => setFechaEvento(e.target.value)}
              min={FECHA_HISTORICA_MIN}
              max={FECHA_EVENTO_MAX}
            />
          </CampoFormulario>
          <CampoFormulario id="hop-valor" label="Valor (COP)">
            <CurrencyInput
              id="hop-valor"
              value={valor}
              onChange={setValor}
              max={NUMERIC_LIMITS.montoMaximo}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="hop-etapa" label="Etapa">
            <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidadHubux)}>
              <SelectTrigger id="hop-etapa" className={CONTROL_SELECT}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ETAPAS_OPORTUNIDAD_HUBUX.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Notas">
        <CampoFormulario id="hop-observaciones" label="Observaciones">
          <Textarea
            id="hop-observaciones"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            maxLength={TEXT_LIMITS.comentarioLargo}
            placeholder="Número de asistentes, montaje, catering, horarios…"
            className={CONTROL_AREA}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
