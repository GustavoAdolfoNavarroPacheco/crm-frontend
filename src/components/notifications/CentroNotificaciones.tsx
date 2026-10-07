import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, ChevronRight, Inbox, ListFilter, Search, Trash2, Undo2, X } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { cn } from '@/lib/utils';
import { formatRelativeDate } from '@/lib/relativeDate';
import { agruparPorDia } from '@/lib/agruparNotificaciones';
import {
  ETIQUETA_CATEGORIA, ICONO_POR_TIPO, categoriaPorTipo, colorPorTipo, rutaDeNotificacion, type CategoriaNotificacion,
} from '@/lib/notificacionEstilos';
import { centroNotificaciones, useCentroNotificaciones } from '@/lib/centroNotificacionesStore';
import { limpiarActividad, toast, useActividadToasts, type NivelToast, type RegistroActividad } from '@/lib/toast';
import { useNotifications } from '@/contexts/NotificationContext';
import { useAuth } from '@/contexts/AuthContext';
import type { Notificacion } from '@/types/notificacion';

type Segmento = 'todas' | 'no_leidas' | 'actividad';
type FiltroCategoria = 'todas' | CategoriaNotificacion;

/** Una notificación creada hace menos de esto se resalta un momento: «esto acaba de llegar». */
const VENTANA_RECIEN_MS = 45_000;

const ETIQUETA_NIVEL: Record<NivelToast, string> = {
  exito: 'Completado',
  error: 'Error',
  advertencia: 'Advertencia',
  info: 'Información',
  cargando: 'En curso',
  notificacion: 'Notificación',
};

/** Tipos urgentes (rojo en colorPorTipo): conservan su color aunque ya se hayan leído. */
const esUrgente = (tipo: Notificacion['tipo']) => colorPorTipo(tipo).includes('red');

const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/**
 * Centro de notificaciones: tarjeta flotante que se desliza desde la derecha, anclada bajo la
 * campana (misma estética de tarjetas blancas del resto de la web). No es modal: la página sigue
 * usable y un clic fuera la cierra. Toda la fila es el enlace «Ver»; las acciones secundarias
 * (marcar leída/no leída) aparecen al pasar el cursor para que la lista respire.
 */
