import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EmptyState } from '@/components/shared/EmptyState';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { cn } from '@/lib/utils';
import { AliadoDialog } from '../components/AliadoDialog';
import { fechaCorta } from '../components/comunes/formatoRedCampus';
import { Persona } from '../components/comunes/Persona';
import { RedCampusPagina } from '../components/comunes/RedCampusPagina';
import { ESTILO_ESTADO_ALIADO } from '../data/estilosRedCampus';
import { TIPOS_ORGANIZACION, type AliadoRedCampus, type EstadoAliado } from '../data/redCampusData';
import { diasEntre, seguimientosProgramados, ultimaInteraccionPorAliado } from '../data/seguimientoRedCampus';
import { useAliados, useInteracciones } from '../hooks/useDatosRedCampus';
import { textoSoloLecturaRedCampus, usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { DIAS_SIN_SEGUIMIENTO_RED_CAMPUS } from '../reglas/etapas';

type FiltroEstado = 'todos' | EstadoAliado;

function territorio(a: AliadoRedCampus): string {
  return [a.ciudad, a.region, a.pais].filter(Boolean).join(', ');
}

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

export default function AliadosRedCampusPage() {
  const navigate = useNavigate();
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { datos: aliados, cargando } = useAliados();
  const { datos: interacciones } = useInteracciones();

  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');
  const [crearAbierto, setCrearAbierto] = useState(false);

  const hoy = useMemo(() => new Date(), []);
  const ultimas = useMemo(() => ultimaInteraccionPorAliado(interacciones), [interacciones]);
  const proximos = useMemo(() => new Map(seguimientosProgramados(interacciones, hoy).map((s) => [s.aliadoId, s])), [interacciones, hoy]);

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
            <TableHead>Último contacto</TableHead>
            <TableHead>Próximo seguimiento</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtrados.map((a) => {
            const ultima = ultimas.get(a.id);
            const proximo = proximos.get(a.id);
            const lugar = territorio(a);
            const sinContactoLargo = !ultima || diasEntre(ultima, hoy) >= DIAS_SIN_SEGUIMIENTO_RED_CAMPUS;
            return (
              <TableRow key={a.id} className="cursor-pointer" onClick={() => navigate(`/red-campus/aliados/${a.id}`)}>
                <TableCell className="max-w-[360px]">
                  <Link to={`/red-campus/aliados/${a.id}`} onClick={(e) => e.stopPropagation()} className="block truncate text-sm font-semibold text-foreground hover:text-primary hover:underline">{a.nombre}</Link>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{[a.tipoOrganizacion, lugar].filter(Boolean).join(' · ')}</p>
                </TableCell>
                <TableCell><EtiquetaEstado estilo={ESTILO_ESTADO_ALIADO[a.estadoGestion]}>{a.estadoGestion}</EtiquetaEstado></TableCell>
                <TableCell className="hidden lg:table-cell"><Persona nombre={nombrePersona(personas, a.responsable)} /></TableCell>
                <TableCell>
                  {ultima ? (
                    <span className={cn('text-sm', sinContactoLargo ? 'font-medium text-amber-700 dark:text-amber-300' : 'text-foreground')} title={fechaCorta(ultima)}>
                      {diasEntre(ultima, hoy) === 0 ? 'Hoy' : `Hace ${dias(diasEntre(ultima, hoy))}`}
                    </span>
                  ) : <span className="text-sm text-muted-foreground">Sin contacto</span>}
                </TableCell>
                <TableCell>
                  {proximo ? (
                    <span className={cn('text-sm', proximo.dias < 0 ? 'font-semibold text-destructive' : 'text-foreground')} title={fechaCorta(proximo.fecha)}>
                      {proximo.dias < 0 ? `Venció hace ${dias(-proximo.dias)}` : proximo.dias === 0 ? 'Hoy' : proximo.dias === 1 ? 'Mañana' : `En ${dias(proximo.dias)}`}
                    </span>
                  ) : <span className="text-sm text-muted-foreground">—</span>}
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
