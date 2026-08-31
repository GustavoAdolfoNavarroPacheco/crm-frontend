// Accesos directos del Dashboard de IA Academy ("Acciones Rápidas"). Son navegación, no
// datos de negocio — el resto de este archivo (horas por trainer, ingresos, estados de
// estudiantes, etc.) se reemplazó por métricas reales calculadas en dashboardMetrics.ts.
import { CHART_COLORS } from '@/lib/chartColors';

export interface QuickAction {
  key: string;
  nombre: string;
  descripcion: string;
  color: string;
}

export const QUICK_ACTIONS: QuickAction[] = [
  { key: 'nueva-formacion', nombre: 'Nueva Formación', descripcion: 'Crea una nueva formación', color: CHART_COLORS[0] }, // azul
  { key: 'nueva-sesion', nombre: 'Nueva Sesión', descripcion: 'Añade una sesión a una formación', color: CHART_COLORS[3] }, // morado
  { key: 'calendario', nombre: 'Calendario', descripcion: 'Organiza tu agenda', color: CHART_COLORS[6] }, // naranja
  { key: 'nuevo-estudiante', nombre: 'Nuevo Estudiante', descripcion: 'Crea un nuevo estudiante', color: CHART_COLORS[1] }, // verde
  { key: 'nueva-empresa', nombre: 'Nueva Empresa', descripcion: 'Crea una nueva empresa', color: CHART_COLORS[5] }, // rosa
];
