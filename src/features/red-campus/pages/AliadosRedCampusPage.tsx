import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EmptyState } from '@/components/shared/EmptyState';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';
import { cn } from '@/lib/utils';
import { AliadoDialog } from '../components/AliadoDialog';
import { ESTILO_ESTADO_ALIADO } from '../data/estilosRedCampus';
import { ESTADOS_ALIADO, TIPOS_ORGANIZACION, type AliadoRedCampus } from '../data/redCampusData';
import { diasEntre, seguimientosProgramados, ultimaInteraccionPorAliado } from '../data/seguimientoRedCampus';
import { useAliados, useInteracciones } from '../hooks/useDatosRedCampus';
import { textoSoloLecturaRedCampus, usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';

function territorio(a: AliadoRedCampus): string {
  return [a.ciudad, a.region, a.pais].filter(Boolean).join(', ') || '—';
}

export default function AliadosRedCampusPage() {
  const navigate = useNavigate();
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { datos: aliados, cargando } = useAliados();
  const { datos: interacciones } = useInteracciones();

  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');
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

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <FiltrosDesplegable
            activos={(busqueda.trim() ? 1 : 0) + (filtroTipo !== 'todos' ? 1 : 0) + (filtroEstado !== 'todos' ? 1 : 0)}
            onLimpiar={() => { setBusqueda(''); setFiltroTipo('todos'); setFiltroEstado('todos'); }}
          >
            <CampoFiltro etiqueta="Buscar">
              <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Nombre, sector o territorio…" ancho="completo" />
            </CampoFiltro>
            <CampoFiltro etiqueta="Tipo de organización">
              <SelectorFiltro valor={filtroTipo} onChange={setFiltroTipo} valorTodos="todos" todos="Todos los tipos" etiqueta="Filtrar por tipo" opciones={TIPOS_ORGANIZACION.map((t) => ({ value: t, label: t }))} ancho="w-full" />
            </CampoFiltro>
            <CampoFiltro etiqueta="Estado de gestión">
              <SelectorFiltro valor={filtroEstado} onChange={setFiltroEstado} valorTodos="todos" todos="Todos los estados" etiqueta="Filtrar por estado" opciones={ESTADOS_ALIADO.map((s) => ({ value: s, label: s }))} ancho="w-full" />
            </CampoFiltro>
          </FiltrosDesplegable>
          {permisos.escribe.aliados && (
            <Button type="button" onClick={() => setCrearAbierto(true)} className="h-10 gap-1.5 text-sm shadow-xs">
              <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo aliado
            </Button>
          )}
        </div>
      </StickyToolbar>

      {!permisos.escribe.aliados && permisos.puedeLeer && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {textoSoloLecturaRedCampus('los aliados', permisos.funcion)}{permisos.soloLoSuyo ? ' Ves los aliados donde eres responsable o integras el equipo.' : ''}
        </p>
      )}

      {cargando ? (
        <EsqueletoTabla filas={8} columnas={6} />
      ) : !permisos.puedeLeer ? (
        <EmptyState icon={<Building2 />} title="Sin acceso a los aliados" description="Tu usuario no tiene una función asignada en Red Campus. Pídesela al líder del área." />
      ) : filtrados.length === 0 ? (
        <EmptyState icon={<Building2 />} title="No hay aliados" description={aliados.length === 0 ? 'Aún no hay aliados registrados.' : 'Ninguno coincide con los filtros.'} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Aliado</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Territorio</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Responsable</TableHead>
                <TableHead>Último contacto</TableHead>
                <TableHead>Próximo seguimiento</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtrados.map((a) => {
                const ultima = ultimas.get(a.id);
                const proximo = proximos.get(a.id);
                return (
                  <TableRow key={a.id} className="cursor-pointer" onClick={() => navigate(`/red-campus/aliados/${a.id}`)}>
                    <TableCell className="font-medium">{a.nombre}</TableCell>
                    <TableCell>{a.tipoOrganizacion}</TableCell>
                    <TableCell>{territorio(a)}</TableCell>
                    <TableCell><span className={cn('inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold', ESTILO_ESTADO_ALIADO[a.estadoGestion])}>{a.estadoGestion}</span></TableCell>
                    <TableCell>{nombrePersona(personas, a.responsable)}</TableCell>
                    <TableCell>{ultima ? `${ultima} (hace ${diasEntre(ultima, hoy)} d)` : <span className="text-muted-foreground">Sin contacto</span>}</TableCell>
                    <TableCell>
                      {proximo ? (
                        <span className={cn(proximo.dias < 0 && 'font-semibold text-destructive')}>
                          {proximo.fecha}{proximo.dias < 0 ? ` (vencido hace ${-proximo.dias} d)` : proximo.dias === 0 ? ' (hoy)' : ` (en ${proximo.dias} d)`}
                        </span>
                      ) : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <AliadoDialog open={crearAbierto} onOpenChange={setCrearAbierto} onCreado={(id) => navigate(`/red-campus/aliados/${id}`)} />
    </div>
  );
}
