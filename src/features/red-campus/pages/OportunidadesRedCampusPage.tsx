import { useMemo, useState } from 'react';
import { Handshake, Kanban, Plus, Table as TablaIcono } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EmptyState } from '@/components/shared/EmptyState';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { EsqueletoKanban, EsqueletoTabla } from '@/components/shared/esqueleto/Esqueletos';
import { toast } from '@/lib/toast';
import { CambioEtapaDialog } from '../components/CambioEtapaDialog';
import { Persona } from '../components/comunes/Persona';
import { ProgresoEtapa } from '../components/comunes/ProgresoEtapa';
import { LogoAliado } from '../components/comunes/LogoAliado';
import { RedCampusPagina } from '../components/comunes/RedCampusPagina';
import { DetalleOportunidadDialog } from '../components/DetalleOportunidadDialog';
import { InteraccionDialog } from '../components/InteraccionDialog';
import { MotivoDialog } from '../components/MotivoDialog';
import { OportunidadDialog } from '../components/OportunidadDialog';
import { RedCampusPipelineKanban } from '../components/RedCampusPipelineKanban';
import { ESTILO_CIERRE_RED_CAMPUS, ESTILO_ETAPA_RED_CAMPUS } from '../data/estilosRedCampus';
import { cambiarEstadoCierreOportunidad, cambiarEtapaOportunidad, contextoRequisitos, eliminarOportunidad } from '../data/oportunidadesStore';
import type { OportunidadRedCampus } from '../data/redCampusData';
import { diasEntre, ultimaDeOportunidad } from '../data/seguimientoRedCampus';
import { useAliados, useInteracciones, useOportunidades } from '../hooks/useDatosRedCampus';
import { textoSoloLecturaRedCampus, usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { DIAS_SIN_SEGUIMIENTO_RED_CAMPUS, ESTADOS_CIERRE_RED_CAMPUS, ETAPAS_RED_CAMPUS, type EstadoCierreRedCampus, type EtapaRedCampus } from '../reglas/etapas';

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

  const hoy = useMemo(() => new Date(), []);
  /** Días desde el último contacto de cada oportunidad (su última interacción o la de su aliado); null si nunca hubo. */
  const diasSinContacto = useMemo(() => {
    const mapa = new Map<string, number | null>();
    for (const o of oportunidades) {
      const ultima = ultimaDeOportunidad(o, interacciones);
      mapa.set(o.id, ultima ? diasEntre(ultima, hoy) : null);
    }
    return mapa;
  }, [oportunidades, interacciones, hoy]);
  const textoContacto = (id: string) => { const d = diasSinContacto.get(id); return d == null ? 'Sin contacto' : d === 0 ? 'Hoy' : `Hace ${d} ${d === 1 ? 'día' : 'días'}`; };

  const contenido = !permisos.puedeLeer ? (
    <EmptyState icon={<Handshake />} title="Sin acceso a las oportunidades" description="Tu usuario no tiene una función asignada en Red Campus. Pídesela al líder del área." />
  ) : vista === 'tablero' ? (
    <RedCampusPipelineKanban
      oportunidades={filtradas}
      nombreDe={nombreDe}
      puedeMover={permisos.escribe.oportunidades}
      diasSinContacto={(o) => diasSinContacto.get(o.id) ?? null}
      onSelectOportunidad={(o) => setSeleccionadaId(o.id)}
      onCambiarEtapa={(op, etapa) => setCambioEtapa({ op, etapa })}
    />
  ) : filtradas.length === 0 ? (
    <EmptyState icon={<Handshake />} title="No hay oportunidades" description={oportunidades.length === 0 ? 'Aún no hay oportunidades registradas.' : 'Ninguna coincide con los filtros.'} />
  ) : (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Oportunidad</TableHead>
            <TableHead>Etapa</TableHead>
            <TableHead className="hidden lg:table-cell">Responsable</TableHead>
            <TableHead className="hidden md:table-cell">Último contacto</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtradas.map((o) => {
            const dias = diasSinContacto.get(o.id) ?? null;
            const inactiva = o.estadoCierre !== 'Activa';
            return (
              <TableRow key={o.id} className="cursor-pointer" onClick={() => setSeleccionadaId(o.id)}>
                <TableCell className="max-w-[420px]">
                  <div className="flex items-center gap-3">
                    <LogoAliado nombre={o.aliadoNombre} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{o.nombre}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{[o.aliadoNombre, o.tipoAlianza].filter(Boolean).join(' · ')}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <EtiquetaEstado estilo={ESTILO_ETAPA_RED_CAMPUS[o.etapa].badge}>{o.etapa}</EtiquetaEstado>
                    {inactiva && <EtiquetaEstado estilo={ESTILO_CIERRE_RED_CAMPUS[o.estadoCierre]}>{o.estadoCierre}</EtiquetaEstado>}
                  </div>
                  <ProgresoEtapa etapa={o.etapa} className="mt-2" />
                </TableCell>
                <TableCell className="hidden lg:table-cell"><Persona nombre={nombreDe(o.responsable)} /></TableCell>
                <TableCell className="hidden md:table-cell">
                  {!inactiva && (
                    <span className={dias === null || dias >= DIAS_SIN_SEGUIMIENTO_RED_CAMPUS ? 'text-sm font-medium text-amber-700 dark:text-amber-300' : 'text-sm text-foreground'}>{textoContacto(o.id)}</span>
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
      esqueletoContenido={vista === 'tablero' ? <EsqueletoKanban columnas={4} /> : <EsqueletoTabla filas={8} columnas={4} />}
      filtros={(
        <>
          <div className="flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs" role="group" aria-label="Vista">
            <Button type="button" size="sm" variant={vista === 'tablero' ? 'default' : 'ghost'} className="h-8 gap-1.5 px-3 text-sm" aria-pressed={vista === 'tablero'} onClick={() => setVista('tablero')}>
              <Kanban className="h-4 w-4" aria-hidden="true" /> Tablero
            </Button>
            <Button type="button" size="sm" variant={vista === 'lista' ? 'default' : 'ghost'} className="h-8 gap-1.5 px-3 text-sm" aria-pressed={vista === 'lista'} onClick={() => setVista('lista')}>
              <TablaIcono className="h-4 w-4" aria-hidden="true" /> Lista
            </Button>
          </div>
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
        </>
      )}
      acciones={permisos.escribe.oportunidades && (
        <Button type="button" onClick={() => setCrearAbierto(true)} disabled={!puedeCrear} title={!puedeCrear ? 'Primero crea un aliado' : undefined} className="h-10 gap-1.5 text-sm shadow-xs">
          <Plus className="h-4 w-4" aria-hidden="true" /> Nueva oportunidad
        </Button>
      )}
      aviso={!permisos.escribe.oportunidades && permisos.puedeLeer && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">{textoSoloLecturaRedCampus('las oportunidades', permisos.funcion)}</p>
      )}
      extras={(
        <>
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
        </>
      )}
    >
      {contenido}
    </RedCampusPagina>
  );
}
