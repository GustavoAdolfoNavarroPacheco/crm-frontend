import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { CampoFormulario, FilaFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { toast } from '@/lib/toast';
import { actualizarMovimiento, registrarMovimiento } from '../data/finanzasStore';
import { hoyISO, type MovimientoFinancieroRedCampus, type ProyectoRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { fechaDeCalendarioValida } from '../reglas/compromisos';
import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';
import { MONTO_MAXIMO, TIPOS_MOVIMIENTO, type TipoMovimiento } from '../reglas/finanzas';

interface MovimientoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proyecto: Pick<ProyectoRedCampus, 'id' | 'nombre' | 'aliadoId'>;
  /** Con movimiento se edita; sin él se registra uno nuevo. */
  movimiento?: MovimientoFinancieroRedCampus | null;
}

export function MovimientoDialog({ open, onOpenChange, proyecto, movimiento }: MovimientoDialogProps) {
  const { email } = usePermisosRedCampus();
  const editando = !!movimiento;

  const [tipo, setTipo] = useState<TipoMovimiento>('Desembolso');
  const [monto, setMonto] = useState(0);
  const [fecha, setFecha] = useState('');
  const [concepto, setConcepto] = useState('');
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTipo(movimiento?.tipo ?? 'Desembolso');
    setMonto(movimiento?.monto ?? 0);
    setFecha(movimiento?.fecha ?? hoyISO());
    setConcepto(movimiento?.concepto ?? '');
    setMotivo('');
    setIntentado(false);
  }, [open, movimiento]);

  const cambiaMonto = editando && !!movimiento && monto !== movimiento.monto;
  const errores = {
    monto: intentado && monto <= 0 && 'El monto debe ser mayor que 0.',
    fecha: intentado && !fechaDeCalendarioValida(fecha) && 'Indica la fecha.',
    concepto: intentado && !concepto.trim() && 'Describe el concepto.',
    motivo: intentado && cambiaMonto && !motivoValido(motivo) && `Escribe el motivo (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres): cambiar un monto queda en el historial.`,
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (monto <= 0 || !fechaDeCalendarioValida(fecha) || !concepto.trim() || (cambiaMonto && !motivoValido(motivo))) {
      toast.error('Revisa los campos marcados.');
      return;
    }
    setEnviando(true);
    try {
      if (movimiento) {
        await actualizarMovimiento(movimiento, { monto, fecha, concepto }, email, cambiaMonto ? motivo : undefined);
        toast.success('Movimiento actualizado');
      } else {
        await registrarMovimiento(proyecto, { tipo, monto, fecha, concepto }, email);
        toast.success('Movimiento registrado');
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar el movimiento:', err);
      toast.error('No se pudo guardar el movimiento', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={ArrowLeftRight}
      titulo={editando ? 'Editar movimiento' : 'Nuevo movimiento'}
      descripcion={proyecto.nombre}
      onSubmit={enviar}
      textoEnviar={editando ? 'Guardar cambios' : 'Registrar movimiento'}
      enviando={enviando}
    >
      {!editando && (
        <CampoFormulario id="mf-tipo" label="Tipo" ayuda="Un aporte recibido no cuenta como gasto; las inversiones y los desembolsos sí.">
          <Select value={tipo} onValueChange={(v) => setTipo(v as TipoMovimiento)}>
            <SelectTrigger id="mf-tipo" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
            <SelectContent>{TIPOS_MOVIMIENTO.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
        </CampoFormulario>
      )}
      <FilaFormulario>
        <CampoFormulario id="mf-monto" label="Monto" requerido error={errores.monto || undefined}>
          <CurrencyInput id="mf-monto" value={monto} onChange={setMonto} max={MONTO_MAXIMO} aria-invalid={!!errores.monto} className={CONTROL} />
        </CampoFormulario>
        <CampoFormulario id="mf-fecha" label="Fecha" requerido error={errores.fecha || undefined}>
          <InputFecha id="mf-fecha" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-invalid={!!errores.fecha} />
        </CampoFormulario>
      </FilaFormulario>
      <CampoFormulario id="mf-concepto" label="Concepto" requerido error={errores.concepto || undefined}>
        <Input id="mf-concepto" value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={300} aria-invalid={!!errores.concepto} className={CONTROL} />
      </CampoFormulario>
      {cambiaMonto && (
        <CampoFormulario id="mf-motivo" label="Motivo del cambio de monto" requerido error={errores.motivo || undefined} ayuda="Queda en el historial con tu nombre y la fecha.">
          <Textarea id="mf-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500} aria-invalid={!!errores.motivo} className={CONTROL_AREA} />
        </CampoFormulario>
      )}
    </FormularioDialogo>
  );
}
