import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, FolderKanban, Handshake, ListChecks, MapPin, Plus, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EmptyState } from '@/components/shared/EmptyState';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { pct, plural } from '@/components/shared/metricas/formatos';
import { cn } from '@/lib/utils';
import { AliadoDialog } from '../components/AliadoDialog';
import { fechaCorta, plazoLegible } from '../components/comunes/formatoRedCampus';
import { LogoAliado } from '../components/comunes/LogoAliado';
import { Persona } from '../components/comunes/Persona';
import { RedCampusPagina } from '../components/comunes/RedCampusPagina';
import { ESTILO_ESTADO_ALIADO } from '../data/estilosRedCampus';
import { hoyISO, TIPOS_ORGANIZACION, type AliadoRedCampus, type EstadoAliado } from '../data/redCampusData';
import { diasEntre, seguimientosProgramados, ultimaInteraccionPorAliado } from '../data/seguimientoRedCampus';
import { useAliados, useCompromisos, useInteracciones, useOportunidades, useProyectos } from '../hooks/useDatosRedCampus';
import { textoSoloLecturaRedCampus, usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { estaVencido } from '../reglas/compromisos';
import { DIAS_SIN_SEGUIMIENTO_RED_CAMPUS } from '../reglas/etapas';

type FiltroEstado = 'todos' | EstadoAliado;

function territorio(a: AliadoRedCampus): string {
  return [a.ciudad, a.region, a.pais].filter(Boolean).join(', ');
}

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

/** Lo que un aliado tiene en marcha, en una cifra con icono: cuántas oportunidades, proyectos o compromisos vencidos. Solo aparece lo que existe. */
function Marcha({ icon: Icono, cantidad, etiqueta, alerta = false }: { icon: LucideIcon; cantidad: number; etiqueta: string; alerta?: boolean }) {
  if (cantidad === 0) return null;
  const texto = `${cantidad} ${etiqueta}`;
  return (
    <span
      title={texto}
      aria-label={texto}
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-md border px-1.5 text-xs font-medium tabular-nums',
        alerta ? 'border-rose-400/40 bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'border-border bg-muted/40 text-muted-foreground',
      )}
    >
      <Icono className="h-3.5 w-3.5" aria-hidden="true" />
      {cantidad}
    </span>
  );
}

