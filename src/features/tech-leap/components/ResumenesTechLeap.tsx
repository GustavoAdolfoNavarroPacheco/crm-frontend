import { Briefcase, CheckCircle2, FileClock, Hourglass, Search, UserCheck, UserPlus, UserSearch, Users, Zap } from 'lucide-react';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { plural } from '@/components/shared/metricas/formatos';
import type { ResumenCandidatos, ResumenVacantes, ResumenVinculaciones } from '../data/resumenesTechLeap';

/** Franjas de 4 cifras de Vacantes, Candidatos y Vinculaciones: mismo componente (KpiCard/KpiGrid)
 * que Oportunidades, Tareas y Reportes, así las pantallas de lista se leen igual. */

export function ResumenVacantes({ resumen }: { resumen: ResumenVacantes }) {
  return (
    <KpiGrid>
      <KpiCard indice={0} icon={Briefcase} label="Vacantes activas" value={resumen.activas} contexto={`De ${plural(resumen.total, 'vacante')} en total`} />
      <KpiCard indice={1} icon={CheckCircle2} label="Cubiertas" value={resumen.cubiertas} contexto={resumen.total > 0 ? `${Math.round((resumen.cubiertas / resumen.total) * 100)} % del total` : 'Aún sin vacantes'} />
      <KpiCard indice={2} icon={Search} label="Sin postulados" value={resumen.sinPostulados} contexto={resumen.sinPostulados > 0 ? 'Piden búsqueda de perfiles' : 'Todas tienen candidatos'} />
      <KpiCard indice={3} icon={UserPlus} label="Puestos por cubrir" value={resumen.puestosAbiertos} contexto="Perfiles que piden las activas" />
    </KpiGrid>
  );
}

export function ResumenCandidatos({ resumen }: { resumen: ResumenCandidatos }) {
  return (
    <KpiGrid>
      <KpiCard indice={0} icon={Users} label="Banco de talento" value={resumen.total} contexto="Candidatos registrados" />
      <KpiCard indice={1} icon={Zap} label="Disponibles ya" value={resumen.disponiblesYa} contexto="Disponibilidad inmediata" />
      <KpiCard indice={2} icon={UserSearch} label="En proceso" value={resumen.enProceso} contexto="Con una postulación activa" />
      <KpiCard indice={3} icon={UserPlus} label="Sin postulaciones" value={resumen.sinPostulaciones} contexto="Talento por activar" />
    </KpiGrid>
  );
}

export function ResumenVinculaciones({ resumen }: { resumen: ResumenVinculaciones }) {
  return (
    <KpiGrid>
      <KpiCard indice={0} icon={Hourglass} label="En trámite" value={resumen.enTramite} contexto="Antes de iniciar" />
      <KpiCard indice={1} icon={FileClock} label="Esperando documentos" value={resumen.esperandoDocumentos} contexto={resumen.esperandoDocumentos > 0 ? 'Frenadas por papeles o contrato' : 'Ninguna detenida'} />
      <KpiCard indice={2} icon={UserCheck} label="Vigentes" value={resumen.vigentes} contexto="Vinculadas o en seguimiento" />
      <KpiCard indice={3} icon={CheckCircle2} label="Finalizadas" value={resumen.finalizadas} contexto={`De ${plural(resumen.total, 'vinculación', 'vinculaciones')}`} />
    </KpiGrid>
  );
}
