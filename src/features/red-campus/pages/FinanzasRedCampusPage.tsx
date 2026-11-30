import { useMemo, useState } from 'react';
import { ArrowLeftRight, BadgeCheck, ChevronRight, HandCoins, Pencil, Plus, Trash2, Undo2, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EmptyState } from '@/components/shared/EmptyState';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { toast } from '@/lib/toast';
import { cn, formatCurrency } from '@/lib/utils';
import { MotivoDialog } from '../components/MotivoDialog';
import { BarraAvance } from '../components/comunes/BarraAvance';
import { MenuAcciones, type AccionMenu } from '../components/comunes/MenuAcciones';
import { RedCampusPagina } from '../components/comunes/RedCampusPagina';
import { MovimientosDialog } from '../components/MovimientosDialog';
import { PresupuestoDialog } from '../components/PresupuestoDialog';
import { ESTILO_VALIDACION_PRESUPUESTO } from '../data/estilosRedCampus';
import { cambiarValidacionPresupuesto, eliminarPresupuesto } from '../data/finanzasStore';
import type { FinancieroProyectoRedCampus, ProyectoRedCampus } from '../data/redCampusData';
import { useFinancieros, useMovimientos, useProyectos } from '../hooks/useDatosRedCampus';
import { textoSoloLecturaRedCampus, usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { faltantePorFinanciar, resumenFinanciero } from '../reglas/finanzas';

type FiltroValidacion = 'todos' | 'sin' | 'En elaboración' | 'Validado';

export default function FinanzasRedCampusPage() {
  const permisos = usePermisosRedCampus();
  const { datos: proyectos, cargando: cargandoProyectos } = useProyectos();
  const { datos: financieros, cargando: cargandoFinancieros } = useFinancieros();
  const { datos: movimientos } = useMovimientos();

  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<FiltroValidacion>('todos');
  const [presupuestoDe, setPresupuestoDe] = useState<ProyectoRedCampus | null>(null);
  const [movimientosDe, setMovimientosDe] = useState<ProyectoRedCampus | null>(null);
  const [validacion, setValidacion] = useState<FinancieroProyectoRedCampus | null>(null);
  const [aEliminar, setAEliminar] = useState<FinancieroProyectoRedCampus | null>(null);

  const financieroDe = useMemo(() => new Map(financieros.map((f) => [f.proyectoId, f])), [financieros]);
  const resumenes = useMemo(() => {
    const mapa = new Map<string, ReturnType<typeof resumenFinanciero>>();
    for (const p of proyectos) {
      mapa.set(p.id, resumenFinanciero(financieroDe.get(p.id)?.presupuestoTotal ?? 0, movimientos.filter((m) => m.proyectoId === p.id)));
    }
    return mapa;
  }, [proyectos, financieroDe, movimientos]);

  const totales = useMemo(() => {
    const presupuesto = financieros.reduce((suma, f) => suma + f.presupuestoTotal, 0);
    const ejecutado = [...resumenes.values()].reduce((suma, r) => suma + r.ejecutado, 0);
    const recibido = [...resumenes.values()].reduce((suma, r) => suma + r.recibido, 0);
    return { presupuesto, ejecutado, recibido };
  }, [financieros, resumenes]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return proyectos.filter((p) => {
      const f = financieroDe.get(p.id);
      if (filtro === 'sin' ? !!f : filtro !== 'todos' && f?.estadoValidacion !== filtro) return false;
      return !q || p.nombre.toLowerCase().includes(q) || p.aliadoNombre.toLowerCase().includes(q);
    });
  }, [proyectos, financieroDe, busqueda, filtro]);

  const puedeEscribir = permisos.escribe.financiero;
  const cargando = cargandoProyectos || cargandoFinancieros;

  const contenido = !permisos.lee.financiero ? (
    <EmptyState icon={<Wallet />} title="Sin acceso a lo financiero" description="Los presupuestos y los movimientos los ven el Líder y Dirección Financiera. Pide la función al líder del área." />
  ) : filtrados.length === 0 ? (
    <EmptyState icon={<Wallet />} title="No hay proyectos" description={proyectos.length === 0 ? 'Aún no hay proyectos ni convenios registrados.' : 'Ninguno coincide con los filtros.'} />
  ) : (
    <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {filtrados.map((p) => {
        const f = financieroDe.get(p.id);
        const r = resumenes.get(p.id);
        const faltante = f ? faltantePorFinanciar(f) : 0;
        const acciones: AccionMenu[] = [];
        if (puedeEscribir && f) {
          acciones.push({ id: 'editar', etiqueta: `Editar el presupuesto de ${p.nombre}`, icon: Pencil, onSelect: () => setPresupuestoDe(p) });
          acciones.push({
            id: 'validar', etiqueta: `${f.estadoValidacion === 'Validado' ? 'Devolver a elaboración' : 'Validar'} el presupuesto de ${p.nombre}`,
            icon: f.estadoValidacion === 'Validado' ? Undo2 : BadgeCheck, onSelect: () => setValidacion(f),
          });
          acciones.push({ id: 'eliminar', etiqueta: `Eliminar el presupuesto de ${p.nombre}`, icon: Trash2, destructiva: true, onSelect: () => setAEliminar(f) });
        }
        return (
          <li key={p.id} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold text-foreground" title={p.nombre}>{p.nombre}</h3>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">{p.aliadoNombre}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <EtiquetaEstado estilo={ESTILO_VALIDACION_PRESUPUESTO[f?.estadoValidacion ?? 'Sin presupuesto']}>{f?.estadoValidacion ?? 'Sin presupuesto'}</EtiquetaEstado>
                <MenuAcciones etiqueta={`Más acciones de ${p.nombre}`} acciones={acciones} className="-mr-2" />
              </div>
            </div>

            {f && r ? (
              <>
                <div className="flex items-center gap-3">
                  <BarraAvance
                    className="flex-1" valor={r.porcentajeEjecutado ?? 0} etiqueta={`Ejecutado ${r.porcentajeEjecutado ?? 0} %`} tono={r.sobreejecutado ? 'alerta' : 'normal'}
                  />
                  <span className={cn('w-14 whitespace-nowrap text-right text-lg font-semibold tabular-nums leading-none', r.sobreejecutado ? 'text-destructive' : 'text-foreground')}>{r.porcentajeEjecutado ?? 0} %</span>
                </div>
                <dl className={cn('grid gap-x-4 gap-y-3', faltante !== 0 ? 'grid-cols-2' : 'grid-cols-3')}>
                  <Cifra etiqueta="Presupuesto">{formatCurrency(f.presupuestoTotal)}</Cifra>
                  <Cifra etiqueta="Ejecutado">{formatCurrency(r.ejecutado)}</Cifra>
                  <Cifra etiqueta="Saldo" alerta={r.sobreejecutado}>{formatCurrency(r.saldo)}</Cifra>
                  {faltante !== 0 && <Cifra etiqueta={faltante > 0 ? 'Por financiar' : 'Aportes de más'} alerta={faltante < 0}>{formatCurrency(Math.abs(faltante))}</Cifra>}
                </dl>
              </>
            ) : (
              puedeEscribir && (
                <Button type="button" variant="outline" className="w-fit gap-1.5" aria-label={`Registrar el presupuesto de ${p.nombre}`} onClick={() => setPresupuestoDe(p)}>
                  <Plus className="h-4 w-4" aria-hidden="true" /> Registrar presupuesto
                </Button>
              )
            )}

            <button
              type="button"
              onClick={() => setMovimientosDe(p)}
              aria-label={`Movimientos de ${p.nombre}`}
              className="-mx-2 -mb-2 mt-auto flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2"><ArrowLeftRight className="h-4 w-4" aria-hidden="true" />Movimientos</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <RedCampusPagina
      cargando={cargando}
      resumen={permisos.lee.financiero && (
        <KpiGrid>
          <KpiCard
            icon={Wallet} label="Presupuesto total" value={totales.presupuesto} formato={formatCurrency} indice={0}
            contexto={`${financieros.length} de ${proyectos.length} ${proyectos.length === 1 ? 'proyecto con presupuesto' : 'proyectos con presupuesto'}`}
          />
          <KpiCard
            icon={ArrowLeftRight} label="Ejecutado" value={totales.ejecutado} formato={formatCurrency} indice={1}
            progreso={totales.presupuesto > 0 ? { porcentaje: (totales.ejecutado / totales.presupuesto) * 100, etiqueta: `${Math.round((totales.ejecutado / totales.presupuesto) * 100)} %` } : undefined}
          />
          <KpiCard
            icon={HandCoins} label="Aportes recibidos" value={totales.recibido} formato={formatCurrency} indice={2}
            progreso={totales.presupuesto > 0 ? { porcentaje: (totales.recibido / totales.presupuesto) * 100, etiqueta: `${Math.round((totales.recibido / totales.presupuesto) * 100)} %` } : undefined}
          />
        </KpiGrid>
      )}
      filtros={(
        <FiltrosDesplegable activos={(busqueda.trim() ? 1 : 0) + (filtro !== 'todos' ? 1 : 0)} onLimpiar={() => { setBusqueda(''); setFiltro('todos'); }}>
          <CampoFiltro etiqueta="Buscar">
            <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Proyecto o aliado…" ancho="completo" />
          </CampoFiltro>
          <CampoFiltro etiqueta="Presupuesto">
            <SelectorFiltro
              valor={filtro} onChange={(v) => setFiltro(v as FiltroValidacion)} valorTodos="todos" todos="Todos" etiqueta="Filtrar por presupuesto" ancho="w-full"
              opciones={[{ value: 'sin', label: 'Sin presupuesto' }, { value: 'En elaboración', label: 'En elaboración' }, { value: 'Validado', label: 'Validado' }]}
            />
          </CampoFiltro>
        </FiltrosDesplegable>
      )}
      aviso={!puedeEscribir && permisos.lee.financiero && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">{textoSoloLecturaRedCampus('el presupuesto ni los movimientos', permisos.funcion)} Los registra Dirección Financiera.</p>
      )}
      extras={(
        <>
      {presupuestoDe && <PresupuestoDialog open onOpenChange={(abierto) => { if (!abierto) setPresupuestoDe(null); }} proyecto={presupuestoDe} financiero={financieroDe.get(presupuestoDe.id) ?? null} />}
      <MovimientosDialog open={!!movimientosDe} onOpenChange={(abierto) => { if (!abierto) setMovimientosDe(null); }} proyecto={movimientosDe} financiero={movimientosDe ? financieroDe.get(movimientosDe.id) ?? null : null} />

      <MotivoDialog
        open={!!validacion}
        onOpenChange={(abierto) => { if (!abierto) setValidacion(null); }}
        titulo={validacion?.estadoValidacion === 'Validado' ? 'Devolver el presupuesto a elaboración' : 'Validar el presupuesto'}
        descripcion={validacion ? `${validacion.proyectoNombre}. ${validacion.estadoValidacion === 'Validado' ? 'Podrá corregirse sin dejar motivo por cada cifra hasta que se valide de nuevo.' : 'Una vez validado, cambiar una cifra exigirá un motivo.'}` : undefined}
        textoConfirmar={validacion?.estadoValidacion === 'Validado' ? 'Devolver a elaboración' : 'Validar presupuesto'}
        etiquetaMotivo={validacion?.estadoValidacion === 'Validado' ? 'Por qué se devuelve' : 'Qué se verificó'}
        onConfirmar={async (motivo) => {
          if (!validacion) return;
          const nuevo = validacion.estadoValidacion === 'Validado' ? 'En elaboración' : 'Validado';
          await cambiarValidacionPresupuesto(validacion, nuevo, permisos.email, motivo);
          toast.success(nuevo === 'Validado' ? 'Presupuesto validado' : 'Presupuesto devuelto a elaboración');
        }}
      />
      <MotivoDialog
        open={!!aEliminar}
        onOpenChange={(abierto) => { if (!abierto) setAEliminar(null); }}
        titulo="Eliminar el presupuesto"
        descripcion={aEliminar ? `${aEliminar.proyectoNombre}. Solo se puede si ya no tiene movimientos.` : undefined}
        textoConfirmar="Eliminar presupuesto"
        onConfirmar={async (motivo) => {
          if (!aEliminar) return;
          await eliminarPresupuesto(aEliminar, motivo, permisos.email);
          toast.success('Presupuesto eliminado');
        }}
      />
        </>
      )}
    >
      {contenido}
    </RedCampusPagina>
  );
}

function Cifra({ etiqueta, alerta = false, children }: { etiqueta: string; alerta?: boolean; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className={cn('mt-0.5 truncate text-sm font-medium tabular-nums', alerta ? 'text-destructive' : 'text-foreground')}>{children}</dd>
    </div>
  );
}
