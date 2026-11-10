import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import type { ContextoRequisitos, EtapaRedCampus } from '../reglas/etapas';
import { esRetroceso, requisitosOportunidad } from '../reglas/etapas';
import type { OportunidadRedCampus } from '../data/redCampusData';
import { MotivoDialog } from './MotivoDialog';

interface CambioEtapaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  oportunidad: OportunidadRedCampus | null;
  nuevaEtapa: EtapaRedCampus | null;
  contexto: ContextoRequisitos;
  /** Solo el Líder o el acceso total pueden avanzar sin los requisitos. */
  puedeOmitir: boolean;
  onConfirmar: (motivo: string, omitirRequisitos: boolean) => Promise<void>;
}

/** Confirma un cambio de etapa: muestra de dónde a dónde, lo que falta (si falta algo) y pide el motivo. */
export function CambioEtapaDialog({ open, onOpenChange, oportunidad, nuevaEtapa, contexto, puedeOmitir, onConfirmar }: CambioEtapaDialogProps) {
  const [omitir, setOmitir] = useState(false);
  useEffect(() => {
    if (open) setOmitir(false);
  }, [open]);

  if (!oportunidad || !nuevaEtapa) return null;
  const faltan = requisitosOportunidad(oportunidad, oportunidad.etapa, nuevaEtapa, contexto);
  const retrocede = esRetroceso(oportunidad.etapa, nuevaEtapa);

  return (
    <MotivoDialog
      open={open}
      onOpenChange={onOpenChange}
      titulo={retrocede ? 'Retroceder de etapa' : 'Cambiar de etapa'}
      descripcion={<>«{oportunidad.nombre}»: <strong>{oportunidad.etapa}</strong> → <strong>{nuevaEtapa}</strong></>}
      textoConfirmar={retrocede ? 'Retroceder' : 'Cambiar de etapa'}
      etiquetaMotivo={retrocede ? 'Motivo del retroceso' : 'Motivo del cambio'}
      onConfirmar={(motivo) => onConfirmar(motivo, omitir)}
      bloqueado={faltan.length > 0 && !omitir}
    >
      {faltan.length > 0 && (
        <div role="alert" className="flex flex-col gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
          <p className="flex items-center gap-2 font-medium"><AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /> Para entrar a «{nuevaEtapa}» falta:</p>
          <ul className="list-disc pl-6">{faltan.map((f) => <li key={f}>{f}</li>)}</ul>
          {puedeOmitir ? (
            <label className="mt-1 flex cursor-pointer items-start gap-2 text-foreground">
              <Checkbox checked={omitir} onCheckedChange={(m) => setOmitir(m === true)} className="mt-0.5" />
              <span>Avanzar de todos modos <span className="block text-xs text-muted-foreground">La excepción queda anotada en el motivo del historial.</span></span>
            </label>
          ) : (
            <p className="text-xs text-foreground">Cumple el requisito y vuelve a intentarlo. Solo el Líder puede avanzar sin él.</p>
          )}
        </div>
      )}
    </MotivoDialog>
  );
}
