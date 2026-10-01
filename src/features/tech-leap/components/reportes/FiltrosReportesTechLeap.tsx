import type { ReactNode } from 'react';
import { FiltrosMetricas } from '@/components/shared/metricas/FiltrosMetricas';
import { plural } from '@/components/shared/metricas/formatos';
import { CANALES_PROSPECCION_TECH_LEAP, DIAS_SIN_MOVIMIENTO_TECH_LEAP, MODALIDADES_VINCULACION } from '../../data/oportunidadesData';
import type { useFiltrosReportesTechLeap } from '../../hooks/useFiltrosReportesTechLeap';

type Filtros = ReturnType<typeof useFiltrosReportesTechLeap>;
type Opcion = { value: string; label: string };

interface FiltrosReportesTechLeapProps {
  filtros: Filtros;
  /** Cuántas oportunidades hay con los filtros actuales (el resumen de la barra). */
  totalOportunidades: number;
  responsables: Opcion[];
  ciudades: Opcion[];
  empresas: Opcion[];
  estados: Opcion[];
  /** Botón «Descargas». */
  acciones: ReactNode;
}

/** Barra de filtros de Reportes: período, siete desplegables y búsqueda por candidato o habilidad. */
export function FiltrosReportesTechLeap({ filtros: f, totalOportunidades, responsables, ciudades, empresas, estados, acciones }: FiltrosReportesTechLeapProps) {
  return (
    <FiltrosMetricas
      periodo={{ valor: f.periodo, onChange: f.setPeriodo }}
      resumen={plural(totalOportunidades, 'oportunidad', 'oportunidades')}
      filtros={[
        { id: 'modalidad', label: 'Modalidad', valor: f.modalidad, todos: 'Todas las modalidades', opciones: MODALIDADES_VINCULACION.map((m) => ({ value: m, label: m })), onChange: f.setModalidad },
        { id: 'responsable', label: 'Responsable', valor: f.responsable, todos: 'Todos los responsables', opciones: responsables, onChange: f.setResponsable },
        { id: 'ciudad', label: 'Ciudad', valor: f.ciudad, todos: 'Todas las ciudades', opciones: ciudades, onChange: f.setCiudad },
        { id: 'empresa', label: 'Empresa', valor: f.empresa, todos: 'Todas las empresas', opciones: empresas, onChange: f.setEmpresa },
        { id: 'estado', label: 'Estado del proceso', valor: f.estado, todos: 'Todos los estados', opciones: estados, onChange: f.setEstado },
        { id: 'canal', label: 'Fuente de prospección', valor: f.canal, todos: 'Todas las fuentes', opciones: CANALES_PROSPECCION_TECH_LEAP.map((c) => ({ value: c, label: c })), onChange: f.setCanal },
        {
          id: 'seguimiento',
          label: 'Seguimiento',
          valor: f.seguimiento,
          todos: 'Todos los procesos',
          opciones: [{ value: 'estancados', label: `Sin movimiento (${DIAS_SIN_MOVIMIENTO_TECH_LEAP}+ días)` }],
          onChange: f.setSeguimiento,
        },
      ]}
      busqueda={{ valor: f.candidato, onChange: f.setCandidato, placeholder: 'Candidato o habilidad…' }}
      acciones={acciones}
    />
  );
}
