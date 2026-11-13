import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Clock, Handshake, ListChecks, Network } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { cn } from '@/lib/utils';
import { HistorialLista } from '../components/HistorialLista';
import { plazoLegible } from '../components/comunes/formatoRedCampus';
import { actividadesQueRequierenAtencion } from '../reglas/actividades';
import { compromisosQueRequierenAtencion } from '../reglas/compromisos';
import { CIERRES_INACTIVOS, DIAS_SIN_SEGUIMIENTO_RED_CAMPUS } from '../reglas/etapas';
import { vigenciasQueRequierenAtencion } from '../reglas/proyectos';
import { hoyISO } from '../data/redCampusData';
import { aliadosSinSeguimiento, oportunidadesSinSeguimiento, seguimientosProgramados } from '../data/seguimientoRedCampus';
import { useActividades, useAliados, useCompromisos, useHistorialReciente, useInteracciones, useOportunidades, useProyectos } from '../hooks/useDatosRedCampus';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';

/** Cuántos días hacia adelante se muestran los seguimientos programados. */
const DIAS_PROXIMOS = 7;
/** Cada lista muestra lo más urgente; el resto está en su pantalla. */
const MAXIMO_POR_LISTA = 5;

interface Fila {
  id: string;
  titulo: string;
  detalle?: string;
  /** Texto de la derecha (plazo o antigüedad) y si pide atención ya. */
  derecha: string;
  urgente?: boolean;
  a: string;
}

