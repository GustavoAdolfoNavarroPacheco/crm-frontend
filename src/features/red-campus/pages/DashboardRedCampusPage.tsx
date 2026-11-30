import { useMemo, useState } from 'react';
import { AlertTriangle, Building2, CalendarClock, Clock, FolderKanban, Handshake, History, ListChecks, MessagesSquare, Network } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { EsqueletoPagina } from '@/components/shared/esqueleto/Esqueletos';
import { AccionesRapidas, type AccionRapida } from '@/components/shared/dashboard/AccionesRapidas';
import { EncabezadoDashboard } from '@/components/shared/dashboard/EncabezadoDashboard';
import { PanelDashboard } from '@/components/shared/dashboard/PanelDashboard';
import { useColumnasDashboard } from '@/components/shared/dashboard/useColumnasDashboard';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { pct, plural, promedio, variacion } from '@/components/shared/metricas/formatos';
import { ActividadReciente } from '../components/ActividadReciente';
import { AliadoDialog } from '../components/AliadoDialog';
import { CompromisoDialog } from '../components/CompromisoDialog';
import { ListaAtencion, type FilaAtencion, type GrupoAtencion } from '../components/ListaAtencion';
import { OportunidadDialog } from '../components/OportunidadDialog';
import { ProyectoDialog } from '../components/ProyectoDialog';
import { plazoLegible } from '../components/comunes/formatoRedCampus';
import { actividadesQueRequierenAtencion } from '../reglas/actividades';
import { compromisosQueRequierenAtencion } from '../reglas/compromisos';
import { DIAS_SIN_SEGUIMIENTO_RED_CAMPUS, ETAPAS_RED_CAMPUS } from '../reglas/etapas';
import { vigenciasQueRequierenAtencion } from '../reglas/proyectos';
import { hoyISO } from '../data/redCampusData';
import { aliadosSinSeguimiento, diasEntre, oportunidadesSinSeguimiento, seguimientosProgramados } from '../data/seguimientoRedCampus';
import { useActividades, useAliados, useCompromisos, useHistorialReciente, useInteracciones, useOportunidades, useProyectos } from '../hooks/useDatosRedCampus';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';

/** Cuántos días hacia adelante se muestran los seguimientos programados. */
const DIAS_PROXIMOS = 7;
/** Ventana de la actividad con aliados (y la anterior, para compararla). */
const DIAS_VENTANA = 30;
const ACTIVIDAD_MAX = 15;
const INDICE_FORMALIZADO = ETAPAS_RED_CAMPUS.indexOf('Formalizado');

type Creando = 'aliado' | 'oportunidad' | 'compromiso' | 'proyecto' | null;

/**
 * El Dashboard de Red Campus, con la misma estructura que el de las demás áreas: encabezado, acciones rápidas, hasta cuatro cifras y dos columnas
 * («Requiere tu atención» y «Actividad reciente»). Las cifras no se repiten en ninguna otra parte de la pantalla; las listas largas viven en cada módulo.
 */