export default function AliadosRedCampusPage() {
  const navigate = useNavigate();
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { datos: aliados, cargando } = useAliados();
  const { datos: interacciones } = useInteracciones();
  const { datos: oportunidades } = useOportunidades();
  const { datos: compromisos } = useCompromisos();
  const { datos: proyectos } = useProyectos();

  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');
  const [crearAbierto, setCrearAbierto] = useState(false);

  const hoy = useMemo(() => new Date(), []);
  const ultimas = useMemo(() => ultimaInteraccionPorAliado(interacciones), [interacciones]);
  const proximos = useMemo(() => new Map(seguimientosProgramados(interacciones, hoy).map((s) => [s.aliadoId, s])), [interacciones, hoy]);

  const hoyTexto = hoyISO(hoy);

  // Lo que cada aliado tiene en marcha: se cuenta una vez y la fila solo lo lee.
  const enMarcha = useMemo(() => {
    const mapa = new Map<string, { oportunidades: number; proyectos: number; vencidos: number }>();
    const de = (id: string) => { let m = mapa.get(id); if (!m) { m = { oportunidades: 0, proyectos: 0, vencidos: 0 }; mapa.set(id, m); } return m; };
    for (const o of oportunidades) if (o.estadoCierre === 'Activa' && o.etapa !== 'Finalizado') de(o.aliadoId).oportunidades += 1;
    for (const p of proyectos) if (p.estado === 'En ejecución') de(p.aliadoId).proyectos += 1;
    for (const c of compromisos) if (estaVencido(c, hoyTexto)) de(c.aliadoId).vencidos += 1;
    return mapa;
  }, [oportunidades, proyectos, compromisos, hoyTexto]);

  // Cifras de la red que la lista no muestra: dónde está, y con cuántos aliados se trabaja de verdad (oportunidad o proyecto en marcha).
  const cifras = useMemo(() => {
    const unicos = (valores: (string | undefined)[]) => new Set(valores.map((v) => (v ?? '').trim().toLowerCase()).filter(Boolean)).size;
    const vigentes = aliados.filter((a) => a.estadoGestion !== 'Inactivo');
    return {
      ciudades: unicos(aliados.map((a) => a.ciudad)),
      paises: unicos(aliados.map((a) => a.pais)),
      conOportunidad: vigentes.filter((a) => (enMarcha.get(a.id)?.oportunidades ?? 0) > 0).length,
      conProyecto: vigentes.filter((a) => (enMarcha.get(a.id)?.proyectos ?? 0) > 0).length,
      vigentes: vigentes.length,
    };
  }, [aliados, enMarcha]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return aliados.filter((a) => {
      if (filtroTipo !== 'todos' && a.tipoOrganizacion !== filtroTipo) return false;
      if (filtroEstado !== 'todos' && a.estadoGestion !== filtroEstado) return false;
      return !q || a.nombre.toLowerCase().includes(q) || (a.sector ?? '').toLowerCase().includes(q) || territorio(a).toLowerCase().includes(q);
    });
  }, [aliados, busqueda, filtroTipo, filtroEstado]);

  const contenido = !permisos.puedeLeer ? (
    <EmptyState icon={<Building2 />} title="Sin acceso a los aliados" description="Tu usuario no tiene una función asignada en Red Campus. Pídesela al líder del área." />
  ) : filtrados.length === 0 ? (
    <EmptyState icon={<Building2 />} title="No hay aliados" description={aliados.length === 0 ? 'Aún no hay aliados registrados.' : 'Ninguno coincide con los filtros.'} />
  ) : (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Aliado</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="hidden lg:table-cell">Responsable</TableHead>
            <TableHead className="hidden md:table-cell">En marcha</TableHead>
            <TableHead>Seguimiento</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtrados.map((a) => {
            const ultima = ultimas.get(a.id);
            const proximo = proximos.get(a.id);
            const lugar = territorio(a);
            const marcha = enMarcha.get(a.id);
            const sinContactoLargo = !ultima || diasEntre(ultima, hoy) >= DIAS_SIN_SEGUIMIENTO_RED_CAMPUS;
            const plazoProximo = proximo ? plazoLegible(proximo.fecha, hoyTexto) : null;
            return (
              <TableRow key={a.id} className="cursor-pointer" onClick={() => navigate(`/red-campus/aliados/${a.id}`)}>
                <TableCell className="max-w-[360px]">
                  <div className="flex items-center gap-3">
                    <LogoAliado nombre={a.nombre} />
                    <div className="min-w-0">
                      <Link to={`/red-campus/aliados/${a.id}`} onClick={(e) => e.stopPropagation()} className="block truncate text-sm font-semibold text-foreground hover:text-primary hover:underline">{a.nombre}</Link>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{[a.tipoOrganizacion, lugar].filter(Boolean).join(' · ')}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell><EtiquetaEstado estilo={ESTILO_ESTADO_ALIADO[a.estadoGestion]}>{a.estadoGestion}</EtiquetaEstado></TableCell>
                <TableCell className="hidden lg:table-cell"><Persona nombre={nombrePersona(personas, a.responsable)} /></TableCell>
                <TableCell className="hidden md:table-cell">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Marcha icon={Handshake} cantidad={marcha?.oportunidades ?? 0} etiqueta={(marcha?.oportunidades ?? 0) === 1 ? 'oportunidad en curso' : 'oportunidades en curso'} />
                    <Marcha icon={FolderKanban} cantidad={marcha?.proyectos ?? 0} etiqueta={(marcha?.proyectos ?? 0) === 1 ? 'proyecto o convenio en ejecución' : 'proyectos o convenios en ejecución'} />
                    <Marcha icon={ListChecks} cantidad={marcha?.vencidos ?? 0} etiqueta={(marcha?.vencidos ?? 0) === 1 ? 'compromiso vencido' : 'compromisos vencidos'} alerta />
                  </div>
                </TableCell>
                <TableCell>
                  {ultima ? (
                    <p className={cn('text-sm', sinContactoLargo ? 'font-medium text-amber-700 dark:text-amber-300' : 'text-foreground')} title={fechaCorta(ultima)}>
                      {diasEntre(ultima, hoy) === 0 ? 'Hoy' : `Hace ${dias(diasEntre(ultima, hoy))}`}
                    </p>
                  ) : <p className="text-sm text-amber-700 dark:text-amber-300">Sin contacto</p>}
                  {proximo && plazoProximo && (
                    <p className={cn('mt-0.5 text-xs', plazoProximo.tono === 'vencido' ? 'font-semibold text-destructive' : 'text-muted-foreground')} title={fechaCorta(proximo.fecha)}>
                      Seguimiento: {plazoProximo.texto.toLowerCase()}
                    </p>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <RedCampusPagina
      cargando={cargando}
      resumen={permisos.puedeLeer && aliados.length > 0 && (
        <KpiGrid>
          <KpiCard
            icon={MapPin} label="Ciudades con presencia" value={cifras.ciudades} indice={0}
            contexto={cifras.paises > 0 ? `en ${plural(cifras.paises, 'país', 'países')}` : undefined}
          />
          <KpiCard
            icon={Handshake} label="Aliados con oportunidad en curso" value={cifras.conOportunidad} indice={1}
            progreso={cifras.vigentes > 0 ? { porcentaje: pct(cifras.conOportunidad, cifras.vigentes), etiqueta: `de ${cifras.vigentes}` } : undefined}
          />
          <KpiCard
            icon={FolderKanban} label="Aliados con proyecto en ejecución" value={cifras.conProyecto} indice={2}
            progreso={cifras.vigentes > 0 ? { porcentaje: pct(cifras.conProyecto, cifras.vigentes), etiqueta: `de ${cifras.vigentes}` } : undefined}
          />
        </KpiGrid>
      )}
      filtros={(
        <>
          <FiltrosDesplegable
            activos={(busqueda.trim() ? 1 : 0) + (filtroEstado !== 'todos' ? 1 : 0) + (filtroTipo !== 'todos' ? 1 : 0)}
            onLimpiar={() => { setBusqueda(''); setFiltroEstado('todos'); setFiltroTipo('todos'); }}
          >
            <CampoFiltro etiqueta="Buscar">
              <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Nombre, sector o territorio…" ancho="completo" />
            </CampoFiltro>
            <CampoFiltro etiqueta="Estado">
              <SelectorFiltro
                valor={filtroEstado} onChange={setFiltroEstado} valorTodos="todos" todos="Todos los estados" etiqueta="Filtrar por estado" ancho="w-full"
                opciones={[{ value: 'Activo', label: 'Activos' }, { value: 'Potencial', label: 'Potenciales' }, { value: 'Inactivo', label: 'Inactivos' }]}
              />
            </CampoFiltro>
            <CampoFiltro etiqueta="Tipo de organización">
              <SelectorFiltro valor={filtroTipo} onChange={setFiltroTipo} valorTodos="todos" todos="Todos los tipos" etiqueta="Filtrar por tipo" opciones={TIPOS_ORGANIZACION.map((t) => ({ value: t, label: t }))} ancho="w-full" />
            </CampoFiltro>
          </FiltrosDesplegable>
        </>
      )}
      acciones={permisos.escribe.aliados && (
        <Button type="button" onClick={() => setCrearAbierto(true)} className="h-10 gap-1.5 text-sm shadow-xs">
          <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo aliado
        </Button>
      )}
      aviso={!permisos.escribe.aliados && permisos.puedeLeer && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {textoSoloLecturaRedCampus('los aliados', permisos.funcion)}{permisos.soloLoSuyo ? ' Ves los aliados donde eres responsable o integras el equipo.' : ''}
        </p>
      )}
      extras={<AliadoDialog open={crearAbierto} onOpenChange={setCrearAbierto} onCreado={(id) => navigate(`/red-campus/aliados/${id}`)} />}
    >
      {contenido}
    </RedCampusPagina>
  );
}
