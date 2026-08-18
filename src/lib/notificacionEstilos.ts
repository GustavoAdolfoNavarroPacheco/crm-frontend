import { Building2, FolderKanban, FileText, Users, CalendarClock, Wallet } from 'lucide-react';
import { TipoNotificacion } from '@/types/notificacion';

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
};

export function colorPorTipo(tipo: TipoNotificacion): string {
  if (tipo.endsWith('_eliminacion')) return 'text-red-500 bg-red-500/10';
  if (tipo === 'reunion_cercana' || tipo === 'factura_cercana') return 'text-amber-500 bg-amber-500/10';
  return 'text-emerald-500 bg-emerald-500/10';
}
