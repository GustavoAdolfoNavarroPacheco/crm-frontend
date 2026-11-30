import { useMemo, useState } from 'react';
import { CalendarCheck, FolderKanban, Hourglass, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { promedio } from '@/components/shared/metricas/formatos';
import { ProyectoDialog } from '../components/ProyectoDialog';
import { ProyectosLista } from '../components/ProyectosLista';
import { RedCampusPagina } from '../components/comunes/RedCampusPagina';
import { hoyISO } from '../data/redCampusData';
import { useActividades, useAliados, useOportunidades, useProyectos } from '../hooks/useDatosRedCampus';
import { textoSoloLecturaRedCampus, usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { resumenCronograma } from '../reglas/actividades';
import { diasRestantes } from '../reglas/compromisos';
import { ESTADOS_CERRADOS_PROYECTO, estadoVigencia, TIPOS_PROYECTO } from '../reglas/proyectos';

type FiltroEstado = 'todos' | 'ejecucion' | 'revision' | 'suspendidos' | 'cerrados';

const CUMPLE: Record<Exclude<FiltroEstado, 'todos'>, (estado: string) => boolean> = {
  ejecucion: (e) => e === 'En ejecución',
  revision: (e) => e === 'En revisión',
  suspendidos: (e) => e === 'Suspendido',
  cerrados: (e) => (ESTADOS_CERRADOS_PROYECTO as readonly string[]).includes(e),
};

export default function ProyectosRedCampusPage() {
  const permisos = usePermisosRedCampus();
  const { datos: proyectos, cargando } = useProyectos();
  const { datos: aliados } = useAliados();
  const { datos: oportunidades } = useOportunidades();
  const { datos: actividades } = useActividades();

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroVigencia, setFiltroVigencia] = useState('todos');
  const [crearAbierto, setCrearAbierto] = useState(false);

  const hoy = hoyISO();

  // Dos cifras que las tarjetas no dan juntas: cuánto del cronograma de todos los proyectos ya se cumplió y cuánta vigencia les queda en promedio.
  const cifras = useMemo(() => {
    const cronograma = resumenCronograma(actividades, hoy);
    const restantes = proyectos
      .filter((p) => p.estado === 'En ejecución' && p.vigenciaFin && diasRestantes(p.vigenciaFin, hoy) >= 0)
      .map((p) => diasRestantes(p.vigenciaFin as string, hoy));
    return { cronograma, vigenciaRestante: promedio(restantes) };
  }, [actividades, proyectos, hoy]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return proyectos.filter((p) => {
      if (filtroEstado !== 'todos' && !CUMPLE[filtroEstado](p.estado)) return false;
      if (filtroTipo !== 'todos' && p.tipo !== filtroTipo) return false;
      if (filtroVigencia !== 'todos' && estadoVigencia(p, hoy) !== filtroVigencia) return false;
      return !q || p.nombre.toLowerCase().includes(q) || p.aliadoNombre.toLowerCase().includes(q) || [p.ciudad, p.region, p.pais].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
  }, [proyectos, busqueda, filtroEstado, filtroTipo, filtroVigencia, hoy]);

  const contenido = !permisos.puedeLeer ? (
    <EmptyState icon={<FolderKanban />} title="Sin acceso a los proyectos y convenios" description="Tu usuario no tiene una función asignada en Red Campus. Pídesela al líder del área." />
  ) : filtrados.length === 0 ? (
    <EmptyState icon={<FolderKanban />} title="No hay proyectos ni convenios" description={proyectos.length === 0 ? 'Aún no hay proyectos ni convenios registrados.' : 'Ninguno coincide con los filtros.'} />
  ) : (
    <ProyectosLista proyectos={filtrados} aliados={aliados} oportunidades={oportunidades} mostrarAliado />
  );

  return (
    <RedCampusPagina
      cargando={cargando}
      resumen={permisos.puedeLeer && proyectos.length > 0 && (
        <KpiGrid>
          <KpiCard
            icon={CalendarCheck} label="Cronograma cumplido" value={cifras.cronograma.porcentaje ?? '—'} formato={(v) => `${Math.round(v)} %`} indice={0}
            progreso={cifras.cronograma.porcentaje !== null ? { porcentaje: cifras.cronograma.porcentaje, etiqueta: `${cifras.cronograma.completadas} de ${cifras.cronograma.completadas + cifras.cronograma.abiertas}` } : undefined}
            contexto={cifras.cronograma.porcentaje === null ? 'Aún no hay actividades en los cronogramas' : undefined}
          />
          <KpiCard
            icon={Hourglass} label="Vigencia restante" value={cifras.vigenciaRestante !== null ? Math.round(cifras.vigenciaRestante) : '—'} formato={(v) => (v >= 60 ? `${Math.round(v / 30)} meses` : `${v} ${v === 1 ? 'día' : 'días'}`)} indice={1}
            contexto={cifras.vigenciaRestante !== null ? 'En promedio, de los que están en ejecución' : 'Ninguno en ejecución con vigencia'}
          />
        </KpiGrid>
      )}
      filtros={(
        <>
          <FiltrosDesplegable
            activos={(busqueda.trim() ? 1 : 0) + (filtroEstado !== 'todos' ? 1 : 0) + (filtroTipo !== 'todos' ? 1 : 0) + (filtroVigencia !== 'todos' ? 1 : 0)}
            onLimpiar={() => { setBusqueda(''); setFiltroEstado('todos'); setFiltroTipo('todos'); setFiltroVigencia('todos'); }}
          >
            <CampoFiltro etiqueta="Buscar">
              <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Nombre, aliado o territorio…" ancho="completo" />
            </CampoFiltro>
            <CampoFiltro etiqueta="Estado">
              <SelectorFiltro
                valor={filtroEstado} onChange={setFiltroEstado} valorTodos="todos" todos="Todos los estados" etiqueta="Filtrar por estado" ancho="w-full"
                opciones={[{ value: 'ejecucion', label: 'En ejecución' }, { value: 'revision', label: 'En revisión' }, { value: 'suspendidos', label: 'Suspendidos' }, { value: 'cerrados', label: 'Cerrados' }]}
              />
            </CampoFiltro>
            <CampoFiltro etiqueta="Tipo">
              <SelectorFiltro valor={filtroTipo} onChange={setFiltroTipo} valorTodos="todos" todos="Todos los tipos" etiqueta="Filtrar por tipo" opciones={TIPOS_PROYECTO.map((t) => ({ value: t, label: t }))} ancho="w-full" />
            </CampoFiltro>
            <CampoFiltro etiqueta="Vigencia">
              <SelectorFiltro
                valor={filtroVigencia} onChange={setFiltroVigencia} valorTodos="todos" todos="Cualquiera" etiqueta="Filtrar por vigencia" ancho="w-full"
                opciones={[{ value: 'Por vencer', label: 'Por vencer' }, { value: 'Vencida', label: 'Vencida' }, { value: 'Vigente', label: 'Vigente' }, { value: 'Sin vigencia', label: 'Sin vigencia' }]}
              />
            </CampoFiltro>
          </FiltrosDesplegable>
        </>
      )}
      acciones={permisos.escribe.proyectos && (
        <Button type="button" onClick={() => setCrearAbierto(true)} className="h-10 gap-1.5 text-sm shadow-xs">
          <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo proyecto o convenio
        </Button>
      )}
      aviso={!permisos.escribe.proyectos && permisos.puedeLeer && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {textoSoloLecturaRedCampus('los proyectos y convenios', permisos.funcion)}{permisos.soloLoSuyo ? ' Ves los proyectos donde eres responsable o integras el equipo.' : ''}
        </p>
      )}
      extras={<ProyectoDialog open={crearAbierto} onOpenChange={setCrearAbierto} aliados={aliados} oportunidades={oportunidades} />}
    >
      {contenido}
    </RedCampusPagina>
  );
}
