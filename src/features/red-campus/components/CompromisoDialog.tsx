import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ListChecks } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CampoFormulario, FilaFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { toast } from '@/lib/toast';
import { actualizarCompromiso, crearCompromiso } from '../data/compromisosStore';
import type { AliadoRedCampus, CompromisoRedCampus, OportunidadRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { fechaDeCalendarioValida, ORIGENES_COMPROMISO, type OrigenCompromiso } from '../reglas/compromisos';
import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';

interface CompromisoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Aliados entre los que elegir al crear (si no se fija uno). */
  aliados: AliadoRedCampus[];
  /** Aliado fijo (al crear desde su ficha). */
  aliadoInicialId?: string;
  /** Oportunidades a las que se puede ligar (se muestran las del aliado elegido). */
  oportunidades?: OportunidadRedCampus[];
  /** Con compromiso se edita; sin él se crea. */
  compromiso?: CompromisoRedCampus | null;
}

const SIN_VALOR = 'none';
const LARGO_MAXIMO_DESCRIPCION = 500;

export function CompromisoDialog({ open, onOpenChange, aliados, aliadoInicialId, oportunidades = [], compromiso }: CompromisoDialogProps) {
  const { email, puedeReasignar } = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const editando = !!compromiso;

  const [aliadoId, setAliadoId] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fechaLimite, setFechaLimite] = useState('');
  const [origen, setOrigen] = useState<OrigenCompromiso>('Reunión');
  const [oportunidadId, setOportunidadId] = useState(SIN_VALOR);
  const [responsable, setResponsable] = useState('');
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAliadoId(compromiso?.aliadoId ?? aliadoInicialId ?? '');
    setDescripcion(compromiso?.descripcion ?? '');
    setFechaLimite(compromiso?.fechaLimite ?? '');
    setOrigen(compromiso?.origen ?? 'Reunión');
    setOportunidadId(compromiso?.oportunidadId ?? SIN_VALOR);
    setResponsable(compromiso?.responsable ?? '');
    setMotivo('');
    setIntentado(false);
  }, [open, compromiso, aliadoInicialId]);

  const aliado = aliados.find((a) => a.id === aliadoId);
  const oportunidadesDelAliado = useMemo(() => oportunidades.filter((o) => o.aliadoId === aliadoId), [oportunidades, aliadoId]);
  const opcionesResponsable = useMemo(() => {
    const lista = [...personas];
    for (const correo of [compromiso?.responsable ?? '', aliado?.responsable ?? '']) {
      if (correo && !lista.some((p) => p.email === correo)) lista.push({ email: correo, nombre: correo });
    }
    return lista;
  }, [personas, compromiso, aliado]);

  const reasigna = editando && !!compromiso && !!responsable && responsable !== compromiso.responsable;
  const cambiaFecha = editando && !!compromiso && !!fechaLimite && fechaLimite !== compromiso.fechaLimite;
  const pideMotivo = reasigna || cambiaFecha;
  const errores = {
    aliado: intentado && !editando && !aliado && 'Elige el aliado.',
    descripcion: intentado && !descripcion.trim() && 'Describe el compromiso.',
    fecha: intentado && !fechaDeCalendarioValida(fechaLimite) && 'Indica la fecha límite.',
    motivo: intentado && pideMotivo && !motivoValido(motivo)
      && `Escribe el motivo (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres): ${reasigna ? 'la reasignación' : 'el cambio de fecha'} queda en el historial.`,
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if ((!editando && !aliado) || !descripcion.trim() || !fechaDeCalendarioValida(fechaLimite) || (pideMotivo && !motivoValido(motivo))) {
      toast.error('Revisa los campos marcados.');
      return;
    }
    const oportunidadElegida = oportunidadId === SIN_VALOR ? undefined : oportunidadId;
    setEnviando(true);
    try {
      if (compromiso) {
        const aliadoDelCompromiso = aliados.find((a) => a.id === compromiso.aliadoId);
        await actualizarCompromiso(
          compromiso,
          {
            descripcion, fechaLimite, origen, oportunidadId: oportunidadElegida,
            // Solo quien puede reasignar manda el responsable: el Gestor no lo cambia (reglas).
            ...(puedeReasignar && responsable ? { responsable } : {}),
          },
          email,
          { motivo: pideMotivo ? motivo : undefined, visibleAliado: aliadoDelCompromiso?.visiblePara },
        );
        toast.success('Compromiso actualizado');
      } else if (aliado) {
        await crearCompromiso(aliado, { descripcion, fechaLimite, origen, oportunidadId: oportunidadElegida, responsable: responsable || undefined }, email);
        toast.success('Compromiso registrado', { description: `Vence el ${fechaLimite}.` });
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar el compromiso:', err);
      toast.error('No se pudo guardar el compromiso', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={ListChecks}
      titulo={editando ? 'Editar compromiso' : 'Nuevo compromiso'}
      descripcion={editando ? compromiso?.aliadoNombre : 'Lo que el aliado o el equipo se comprometió a hacer, con responsable y fecha límite.'}
      onSubmit={enviar}
      textoEnviar={editando ? 'Guardar cambios' : 'Registrar compromiso'}
      enviando={enviando}
    >
      {!editando && (
        <CampoFormulario id="co-aliado" label="Aliado" requerido error={errores.aliado || undefined}>
          <Select value={aliadoId || SIN_VALOR} onValueChange={(v) => { setAliadoId(v === SIN_VALOR ? '' : v); setOportunidadId(SIN_VALOR); }} disabled={!!aliadoInicialId}>
            <SelectTrigger id="co-aliado" className={CONTROL_SELECT} aria-invalid={!!errores.aliado}><SelectValue placeholder="Elige un aliado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Elige un aliado</SelectItem>
              {aliados.map((a) => <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      <CampoFormulario id="co-descripcion" label="Compromiso" requerido error={errores.descripcion || undefined}>
        <Textarea id="co-descripcion" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} maxLength={LARGO_MAXIMO_DESCRIPCION} aria-invalid={!!errores.descripcion} className={CONTROL_AREA} />
      </CampoFormulario>
      <FilaFormulario>
        <CampoFormulario id="co-fecha" label="Fecha límite" requerido error={errores.fecha || undefined}>
          <InputFecha id="co-fecha" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} aria-invalid={!!errores.fecha} />
        </CampoFormulario>
        <CampoFormulario id="co-origen" label="Origen">
          <Select value={origen} onValueChange={(v) => setOrigen(v as OrigenCompromiso)}>
            <SelectTrigger id="co-origen" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
            <SelectContent>{ORIGENES_COMPROMISO.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
          </Select>
        </CampoFormulario>
      </FilaFormulario>
      {(!editando || puedeReasignar) && (
        <CampoFormulario id="co-responsable" label="Responsable" ayuda={!editando ? 'Si no eliges, el del aliado.' : undefined}>
          <Select value={responsable || SIN_VALOR} onValueChange={(v) => setResponsable(v === SIN_VALOR ? '' : v)}>
            <SelectTrigger id="co-responsable" className={CONTROL_SELECT}><SelectValue placeholder="Responsable del aliado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>{editando ? 'Sin cambio' : 'El del aliado'}</SelectItem>
              {opcionesResponsable.map((p) => <SelectItem key={p.email} value={p.email}>{p.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      {oportunidadesDelAliado.length > 0 && (
        <CampoFormulario id="co-oportunidad" label="Oportunidad" ayuda="Opcional: si el compromiso es de una oportunidad concreta.">
          <Select value={oportunidadId} onValueChange={setOportunidadId}>
            <SelectTrigger id="co-oportunidad" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Del aliado en general</SelectItem>
              {oportunidadesDelAliado.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      {pideMotivo && (
        <CampoFormulario id="co-motivo" label={reasigna ? 'Motivo de la reasignación' : 'Motivo del cambio de fecha'} requerido error={errores.motivo || undefined} ayuda="Queda en el historial con tu nombre y la fecha.">
          <Input id="co-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} aria-invalid={!!errores.motivo} className={CONTROL} />
        </CampoFormulario>
      )}
    </FormularioDialogo>
  );
}
