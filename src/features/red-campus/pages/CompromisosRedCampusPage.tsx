import { useMemo, useState } from 'react';
import { ListChecks, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EmptyState } from '@/components/shared/EmptyState';
import { CompromisoDialog } from '../components/CompromisoDialog';
import { CompromisosLista } from '../components/CompromisosLista';
import { RedCampusPagina } from '../components/comunes/RedCampusPagina';
import { hoyISO } from '../data/redCampusData';
import { useAliados, useCompromisos, useOportunidades } from '../hooks/useDatosRedCampus';
import { textoSoloLecturaRedCampus, usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { estaVencido } from '../reglas/compromisos';

type FiltroEstado = 'todos' | 'abiertos' | 'vencidos' | 'cerrados';

export default function CompromisosRedCampusPage() {
  const permisos = usePermisosRedCampus();
  const { datos: compromisos, cargando } = useCompromisos();
  const { datos: aliados } = useAliados();
  const { datos: oportunidades } = useOportunidades();

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');
  const [soloMios, setSoloMios] = useState('todos');
  const [crearAbierto, setCrearAbierto] = useState(false);

  const hoy = hoyISO();
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return compromisos.filter((c) => {
      if (filtroEstado === 'vencidos' && !estaVencido(c, hoy)) return false;
      if (filtroEstado === 'abiertos' && c.estado !== 'Pendiente') return false;
      if (filtroEstado === 'cerrados' && c.estado === 'Pendiente') return false;
      if (soloMios === 'mios' && c.responsable !== permisos.email) return false;
      return !q || c.descripcion.toLowerCase().includes(q) || c.aliadoNombre.toLowerCase().includes(q);
    });
  }, [compromisos, busqueda, filtroEstado, soloMios, hoy, permisos.email]);

  const contenido = !permisos.puedeLeer ? (
    <EmptyState icon={<ListChecks />} title="Sin acceso a los compromisos" description="Tu usuario no tiene una función asignada en Red Campus. Pídesela al líder del área." />
  ) : filtrados.length === 0 ? (
    <EmptyState icon={<ListChecks />} title="No hay compromisos" description={compromisos.length === 0 ? 'Aún no hay compromisos registrados.' : 'Ninguno coincide con los filtros.'} />
  ) : (
    <CompromisosLista compromisos={filtrados} aliados={aliados} oportunidades={oportunidades} mostrarAliado />
  );

  return (
    <RedCampusPagina
      cargando={cargando}
      filtros={(
        <>
          <FiltrosDesplegable
            activos={(busqueda.trim() ? 1 : 0) + (filtroEstado !== 'todos' ? 1 : 0) + (soloMios !== 'todos' ? 1 : 0)}
            onLimpiar={() => { setBusqueda(''); setFiltroEstado('todos'); setSoloMios('todos'); }}
          >
            <CampoFiltro etiqueta="Buscar">
              <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Compromiso o aliado…" ancho="completo" />
            </CampoFiltro>
            <CampoFiltro etiqueta="Estado">
              <SelectorFiltro
                valor={filtroEstado} onChange={setFiltroEstado} valorTodos="todos" todos="Todos los estados" etiqueta="Filtrar por estado" ancho="w-full"
                opciones={[{ value: 'abiertos', label: 'Abiertos' }, { value: 'vencidos', label: 'Vencidos' }, { value: 'cerrados', label: 'Cerrados' }]}
              />
            </CampoFiltro>
            <CampoFiltro etiqueta="Responsable">
              <SelectorFiltro valor={soloMios} onChange={setSoloMios} valorTodos="todos" todos="Todos" etiqueta="Filtrar por responsable" ancho="w-full" opciones={[{ value: 'mios', label: 'Solo los míos' }]} />
            </CampoFiltro>
          </FiltrosDesplegable>
        </>
      )}
      acciones={permisos.escribe.compromisos && (
        <Button type="button" onClick={() => setCrearAbierto(true)} className="h-10 gap-1.5 text-sm shadow-xs">
          <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo compromiso
        </Button>
      )}
      aviso={!permisos.escribe.compromisos && permisos.puedeLeer && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {textoSoloLecturaRedCampus('los compromisos', permisos.funcion)}{permisos.soloLoSuyo ? ' Ves los compromisos de los aliados donde eres responsable o integras el equipo.' : ''}
        </p>
      )}
      extras={<CompromisoDialog open={crearAbierto} onOpenChange={setCrearAbierto} aliados={aliados} oportunidades={oportunidades} />}
    >
      {contenido}
    </RedCampusPagina>
  );
}
