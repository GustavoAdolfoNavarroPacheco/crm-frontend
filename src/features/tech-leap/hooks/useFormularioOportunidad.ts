import { motivoValido } from '../reglas/requisitos';
import { useEffect, useState } from 'react';
import type { EstadoTechLeap } from '@/types/techLeap';
import type { CanalProspeccionTechLeap, EtapaOportunidadTechLeap, ModalidadVinculacion, OportunidadTechLeap } from '../data/oportunidadesData';

/**
 * Estado del formulario de «Información» del detalle de una oportunidad: los valores que se están
 * editando, el motivo del cambio de estado y lo que se deriva de comparar con lo guardado (si hay
 * cambios, si falta el motivo). Se reinicia cada vez que llega una versión nueva de la oportunidad.
 */
export function useFormularioOportunidad(oportunidad: OportunidadTechLeap | null) {
  const [valorEstimado, setValorEstimado] = useState(oportunidad?.valorEstimado || 0);
  const [etapa, setEtapa] = useState<EtapaOportunidadTechLeap>(oportunidad?.etapa || 'Identificada');
  const [motivoCambio, setMotivoCambio] = useState('');
  const [intentadoMotivo, setIntentadoMotivo] = useState(false);
  const [modalidad, setModalidad] = useState<ModalidadVinculacion>(oportunidad?.modalidad || 'Staffing');
  const [estadoTechLeap, setEstadoTechLeap] = useState<EstadoTechLeap | 'none'>(oportunidad?.estadoTechLeap ?? 'none');
  const [observaciones, setObservaciones] = useState(oportunidad?.observaciones || '');
  const [responsableAsignado, setResponsableAsignado] = useState(oportunidad?.responsable || '');
  const [canalProspeccion, setCanalProspeccion] = useState<CanalProspeccionTechLeap | 'none'>(oportunidad?.canalProspeccion ?? 'none');

  useEffect(() => {
    if (!oportunidad) return;
    setValorEstimado(oportunidad.valorEstimado ?? 0);
    setEtapa(oportunidad.etapa);
    setMotivoCambio('');
    setIntentadoMotivo(false);
    setModalidad(oportunidad.modalidad);
    setEstadoTechLeap(oportunidad.estadoTechLeap ?? 'none');
    setObservaciones(oportunidad.observaciones || '');
    setResponsableAsignado(oportunidad.responsable || '');
    setCanalProspeccion(oportunidad.canalProspeccion ?? 'none');
  }, [oportunidad]);

  const nuevoEstadoTechLeap = estadoTechLeap === 'none' ? undefined : estadoTechLeap;
  // Cambiar la etapa o el estado de la empresa exige un motivo (queda en el historial).
  const cambiaEstado = !!oportunidad && (etapa !== oportunidad.etapa || nuevoEstadoTechLeap !== oportunidad.estadoTechLeap);
  const faltaMotivo = cambiaEstado && !motivoValido(motivoCambio);
  // ¿Hay cambios sin guardar? (el pie del diálogo lo indica).
  const hayCambios = !!oportunidad && (
    cambiaEstado
    || (Number(valorEstimado) || 0) !== (oportunidad.valorEstimado || 0)
    || modalidad !== oportunidad.modalidad
    || observaciones.trim() !== (oportunidad.observaciones || '').trim()
    || (responsableAsignado || oportunidad.responsable) !== oportunidad.responsable
    || (canalProspeccion === 'none' ? undefined : canalProspeccion) !== oportunidad.canalProspeccion
  );

  return {
    valorEstimado, setValorEstimado,
    etapa, setEtapa,
    motivoCambio, setMotivoCambio,
    intentadoMotivo, setIntentadoMotivo,
    modalidad, setModalidad,
    estadoTechLeap, setEstadoTechLeap,
    observaciones, setObservaciones,
    responsableAsignado, setResponsableAsignado,
    canalProspeccion, setCanalProspeccion,
    nuevoEstadoTechLeap,
    cambiaEstado,
    faltaMotivo,
    hayCambios,
    /** Limpia el motivo tras guardar. */
    reiniciarMotivo: () => { setMotivoCambio(''); setIntentadoMotivo(false); },
  };
}

export type FormularioOportunidad = ReturnType<typeof useFormularioOportunidad>;
