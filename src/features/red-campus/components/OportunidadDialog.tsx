import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Handshake } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CampoFormulario, FilaFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { toast } from '@/lib/toast';
import { TEXT_LIMITS } from '@/lib/validation';
import { actualizarOportunidad, crearOportunidad } from '../data/oportunidadesStore';
import { TIPOS_ALIANZA, type AliadoRedCampus, type OportunidadRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';

interface OportunidadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Aliados entre los que elegir al crear (si no se fija uno). */
  aliados: AliadoRedCampus[];
  /** Aliado fijo (al crear desde su ficha). */
  aliadoInicialId?: string;
  /** Con oportunidad se edita; sin ella se crea. */
  oportunidad?: OportunidadRedCampus | null;
}

const SIN_VALOR = 'none';

export function OportunidadDialog({ open, onOpenChange, aliados, aliadoInicialId, oportunidad }: OportunidadDialogProps) {
  const { email } = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const editando = !!oportunidad;

  const [aliadoId, setAliadoId] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tipoAlianza, setTipoAlianza] = useState<string>(SIN_VALOR);
  const [responsable, setResponsable] = useState('');
  const [fechaEnvio, setFechaEnvio] = useState('');
  const [aprobaciones, setAprobaciones] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAliadoId(oportunidad?.aliadoId ?? aliadoInicialId ?? '');
    setNombre(oportunidad?.nombre ?? '');
    setDescripcion(oportunidad?.descripcion ?? '');
    setTipoAlianza(oportunidad?.tipoAlianza ?? SIN_VALOR);
    setResponsable(oportunidad?.responsable ?? '');
    setFechaEnvio(oportunidad?.fechaEnvioPropuesta ?? '');
    setAprobaciones(oportunidad?.aprobacionesVerificadas ?? false);
    setMotivo('');
    setIntentado(false);
  }, [open, oportunidad, aliadoInicialId]);

  const aliado = aliados.find((a) => a.id === aliadoId);
  const opcionesResponsable = useMemo(() => {
    const lista = [...personas];
    for (const correo of [oportunidad?.responsable ?? '', aliado?.responsable ?? '']) {
      if (correo && !lista.some((p) => p.email === correo)) lista.push({ email: correo, nombre: correo });
    }
    return lista;
  }, [personas, oportunidad, aliado]);

  const reasigna = editando && !!oportunidad && !!responsable && responsable !== oportunidad.responsable;
  const errores = {
    aliado: intentado && !editando && !aliado && 'Elige el aliado.',
    nombre: intentado && !nombre.trim() && 'Este campo es obligatorio.',
    motivo: intentado && reasigna && !motivoValido(motivo) && `Escribe el motivo de la reasignación (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres).`,
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if ((!editando && !aliado) || !nombre.trim() || (reasigna && !motivoValido(motivo))) {
      toast.error('Revisa los campos marcados.');
      return;
    }
    setEnviando(true);
    try {
      if (oportunidad) {
        await actualizarOportunidad(
          oportunidad,
          {
            nombre: nombre.trim(), descripcion: descripcion.trim() || undefined, tipoAlianza: tipoAlianza === SIN_VALOR ? undefined : tipoAlianza,
            responsable: responsable || oportunidad.responsable, fechaEnvioPropuesta: fechaEnvio || undefined, aprobacionesVerificadas: aprobaciones,
          },
          email,
          reasigna ? motivo : undefined,
        );
        toast.success('Oportunidad actualizada');
      } else if (aliado) {
        await crearOportunidad(
          aliado,
          { nombre: nombre.trim(), descripcion: descripcion.trim() || undefined, tipoAlianza: tipoAlianza === SIN_VALOR ? undefined : tipoAlianza, responsable: responsable || undefined },
          email,
        );
        toast.success('Oportunidad creada', { description: `«${nombre.trim()}» entró al embudo en «Identificado».` });
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar la oportunidad:', err);
      toast.error('No se pudo guardar la oportunidad', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={Handshake}
      titulo={editando ? 'Editar oportunidad' : 'Nueva oportunidad'}
      descripcion={editando ? oportunidad?.aliadoNombre : 'Un proyecto, programa o negocio que se puede desarrollar con un aliado.'}
      onSubmit={enviar}
      textoEnviar={editando ? 'Guardar cambios' : 'Crear oportunidad'}
      enviando={enviando}
    >
      {!editando && (
        <CampoFormulario id="op-aliado" label="Aliado" requerido error={errores.aliado || undefined}>
          <Select value={aliadoId || SIN_VALOR} onValueChange={(v) => setAliadoId(v === SIN_VALOR ? '' : v)} disabled={!!aliadoInicialId}>
            <SelectTrigger id="op-aliado" className={CONTROL_SELECT} aria-invalid={!!errores.aliado}><SelectValue placeholder="Elige un aliado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Elige un aliado</SelectItem>
              {aliados.map((a) => <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      <CampoFormulario id="op-nombre" label="Nombre" requerido error={errores.nombre || undefined}>
        <Input id="op-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={TEXT_LIMITS.titulo} aria-invalid={!!errores.nombre} className={CONTROL} />
      </CampoFormulario>
      <FilaFormulario>
        <CampoFormulario id="op-alianza" label="Tipo de alianza">
          <Select value={tipoAlianza} onValueChange={setTipoAlianza}>
            <SelectTrigger id="op-alianza" className={CONTROL_SELECT}><SelectValue placeholder="Sin definir" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Sin definir</SelectItem>
              {TIPOS_ALIANZA.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
        <CampoFormulario id="op-responsable" label="Responsable" ayuda={!editando ? 'Si no eliges, el del aliado.' : undefined}>
          <Select value={responsable || SIN_VALOR} onValueChange={(v) => setResponsable(v === SIN_VALOR ? '' : v)}>
            <SelectTrigger id="op-responsable" className={CONTROL_SELECT}><SelectValue placeholder="Responsable del aliado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>{editando ? 'Sin cambio' : 'El del aliado'}</SelectItem>
              {opcionesResponsable.map((p) => <SelectItem key={p.email} value={p.email}>{p.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      </FilaFormulario>
      <CampoFormulario id="op-descripcion" label="Descripción">
        <Textarea id="op-descripcion" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} maxLength={TEXT_LIMITS.comentarioLargo} className={CONTROL_AREA} />
      </CampoFormulario>
      {reasigna && (
        <CampoFormulario id="op-motivo" label="Motivo de la reasignación" requerido error={errores.motivo || undefined} ayuda="Queda en el historial con tu nombre y la fecha.">
          <Textarea id="op-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500} aria-invalid={!!errores.motivo} className={CONTROL_AREA} />
        </CampoFormulario>
      )}
      {editando && (
        <>
          <CampoFormulario id="op-envio" label="Fecha de envío de la propuesta" ayuda="Es lo que exige la etapa «Propuesta presentada».">
            <InputFecha id="op-envio" value={fechaEnvio} onChange={(e) => setFechaEnvio(e.target.value)} />
          </CampoFormulario>
          <label className="flex cursor-pointer items-start gap-2 text-sm text-foreground">
            <Checkbox checked={aprobaciones} onCheckedChange={(m) => setAprobaciones(m === true)} className="mt-0.5" />
            <span>
              Aprobaciones y documentación verificadas
              <span className="block text-xs text-muted-foreground">Es lo que exige la etapa «Formalizado». Queda en el historial.</span>
            </span>
          </label>
        </>
      )}
    </FormularioDialogo>
  );
}
