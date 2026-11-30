import { cn } from '@/lib/utils';
import { ETAPAS_RED_CAMPUS, type EtapaRedCampus } from '../../reglas/etapas';

/** Dónde va una oportunidad en su ruta de 12 etapas: un segmento por etapa, llenos hasta la actual. Complementa el nombre de la etapa con su avance. */
export function ProgresoEtapa({ etapa, className }: { etapa: EtapaRedCampus; className?: string }) {
  const posicion = ETAPAS_RED_CAMPUS.indexOf(etapa) + 1;
  return (
    <span role="img" aria-label={`Etapa ${posicion} de ${ETAPAS_RED_CAMPUS.length}`} title={`Etapa ${posicion} de ${ETAPAS_RED_CAMPUS.length}`} className={cn('flex items-center gap-0.5', className)}>
      {ETAPAS_RED_CAMPUS.map((e, i) => (
        <span key={e} className={cn('h-1.5 w-2 rounded-sm', i < posicion ? 'bg-primary' : 'bg-muted')} />
      ))}
    </span>
  );
}
