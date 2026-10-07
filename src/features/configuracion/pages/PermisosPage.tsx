import { useMemo, useState } from 'react';
import { CalendarDays, ClipboardList, Clock, Check, X, Loader2, MessageSquareX, ShieldX, type LucideIcon } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Card } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAltoElemento } from '@/hooks/useAltoElemento';
import { useEsEscritorio } from '@/hooks/useEsEscritorio';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { Textarea } from '@/components/ui/textarea';
import { CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { TRAINERS_FORMACION } from '@/features/ia-academy/data/formacionesData';
import { ESTADOS_PERMISO, ESTADO_PERMISO_COLOR, SolicitudPermiso, altoNecesarioTarjeta } from '../data/permisosData';
import { useSolicitudesPermisoConEstado, aprobarSolicitud, rechazarSolicitud } from '../data/permisosStore';
import { EsqueletoTarjetas } from '@/components/shared/esqueleto/Esqueletos';

/** 3 × 3: la cuadrícula llena la ventana (ver `needsFixedHeight` en MainLayout) y cada tarjeta se adapta al alto que le toca. */
const PAGE_SIZE = 9;

/** Resumen compacto de la barra: una sola franja de 40 px (como el botón «Filtros») con el total y cada estado, separados por líneas finas. */
function ResumenSolicitudes({ items }: { items: { etiqueta: string; valor: number; punto?: string }[] }) {
  return (
    <dl className="grid h-10 shrink-0 auto-cols-fr grid-flow-col divide-x divide-border overflow-hidden rounded-md border border-border bg-card shadow-xs">
      {items.map(({ etiqueta, valor, punto }) => (
        <div key={etiqueta} className="flex min-w-[8.5rem] items-center gap-2 px-3">
          {punto && <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${punto}`} />}
          <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
          <dd className="ml-auto text-sm font-medium tabular-nums text-foreground">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

const MESES_CORTOS: Record<string, number> = {
  ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5,
  jul: 6, ago: 7, sep: 8, oct: 9, nov: 10, dic: 11,
};

// "14 ago 2026" -> timestamp, para poder comparar contra el rango Desde/Hasta.
function parseFechaCorta(fecha: string): number {
  const [dia, mesAbbr, anio] = fecha.split(' ');
  const mes = MESES_CORTOS[(mesAbbr || '').toLowerCase()] ?? 0;
  return new Date(Number(anio), mes, Number(dia)).getTime();
}

/** Dato de la solicitud: ícono, rótulo pequeño y valor. */
function Dato({ icono: Icono, etiqueta, valor }: { icono: LucideIcon; etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icono className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {etiqueta}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-medium text-foreground" title={valor}>{valor}</dd>
    </div>
  );
}

/**
 * Motivo del rechazo: una nota de texto pequeño justo debajo del recuadro gris, alineada con su contenido (mismo px-3). El rótulo
 * va en rosa para ligarlo a la etiqueta «Rechazado» y no confundirlo con el «Motivo» de la solicitud. Si el texto no cabe, se
 * pulsa la nota para leerlo completo en un panel.
 */
function MotivoRechazo({ texto, compacta }: { texto: string; compacta: boolean }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Ver el motivo completo"
          className="w-full shrink-0 cursor-pointer rounded-md px-3 py-0.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className={cn('block text-xs leading-4 text-foreground', compacta ? 'line-clamp-1' : 'line-clamp-2')}>
            <span className="font-medium text-rose-700 dark:text-rose-400">Motivo: </span>
            {texto}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] p-4">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <MessageSquareX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Motivo de rechazo
        </p>
        <p className="mt-1 text-sm text-foreground">{texto}</p>
      </PopoverContent>
    </Popover>
  );
}

function PermisoCard({
  solicitud,
  onAprobar,
  onRechazar,
  procesando,
}: {
  solicitud: SolicitudPermiso;
  onAprobar: (id: string) => void;
  onRechazar: (solicitud: SolicitudPermiso) => void;
  procesando: boolean;
}) {
  // En PC la fila fija el alto de la tarjeta; si es más baja que su contenido completo, se usa la versión compacta. En móvil y
  // tablet la tarjeta crece con su contenido, así que siempre va completa.
  const esEscritorio = useEsEscritorio();
  const [refTarjeta, alto] = useAltoElemento<HTMLDivElement>();
  const compacta = esEscritorio && alto > 0 && alto < altoNecesarioTarjeta(solicitud);

  return (
    <Card
      ref={refTarjeta}
      className={cn(
        'flex h-full min-h-0 flex-col overflow-hidden shadow-xs transition-colors hover:border-primary/30',
        compacta ? 'gap-2 p-3' : 'gap-4 p-4',
      )}
    >
      {/* Quién y cuándo: el trainer que pide el permiso y el estado. */}
      <div className="flex shrink-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-medium leading-snug text-foreground" title={solicitud.trainer}>{solicitud.trainer}</h3>
          {!compacta && <p className="mt-0.5 text-xs text-muted-foreground">Solicitud de permiso</p>}
        </div>
        <EtiquetaEstado estilo={ESTADO_PERMISO_COLOR[solicitud.estado]} className="shrink-0">
          {solicitud.estado}
        </EtiquetaEstado>
      </div>

      {/* Qué pide: fecha, horario y motivo (en una sola fila si la tarjeta es baja). Si fue rechazada, el motivo del rechazo va
          pegado debajo, como nota del mismo bloque. Ocupa el espacio libre y lo reparte por encima y por debajo: así la tarjeta
          llena la fila sin un hueco vacío al final. */}
      <div className={cn('flex min-h-0 flex-1 flex-col justify-center', compacta ? 'gap-1' : 'gap-2')}>
        <dl className={cn('grid gap-x-3 rounded-lg bg-muted/40 px-3', compacta ? 'grid-cols-[auto_auto_minmax(0,1fr)] py-2' : 'grid-cols-2 gap-y-3 py-3')}>
          <Dato icono={CalendarDays} etiqueta="Fecha" valor={solicitud.fecha} />
          <Dato icono={Clock} etiqueta="Horario" valor={`${solicitud.horaInicio} - ${solicitud.horaFin}`} />
          <div className={compacta ? undefined : 'col-span-2'}>
            <Dato icono={ClipboardList} etiqueta="Motivo" valor={solicitud.motivo} />
          </div>
        </dl>

        {solicitud.estado === 'Rechazado' && solicitud.motivoRechazo && <MotivoRechazo texto={solicitud.motivoRechazo} compacta={compacta} />}
      </div>

      {solicitud.estado === 'Pendiente' && (
        <div className={cn('mt-auto grid shrink-0 grid-cols-2 gap-2 border-t border-border', compacta ? 'pt-2' : 'pt-4')}>
          <Button
            type="button"
            variant="outline"
            className={cn('bg-card text-destructive shadow-xs hover:border-destructive/30 hover:bg-destructive/5 hover:text-destructive', compacta && 'h-9')}
            onClick={() => onRechazar(solicitud)}
            disabled={procesando}
          >
            <X className="h-4 w-4" />
            Rechazar
          </Button>
          <Button type="button" className={cn(compacta && 'h-9')} onClick={() => onAprobar(solicitud.id)} disabled={procesando}>
            {procesando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Aprobar
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function PermisosPage() {
  const { datos: solicitudes, cargando: cargandoSolicitudes } = useSolicitudesPermisoConEstado();
  const [trainer, setTrainer] = useState('all');
  const [estado, setEstado] = useState('all');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [page, setPage] = useState(1);
  const [rechazoTarget, setRechazoTarget] = useState<SolicitudPermiso | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState('');
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [rechazando, setRechazando] = useState(false);

  const stats = useMemo(
    () => ({
      total: solicitudes.length,
      pendientes: solicitudes.filter((s) => s.estado === 'Pendiente').length,
      aprobadas: solicitudes.filter((s) => s.estado === 'Aprobado').length,
      rechazadas: solicitudes.filter((s) => s.estado === 'Rechazado').length,
    }),
    [solicitudes],
  );

  const filtered = useMemo(() => {
    const desde = fechaDesde ? new Date(fechaDesde).getTime() : null;
    const hasta = fechaHasta ? new Date(fechaHasta).getTime() : null;
    return solicitudes.filter((s) => {
      const matchTrainer = trainer === 'all' || s.trainer === trainer;
      const matchEstado = estado === 'all' || s.estado === estado;
      const fechaMs = parseFechaCorta(s.fecha);
      const matchDesde = desde === null || fechaMs >= desde;
      const matchHasta = hasta === null || fechaMs <= hasta;
      return matchTrainer && matchEstado && matchDesde && matchHasta;
    });
  }, [solicitudes, trainer, estado, fechaDesde, fechaHasta]);

  const handleLimpiarFiltros = () => {
    setTrainer('all');
    setEstado('all');
    setFechaDesde('');
    setFechaHasta('');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, filtered.length);
  const pageItems = filtered.slice(startIndex, endIndex);


  const handleAprobar = async (id: string) => {
    setProcesandoId(id);
    try {
      await aprobarSolicitud(id);
      toast.success('Solicitud aprobada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo aprobar la solicitud', { description: message });
    } finally {
      setProcesandoId(null);
    }
  };

  const handleCloseRechazoDialog = () => {
    if (rechazando) return;
    setRechazoTarget(null);
    setMotivoRechazo('');
  };

  const handleConfirmRechazo = async () => {
    if (!rechazoTarget || !motivoRechazo.trim()) return;
    setRechazando(true);
    try {
      await rechazarSolicitud(rechazoTarget.id, motivoRechazo.trim());
      toast.success('Solicitud rechazada', { description: `${rechazoTarget.trainer} · ${rechazoTarget.fecha}` });
      handleCloseRechazoDialog();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo rechazar la solicitud', { description: message });
    } finally {
      setRechazando(false);
    }
  };

  return (
    // lg:min-h-[640px]: por debajo de ese alto la página vuelve a desplazarse en vez de aplastar las tarjetas.
    <div className="flex flex-col gap-4 lg:min-h-[640px] lg:flex-1">
      {/* El título "Revisión de permisos" ya no se repite aquí: lo muestra la barra superior (TopNavbar). El botón «Filtros» estándar
          (components/shared/filtros) va a la izquierda y, a la derecha, un resumen compacto con los totales. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FiltrosDesplegable
          activos={(trainer !== 'all' ? 1 : 0) + (estado !== 'all' ? 1 : 0) + (fechaDesde || fechaHasta ? 1 : 0)}
          onLimpiar={handleLimpiarFiltros}
        >
          <CampoFiltro etiqueta="Trainer">
            <SelectorFiltro
              valor={trainer}
              onChange={(v) => { setTrainer(v); setPage(1); }}
              valorTodos="all"
              todos="Todos los trainers"
              etiqueta="Filtrar por trainer"
              opciones={TRAINERS_FORMACION.map((t) => ({ value: t, label: t }))}
              ancho="w-full"
            />
          </CampoFiltro>
          <CampoFiltro etiqueta="Estado">
            <SelectorFiltro
              valor={estado}
              onChange={(v) => { setEstado(v); setPage(1); }}
              valorTodos="all"
              todos="Todos los estados"
              etiqueta="Filtrar por estado"
              opciones={ESTADOS_PERMISO.map((e) => ({ value: e, label: e }))}
              ancho="w-full"
            />
          </CampoFiltro>
          <CampoFiltro etiqueta="Desde">
            <div className="relative">
              <Input
                id="permisos-fecha-desde"
                type="date"
                aria-label="Fecha desde"
                max={fechaHasta || undefined}
                value={fechaDesde}
                onChange={(e) => { setFechaDesde(e.target.value); setPage(1); }}
                className="date-input-icon-right h-10 bg-card pr-9 text-sm"
              />
              <CalendarDays className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </CampoFiltro>
          <CampoFiltro etiqueta="Hasta">
            <div className="relative">
              <Input
                id="permisos-fecha-hasta"
                type="date"
                aria-label="Fecha hasta"
                min={fechaDesde || undefined}
                value={fechaHasta}
                onChange={(e) => { setFechaHasta(e.target.value); setPage(1); }}
                className="date-input-icon-right h-10 bg-card pr-9 text-sm"
              />
              <CalendarDays className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </CampoFiltro>
        </FiltrosDesplegable>

        <ResumenSolicitudes
          items={[
            { etiqueta: 'Pendientes', valor: stats.pendientes, punto: 'bg-amber-500' },
            { etiqueta: 'Aprobadas', valor: stats.aprobadas, punto: 'bg-emerald-500' },
            { etiqueta: 'Rechazadas', valor: stats.rechazadas, punto: 'bg-rose-500' },
          ]}
        />
      </div>

      {cargandoSolicitudes ? (
        <EsqueletoTarjetas cantidad={PAGE_SIZE} />
      ) : pageItems.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-xs">
          No se encontraron solicitudes con estos filtros.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-cols-3 lg:grid-rows-[repeat(3,minmax(0,1fr))]">
          {pageItems.map((s) => (
            <PermisoCard
              key={s.id}
              solicitud={s}
              onAprobar={handleAprobar}
              onRechazar={setRechazoTarget}
              procesando={procesandoId === s.id}
            />
          ))}
        </div>
      )}

      <PaginationBar
        page={currentPage}
        totalPages={totalPages}
        totalItems={filtered.length}
        startIndex={startIndex}
        endIndex={endIndex}
        onPageChange={setPage}
        itemLabel="solicitudes"
        className="rounded-lg border border-border shadow-xs"
      />

      <Dialog open={!!rechazoTarget} onOpenChange={(open) => !open && !rechazando && handleCloseRechazoDialog()}>
        <DialogContent ocultarCierre className="min-w-0 gap-5 p-6 sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-destructive/20 bg-destructive/5 text-destructive">
                <ShieldX className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-lg font-semibold">Rechazar solicitud</DialogTitle>
                <DialogDescription className="truncate text-sm">
                  {rechazoTarget && `${rechazoTarget.trainer} · ${rechazoTarget.fecha}`}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <CampoFiltro etiqueta="Motivo de rechazo">
            <Textarea
              id="motivo-rechazo"
              aria-label="Motivo de rechazo"
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
              placeholder="Explica brevemente el motivo del rechazo"
              rows={3}
              className="bg-card text-sm"
            />
          </CampoFiltro>
          <DialogFooter className="border-t border-border pt-4">
            <Button variant="outline" className="bg-card shadow-xs" onClick={handleCloseRechazoDialog} disabled={rechazando}>
              Cancelar
            </Button>
            <Button variant="destructive" disabled={!motivoRechazo.trim() || rechazando} onClick={handleConfirmRechazo}>
              {rechazando && <Loader2 className="h-4 w-4 animate-spin" />}
              Rechazar solicitud
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
