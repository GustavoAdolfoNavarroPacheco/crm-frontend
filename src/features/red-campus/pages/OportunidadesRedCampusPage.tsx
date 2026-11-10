import { useMemo, useState } from 'react';
import { Handshake, Kanban, Plus, Table as TablaIcono } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EmptyState } from '@/components/shared/EmptyState';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { EsqueletoKanban, EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { CambioEtapaDialog } from '../components/CambioEtapaDialog';
import { DetalleOportunidadDialog } from '../components/DetalleOportunidadDialog';
import { InteraccionDialog } from '../components/InteraccionDialog';
import { MotivoDialog } from '../components/MotivoDialog';
import { OportunidadDialog } from '../components/OportunidadDialog';
import { RedCampusPipelineKanban } from '../components/RedCampusPipelineKanban';
import { ESTILO_CIERRE_RED_CAMPUS, ESTILO_ETAPA_RED_CAMPUS } from '../data/estilosRedCampus';
import { cambiarEstadoCierreOportunidad, cambiarEtapaOportunidad, contextoRequisitos, eliminarOportunidad } from '../data/oportunidadesStore';
import type { OportunidadRedCampus } from '../data/redCampusData';
import { useAliados, useInteracciones, useOportunidades } from '../hooks/useDatosRedCampus';
import { textoSoloLecturaRedCampus, usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { ESTADOS_CIERRE_RED_CAMPUS, ETAPAS_RED_CAMPUS, type EstadoCierreRedCampus, type EtapaRedCampus } from '../reglas/etapas';

type Vista = 'tablero' | 'lista';

export default function OportunidadesRedCampusPage() {
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { datos: oportunidades, cargando } = useOportunidades();
  const { datos: aliados } = useAliados();
  const { datos: interacciones } = useInteracciones();
  const nombreDe = (correo: string) => nombrePersona(personas, correo);

  const [vista, setVista] = useState<Vista>('tablero');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState('todas');
  const [filtroCierre, setFiltroCierre] = useState('todos');

  const [crearAbierto, setCrearAbierto] = useState(false);
  // Se guarda solo el id: el diálogo siempre lee la versión más reciente de la suscripción en vivo.
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [editando, setEditando] = useState<OportunidadRedCampus | null>(null);
  const [cambioEtapa, setCambioEtapa] = useState<{ op: OportunidadRedCampus; etapa: EtapaRedCampus } | null>(null);
  const [cierre, setCierre] = useState<{ op: OportunidadRedCampus; estado: EstadoCierreRedCampus } | null>(null);
  const [eliminando, setEliminando] = useState<OportunidadRedCampus | null>(null);
  const [registrandoEn, setRegistrandoEn] = useState<OportunidadRedCampus | null>(null);

  const seleccionada = seleccionadaId ? oportunidades.find((o) => o.id === seleccionadaId) ?? null : null;
  const aliadoDeRegistro = registrandoEn ? aliados.find((a) => a.id === registrandoEn.aliadoId) : undefined;

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return oportunidades.filter((o) => {
      if (filtroEtapa !== 'todas' && o.etapa !== filtroEtapa) return false;
      if (filtroCierre !== 'todos' && o.estadoCierre !== filtroCierre) return false;
      return !q || o.nombre.toLowerCase().includes(q) || o.aliadoNombre.toLowerCase().includes(q);
    });
  }, [oportunidades, busqueda, filtroEtapa, filtroCierre]);

  const puedeCrear = permisos.escribe.oportunidades && aliados.length > 0;

  return (
    <div className="flex min-w-fit flex-col gap-4">
      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs" role="group" aria-label="Vista">
            <Button type="button" size="sm" variant={vista === 'tablero' ? 'default' : 'ghost'} className="h-7 gap-1.5 px-3 text-xs" aria-pressed={vista === 'tablero'} onClick={() => setVista('tablero')}>
              <Kanban className="h-3.5 w-3.5" aria-hidden="true" /> Tablero
            </Button>
            <Button type="button" size="sm" variant={vista === 'lista' ? 'default' : 'ghost'} className="h-7 gap-1.5 px-3 text-xs" aria-pressed={vista === 'lista'} onClick={() => setVista('lista')}>
              <TablaIcono className="h-3.5 w-3.5" aria-hidden="true" /> Lista ({filtradas.length})
            </Button>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <FiltrosDesplegable
              activos={(busqueda.trim() ? 1 : 0) + (filtroEtapa !== 'todas' ? 1 : 0) + (filtroCierre !== 'todos' ? 1 : 0)}
              onLimpiar={() => { setBusqueda(''); setFiltroEtapa('todas'); setFiltroCierre('todos'); }}
            >
              <CampoFiltro etiqueta="Buscar">
                <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Oportunidad o aliado…" ancho="completo" />
              </CampoFiltro>
              <CampoFiltro etiqueta="Etapa">
                <SelectorFiltro valor={filtroEtapa} onChange={setFiltroEtapa} valorTodos="todas" todos="Todas las etapas" etiqueta="Filtrar por etapa" opciones={ETAPAS_RED_CAMPUS.map((e) => ({ value: e, label: e }))} ancho="w-full" />
              </CampoFiltro>
              <CampoFiltro etiqueta="Estado">
                <SelectorFiltro valor={filtroCierre} onChange={setFiltroCierre} valorTodos="todos" todos="Todos los estados" etiqueta="Filtrar por estado" opciones={ESTADOS_CIERRE_RED_CAMPUS.map((e) => ({ value: e, label: e }))} ancho="w-full" />
              </CampoFiltro>
            </FiltrosDesplegable>
            {permisos.escribe.oportunidades && (
              <Button type="button" onClick={() => setCrearAbierto(true)} disabled={!puedeCrear} title={!puedeCrear ? 'Primero crea un aliado' : undefined} className="h-10 gap-1.5 text-sm shadow-xs">
                <Plus className="h-4 w-4" aria-hidden="true" /> Nueva oportunidad
              </Button>
            )}
          </div>
        </div>
      </StickyToolbar>

      {!permisos.escribe.oportunidades && permisos.puedeLeer && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">{textoSoloLecturaRedCampus('las oportunidades', permisos.funcion)}</p>
      )}

      {cargando ? (
        vista === 'tablero' ? <EsqueletoKanban /> : <EsqueletoTabla filas={8} columnas={6} />
      ) : !permisos.puedeLeer ? (
        <EmptyState icon={<Handshake />} title="Sin acceso a las oportunidades" description="Tu usuario no tiene una función asignada en Red Campus. Pídesela al líder del área." />
      ) : vista === 'tablero' ? (
        <RedCampusPipelineKanban
          oportunidades={filtradas}
          nombreDe={nombreDe}
          puedeMover={permisos.escribe.oportunidades}
          onSelectOportunidad={(o) => setSeleccionadaId(o.id)}
          onCambiarEtapa={(op, etapa) => setCambioEtapa({ op, etapa })}
        />
      ) : filtradas.length === 0 ? (
        <EmptyState icon={<Handshake />} title="No hay oportunidades" description={oportunidades.length === 0 ? 'Aún no hay oportunidades registradas.' : 'Ninguna coincide con los filtros.'} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Oportunidad</TableHead>
                <TableHead>Aliado</TableHead>
                <TableHead>Etapa</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Responsable</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtradas.map((o) => (
                <TableRow key={o.id} className="cursor-pointer" onClick={() => setSeleccionadaId(o.id)}>
                  <TableCell className="font-medium">{o.nombre}</TableCell>
                  <TableCell>{o.aliadoNombre}</TableCell>
                  <TableCell><span className={cn('inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold', ESTILO_ETAPA_RED_CAMPUS[o.etapa].badge)}>{o.etapa}</span></TableCell>
                  <TableCell><span className={cn('inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold', ESTILO_CIERRE_RED_CAMPUS[o.estadoCierre])}>{o.estadoCierre}</span></TableCell>
                  <TableCell>{nombreDe(o.responsable)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <OportunidadDialog open={crearAbierto} onOpenChange={setCrearAbierto} aliados={aliados} />
      <OportunidadDialog open={!!editando} onOpenChange={(a) => { if (!a) setEditando(null); }} aliados={aliados} oportunidad={editando} />

      <DetalleOportunidadDialog
        open={!!seleccionada}
        onOpenChange={(a) => { if (!a) setSeleccionadaId(null); }}
        oportunidad={seleccionada}
        nombreDe={nombreDe}
        puedeEditar={permisos.escribe.oportunidades}
        puedeCerrar={permisos.puedeCerrar}
        puedeEliminar={permisos.puedeEliminar}
        puedeRegistrar={permisos.escribe.interacciones}
        onEditar={() => seleccionada && setEditando(seleccionada)}
        onRegistrarInteraccion={() => seleccionada && setRegistrandoEn(seleccionada)}
        onCambiarCierre={(estado) => seleccionada && setCierre({ op: seleccionada, estado })}
        onEliminar={() => seleccionada && setEliminando(seleccionada)}
      />

      <CambioEtapaDialog
        open={!!cambioEtapa}
        onOpenChange={(a) => { if (!a) setCambioEtapa(null); }}
        oportunidad={cambioEtapa?.op ?? null}
        nuevaEtapa={cambioEtapa?.etapa ?? null}
        contexto={cambioEtapa ? contextoRequisitos(cambioEtapa.op, interacciones) : { interacciones: 0, interaccionesFormales: 0 }}
        puedeOmitir={permisos.puedeOmitirRequisitos}
        onConfirmar={async (motivo, omitir) => {
          if (!cambioEtapa) return;
          await cambiarEtapaOportunidad(cambioEtapa.op, cambioEtapa.etapa, permisos.email, motivo, contextoRequisitos(cambioEtapa.op, interacciones), { omitirRequisitos: omitir && permisos.puedeOmitirRequisitos });
          toast.success(`Movida a «${cambioEtapa.etapa}»`);
        }}
      />

      <MotivoDialog
        open={!!cierre}
        onOpenChange={(a) => { if (!a) setCierre(null); }}
        titulo={cierre?.estado === 'Activa' ? 'Reabrir la oportunidad' : `${cierre?.estado === 'Pausada' ? 'Pausar' : cierre?.estado === 'Rechazada' ? 'Rechazar' : 'Cancelar'} la oportunidad`}
        descripcion={cierre ? `«${cierre.op.nombre}» conserva su etapa («${cierre.op.etapa}»).` : undefined}
        textoConfirmar={cierre?.estado === 'Activa' ? 'Reabrir' : cierre?.estado === 'Pausada' ? 'Pausar' : cierre?.estado === 'Rechazada' ? 'Rechazar' : 'Cancelar oportunidad'}
        etiquetaMotivo={cierre?.estado === 'Activa' ? 'Por qué se reabre' : 'Por qué'}
        onConfirmar={async (motivo) => {
          if (!cierre) return;
          await cambiarEstadoCierreOportunidad(cierre.op, cierre.estado, permisos.email, motivo);
          toast.success(cierre.estado === 'Activa' ? 'Oportunidad reabierta' : `Oportunidad ${cierre.estado.toLowerCase()}`);
        }}
      />

      <MotivoDialog
        open={!!eliminando}
        onOpenChange={(a) => { if (!a) setEliminando(null); }}
        titulo="Eliminar la oportunidad"
        descripcion={eliminando ? `«${eliminando.nombre}» se elimina; queda el registro de quién y por qué en el historial.` : undefined}
        textoConfirmar="Eliminar"
        onConfirmar={async (motivo) => {
          if (!eliminando) return;
          await eliminarOportunidad(eliminando, motivo, permisos.email);
          setSeleccionadaId(null);
          toast.success('Oportunidad eliminada');
        }}
      />

      {aliadoDeRegistro && (
        <InteraccionDialog
          open={!!registrandoEn}
          onOpenChange={(a) => { if (!a) setRegistrandoEn(null); }}
          aliado={aliadoDeRegistro}
          oportunidades={oportunidades.filter((o) => o.aliadoId === aliadoDeRegistro.id)}
          oportunidadInicialId={registrandoEn?.id}
        />
      )}
    </div>
  );
}
