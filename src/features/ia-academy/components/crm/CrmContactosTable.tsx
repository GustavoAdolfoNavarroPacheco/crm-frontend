import React from 'react';
import { Mail, Phone, Building2, UserCheck, Trash2, Edit2 } from 'lucide-react';
import { ContactoCrm } from '../../data/crmOportunidadesData';
import { cn } from '@/lib/utils';

interface CrmContactosTableProps {
  contactos: ContactoCrm[];
  onEditarContacto: (contacto: ContactoCrm) => void;
  onEliminarContacto: (id: string, nombre: string) => void;
}

export function CrmContactosTable({
  contactos,
  onEditarContacto,
  onEliminarContacto,
}: CrmContactosTableProps) {
  if (contactos.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-sm">
        No se han registrado contactos comerciales en el directorio.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-muted/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Nombre & Cargo</th>
              <th className="px-4 py-3">Empresa</th>
              <th className="px-4 py-3">Contacto</th>
              <th className="px-4 py-3">Rol de Decisión</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {contactos.map((c) => (
              <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                {/* Nombre & Cargo */}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {c.esTomadorDecision && (
                      <span
                        title="Tomador de Decisión Clave"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      >
                        <UserCheck className="h-3 w-3" />
                      </span>
                    )}
                    <div>
                      <p className="font-semibold text-foreground">{c.nombre}</p>
                      <p className="text-[11px] text-muted-foreground">{c.cargo || 'Cargo no especificado'}</p>
                    </div>
                  </div>
                </td>

                {/* Empresa */}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span>{c.empresa}</span>
                  </div>
                </td>

                {/* Contacto */}
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-0.5 text-[11px]">
                    <div className="flex items-center gap-1 text-foreground">
                      <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
                      <span>{c.correo}</span>
                    </div>
                    {c.telefono && (
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Phone className="h-3 w-3 shrink-0" />
                        <span>{c.telefono}</span>
                      </div>
                    )}
                  </div>
                </td>

                {/* Rol de Decisión */}
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                      c.esTomadorDecision
                        ? 'border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
                    )}
                  >
                    {c.rolDecision || 'General'}
                  </span>
                </td>

                {/* Estado */}
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                      c.activo
                        ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-400/40 bg-slate-500/10 text-slate-600 dark:text-slate-400',
                    )}
                  >
                    {c.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </td>

                {/* Acciones */}
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onEditarContacto(c)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                      title="Editar contacto"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEliminarContacto(c.id, c.nombre)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                      title="Eliminar contacto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
