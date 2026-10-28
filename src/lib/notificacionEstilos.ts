import { Building2, FolderKanban, FileText, Users, CalendarClock, Wallet, Handshake, UserCheck, ListChecks, AlertTriangle, Clock, FileClock } from 'lucide-react';
import { Notificacion, TipoNotificacion } from '@/types/notificacion';

export const ICONO_POR_TIPO: Record<TipoNotificacion, typeof Building2> = {
  empresa_registro: Building2,
  empresa_eliminacion: Building2,
  proyecto_registro: FolderKanban,
  proyecto_eliminacion: FolderKanban,
  factura_registro: FileText,
  factura_eliminacion: FileText,
  cliente_registro: Users,
  cliente_eliminacion: Users,
  reunion_cercana: CalendarClock,
  factura_cercana: Wallet,
  tech_leap_postulacion_estado: UserCheck,
  tech_leap_oportunidad_etapa: Handshake,
  tech_leap_vinculacion_estado: UserCheck,
  tech_leap_tarea_proxima: ListChecks,
  tech_leap_tarea_vencida: AlertTriangle,
  tech_leap_tarea_escalada: AlertTriangle,
  tech_leap_vinculacion_inicio_proximo: CalendarClock,
  tech_leap_proceso_sin_movimiento: Clock,
  tech_leap_factura_generada: Wallet,
  tech_leap_entrevista_proxima: CalendarClock,
  tech_leap_documento_pendiente: FileClock,
  tech_leap_factura_proxima: Wallet,
  tech_leap_vinculacion_fin_proximo: CalendarClock,
};

// Tipos "de alerta" (recordatorio/urgencia) — se muestran en ámbar, igual que reunion_cercana
// y factura_cercana; el resto de tipos Tech Leap son informativos (verde, igual que el resto
// de la app) salvo tech_leap_tarea_vencida, que es la única realmente urgente (rojo).
const TIPOS_ALERTA: TipoNotificacion[] = [
  'reunion_cercana', 'factura_cercana',
  'tech_leap_tarea_proxima', 'tech_leap_vinculacion_inicio_proximo', 'tech_leap_proceso_sin_movimiento',
  'tech_leap_factura_generada', 'tech_leap_entrevista_proxima', 'tech_leap_documento_pendiente',
  'tech_leap_factura_proxima', 'tech_leap_vinculacion_fin_proximo',
];

export function colorPorTipo(tipo: TipoNotificacion): string {
  if (tipo.endsWith('_eliminacion') || tipo === 'tech_leap_tarea_vencida' || tipo === 'tech_leap_tarea_escalada') return 'text-red-500 bg-red-500/10';
  if (TIPOS_ALERTA.includes(tipo)) return 'text-amber-500 bg-amber-500/10';
  return 'text-emerald-500 bg-emerald-500/10';
}

export type CategoriaNotificacion = 'tech-leap' | 'finanzas' | 'proyectos' | 'empresas';

export const ETIQUETA_CATEGORIA: Record<CategoriaNotificacion, string> = {
  'tech-leap': 'Tech Leap',
  finanzas: 'Finanzas',
  proyectos: 'Proyectos',
  empresas: 'Empresas y clientes',
};

/** Agrupa los tipos en áreas para filtrar el centro de notificaciones. */
export function categoriaPorTipo(tipo: TipoNotificacion): CategoriaNotificacion {
  if (tipo.startsWith('tech_leap_')) return 'tech-leap';
  if (tipo.startsWith('factura_')) return 'finanzas';
  if (tipo.startsWith('proyecto_')) return 'proyectos';
  return 'empresas';
}

/** Ruta a la que lleva la acción «Ver». Respeta la que trae la notificación; si no trae, deduce
 * una para los tipos de Tech Leap (sus destinatarios ya tienen ese módulo) y para el registro de
 * una empresa. Los demás tipos no se enlazan a ciegas: podrían llevar a una pantalla sin acceso. */
export function rutaDeNotificacion(n: Pick<Notificacion, 'tipo' | 'accion' | 'entidad'>): string | undefined {
  if (n.accion?.tipo === 'ver' && n.accion.ruta) return n.accion.ruta;
  switch (n.tipo) {
    case 'tech_leap_tarea_proxima':
    case 'tech_leap_tarea_vencida':
    case 'tech_leap_tarea_escalada':
      return '/tech-leap/tareas';
    case 'tech_leap_oportunidad_etapa':
      return '/tech-leap/oportunidades';
    case 'tech_leap_postulacion_estado':
    case 'tech_leap_entrevista_proxima':
    case 'tech_leap_proceso_sin_movimiento':
      return '/tech-leap/vacantes';
    case 'tech_leap_vinculacion_estado':
    case 'tech_leap_vinculacion_inicio_proximo':
    case 'tech_leap_vinculacion_fin_proximo':
    case 'tech_leap_factura_generada':
    case 'tech_leap_factura_proxima':
    case 'tech_leap_documento_pendiente':
      return '/tech-leap/vinculaciones';
    case 'reunion_cercana':
    case 'empresa_registro':
      return n.entidad?.coleccion === 'empresas' ? `/empresas/${n.entidad.id}` : undefined;
    default:
      return undefined;
  }
}
