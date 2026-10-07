import { useState, type KeyboardEvent } from 'react';
import { Check, ChevronRight, Plus, Send, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { ETAPAS_OPORTUNIDAD_TECH_LEAP, type OportunidadTechLeap } from '../../data/oportunidadesData';
import { ESTADO_VACANTE_STYLES, type Vacante } from '../../data/vacantesData';
import { ESTADO_VINCULACION_STYLES, type Vinculacion } from '../../data/vinculacionesData';

/** Pestañas del detalle de una oportunidad que son listas simples: Checklist, Bitácora, Vacantes y Vinculaciones. */

export function ChecklistOportunidad({ oportunidad, onAlternar }: { oportunidad: OportunidadTechLeap; onAlternar: (itemId: string) => void }) {
  const total = oportunidad.checklist?.length || 0;
  const completados = oportunidad.checklist?.filter((c) => c.completada).length || 0;
  const porcentaje = total > 0 ? Math.round((completados / total) * 100) : 0;
  // Agrupado por etapa, en el orden del pipeline.
  const grupos = ETAPAS_OPORTUNIDAD_TECH_LEAP
    .map((et) => ({ etapa: et, items: (oportunidad.checklist ?? []).filter((c) => c.etapa === et) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{completados}</span> de {total} tareas completadas
          </p>
          <span className="text-sm font-semibold tabular-nums text-primary">{porcentaje}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${porcentaje}%` }} />
        </div>
      </div>
      {grupos.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Esta oportunidad no tiene tareas de checklist.</p>
      ) : (
        grupos.map((grupo) => {
          const hechas = grupo.items.filter((i) => i.completada).length;
          const esActual = grupo.etapa === oportunidad.etapa;
          return (
            <section key={grupo.etapa} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  {grupo.etapa}
                  {esActual && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">Etapa actual</span>}
                </p>
                <span className="text-xs tabular-nums text-muted-foreground">{hechas}/{grupo.items.length}</span>
              </div>
              <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border">
                {grupo.items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onAlternar(item.id)}
                      aria-pressed={item.completada}
                      className={cn(
                        'flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                        item.completada ? 'bg-muted/20' : 'hover:bg-muted/30',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors duration-200',
                          item.completada ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card',
                        )}
                      >
                        {item.completada && <Check className="h-3.5 w-3.5 animate-in zoom-in-50 duration-150" strokeWidth={3} />}
                      </span>
                      <span className={cn('min-w-0 flex-1 truncate transition-colors', item.completada ? 'text-muted-foreground line-through' : 'font-medium text-foreground')}>
                        {item.tarea}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

export function BitacoraOportunidad({
  oportunidad, nombreUsuario, onAgregar,
}: {
  oportunidad: OportunidadTechLeap;
  nombreUsuario: (correo: string) => string;
  /** Devuelve una promesa que se resuelve cuando la nota quedó guardada (para limpiar el campo). */
  onAgregar: (nota: string) => Promise<boolean>;
}) {
  const [nuevaNota, setNuevaNota] = useState('');
  const enviar = async () => {
    if (!nuevaNota.trim()) return;
    if (await onAgregar(nuevaNota.trim())) setNuevaNota('');
  };
  // div, no <form>: el detalle ya vive dentro del <form> de FormularioDialogo (un <form> anidado es HTML inválido).
  const alTeclear = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    void enviar();
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2">
        <Input
          value={nuevaNota}
          onChange={(e) => setNuevaNota(e.target.value)}
          onKeyDown={alTeclear}
          placeholder="Registrar llamada, acuerdo o avance…"
          maxLength={TEXT_LIMITS.comentarioCorto}
          aria-label="Nueva nota de bitácora"
          className={cn(CONTROL, 'flex-1')}
        />
        <Button type="button" onClick={() => void enviar()} disabled={!nuevaNota.trim()} className="h-10 gap-2"><Send className="h-4 w-4" />Registrar</Button>
      </div>
      {(!oportunidad.bitacora || oportunidad.bitacora.length === 0) ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No hay notas en la bitácora aún.</p>
      ) : (
        <ol className="relative ml-3 border-l border-border">
          {[...oportunidad.bitacora]
            .sort((x, y) => new Date(y.fecha).getTime() - new Date(x.fecha).getTime())
            .map((nota, indice) => (
              <li key={nota.id} className="relative pb-4 pl-6 last:pb-0 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards" style={{ animationDelay: `${Math.min(indice, 8) * 30}ms` }}>
                <span className="absolute left-[-5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="text-sm font-medium text-foreground">{nombreUsuario(nota.usuario)}</span>
                  <time className="text-xs tabular-nums text-muted-foreground" dateTime={nota.fecha}>
                    {new Date(nota.fecha).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </time>
                </div>
                <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">{nota.comentario}</p>
              </li>
            ))}
        </ol>
      )}
    </div>
  );
}

export function VacantesOportunidad({ vacantes, onCrear, onEditar }: { vacantes: Vacante[]; onCrear: () => void; onEditar: (v: Vacante) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Requerimientos puntuales derivados de esta oportunidad.</p>
        <Button type="button" className="h-9 gap-1.5" onClick={onCrear}>
          <Plus className="h-4 w-4" />
          Nueva vacante
        </Button>
      </div>
      {vacantes.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Todavía no se ha registrado ninguna vacante para esta oportunidad.</p>
      ) : (
        <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border">
          {vacantes.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => onEditar(v)}
                className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{v.titulo}</p>
                  <p className="text-xs text-muted-foreground">{v.cantidadVacantes} {v.cantidadVacantes === 1 ? 'vacante' : 'vacantes'} · {v.modalidadTrabajo}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold', ESTADO_VACANTE_STYLES[v.estado].badge)}>{v.estado}</span>
                  <ChevronRight className="h-4 w-4 text-transparent transition-colors group-hover:text-muted-foreground" aria-hidden="true" />
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function VinculacionesOportunidad({ vinculaciones }: { vinculaciones: Vinculacion[] }) {
  return (
    <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border">
      {vinculaciones.map((v) => (
        <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{v.candidatoNombre}</p>
              <p className="truncate text-xs text-muted-foreground">{v.vacanteTitulo}</p>
            </div>
          </div>
          <span className={cn('inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-semibold', ESTADO_VINCULACION_STYLES[v.estado].badge)}>{v.estado}</span>
        </li>
      ))}
    </ul>
  );
}
