import { useMemo, useState } from 'react';
import { CalendarDays, ClipboardList, Clock, UserRound, Check, X, Loader2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { cn } from '@/lib/utils';
import { TRAINERS_FORMACION } from '@/features/ia-academy/data/formacionesData';
import { ESTADOS_PERMISO, ESTADO_PERMISO_COLOR, SolicitudPermiso } from '../data/permisosData';
import { useSolicitudesPermiso, aprobarSolicitud, rechazarSolicitud } from '../data/permisosStore';

const PAGE_SIZE = 6;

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

function StatPill({ label, value, colorClass }: { label: string; value: number; colorClass: string }) {
  return (
    <div className="flex w-24 shrink-0 flex-col items-center justify-center px-2 py-1.5">
      <p className={cn('text-[10px] font-semibold uppercase tracking-wide', colorClass)}>{label}</p>
      <p className={cn('text-lg font-bold leading-tight', colorClass)}>{value}</p>
    </div>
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
  return (
    <Card className="flex flex-col p-4 shadow-xs transition-colors hover:border-primary/30">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
          {solicitud.fecha}
        </div>
        <span
          className={cn(
            'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
            ESTADO_PERMISO_COLOR[solicitud.estado],
          )}
        >
          {solicitud.estado}
        </span>
      </div>

      <div className="mt-2.5 flex flex-col gap-1.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <UserRound className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground">{solicitud.trainer}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground">
            {solicitud.horaInicio} - {solicitud.horaFin}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ClipboardList className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground">{solicitud.motivo}</span>
        </div>
      </div>

      {solicitud.estado === 'Rechazado' && solicitud.motivoRechazo && (
        <div className="mt-2.5 rounded-md bg-muted/50 px-2.5 py-1.5 text-[11px] text-muted-foreground">
          Motivo de rechazo: <span className="text-foreground">{solicitud.motivoRechazo}</span>
        </div>
      )}

      {solicitud.estado === 'Pendiente' && (
        <div className="mt-3 flex items-center gap-2 border-t pt-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1 gap-1.5 border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
            onClick={() => onRechazar(solicitud)}
            disabled={procesando}
          >
            <X className="h-3.5 w-3.5" />
            Rechazar
          </Button>
          <Button
            type="button"
            size="sm"
            className="flex-1 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
            onClick={() => onAprobar(solicitud.id)}
            disabled={procesando}
          >
            {procesando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Aprobar
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function PermisosPage() {
  const solicitudes = useSolicitudesPermiso();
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
    <div className="flex flex-col gap-4">
      {/* El título "Revisión de permisos" ya no se repite aquí: lo muestra la barra superior (TopNavbar). Los filtros
          (trainer, estado y rango de fechas) van en el botón «Filtros» estándar (components/shared/filtros), el mismo del
          resto de apartados, y comparten fila con las estadísticas. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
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
        </div>

        <div className="flex shrink-0 divide-x divide-border overflow-hidden rounded-lg border border-border bg-card shadow-xs">
          <StatPill label="Total" value={stats.total} colorClass="text-foreground" />
          <StatPill label="Pendientes" value={stats.pendientes} colorClass="text-amber-600 dark:text-amber-400" />
          <StatPill label="Aprobadas" value={stats.aprobadas} colorClass="text-emerald-600 dark:text-emerald-400" />
          <StatPill label="Rechazadas" value={stats.rechazadas} colorClass="text-rose-600 dark:text-rose-400" />
        </div>
      </div>

      {pageItems.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-xs">
          No se encontraron solicitudes con estos filtros.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
        <DialogContent className="sm:max-w-[420px] min-w-0">
          <DialogHeader>
            <DialogTitle>Rechazar solicitud</DialogTitle>
            <DialogDescription>
              {rechazoTarget && `${rechazoTarget.trainer} · ${rechazoTarget.fecha}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="motivo-rechazo">Motivo de rechazo</Label>
            <Textarea
              id="motivo-rechazo"
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
              placeholder="Explica brevemente el motivo del rechazo"
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseRechazoDialog} disabled={rechazando}>
              Cancelar
            </Button>
            <Button variant="destructive" disabled={!motivoRechazo.trim() || rechazando} onClick={handleConfirmRechazo}>
              {rechazando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Rechazar solicitud
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