export default function DashboardRedCampusPage() {
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { gridRef, panel } = useColumnasDashboard();
  const { datos: aliados, cargando: cargandoAliados } = useAliados();
  const { datos: oportunidades, cargando: cargandoOportunidades } = useOportunidades();
  const { datos: interacciones } = useInteracciones();
  const { datos: compromisos } = useCompromisos();
  const { datos: proyectos, cargando: cargandoProyectos } = useProyectos();
  const { datos: actividades } = useActividades();
  const { datos: historial } = useHistorialReciente(ACTIVIDAD_MAX);
  const nombreDe = (correo: string) => nombrePersona(personas, correo);

  const [creando, setCreando] = useState<Creando>(null);

  const hoy = useMemo(() => new Date(), []);
  const hoyTexto = hoyISO(hoy);
  const aliadoPorId = useMemo(() => new Map(aliados.map((a) => [a.id, a])), [aliados]);

  // ─── Cifras ───
  const cifras = useMemo(() => {
    const activos = aliados.filter((a) => a.estadoGestion === 'Activo').length;
    const potenciales = aliados.filter((a) => a.estadoGestion === 'Potencial').length;

    const enCurso = oportunidades.filter((o) => o.estadoCierre === 'Activa');
    const formalizadas = enCurso.filter((o) => ETAPAS_RED_CAMPUS.indexOf(o.etapa) >= INDICE_FORMALIZADO).length;

    const enEjecucion = proyectos.filter((p) => p.estado === 'En ejecución');
    const avance = promedio(enEjecucion.map((p) => p.avance));

    const dentro = (desde: number, hasta: number) => interacciones.filter((i) => { const d = diasEntre(i.fecha, hoy); return d >= desde && d < hasta; }).length;
    const recientes = dentro(0, DIAS_VENTANA);
    const previas = dentro(DIAS_VENTANA, DIAS_VENTANA * 2);

    return { activos, potenciales, enCurso: enCurso.length, formalizadas, enEjecucion: enEjecucion.length, avance, recientes, variacionInteracciones: variacion(recientes, previas) };
  }, [aliados, oportunidades, proyectos, interacciones, hoy]);

  // ─── Lo que pide atención ───
  const atencionCompromisos = useMemo(() => compromisosQueRequierenAtencion(compromisos, hoyTexto), [compromisos, hoyTexto]);
  const sinSeguimientoAliados = useMemo(() => aliadosSinSeguimiento(aliados, interacciones, hoy), [aliados, interacciones, hoy]);
  const sinSeguimientoOportunidades = useMemo(() => oportunidadesSinSeguimiento(oportunidades, interacciones, hoy), [oportunidades, interacciones, hoy]);

  const grupos = useMemo<GrupoAtencion[]>(() => {
    const plazoDe = (fecha: string) => { const p = plazoLegible(fecha, hoyTexto); return { meta: p.texto, urgente: p.tono === 'vencido' }; };

    const deCompromisos: FilaAtencion[] = [...atencionCompromisos.vencidos, ...atencionCompromisos.porVencer].map((c) => ({
      id: c.id, titulo: c.descripcion, detalle: `${c.aliadoNombre} · ${nombrePersona(personas, c.responsable)}`, ...plazoDe(c.fechaLimite), a: `/red-campus/aliados/${c.aliadoId}`,
    }));

    // Del cronograma y de las vigencias: lo que ya venció o vence pronto, lo más viejo primero.
    const atencionActividades = actividadesQueRequierenAtencion(actividades, hoyTexto);
    const atencionVigencias = vigenciasQueRequierenAtencion(proyectos, hoyTexto);
    const deProyectos: FilaAtencion[] = [
      ...[...atencionActividades.atrasadas, ...atencionActividades.proximas].map((a) => ({ fecha: a.fechaFin, fila: { id: `a-${a.id}`, titulo: a.nombre, detalle: a.proyectoNombre, ...plazoDe(a.fechaFin), a: '/red-campus/proyectos' } })),
      ...[...atencionVigencias.vencidos, ...atencionVigencias.porVencer].map((p) => ({ fecha: p.vigenciaFin ?? '', fila: { id: `p-${p.id}`, titulo: p.nombre, detalle: `Vigencia · ${p.aliadoNombre}`, ...plazoDe(p.vigenciaFin ?? hoyTexto), a: `/red-campus/aliados/${p.aliadoId}` } })),
    ].sort((x, y) => x.fecha.localeCompare(y.fecha)).map((x) => x.fila);

    const programados: FilaAtencion[] = seguimientosProgramados(interacciones, hoy)
      .filter((s) => s.dias <= DIAS_PROXIMOS && aliadoPorId.has(s.aliadoId))
      .map((s) => ({ id: `s-${s.aliadoId}`, titulo: aliadoPorId.get(s.aliadoId)?.nombre ?? '', ...plazoDe(s.fecha), a: `/red-campus/aliados/${s.aliadoId}` }));

    // Aliados y oportunidades que llevan tiempo sin contacto, los más antiguos primero.
    const sinContacto: FilaAtencion[] = [
      ...sinSeguimientoAliados.map(({ registro, dias, hubo }) => ({ dias, fila: { id: `a-${registro.id}`, titulo: registro.nombre, detalle: 'Aliado', meta: hubo ? `${dias} días` : 'Sin contacto', urgente: false, a: `/red-campus/aliados/${registro.id}` } })),
      ...sinSeguimientoOportunidades.map(({ registro, dias }) => ({ dias, fila: { id: `o-${registro.id}`, titulo: registro.nombre, detalle: `${registro.aliadoNombre} · ${registro.etapa}`, meta: `${dias} días`, urgente: false, a: `/red-campus/aliados/${registro.aliadoId}` } })),
    ].sort((x, y) => y.dias - x.dias).map((x) => x.fila);

    return [
      { titulo: 'Compromisos', icon: ListChecks, filas: deCompromisos },
      { titulo: 'Proyectos y cronogramas', icon: FolderKanban, filas: deProyectos },
      { titulo: 'Seguimientos programados', icon: CalendarClock, filas: programados },
      { titulo: `Sin contacto en ${DIAS_SIN_SEGUIMIENTO_RED_CAMPUS} días o más`, icon: Clock, filas: sinContacto },
    ];
  }, [atencionCompromisos, actividades, proyectos, interacciones, hoy, hoyTexto, aliadoPorId, personas, sinSeguimientoAliados, sinSeguimientoOportunidades]);
  const totalAtencion = grupos.reduce((suma, g) => suma + g.filas.length, 0);

  // Solo lo que la función de la persona puede crear (y, salvo un aliado, necesita al menos uno al que ligarse).
  const hayAliados = aliados.length > 0;
  const acciones: AccionRapida[] = [
    ...(permisos.escribe.aliados ? [{ id: 'aliado', etiqueta: 'Nuevo aliado', icon: Building2, onClick: () => setCreando('aliado') }] : []),
    ...(permisos.escribe.oportunidades && hayAliados ? [{ id: 'oportunidad', etiqueta: 'Nueva oportunidad', icon: Handshake, onClick: () => setCreando('oportunidad') }] : []),
    ...(permisos.escribe.compromisos && hayAliados ? [{ id: 'compromiso', etiqueta: 'Nuevo compromiso', icon: ListChecks, onClick: () => setCreando('compromiso') }] : []),
    ...(permisos.escribe.proyectos && hayAliados ? [{ id: 'proyecto', etiqueta: 'Nuevo proyecto', icon: FolderKanban, onClick: () => setCreando('proyecto') }] : []),
  ];

  if (!permisos.puedeLeer) {
    return <EmptyState icon={<Network />} title="Sin acceso a Red Campus" description="Tu usuario no tiene una función asignada en el área. Pídesela al líder de Red Campus." />;
  }
  if (cargandoAliados || cargandoOportunidades || cargandoProyectos) return <EsqueletoPagina conKpis filas={6} columnas={3} />;

  const alCerrar = (abierto: boolean) => { if (!abierto) setCreando(null); };

  return (
    <div className="flex flex-col gap-4">
      {/* El título «Dashboard» lo muestra la barra superior. En escritorio las 2 columnas llenan el resto de la pantalla y, si su contenido no cabe,
          muestran «Mostrar todo»; en móvil crecen con su contenido. */}
      <EncabezadoDashboard area="Red Campus" />

      {permisos.soloLoSuyo && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">Ves los aliados y las oportunidades donde eres responsable o integras el equipo.</p>
      )}

      {acciones.length > 0 && <AccionesRapidas acciones={acciones} />}

      <KpiGrid>
        <KpiCard
          icon={Building2} label="Aliados activos" value={cifras.activos} indice={0}
          contexto={`${cifras.potenciales} ${cifras.potenciales === 1 ? 'potencial' : 'potenciales'} por activar`}
        />
        <KpiCard
          icon={Handshake} label="Oportunidades formalizadas" value={cifras.formalizadas} indice={1}
          progreso={cifras.enCurso > 0 ? { porcentaje: pct(cifras.formalizadas, cifras.enCurso), etiqueta: `de ${cifras.enCurso} activas` } : undefined}
        />
        <KpiCard
          icon={FolderKanban} label="Avance de proyectos" value={cifras.avance ?? '—'} formato={(v) => `${Math.round(v)} %`} indice={2}
          progreso={cifras.avance !== null ? { porcentaje: cifras.avance, etiqueta: plural(cifras.enEjecucion, 'activo') } : undefined}
          contexto={cifras.avance === null ? 'Ninguno en ejecución' : undefined}
        />
        <KpiCard
          icon={MessagesSquare} label={`Interacciones en ${DIAS_VENTANA} días`} value={cifras.recientes} indice={3}
          variacion={{ porcentaje: cifras.variacionInteracciones, referencia: `vs ${DIAS_VENTANA} días previos` }}
        />
      </KpiGrid>

      <div ref={gridRef} className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <PanelDashboard titulo="Requiere tu atención" total={totalAtencion} {...panel('atencion')}>
          {totalAtencion === 0
            ? <EmptyState icon={<AlertTriangle />} title="Todo al día" description="No hay compromisos vencidos, cronogramas en riesgo ni aliados sin contacto reciente." />
            : <ListaAtencion grupos={grupos} />}
        </PanelDashboard>

        <PanelDashboard titulo="Actividad reciente" total={historial.length} {...panel('actividad')}>
          {historial.length === 0
            ? <EmptyState icon={<History />} title="Todavía no hay actividad" description="Lo que se registre en Red Campus aparecerá aquí." />
            : <ActividadReciente eventos={historial} nombreDe={nombreDe} />}
        </PanelDashboard>
      </div>

      <AliadoDialog open={creando === 'aliado'} onOpenChange={alCerrar} />
      <OportunidadDialog open={creando === 'oportunidad'} onOpenChange={alCerrar} aliados={aliados} />
      <CompromisoDialog open={creando === 'compromiso'} onOpenChange={alCerrar} aliados={aliados} oportunidades={oportunidades} />
      <ProyectoDialog open={creando === 'proyecto'} onOpenChange={alCerrar} aliados={aliados} oportunidades={oportunidades} />
    </div>
  );
}
