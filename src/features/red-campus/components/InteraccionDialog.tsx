import { useEffect, useState, type FormEvent } from 'react';
import { MessagesSquare } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CampoFormulario, FilaFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { toast } from '@/lib/toast';
import { TEXT_LIMITS } from '@/lib/validation';
import { actualizarInteraccion, registrarInteraccion } from '../data/interaccionesStore';
import { hoyISO, TIPOS_INTERACCION, type AliadoRedCampus, type InteraccionRedCampus, type OportunidadRedCampus, type TipoInteraccion } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';

interface InteraccionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  aliado: Pick<AliadoRedCampus, 'id' | 'nombre' | 'visiblePara'>;
  /** Oportunidades del aliado, para ligar la interacción a una. */
  oportunidades?: OportunidadRedCampus[];
  interaccion?: InteraccionRedCampus | null;
  /** Oportunidad preseleccionada (al registrar desde una oportunidad). */
  oportunidadInicialId?: string;
}

const SIN_OPORTUNIDAD = 'none';

export function InteraccionDialog({ open, onOpenChange, aliado, oportunidades = [], interaccion, oportunidadInicialId }: InteraccionDialogProps) {
  const { email } = usePermisosRedCampus();
  const [tipo, setTipo] = useState<TipoInteraccion>('Reunión');
  const [fecha, setFecha] = useState(hoyISO());
  const [oportunidadId, setOportunidadId] = useState(SIN_OPORTUNIDAD);
  const [participantes, setParticipantes] = useState('');
  const [resumen, setResumen] = useState('');
  const [formal, setFormal] = useState(false);
  const [proxima, setProxima] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTipo(interaccion?.tipo ?? 'Reunión');
    setFecha(interaccion?.fecha ?? hoyISO());
    setOportunidadId(interaccion?.oportunidadId ?? oportunidadInicialId ?? SIN_OPORTUNIDAD);
    setParticipantes(interaccion?.participantes ?? '');
    setResumen(interaccion?.resumen ?? '');
    setFormal(interaccion?.formal ?? false);
    setProxima(interaccion?.proximaInteraccion ?? '');
  }, [open, interaccion, oportunidadInicialId]);

  const errorProxima = proxima && fecha && proxima < fecha ? 'La próxima interacción no puede ser anterior a la fecha de esta.' : undefined;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!fecha) {
      toast.error('Indica la fecha de la interacción.');
      return;
    }
    if (errorProxima) {
      toast.error('Revisa las fechas.');
      return;
    }
    const datos = {
      tipo, fecha, participantes: participantes.trim() || undefined, resumen: resumen.trim() || undefined, formal,
      oportunidadId: oportunidadId === SIN_OPORTUNIDAD ? undefined : oportunidadId, proximaInteraccion: proxima || undefined,
    };
    setEnviando(true);
    try {
      if (interaccion) await actualizarInteraccion(interaccion, datos, email);
      else await registrarInteraccion(aliado, datos, email);
      toast.success(interaccion ? 'Interacción actualizada' : 'Interacción registrada');
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar la interacción:', err);
      toast.error('No se pudo guardar la interacción', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={MessagesSquare}
      titulo={interaccion ? 'Editar interacción' : 'Registrar interacción'}
      descripcion={`Reunión, llamada o comunicación con ${aliado.nombre}.`}
      onSubmit={enviar}
      textoEnviar={interaccion ? 'Guardar cambios' : 'Registrar'}
      enviando={enviando}
    >
      <FilaFormulario>
        <CampoFormulario id="in-tipo" label="Tipo">
          <Select value={tipo} onValueChange={(v) => setTipo(v as TipoInteraccion)}>
            <SelectTrigger id="in-tipo" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
            <SelectContent>{TIPOS_INTERACCION.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
        </CampoFormulario>
        <CampoFormulario id="in-fecha" label="Fecha" requerido>
          <InputFecha id="in-fecha" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </CampoFormulario>
      </FilaFormulario>
      {oportunidades.length > 0 && (
        <CampoFormulario id="in-oportunidad" label="Oportunidad" ayuda="Si es de una oportunidad concreta, cuenta para sus requisitos de etapa.">
          <Select value={oportunidadId} onValueChange={setOportunidadId}>
            <SelectTrigger id="in-oportunidad" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_OPORTUNIDAD}>Del aliado en general</SelectItem>
              {oportunidades.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      <CampoFormulario id="in-participantes" label="Participantes">
        <Input id="in-participantes" value={participantes} onChange={(e) => setParticipantes(e.target.value)} maxLength={TEXT_LIMITS.titulo} className={CONTROL} />
      </CampoFormulario>
      <CampoFormulario id="in-resumen" label="Resumen o acta">
        <Textarea id="in-resumen" value={resumen} onChange={(e) => setResumen(e.target.value)} rows={4} maxLength={TEXT_LIMITS.comentarioLargo} className={CONTROL_AREA} />
      </CampoFormulario>
      <label className="flex cursor-pointer items-start gap-2 text-sm text-foreground">
        <Checkbox checked={formal} onCheckedChange={(m) => setFormal(m === true)} className="mt-0.5" />
        <span>
          Respuesta o contacto formal del aliado
          <span className="block text-xs text-muted-foreground">Es lo que exige la etapa «En negociación».</span>
        </span>
      </label>
      <CampoFormulario id="in-proxima" label="Próximo seguimiento" error={errorProxima} ayuda="Aparece en el Dashboard cuando se acerca o vence.">
        <InputFecha id="in-proxima" value={proxima} onChange={(e) => setProxima(e.target.value)} aria-invalid={!!errorProxima} />
      </CampoFormulario>
    </FormularioDialogo>
  );
}
