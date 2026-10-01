import { useMemo, useState } from 'react';
import { FILTRO_TODOS } from '@/components/shared/metricas/FiltrosMetricas';
import { RANGO_VACIO, type RangoFechas } from '@/components/shared/metricas/formatos';
import type { CriteriosReportes } from '../data/reportesTechLeapCalculos';

/** Estado de los filtros de Reportes: período, siete desplegables y la búsqueda por candidato. */
export function useFiltrosReportesTechLeap() {
  const [periodo, setPeriodo] = useState<RangoFechas>(RANGO_VACIO);
  const [modalidad, setModalidad] = useState<string>(FILTRO_TODOS);
  const [responsable, setResponsable] = useState<string>(FILTRO_TODOS);
  const [ciudad, setCiudad] = useState<string>(FILTRO_TODOS);
  const [empresa, setEmpresa] = useState<string>(FILTRO_TODOS);
  const [estado, setEstado] = useState<string>(FILTRO_TODOS);
  const [canal, setCanal] = useState<string>(FILTRO_TODOS);
  const [seguimiento, setSeguimiento] = useState<string>(FILTRO_TODOS);
  const [candidato, setCandidato] = useState('');

  const criterios = useMemo<CriteriosReportes>(() => ({
    modalidad, responsable, ciudad, empresa, estado, canal, soloSinMovimiento: seguimiento !== FILTRO_TODOS, candidato,
  }), [modalidad, responsable, ciudad, empresa, estado, canal, seguimiento, candidato]);

  const hayFiltros = !!(periodo.desde || periodo.hasta || candidato.trim())
    || [modalidad, responsable, ciudad, empresa, estado, canal, seguimiento].some((v) => v !== FILTRO_TODOS);

  return {
    periodo, setPeriodo,
    modalidad, setModalidad,
    responsable, setResponsable,
    ciudad, setCiudad,
    empresa, setEmpresa,
    estado, setEstado,
    canal, setCanal,
    seguimiento, setSeguimiento,
    candidato, setCandidato,
    criterios,
    hayFiltros,
  };
}
