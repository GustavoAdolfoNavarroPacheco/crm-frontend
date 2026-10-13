import { GraduationCap, Building2, Mail, Phone, UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ColumnConfig } from '@/types';
import {
  OportunidadCrm,
  ContactoCrm,
  EtapaOportunidad,
  ProbabilidadOportunidad,
  ETAPA_COLOR,
  ETAPA_COLOR_FALLBACK,
  PROBABILIDAD_CONFIG,
  formatMonedaCop,
} from '../../data/crmOportunidadesData';

/** Columnas de la lista de Oportunidades del CRM (exportadas para el botón «Vista» de la página, que lista las mismas que pinta la tabla). */
export const columnasCrmOportunidades: ColumnConfig<OportunidadCrm>[] = [
  {
    key: 'nombre',
    header: 'Oportunidad / Programa',
    render: (_value, row) => (
      <div className="flex items-center gap-2">
        {row.convertidaAFormacion && (
          <span
            title="Convertida a formación activa"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          >
            <GraduationCap className="h-3 w-3" />
          </span>
        )}
        <div>
          <p className="font-semibold text-foreground">{row.nombre}</p>
          <p className="text-xs text-muted-foreground">{row.plan || 'Personalizado'}</p>
        </div>
      </div>
    ),
  },
  {
    key: 'empresa',
    header: 'Empresa',
    render: (value) => (
      <div className="flex items-center gap-1.5 font-medium text-foreground">
        <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span>{value}</span>
      </div>
    ),
  },
  {
    key: 'contactoNombre',
    header: 'Contacto Principal',
    render: (_value, row) => (
      <div>
        <p className="font-medium text-foreground">{row.contactoNombre}</p>
        <p className="text-xs text-muted-foreground">{row.contactoEmail}</p>
      </div>
    ),
  },
  {
    key: 'valorEstimado',
    header: 'Valor Estimado',
    type: 'number',
    render: (value) => <span className="font-bold text-foreground">{formatMonedaCop(value)}</span>,
  },
  {
    key: 'etapa',
    header: 'Etapa',
    render: (value: EtapaOportunidad) => {
      const estilo = ETAPA_COLOR[value] ?? ETAPA_COLOR_FALLBACK;
      return (
        <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold', estilo.badge)}>
          {value}
        </span>
      );
    },
  },
  {
    key: 'probabilidad',
    header: 'Probabilidad',
    render: (value: ProbabilidadOportunidad) => {
      const config = PROBABILIDAD_CONFIG[value] || PROBABILIDAD_CONFIG.Media;
      return <span className={cn('font-semibold text-xs', config.color)}>{config.porcentaje}%</span>;
    },
  },
  {
    key: 'fechaEstimadaCierre',
    header: 'Cierre Estimado',
    render: (value) => value || '—',
  },
];

/** Columnas de la lista de Contactos del CRM (exportadas para el botón «Vista» de la página). */
export const columnasCrmContactos: ColumnConfig<ContactoCrm>[] = [
  {
    key: 'nombre',
    header: 'Nombre & Cargo',
    render: (_value, row) => (
      <div className="flex items-center gap-2">
        {row.esTomadorDecision && (
          <span
            title="Tomador de Decisión Clave"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400"
          >
            <UserCheck className="h-3 w-3" />
          </span>
        )}
        <div>
          <p className="font-semibold text-foreground">{row.nombre}</p>
          <p className="text-xs text-muted-foreground">{row.cargo || 'Cargo no especificado'}</p>
        </div>
      </div>
    ),
  },
  {
    key: 'empresa',
    header: 'Empresa',
    render: (value) => (
      <div className="flex items-center gap-1.5 font-medium text-foreground">
        <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span>{value}</span>
      </div>
    ),
  },
  {
    key: 'correo',
    header: 'Contacto',
    render: (_value, row) => (
      <div className="flex flex-col gap-0.5 text-xs">
        <div className="flex items-center gap-1 text-foreground">
          <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
          <span>{row.correo}</span>
        </div>
        {row.telefono && (
          <div className="flex items-center gap-1 text-muted-foreground">
            <Phone className="h-3 w-3 shrink-0" />
            <span>{row.telefono}</span>
          </div>
        )}
      </div>
    ),
  },
  {
    key: 'rolDecision',
    header: 'Rol de Decisión',
    render: (value, row) => (
      <span
        className={cn(
          'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
          row.esTomadorDecision
            ? 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
            : 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
        )}
      >
        {value || 'General'}
      </span>
    ),
  },
  {
    key: 'activo',
    header: 'Estado',
    render: (value: boolean) => (
      <span
        className={cn(
          'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
          value
            ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'border-slate-400/40 bg-slate-500/10 text-slate-600 dark:text-slate-400',
        )}
      >
        {value ? 'Activo' : 'Inactivo'}
      </span>
    ),
  },
];
