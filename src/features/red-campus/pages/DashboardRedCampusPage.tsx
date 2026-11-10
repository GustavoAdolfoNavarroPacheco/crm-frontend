import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CalendarClock, Clock, Handshake, History, Network } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { cn } from '@/lib/utils';
import { HistorialLista } from '../components/HistorialLista';
import { CIERRES_INACTIVOS, DIAS_SIN_SEGUIMIENTO_RED_CAMPUS } from '../reglas/etapas';
import { aliadosSinSeguimiento, oportunidadesSinSeguimiento, seguimientosProgramados } from '../data/seguimientoRedCampus';
import { useAliados, useHistorialReciente, useInteracciones, useOportunidades } from '../hooks/useDatosRedCampus';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';

/** Cuántos días hacia adelante se muestran los seguimientos programados. */
const DIAS_PROXIMOS = 7;
const MAXIMO_POR_LISTA = 8;

function Indicador({ etiqueta, valor, icono: Icono }: { etiqueta: string; valor: number; icono: typeof Building2 }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icono className="h-5 w-5" aria-hidden="true" /></span>
      <div>
        <p className="text-2xl font-semibold tabular-nums text-foreground">{valor}</p>
        <p className="text-xs text-muted-foreground">{etiqueta}</p>
      </div>
    </div>
  );
}

function Panel({ titulo, descripcion, icono: Icono, children }: { titulo: string; descripcion?: string; icono: typeof Building2; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
      <header className="flex items-start gap-2">
        <Icono className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold text-foreground">{titulo}</h2>
          {descripcion && <p className="text-xs text-muted-foreground">{descripcion}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

const Vacio = ({ texto }: { texto: string }) => <p className="py-4 text-center text-sm text-muted-foreground">{texto}</p>;

export default function DashboardRedCampusPage() {
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { datos: aliados } = useAliados();
  const { datos: oportunidades } = useOportunidades();
  const { datos: interacciones } = useInteracciones();
  const { datos: historial } = useHistorialReciente(10);
  const nombreDe = (correo: string) => nombrePersona(personas, correo);

  const hoy = useMemo(() => new Date(), []);
  const aliadoPorId = useMemo(() => new Map(aliados.map((a) => [a.id, a])), [aliados]);

  const sinSeguimientoAliados = useMemo(() => aliadosSinSeguimiento(aliados, interacciones, hoy), [aliados, interacciones, hoy]);
  const sinSeguimientoOportunidades = useMemo(() => oportunidadesSinSeguimiento(oportunidades, interacciones, hoy), [oportunidades, interacciones, hoy]);
  const seguimientos = useMemo(
    () => seguimientosProgramados(interacciones, hoy).filter((s) => s.dias <= DIAS_PROXIMOS && aliadoPorId.has(s.aliadoId)),
    [interacciones, hoy, aliadoPorId],
  );
  const activas = oportunidades.filter((o) => !CIERRES_INACTIVOS.includes(o.estadoCierre) && o.etapa !== 'Finalizado').length;

  if (!permisos.puedeLeer) {
    return <EmptyState icon={<Network />} title="Sin acceso a Red Campus" description="Tu usuario no tiene una función asignada en el área. Pídesela al líder de Red Campus." />;
  }

  return (
    <div className="flex flex-col gap-4">
      {permisos.soloLoSuyo && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">Ves los aliados y las oportunidades donde eres responsable o integras el equipo.</p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador etiqueta="Aliados activos" valor={aliados.filter((a) => a.estadoGestion === 'Activo').length} icono={Building2} />
        <Indicador etiqueta="Aliados potenciales" valor={aliados.filter((a) => a.estadoGestion === 'Potencial').length} icono={Network} />
        <Indicador etiqueta="Oportunidades en curso" valor={activas} icono={Handshake} />
        <Indicador etiqueta={`Sin seguimiento (${DIAS_SIN_SEGUIMIENTO_RED_CAMPUS}+ días)`} valor={sinSeguimientoAliados.length + sinSeguimientoOportunidades.length} icono={Clock} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel titulo="Seguimientos próximos y vencidos" descripcion={`Lo que dejaron marcado las últimas interacciones, hasta ${DIAS_PROXIMOS} días adelante.`} icono={CalendarClock}>
          {seguimientos.length === 0 ? <Vacio texto="No hay seguimientos pendientes." /> : (
            <ul className="flex flex-col gap-2">
              {seguimientos.slice(0, MAXIMO_POR_LISTA).map((s) => (
                <li key={s.aliadoId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <Link to={`/red-campus/aliados/${s.aliadoId}`} className="font-medium text-foreground hover:text-primary hover:underline">{aliadoPorId.get(s.aliadoId)?.nombre}</Link>
                  <span className={cn('text-xs', s.dias < 0 ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
                    {s.fecha} · {s.dias < 0 ? `vencido hace ${-s.dias} d` : s.dias === 0 ? 'hoy' : `en ${s.dias} d`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel titulo="Aliados sin seguimiento" descripcion={`Sin una interacción en los últimos ${DIAS_SIN_SEGUIMIENTO_RED_CAMPUS} días, los más antiguos primero.`} icono={Clock}>
          {sinSeguimientoAliados.length === 0 ? <Vacio texto="Todos los aliados tienen contacto reciente." /> : (
            <ul className="flex flex-col gap-2">
              {sinSeguimientoAliados.slice(0, MAXIMO_POR_LISTA).map(({ registro, dias, hubo }) => (
                <li key={registro.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <Link to={`/red-campus/aliados/${registro.id}`} className="font-medium text-foreground hover:text-primary hover:underline">{registro.nombre}</Link>
                  <span className="text-xs text-muted-foreground">{hubo ? `${dias} días sin contacto` : `Nunca contactado (${dias} d desde su registro)`}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel titulo="Oportunidades sin seguimiento" descripcion="Activas, sin contacto reciente con el aliado." icono={Handshake}>
          {sinSeguimientoOportunidades.length === 0 ? <Vacio texto="Ninguna oportunidad lleva tiempo sin gestión." /> : (
            <ul className="flex flex-col gap-2">
              {sinSeguimientoOportunidades.slice(0, MAXIMO_POR_LISTA).map(({ registro, dias }) => (
                <li key={registro.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="min-w-0">
                    <Link to={`/red-campus/aliados/${registro.aliadoId}`} className="font-medium text-foreground hover:text-primary hover:underline">{registro.nombre}</Link>
                    <span className="ml-2 text-xs text-muted-foreground">{registro.aliadoNombre} · {registro.etapa}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{dias} días</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel titulo="Actividad reciente" descripcion="Quién cambió qué y cuándo." icono={History}>
          <HistorialLista eventos={historial} nombreDe={nombreDe} vacio="Todavía no hay actividad." />
        </Panel>
      </div>
    </div>
  );
}
