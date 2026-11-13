import { useEffect, useState, type FormEvent } from 'react';
import { Wallet } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { CampoFormulario, FilaFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA } from '@/components/shared/formulario/estilos';
import { toast } from '@/lib/toast';
import { formatCurrency } from '@/lib/utils';
import { guardarPresupuesto } from '../data/finanzasStore';
import type { FinancieroProyectoRedCampus, ProyectoRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';
import { faltantePorFinanciar, MONTO_MAXIMO, totalAportes } from '../reglas/finanzas';

interface PresupuestoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proyecto: Pick<ProyectoRedCampus, 'id' | 'nombre' | 'aliadoId' | 'aliadoNombre'>;
  /** Con presupuesto se edita; sin él se crea. */
  financiero?: FinancieroProyectoRedCampus | null;
}

export function PresupuestoDialog({ open, onOpenChange, proyecto, financiero }: PresupuestoDialogProps) {
  const { email } = usePermisosRedCampus();
  const editando = !!financiero;

  const [total, setTotal] = useState(0);
  const [campuslands, setCampuslands] = useState(0);
  const [aliado, setAliado] = useState(0);
  const [terceros, setTerceros] = useState(0);
  const [notas, setNotas] = useState('');
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTotal(financiero?.presupuestoTotal ?? 0);
    setCampuslands(financiero?.aporteCampuslands ?? 0);
    setAliado(financiero?.aporteAliado ?? 0);
    setTerceros(financiero?.aporteTerceros ?? 0);
    setNotas(financiero?.notas ?? '');
    setMotivo('');
    setIntentado(false);
  }, [open, financiero]);

  const presupuesto = { presupuestoTotal: total, aporteCampuslands: campuslands, aporteAliado: aliado, aporteTerceros: terceros };
  const faltante = faltantePorFinanciar(presupuesto);
  const cambiaCifra = !!financiero && (total !== financiero.presupuestoTotal || campuslands !== financiero.aporteCampuslands || aliado !== financiero.aporteAliado || terceros !== financiero.aporteTerceros);
  // Validado, una cifra no se cambia sin dejar el motivo (modificación financiera).
  const pideMotivo = cambiaCifra && financiero?.estadoValidacion === 'Validado';
  const errorMotivo = intentado && pideMotivo && !motivoValido(motivo) && `Escribe el motivo (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres): el presupuesto ya está validado y el cambio queda en el historial.`;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (pideMotivo && !motivoValido(motivo)) {
      toast.error('Revisa los campos marcados.');
      return;
    }
    setEnviando(true);
    try {
      await guardarPresupuesto(proyecto, financiero ?? null, { ...presupuesto, notas }, email, pideMotivo ? motivo : undefined);
      toast.success(editando ? 'Presupuesto actualizado' : 'Presupuesto registrado', { description: editando ? undefined : 'Queda en elaboración hasta que lo valides.' });
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar el presupuesto:', err);
      toast.error('No se pudo guardar el presupuesto', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={Wallet}
      titulo={editando ? 'Editar presupuesto' : 'Registrar presupuesto'}
      descripcion={`${proyecto.nombre} · ${proyecto.aliadoNombre}`}
      onSubmit={enviar}
      textoEnviar={editando ? 'Guardar cambios' : 'Registrar presupuesto'}
      enviando={enviando}
    >
      {financiero?.estadoValidacion === 'Validado' && (
        <p className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          Este presupuesto está validado: cambiar una cifra exige un motivo y queda en el historial.
        </p>
      )}
      <CampoFormulario id="pf-total" label="Presupuesto total">
        <CurrencyInput id="pf-total" value={total} onChange={setTotal} max={MONTO_MAXIMO} className={CONTROL} />
      </CampoFormulario>
      <FilaFormulario>
        <CampoFormulario id="pf-campuslands" label="Aporte de Campuslands">
          <CurrencyInput id="pf-campuslands" value={campuslands} onChange={setCampuslands} max={MONTO_MAXIMO} className={CONTROL} />
        </CampoFormulario>
        <CampoFormulario id="pf-aliado" label="Aporte del aliado">
          <CurrencyInput id="pf-aliado" value={aliado} onChange={setAliado} max={MONTO_MAXIMO} className={CONTROL} />
        </CampoFormulario>
      </FilaFormulario>
      <CampoFormulario id="pf-terceros" label="Aporte de terceros">
        <CurrencyInput id="pf-terceros" value={terceros} onChange={setTerceros} max={MONTO_MAXIMO} className={CONTROL} />
      </CampoFormulario>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        Aportes comprometidos: {formatCurrency(totalAportes(presupuesto))} ·{' '}
        {faltante === 0 ? 'el presupuesto está financiado.' : faltante > 0 ? `faltan por financiar ${formatCurrency(faltante)}.` : `los aportes superan el presupuesto en ${formatCurrency(-faltante)}.`}
      </p>
      <CampoFormulario id="pf-notas" label="Notas">
        <Textarea id="pf-notas" value={notas} onChange={(e) => setNotas(e.target.value)} rows={3} maxLength={1000} className={CONTROL_AREA} />
      </CampoFormulario>
      {pideMotivo && (
        <CampoFormulario id="pf-motivo" label="Motivo del cambio" requerido error={errorMotivo || undefined} ayuda="Queda en el historial con tu nombre y la fecha.">
          <Textarea id="pf-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500} aria-invalid={!!errorMotivo} className={CONTROL_AREA} />
        </CampoFormulario>
      )}
    </FormularioDialogo>
  );
}