export function CentroNotificaciones() {
  const { abierto, vista, avisos } = useCentroNotificaciones();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { notificaciones, noLeidasCount, marcarLeida, marcarNoLeida, marcarTodasLeidas, deshacerEliminacion } = useNotifications();
  const actividad = useActividadToasts();
  const userEmail = currentUser?.email?.toLowerCase() || '';

  const [soloNoLeidas, setSoloNoLeidas] = useState(false);
  const [categoria, setCategoria] = useState<FiltroCategoria>('todas');
  const [busqueda, setBusqueda] = useState('');
  const cuerpo = useRef<HTMLDivElement>(null);

  const segmento: Segmento = vista === 'actividad' ? 'actividad' : soloNoLeidas ? 'no_leidas' : 'todas';
  const cambiarSegmento = (s: Segmento) => {
    centroNotificaciones.cambiarVista(s === 'actividad' ? 'actividad' : 'notificaciones');
    if (s !== 'actividad') setSoloNoLeidas(s === 'no_leidas');
    cuerpo.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Al abrir siempre se parte de la lista completa desde arriba.
  useEffect(() => {
    if (!abierto) return;
    setSoloNoLeidas(false);
    setCategoria('todas');
    setBusqueda('');
    cuerpo.current?.scrollTo({ top: 0 });
  }, [abierto]);

  const esLeida = (n: Notificacion) => n.leidoPor.includes(userEmail);

  const categoriasPresentes = useMemo(() => {
    const cuenta = new Map<CategoriaNotificacion, number>();
    notificaciones.forEach((n) => {
      const c = categoriaPorTipo(n.tipo);
      cuenta.set(c, (cuenta.get(c) ?? 0) + 1);
    });
    return Array.from(cuenta, ([clave, total]) => ({ clave, total }));
  }, [notificaciones]);

  const filtradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return notificaciones.filter((n) => {
      if (soloNoLeidas && n.leidoPor.includes(userEmail)) return false;
      if (categoria !== 'todas' && categoriaPorTipo(n.tipo) !== categoria) return false;
      return !texto || n.mensaje.toLowerCase().includes(texto);
    });
  }, [notificaciones, soloNoLeidas, categoria, busqueda, userEmail]);

  const grupos = useMemo(() => agruparPorDia(filtradas, (n) => n.createdAt), [filtradas]);
  const hayFiltros = soloNoLeidas || categoria !== 'todas' || busqueda.trim() !== '';
  const quitarFiltros = () => {
    setSoloNoLeidas(false);
    setCategoria('todas');
    setBusqueda('');
  };

  const ver = (n: Notificacion) => {
    const ruta = rutaDeNotificacion(n);
    if (!esLeida(n)) marcarLeida(n.id).catch((err) => console.warn('No se pudo marcar la notificación como leída:', err));
    if (ruta) {
      centroNotificaciones.cerrar();
      navigate(ruta);
    }
  };

  const deshacer = (n: Notificacion) => {
    marcarLeida(n.id).catch((err) => console.warn('No se pudo marcar la notificación como leída:', err));
    deshacerEliminacion(n)
      .then(() => toast.success('Se restauró el registro'))
      .catch(() => toast.error('No se pudo deshacer', { description: 'Inténtalo de nuevo en unos segundos.' }));
  };

  const alternarLectura = (n: Notificacion) => {
    (esLeida(n) ? marcarNoLeida(n.id) : marcarLeida(n.id)).catch(() =>
      toast.error('No se pudo actualizar la notificación', { description: 'Revisa tu conexión e inténtalo de nuevo.' }),
    );
  };

  return (
    <Sheet open={abierto} onOpenChange={(o) => (o ? centroNotificaciones.abrir() : centroNotificaciones.cerrar())} modal={false}>
      <SheetContent
        side="right"
        hideCloseButton
        aria-describedby="centro-notif-descripcion"
        // Sin foco automático en la X al abrir (anillo de foco visible sin haber usado el teclado).
        onOpenAutoFocus={(e) => e.preventDefault()}
        // La campana y los avisos viven fuera del panel: interactuar con ellos no debe cerrarlo.
        onInteractOutside={(e) => {
          const destino = e.target as HTMLElement | null;
          if (destino?.closest('[data-notif-toggle], [data-notif-viewport]')) e.preventDefault();
        }}
        className={cn(
          'flex flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl',
          'bottom-3 left-3 right-3 top-18 h-auto w-auto sm:left-auto sm:w-[400px] sm:max-w-none',
          'data-[state=closed]:duration-200 data-[state=open]:duration-300',
        )}
      >
        {/* Encabezado */}
        <header className="flex flex-col gap-3 px-5 pb-3 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <SheetTitle className="text-base font-semibold tracking-tight">Notificaciones</SheetTitle>
              <SheetDescription id="centro-notif-descripcion" className="mt-0.5 text-xs">
                {noLeidasCount > 0 ? `${noLeidasCount === 1 ? '1 notificación' : `${noLeidasCount} notificaciones`} sin leer` : 'Estás al día'}
              </SheetDescription>
            </div>
            <button
              type="button"
              onClick={() => centroNotificaciones.cerrar()}
              aria-label="Cerrar notificaciones"
              className="-mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-hidden transition-colors hover:bg-primary/10 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <Segmentado
            activo={segmento}
            onChange={cambiarSegmento}
            opciones={[
              { clave: 'todas', etiqueta: 'Todas' },
              { clave: 'no_leidas', etiqueta: 'No leídas', contador: noLeidasCount },
              { clave: 'actividad', etiqueta: 'Actividad' },
            ]}
          />

          {segmento !== 'actividad' && (
            <div className="flex items-center gap-2">
              <label className="relative block min-w-0 flex-1">
                <span className="sr-only">Buscar notificaciones</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar…"
                  className="h-9 w-full rounded-lg border border-input bg-card pl-8 pr-3 text-xs outline-hidden transition-shadow placeholder:text-muted-foreground focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/20"
                />
              </label>
              {categoriasPresentes.length > 1 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="Filtrar por área"
                      className={cn(
                        'flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                        categoria === 'todas'
                          ? 'border-input bg-card text-muted-foreground hover:border-primary/30 hover:text-primary'
                          : 'border-primary/30 bg-primary/10 text-primary',
                      )}
                    >
                      <ListFilter className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="max-w-[110px] truncate">{categoria === 'todas' ? 'Área' : ETIQUETA_CATEGORIA[categoria]}</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Filtrar por área</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuRadioGroup value={categoria} onValueChange={(v) => setCategoria(v as FiltroCategoria)}>
                      <DropdownMenuRadioItem value="todas" className="text-xs">Todas las áreas</DropdownMenuRadioItem>
                      {categoriasPresentes.map(({ clave, total }) => (
                        <DropdownMenuRadioItem key={clave} value={clave} className="text-xs">
                          <span className="flex-1">{ETIQUETA_CATEGORIA[clave]}</span>
                          <span className="ml-3 tabular-nums text-muted-foreground">{total}</span>
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )}
        </header>

        {/* Cuerpo: lo único que hace scroll */}
        <div ref={cuerpo} className="min-h-0 flex-1 overflow-y-auto border-t border-primary/10 px-2 pb-2">
          {segmento === 'actividad' ? (
            actividad.length === 0 ? (
              <Vacio icono={Inbox} titulo="Sin actividad en esta sesión" detalle="Aquí quedan los avisos que veas mientras trabajas, por si alguno desaparece antes de leerlo." />
            ) : (
              <ul className="flex flex-col pt-2">
                {actividad.map((a, i) => (
                  <FilaActividad key={a.id} a={a} indice={i} />
                ))}
              </ul>
            )
          ) : filtradas.length === 0 ? (
            <Vacio
              icono={hayFiltros ? Search : Bell}
              titulo={hayFiltros ? 'Nada coincide' : 'No tienes notificaciones'}
              detalle={hayFiltros ? 'Prueba con otra búsqueda o quita los filtros.' : 'Cuando algo requiera tu atención, aparecerá aquí.'}
              accion={hayFiltros ? { etiqueta: 'Quitar filtros', onClick: quitarFiltros } : undefined}
            />
          ) : (
            <>
              {grupos.map((grupo) => (
                <section key={grupo.clave} aria-label={grupo.etiqueta}>
                  <h3 className="sticky top-0 z-20 bg-card/95 px-3 pb-1.5 pt-3 text-xs font-medium text-muted-foreground backdrop-blur-xs">
                    {capitalizar(grupo.etiqueta)}
                  </h3>
                  <ul className="flex flex-col">
                    {grupo.items.map((n, i) => (
                      <FilaNotificacion
                        key={n.id}
                        n={n}
                        indice={i}
                        leida={esLeida(n)}
                        onVer={ver}
                        onDeshacer={deshacer}
                        onAlternarLectura={alternarLectura}
                      />
                    ))}
                  </ul>
                </section>
              ))}
              {notificaciones.length >= 200 && (
                <p className="px-3 py-3 text-center text-xs text-muted-foreground">Se muestran las 200 más recientes.</p>
              )}
            </>
          )}
        </div>

        {/* Pie: acciones generales con texto, no iconos sueltos */}
        <footer className="flex items-center justify-between gap-3 border-t border-primary/10 bg-primary/3 px-4 py-2.5">
          {segmento === 'actividad' ? (
            <AccionPie icono={Trash2} onClick={limpiarActividad} deshabilitado={actividad.length === 0}>
              Limpiar actividad
            </AccionPie>
          ) : (
            <AccionPie
              icono={CheckCheck}
              onClick={() => marcarTodasLeidas().catch(() => toast.error('No se pudieron marcar como leídas'))}
              deshabilitado={noLeidasCount === 0}
            >
              Marcar todas como leídas
            </AccionPie>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground" title="Mostrar un aviso cuando llegue una notificación nueva">
            Avisos
            <Switch
              checked={avisos}
              onCheckedChange={(v) => centroNotificaciones.fijarAvisos(v)}
              aria-label="Avisos emergentes de notificaciones nuevas"
              className="scale-90"
            />
          </label>
        </footer>
      </SheetContent>
    </Sheet>
  );
}

function FilaNotificacion({
  n, indice, leida, onVer, onDeshacer, onAlternarLectura,
}: {
  n: Notificacion;
  indice: number;
  leida: boolean;
  onVer: (n: Notificacion) => void;
  onDeshacer: (n: Notificacion) => void;
  onAlternarLectura: (n: Notificacion) => void;
}) {
  const Icono = ICONO_POR_TIPO[n.tipo] || Bell;
  const ruta = rutaDeNotificacion(n);
  const esDeshacer = n.accion?.tipo === 'deshacer';
  const urgente = esUrgente(n.tipo);
  const recien = !leida && Date.now() - n.createdAt.getTime() < VENTANA_RECIEN_MS;

  const mensaje = (
    <span className={cn('block wrap-break-word text-[13px] leading-snug', leida ? 'text-muted-foreground' : 'font-medium text-foreground')}>
      {n.mensaje}
    </span>
  );

  return (
    <li
      className={cn(
        'group/fila relative flex gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-primary/4',
        'opacity-0 fill-mode-forwards animate-notif-in motion-reduce:animate-none motion-reduce:opacity-100',
        recien && 'animate-notif-flash',
      )}
      style={{ animationDelay: recien ? undefined : `${Math.min(indice, 8) * 30}ms` }}
    >
      <span
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
          urgente
            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
            : leida
              ? 'bg-primary/5 text-primary/50'
              : 'bg-primary/10 text-primary',
        )}
      >
        <Icono className="h-4 w-4" aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1 pr-6">
        {ruta && !esDeshacer ? (
          // Enlace estirado: toda la fila lleva a «Ver».
          <button
            type="button"
            onClick={() => onVer(n)}
            className="block w-full text-left outline-hidden after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {mensaje}
          </button>
        ) : (
          mensaje
        )}
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <span>{ETIQUETA_CATEGORIA[categoriaPorTipo(n.tipo)]}</span>
          <span aria-hidden="true">·</span>
          <span>{formatRelativeDate(n.createdAt)}</span>
          {ruta && !esDeshacer && (
            <span className="ml-auto flex items-center gap-0.5 font-medium text-primary opacity-0 transition-opacity group-hover/fila:opacity-100 [@media(hover:none)]:opacity-100">
              {n.accion?.label || 'Ver'}
              <ChevronRight className="h-3 w-3 transition-transform group-hover/fila:translate-x-0.5" aria-hidden="true" />
            </span>
          )}
        </p>
        {esDeshacer && (
          <button
            type="button"
            disabled={n.deshecho}
            onClick={() => onDeshacer(n)}
            className="relative z-10 mt-2 inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground outline-hidden transition-colors hover:border-primary/40 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring disabled:border-transparent disabled:bg-primary/5 disabled:text-muted-foreground"
          >
            {n.deshecho ? <Check className="h-3 w-3" aria-hidden="true" /> : <Undo2 className="h-3 w-3" aria-hidden="true" />}
            {n.deshecho ? 'Restaurado' : n.accion?.label}
          </button>
        )}
      </div>

      {/* Punto de no leída; al pasar el cursor se convierte en el botón de marcar */}
      <div className="absolute right-3 top-3 z-10 flex h-6 w-6 items-center justify-center">
        {!leida && (
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary transition-opacity group-focus-within/fila:opacity-0 group-hover/fila:opacity-0" />
        )}
        <button
          type="button"
          onClick={() => onAlternarLectura(n)}
          aria-label={leida ? 'Marcar como no leída' : 'Marcar como leída'}
          title={leida ? 'Marcar como no leída' : 'Marcar como leída'}
          className="absolute inset-0 flex items-center justify-center rounded-md bg-card text-muted-foreground opacity-0 shadow-xs ring-1 ring-primary/20 outline-hidden transition-[opacity,color] hover:text-primary focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover/fila:opacity-100 [@media(hover:none)]:opacity-100"
        >
          {leida ? <span className="h-2 w-2 rounded-full border border-current" /> : <Check className="h-3.5 w-3.5" />}
        </button>
      </div>
    </li>
  );
}

function FilaActividad({ a, indice }: { a: RegistroActividad; indice: number }) {
  const Icono = (a.tipoNotificacion && ICONO_POR_TIPO[a.tipoNotificacion]) || Bell;
  const tono =
    a.nivel === 'error'
      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
      : a.nivel === 'advertencia'
        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
        : 'bg-primary/6 text-primary/70';
  return (
    <li
      className="flex gap-3 rounded-xl px-3 py-3 opacity-0 fill-mode-forwards animate-notif-in transition-colors hover:bg-primary/4 motion-reduce:animate-none motion-reduce:opacity-100"
      style={{ animationDelay: `${Math.min(indice, 8) * 30}ms` }}
    >
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', tono)}>
        <Icono className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="wrap-break-word text-[13px] font-medium leading-snug text-foreground">
          {a.titulo}
          {a.repeticiones > 1 && <span className="ml-1.5 text-xs font-normal tabular-nums text-muted-foreground">×{a.repeticiones}</span>}
        </p>
        {a.descripcion && <div className="mt-0.5 wrap-break-word text-xs leading-relaxed text-muted-foreground">{a.descripcion}</div>}
        <p className="mt-1 text-xs text-muted-foreground">
          {ETIQUETA_NIVEL[a.nivel]} · {formatRelativeDate(new Date(a.ts))}
        </p>
      </div>
    </li>
  );
}

/** Control segmentado de ancho completo con indicador deslizante (patrón de Kanban/Lista). */
function Segmentado({
  activo, onChange, opciones,
}: {
  activo: Segmento;
  onChange: (s: Segmento) => void;
  opciones: { clave: Segmento; etiqueta: string; contador?: number }[];
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const indicador = useHorizontalSlidingIndicator(contenedor, activo);
  return (
    <div ref={contenedor} role="tablist" className="relative grid grid-cols-3 rounded-xl bg-primary/6 p-1">
      <span
        aria-hidden="true"
        className="absolute bottom-1 top-1 rounded-lg bg-card shadow-xs ring-1 ring-primary/15 transition-[left,width] duration-300 ease-out"
        style={{ left: indicador.style.left, width: indicador.style.width, opacity: indicador.style.opacity }}
      />
      {opciones.map(({ clave, etiqueta, contador }) => {
        const sel = clave === activo;
        return (
          <button
            key={clave}
            type="button"
            role="tab"
            aria-selected={sel}
            ref={(el) => indicador.registerItem(clave, el)}
            onClick={() => onChange(clave)}
            className={cn(
              'relative z-10 flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-medium outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              sel ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {etiqueta}
            {contador !== undefined && contador > 0 && (
              <span
                key={contador}
                className={cn(
                  'animate-badge-pop rounded-full px-1.5 text-xs font-semibold leading-4 tabular-nums',
                  sel ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary',
                )}
              >
                {contador > 99 ? '99+' : contador}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function AccionPie({
  icono: Icono, onClick, deshabilitado, children,
}: {
  icono: ComponentType<{ className?: string }>;
  onClick: () => void;
  deshabilitado?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-primary outline-hidden transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:text-muted-foreground disabled:opacity-60"
    >
      <Icono className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
    </button>
  );
}

function Vacio({
  icono: Icono, titulo, detalle, accion,
}: {
  icono: ComponentType<{ className?: string }>;
  titulo: string;
  detalle: string;
  accion?: { etiqueta: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-16 text-center animate-in fade-in-0 zoom-in-95 motion-reduce:animate-none">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Icono className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="mt-1 text-sm font-medium text-foreground">{titulo}</p>
      <p className="max-w-[240px] text-xs text-muted-foreground">{detalle}</p>
      {accion && (
        <button type="button" onClick={accion.onClick} className="mt-1 rounded-lg px-3 py-1.5 text-xs font-medium text-primary outline-hidden transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring">
          {accion.etiqueta}
        </button>
      )}
    </div>
  );
}