function Panel({ titulo, vacio, filas, verTodo }: { titulo: string; vacio: string; filas: Fila[]; verTodo?: { a: string; etiqueta: string } }) {
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <header className="flex min-h-13 items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <h2 className="truncate text-base font-semibold text-foreground">{titulo}</h2>
        {verTodo && <Link to={verTodo.a} className="shrink-0 text-xs font-medium text-primary hover:underline" aria-label={verTodo.etiqueta}>Ver todo</Link>}
      </header>
      {filas.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">{vacio}</p>
      ) : (
        <ul className="divide-y divide-border">
          {filas.slice(0, MAXIMO_POR_LISTA).map((f) => (
            <li key={f.id}>
              <Link to={f.a} className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">{f.titulo}</span>
                  {f.detalle && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{f.detalle}</span>}
                </span>
                <span className={cn('shrink-0 text-xs', f.urgente ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{f.derecha}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function DashboardRedCampusPage() {
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { datos: aliados } = useAliados();
  const { datos: oportunidades } = useOportunidades();
  const { datos: interacciones } = useInteracciones();
  const { datos: compromisos } = useCompromisos();
  const { datos: proyectos } = useProyectos();
  const { datos: actividades } = useActividades();
  const { datos: historial } = useHistorialReciente(10);
  const nombreDe = (correo: string) => nombrePersona(personas, correo);

  const hoy = useMemo(() => new Date(), []);
  const hoyTexto = hoyISO(hoy);
  const aliadoPorId = useMemo(() => new Map(aliados.map((a) => [a.id, a])), [aliados]);

  const sinSeguimientoAliados = useMemo(() => aliadosSinSeguimiento(aliados, interacciones, hoy), [aliados, interacciones, hoy]);
  const sinSeguimientoOportunidades = useMemo(() => oportunidadesSinSeguimiento(oportunidades, interacciones, hoy), [oportunidades, interacciones, hoy]);
  const atencionCompromisos = useMemo(() => compromisosQueRequierenAtencion(compromisos, hoyTexto), [compromisos, hoyTexto]);
  const activas = oportunidades.filter((o) => !CIERRES_INACTIVOS.includes(o.estadoCierre) && o.etapa !== 'Finalizado').length;

  const filasCompromisos = useMemo<Fila[]>(
    () => [...atencionCompromisos.vencidos, ...atencionCompromisos.porVencer].map((c) => {
      const plazo = plazoLegible(c.fechaLimite, hoyTexto);
      return { id: c.id, titulo: c.descripcion, detalle: `${c.aliadoNombre} · ${nombrePersona(personas, c.responsable)}`, derecha: plazo.texto, urgente: plazo.tono === 'vencido', a: `/red-campus/aliados/${c.aliadoId}` };
    }),
    [atencionCompromisos, hoyTexto, personas],
  );

  const filasSeguimientos = useMemo<Fila[]>(
    () => seguimientosProgramados(interacciones, hoy)
      .filter((s) => s.dias <= DIAS_PROXIMOS && aliadoPorId.has(s.aliadoId))
      .map((s) => {
        const plazo = plazoLegible(s.fecha, hoyTexto);
        return { id: s.aliadoId, titulo: aliadoPorId.get(s.aliadoId)?.nombre ?? '', derecha: plazo.texto, urgente: plazo.tono === 'vencido', a: `/red-campus/aliados/${s.aliadoId}` };
      }),
    [interacciones, hoy, hoyTexto, aliadoPorId],
  );

  // Del cronograma y de las vigencias: lo que ya venció o vence pronto, lo más viejo primero.
  const filasProyectos = useMemo<Fila[]>(() => {
    const atencionActividades = actividadesQueRequierenAtencion(actividades, hoyTexto);
    const deActividades = [...atencionActividades.atrasadas, ...atencionActividades.proximas].map((a) => ({ fecha: a.fechaFin, id: `a-${a.id}`, titulo: a.nombre, detalle: a.proyectoNombre, plazo: plazoLegible(a.fechaFin, hoyTexto), a: '/red-campus/proyectos' }));
    const atencionVigencias = vigenciasQueRequierenAtencion(proyectos, hoyTexto);
    const deVigencias = [...atencionVigencias.vencidos, ...atencionVigencias.porVencer].map((p) => ({ fecha: p.vigenciaFin ?? '', id: `p-${p.id}`, titulo: p.nombre, detalle: `Vigencia · ${p.aliadoNombre}`, plazo: plazoLegible(p.vigenciaFin ?? hoyTexto, hoyTexto), a: `/red-campus/aliados/${p.aliadoId}` }));
    return [...deActividades, ...deVigencias]
      .sort((x, y) => x.fecha.localeCompare(y.fecha))
      .map((x) => ({ id: x.id, titulo: x.titulo, detalle: x.detalle, derecha: x.plazo.texto, urgente: x.plazo.tono === 'vencido', a: x.a }));
  }, [actividades, proyectos, hoyTexto]);

  // Aliados y oportunidades que llevan tiempo sin contacto, los más antiguos primero.
  const filasSinContacto = useMemo<Fila[]>(() => {
    const aliadosFilas = sinSeguimientoAliados.map(({ registro, dias, hubo }) => ({ dias, fila: { id: `a-${registro.id}`, titulo: registro.nombre, derecha: hubo ? `${dias} días` : 'Sin contacto', a: `/red-campus/aliados/${registro.id}` } as Fila }));
    const oportunidadesFilas = sinSeguimientoOportunidades.map(({ registro, dias }) => ({ dias, fila: { id: `o-${registro.id}`, titulo: registro.nombre, detalle: `${registro.aliadoNombre} · ${registro.etapa}`, derecha: `${dias} días`, a: `/red-campus/aliados/${registro.aliadoId}` } as Fila }));
    return [...aliadosFilas, ...oportunidadesFilas].sort((x, y) => y.dias - x.dias).map((x) => x.fila);
  }, [sinSeguimientoAliados, sinSeguimientoOportunidades]);

  if (!permisos.puedeLeer) {
    return <EmptyState icon={<Network />} title="Sin acceso a Red Campus" description="Tu usuario no tiene una función asignada en el área. Pídesela al líder de Red Campus." />;
  }

  return (
    <div className="flex flex-col gap-4">
      {permisos.soloLoSuyo && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">Ves los aliados y las oportunidades donde eres responsable o integras el equipo.</p>
      )}

      <KpiGrid>
        <KpiCard icon={Building2} label="Aliados activos" value={aliados.filter((a) => a.estadoGestion === 'Activo').length} indice={0} />
        <KpiCard icon={Handshake} label="Oportunidades en curso" value={activas} indice={1} />
        <KpiCard icon={ListChecks} label="Compromisos vencidos" value={atencionCompromisos.vencidos.length} indice={2} />
        <KpiCard icon={Clock} label={`Sin contacto (${DIAS_SIN_SEGUIMIENTO_RED_CAMPUS}+ días)`} value={sinSeguimientoAliados.length + sinSeguimientoOportunidades.length} indice={3} />
      </KpiGrid>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel titulo="Compromisos por atender" vacio="Todo al día." filas={filasCompromisos} verTodo={{ a: '/red-campus/compromisos', etiqueta: 'Ver todos los compromisos' }} />
        <Panel titulo="Seguimientos" vacio="No hay seguimientos pendientes." filas={filasSeguimientos} />
        <Panel titulo="Proyectos y cronograma" vacio="Nada por atender." filas={filasProyectos} verTodo={{ a: '/red-campus/proyectos', etiqueta: 'Ver todos los proyectos y convenios' }} />
        <Panel titulo="Sin contacto reciente" vacio="Todos con contacto reciente." filas={filasSinContacto} />
      </div>

      <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-base font-semibold text-foreground">Actividad reciente</h2>
        <HistorialLista eventos={historial} nombreDe={nombreDe} vacio="Todavía no hay actividad." />
      </section>
    </div>
  );
}
