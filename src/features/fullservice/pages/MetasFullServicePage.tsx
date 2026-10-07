import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { CalendarCheck, Check, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Receipt, Trash2, Wallet, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { toast } from '@/lib/toast';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { EsqueletoKpis, EsqueletoLista } from '@/components/shared/esqueleto/Esqueletos';
import { fmtCOP, fmtPct, pct } from '@/components/shared/metricas/formatos';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { cn, formatCurrency } from '@/lib/utils';
import {
  NOMBRES_MES, TIPOS_META, aniosDisponibles, resumirMetasAnio, totalAnio,
  type CeldaMeta, type TipoMeta, type TotalMetaAnio,
} from '../data/metasFullServiceData';

interface CeldaEnEdicion {
  mes: number;
  tipo: TipoMeta;
}

interface MetaPorEliminar {
  id: string;
  etiqueta: string;
}

/** Props del KPI anual: barra de cumplimiento sobre los meses que tienen meta. */
function kpiAnual(total: TotalMetaAnio, etiquetaTipo: string) {
  return total.meta > 0
    ? {
        progreso: {
          porcentaje: Math.min(pct(total.realConMeta, total.meta), 100),
          etiqueta: `${fmtPct(pct(total.realConMeta, total.meta))} de ${fmtCOP(total.meta)} en metas`,
        },
      }
    : { contexto: `Sin metas de ${etiquetaTipo.toLowerCase()} este año` };
}

/**
 * Metas de FullService: el año completo en una sola vista — por mes, la meta de facturación y la
 * de recaudo junto a lo real y su avance. Cada meta se define, cambia o quita en su propia celda
 * (Enter guarda, Esc cancela), sin formularios aparte. El mes en curso se destaca y los meses
 * futuros no muestran avance.
 */
export default function MetasFullServicePage() {
  const { metas, facturas, recaudos, addMeta, updateMeta, deleteMeta, estaCargada } = useData();
  const cargando = !estaCargada('metas') || !estaCargada('facturas') || !estaCargada('recaudos');
  const { canModify } = useAuth();

  const hoy = new Date();
  const anioActual = hoy.getFullYear();
  const [anio, setAnio] = useState(anioActual);
  // Dirección del último cambio de año, para que la tabla entre deslizándose desde ese lado.
  const direccion = useRef<'izq' | 'der'>('der');

  const [editando, setEditando] = useState<CeldaEnEdicion | null>(null);
  const [valorEditado, setValorEditado] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [porEliminar, setPorEliminar] = useState<MetaPorEliminar | null>(null);

  const anios = useMemo(() => aniosDisponibles(metas, anioActual), [metas, anioActual]);
  const filas = useMemo(() => resumirMetasAnio({ metas, facturas, recaudos, anio }), [metas, facturas, recaudos, anio]);
  const totalFacturacion = totalAnio(filas, 'facturacion');
  const totalRecaudo = totalAnio(filas, 'recaudo');
  const mesesConMeta = filas.filter((f) => f.celdas.facturacion.meta || f.celdas.recaudo.meta).length;
  const mesesSinMeta = filas.filter((f) => !f.celdas.facturacion.meta && !f.celdas.recaudo.meta).map((f) => NOMBRES_MES[f.mes].slice(0, 3).toLowerCase());

  const cambiarAnio = (nuevo: number) => {
    if (!anios.includes(nuevo)) return;
    direccion.current = nuevo > anio ? 'der' : 'izq';
    setEditando(null);
    setAnio(nuevo);
  };

  const esFuturo = (mes: number) => anio > anioActual || (anio === anioActual && mes > hoy.getMonth());
  const esMesActual = (mes: number) => anio === anioActual && mes === hoy.getMonth();
  const etiquetaMeta = (mes: number, tipo: TipoMeta) =>
    `${TIPOS_META.find((t) => t.tipo === tipo)?.etiqueta} de ${NOMBRES_MES[mes].toLowerCase()} ${anio}`;

  const abrirEdicion = (mes: number, tipo: TipoMeta, celda: CeldaMeta) => {
    setEditando({ mes, tipo });
    setValorEditado(celda.meta?.valor ?? 0);
  };

  const guardar = async (celda: CeldaMeta) => {
    if (!editando || guardando) return;
    const { mes, tipo } = editando;
    // Guardar en cero una meta existente equivale a quitarla: se confirma primero.
    if (valorEditado <= 0) {
      if (celda.meta) setPorEliminar({ id: celda.meta.id, etiqueta: etiquetaMeta(mes, tipo) });
      setEditando(null);
      return;
    }
    if (celda.meta?.valor === valorEditado) {
      setEditando(null);
      return;
    }
    setGuardando(true);
    try {
      if (celda.meta) await updateMeta(celda.meta.id, { valor: valorEditado });
      else await addMeta({ mes: String(mes), anio: String(anio), tipo, valor: valorEditado });
      setEditando(null);
    } catch (error) {
      console.error('Error guardando meta:', error);
      toast.error('Error', { description: 'No se pudo guardar la meta.' });
    } finally {
      setGuardando(false);
    }
  };

  const confirmarEliminar = async () => {
    if (!porEliminar) return;
    try {
      await deleteMeta(porEliminar.id);
    } catch (error) {
      console.error('Error eliminando meta:', error);
      toast.error('Error', { description: 'No se pudo quitar la meta.' });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {cargando ? (
        <EsqueletoKpis cantidad={3} />
      ) : (
        <KpiGrid>
          <KpiCard indice={0} icon={Receipt} label={`Facturado en ${anio}`} value={totalFacturacion.real} formato={fmtCOP} {...kpiAnual(totalFacturacion, 'Facturación')} />
          <KpiCard indice={1} icon={Wallet} label={`Recaudado en ${anio}`} value={totalRecaudo.real} formato={fmtCOP} {...kpiAnual(totalRecaudo, 'Recaudo')} />
          <KpiCard
            indice={2}
            icon={CalendarCheck}
            label="Meses con meta"
            value={`${mesesConMeta} de 12`}
            progreso={{ porcentaje: pct(mesesConMeta, 12), etiqueta: mesesSinMeta.length === 0 ? 'Todo el año definido' : `Sin meta: ${mesesSinMeta.join(', ')}` }}
          />
        </KpiGrid>
      )}

      {/* Año: flechas + selector de chips. */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex h-10 items-center rounded-lg border border-border bg-card p-1">
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => cambiarAnio(anio - 1)} disabled={!anios.includes(anio - 1)} aria-label="Año anterior">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span key={anio} className="w-14 text-center text-sm font-semibold tabular-nums text-foreground animate-in fade-in-0 zoom-in-95 duration-200" aria-live="polite">
            {anio}
          </span>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => cambiarAnio(anio + 1)} disabled={!anios.includes(anio + 1)} aria-label="Año siguiente">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        {anio !== anioActual && (
          <Button type="button" variant="outline" className="h-10 bg-card animate-in fade-in-0 slide-in-from-left-1 duration-200" onClick={() => cambiarAnio(anioActual)}>
            Volver a {anioActual}
          </Button>
        )}
        {canModify && (
          <p className="ml-auto hidden text-xs text-muted-foreground md:block">Haz clic en una meta para definirla o cambiarla · Enter guarda · Esc cancela</p>
        )}
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-xs" aria-label={`Metas de ${anio}`}>
        {/* Encabezado (solo escritorio): cada tipo agrupa Meta · Real · Avance. */}
        <div className="hidden border-b border-border bg-muted/30 px-4 py-2.5 text-xs font-medium text-muted-foreground md:grid md:grid-cols-[8.5rem_1fr_1fr] md:gap-6">
          <span>Mes</span>
          {TIPOS_META.map((t) => (
            <span key={t.tipo} className="grid grid-cols-[minmax(0,1fr)_6.5rem_minmax(0,1.2fr)] gap-3">
              <span>Meta de {t.etiqueta.toLowerCase()}</span>
              <span className="text-right">{t.real}</span>
              <span>Avance</span>
            </span>
          ))}
        </div>

        {cargando ? (
          <EsqueletoLista filas={12} />
        ) : (
          <ul
            key={anio}
            className={cn(
              'divide-y divide-border/70 animate-in fade-in-0 duration-300 motion-reduce:animate-none',
              direccion.current === 'der' ? 'slide-in-from-right-2' : 'slide-in-from-left-2',
            )}
          >
            {filas.map((fila, indice) => {
              const actual = esMesActual(fila.mes);
              return (
                <li
                  key={fila.mes}
                  className={cn(
                    'relative grid grid-cols-1 gap-3 px-4 py-3 transition-colors animate-in fade-in-0 fill-mode-backwards motion-reduce:animate-none md:grid-cols-[8.5rem_1fr_1fr] md:items-center md:gap-6',
                    actual ? 'bg-primary/4' : 'hover:bg-muted/30',
                  )}
                  style={{ animationDelay: `${indice * 20}ms`, animationDuration: '300ms' }}
                >
                  {actual && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-primary" />}
                  <div className="flex items-center gap-2">
                    <span className={cn('text-sm', actual ? 'font-semibold text-foreground' : 'font-medium text-foreground')}>{NOMBRES_MES[fila.mes]}</span>
                    {actual && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">Actual</span>}
                  </div>

                  {TIPOS_META.map((t) => {
                    const celda = fila.celdas[t.tipo];
                    const enEdicion = editando?.mes === fila.mes && editando.tipo === t.tipo;
                    return (
                      <div key={t.tipo} className="grid grid-cols-[minmax(0,1fr)_6.5rem_minmax(0,1.2fr)] items-center gap-3">
                        <span className="col-span-3 -mb-1 text-[11px] font-medium text-muted-foreground md:hidden">{t.etiqueta}</span>
                        {enEdicion ? (
                          <EditorMeta
                            valor={valorEditado}
                            onChange={setValorEditado}
                            onGuardar={() => guardar(celda)}
                            onCancelar={() => setEditando(null)}
                            guardando={guardando}
                            etiqueta={etiquetaMeta(fila.mes, t.tipo)}
                          />
                        ) : (
                          <CeldaMetaValor
                            celda={celda}
                            soloLectura={!canModify}
                            onEditar={() => abrirEdicion(fila.mes, t.tipo, celda)}
                            onQuitar={() => celda.meta && setPorEliminar({ id: celda.meta.id, etiqueta: etiquetaMeta(fila.mes, t.tipo) })}
                            etiqueta={etiquetaMeta(fila.mes, t.tipo)}
                          />
                        )}
                        <span
                          className={cn('text-right text-sm tabular-nums', celda.real > 0 ? 'text-foreground' : 'text-muted-foreground/60')}
                          title={formatCurrency(celda.real)}
                        >
                          {celda.real > 0 ? fmtCOP(celda.real) : '—'}
                        </span>
                        <Avance celda={celda} futuro={esFuturo(fila.mes)} />
                      </div>
                    );
                  })}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={!!porEliminar}
        onOpenChange={(open) => { if (!open) setPorEliminar(null); }}
        title="Quitar meta"
        description={porEliminar ? `¿Quitar la meta de ${porEliminar.etiqueta}? El mes quedará sin meta en el Dashboard y en Métricas.` : ''}
        confirmLabel="Quitar meta"
        onConfirm={confirmarEliminar}
      />
    </div>
  );
}

function CeldaMetaValor({
  celda, soloLectura, onEditar, onQuitar, etiqueta,
}: {
  celda: CeldaMeta;
  soloLectura: boolean;
  onEditar: () => void;
  onQuitar: () => void;
  etiqueta: string;
}) {
  if (!celda.meta) {
    return soloLectura ? (
      <span className="text-sm text-muted-foreground/60">Sin meta</span>
    ) : (
      <button
        type="button"
        onClick={onEditar}
        aria-label={`Definir meta de ${etiqueta}`}
        className="flex h-9 w-fit items-center gap-1.5 rounded-md border border-dashed border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        Definir
      </button>
    );
  }
  if (soloLectura) {
    return <span className="text-sm font-medium tabular-nums text-foreground" title={formatCurrency(celda.meta.valor)}>{fmtCOP(celda.meta.valor)}</span>;
  }
  return (
    <div className="group/meta flex min-w-0 items-center gap-0.5">
      <button
        type="button"
        onClick={onEditar}
        title={`${formatCurrency(celda.meta.valor)} · clic para cambiar`}
        aria-label={`Cambiar meta de ${etiqueta}: ${formatCurrency(celda.meta.valor)}`}
        className="flex h-9 min-w-0 items-center gap-1.5 rounded-md px-2 -mx-2 text-sm font-medium tabular-nums text-foreground transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="truncate">{fmtCOP(celda.meta.valor)}</span>
        <Pencil className="h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/meta:opacity-100" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onQuitar}
        aria-label={`Quitar meta de ${etiqueta}`}
        title="Quitar meta"
        className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-all hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring group-hover/meta:opacity-100"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function EditorMeta({
  valor, onChange, onGuardar, onCancelar, guardando, etiqueta,
}: {
  valor: number;
  onChange: (v: number) => void;
  onGuardar: () => void;
  onCancelar: () => void;
  guardando: boolean;
  etiqueta: string;
}) {
  const teclas = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onGuardar();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancelar();
    }
  };
  return (
    <div className="flex min-w-0 items-center gap-1 animate-in fade-in-0 zoom-in-95 duration-150">
      <CurrencyInput
        value={valor}
        onChange={onChange}
        onKeyDown={teclas}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        disabled={guardando}
        aria-label={`Meta de ${etiqueta}`}
        className="h-9 min-w-0 bg-card text-sm tabular-nums focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0"
      />
      <Button type="button" size="icon" className="h-9 w-9 shrink-0" onClick={onGuardar} disabled={guardando} aria-label="Guardar meta" title="Guardar (Enter)">
        {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
      </Button>
      <Button type="button" size="icon" variant="ghost" className="h-9 w-9 shrink-0" onClick={onCancelar} disabled={guardando} aria-label="Cancelar" title="Cancelar (Esc)">
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}

/** Avance real/meta: barra fina + porcentaje. Sin meta o en meses futuros, un texto tenue. */
function Avance({ celda, futuro }: { celda: CeldaMeta; futuro: boolean }) {
  if (celda.avance === null) return <span className="text-xs text-muted-foreground/60">{celda.meta ? '—' : 'Sin meta'}</span>;
  if (futuro && celda.real === 0) return <span className="text-xs text-muted-foreground/60">Por venir</span>;
  const cumplida = celda.avance >= 100;
  return (
    <div className="flex items-center gap-2" title={`${celda.avance} % de la meta`}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none', cumplida ? 'bg-primary' : 'bg-primary/45')}
          style={{ width: `${Math.min(celda.avance, 100)}%` }}
        />
      </div>
      <span className={cn('w-10 text-right text-xs tabular-nums', cumplida ? 'font-semibold text-primary' : 'text-muted-foreground')}>{celda.avance}%</span>
    </div>
  );
}
