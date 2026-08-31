export interface RegistroAsistencia {
  /** Doc ID compuesto `${sesionId}_${estudianteId}` — ver asistenciaStore.ts. */
  id: string;
  sesionId: string;
  estudianteId: string;
  presente: boolean;
}

export interface MetricasAsistenciaEstudiante {
  estudianteId: string;
  totalSesiones: number;
  asistencias: number;
  inasistencias: number;
  porcentaje: number;
}

export interface MetricasAsistenciaFormacion {
  totalEstudiantes: number;
  totalSesiones: number;
  porcentajePromedio: number;
  totalAsistenciasRegistradas: number;
  estudiantesEnRiesgo: number; // porcentaje < 60%
}

