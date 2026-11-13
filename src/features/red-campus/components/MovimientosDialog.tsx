import { useMemo, useState } from 'react';
import { ArrowLeftRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { toast } from '@/lib/toast';
import { cn, formatCurrency } from '@/lib/utils';
import { ESTILO_TIPO_MOVIMIENTO } from '../data/estilosRedCampus';
import { eliminarMovimiento } from '../data/finanzasStore';
import type { FinancieroProyectoRedCampus, MovimientoFinancieroRedCampus, ProyectoRedCampus } from '../data/redCampusData';
import { useMovimientos } from '../hooks/useDatosRedCampus';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { resumenFinanciero } from '../reglas/finanzas';
import { MotivoDialog } from './MotivoDialog';
import { MovimientoDialog } from './MovimientoDialog';

interface MovimientosDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proyecto: ProyectoRedCampus | null;
  /** El presupuesto del proyecto, si ya tiene: con él se calcula el saldo. */
  financiero?: FinancieroProyectoRedCampus | null;
}

/** Los movimientos de plata de un proyecto (aportes recibidos, inversiones y desembolsos), con lo recibido, lo ejecutado y el saldo. */
export function MovimientosDialog({ open, onOpenChange, proyecto, financiero }: MovimientosDialogProps) {
  const permisos = usePermisosRedCampus();
  const { datos: todos } = useMovimientos();

  const [creando, setCreando] = useState(false);
  const [enEdicion, setEnEdicion] = useState<MovimientoFinancieroRedCampus | null>(null);
  const [aEliminar, setAEliminar] = useState<MovimientoFinancieroRedCampus | null>(null);

  const movimientos = useMemo(() => (proyecto ? todos.filter((m) => m.proyectoId === proyecto.id) : []), [todos, proyecto]);
  const resumen = useMemo(() => resumenFinanciero(financiero?.presupuestoTotal ?? 0, movimientos), [financiero, movimientos]);

  if (!proyecto) return null;
  const puedeEscribir = permisos.escribe.movimientos;

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={ArrowLeftRight}
      titulo="Movimientos"
      descripcion={proyecto.nombre}
      onSubmit={(e) => e.preventDefault()}
      textoEnviar="Cerrar"
      soloCerrar
      accionesEncabezado={puedeEscribir ? (
        <Button type="button" size="sm" className="h-8 gap-1.5" onClick={() => setCreando(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo movimiento
        </Button>
      ) : undefined}
      extra={(
        <>
          <MovimientoDialog open={creando} onOpenChange={setCreando} proyecto={proyecto} />
          <MovimientoDialog open={!!enEdicion} onOpenChange={(abierto) => { if (!abierto) setEnEdicion(null); }} proyecto={proyecto} movimiento={enEdicion} />
          <MotivoDialog
            open={!!aEliminar}
            onOpenChange={(abierto) => { if (!abierto) setAEliminar(null); }}
            titulo="Eliminar el movimiento"
            descripcion={aEliminar ? `${aEliminar.tipo} del ${aEliminar.fecha}: ${aEliminar.concepto}` : undefined}
            textoConfirmar="Eliminar movimiento"
            onConfirmar={async (motivo) => {
              if (!aEliminar) return;
              await eliminarMovimiento(aEliminar, motivo, permisos.email);
              toast.success('Movimiento eliminado');
            }}
          />
        </>
      )}
    >
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          ['Recibido', formatCurrency(resumen.recibido)],
          ['Ejecutado', formatCurrency(resumen.ejecutado)],
          [financiero ? 'Saldo del presupuesto' : 'Sin presupuesto', financiero ? formatCurrency(resumen.saldo) : '—'],
        ].map(([etiqueta, valor]) => (
          <div key={etiqueta} className="rounded-lg border border-border bg-muted/30 px-3 py-2">
            <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
            <dd className={cn('text-sm font-semibold tabular-nums text-foreground', etiqueta === 'Saldo del presupuesto' && resumen.sobreejecutado && 'text-destructive')}>{valor}</dd>
          </div>
        ))}
      </dl>
      {resumen.sobreejecutado && <p className="text-xs font-semibold text-destructive" role="alert">Lo ejecutado supera el presupuesto del proyecto.</p>}

      {movimientos.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">Este proyecto aún no tiene movimientos.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {movimientos.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{m.concepto}</p>
                <p className="text-xs text-muted-foreground">
                  <span className={cn('mr-2 inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold', ESTILO_TIPO_MOVIMIENTO[m.tipo])}>{m.tipo}</span>
                  {m.fecha}
                </p>
              </div>
              <span className="flex items-center gap-2">
                <span className="font-semibold tabular-nums text-foreground">{formatCurrency(m.monto)}</span>
                {puedeEscribir && (
                  <>
                    <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Editar ${m.concepto}`} title="Editar" onClick={() => setEnEdicion(m)}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" aria-label={`Eliminar ${m.concepto}`} title="Eliminar" onClick={() => setAEliminar(m)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </FormularioDialogo>
  );
}
