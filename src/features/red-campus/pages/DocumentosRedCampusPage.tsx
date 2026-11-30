import { useMemo, useState } from 'react';
import { FileCheck2, FileText, FileWarning, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable, SelectorFiltro } from '@/components/shared/filtros/ControlesFiltro';
import { EmptyState } from '@/components/shared/EmptyState';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { pct } from '@/components/shared/metricas/formatos';
import { DocumentoDialog } from '../components/DocumentoDialog';
import { DocumentosLista } from '../components/DocumentosLista';
import { RedCampusPagina } from '../components/comunes/RedCampusPagina';
import { useAliados, useDocumentos, useProyectos } from '../hooks/useDatosRedCampus';
import { textoSoloLecturaRedCampus, usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { ESTADOS_DOCUMENTO_RED_CAMPUS, puedeAprobarDocumentoRedCampus, TIPOS_DOCUMENTO_RED_CAMPUS } from '../reglas/documentos';

/**
 * Documentos de Red Campus: lo que cada persona puede leer, con sus versiones, su estado y su aprobación. Quien aprueba (Dirección Financiera, Dirección
 * Académica o el Líder) encuentra aquí lo que espera su aprobación; quien redacta, lo suyo. Cada quien ve solo los tipos que las reglas le dejan leer.
 */
export default function DocumentosRedCampusPage() {
  const permisos = usePermisosRedCampus();
  const { datos: documentos, cargando } = useDocumentos();
  const { datos: aliados } = useAliados();
  const { datos: proyectos } = useProyectos();

  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [soloPorAprobar, setSoloPorAprobar] = useState(false);
  const [crearAbierto, setCrearAbierto] = useState(false);

  const { roles, funcion } = permisos;
  const porAprobar = useMemo(() => documentos.filter((d) => d.estado === 'En revisión' && puedeAprobarDocumentoRedCampus(d.tipo, roles, funcion)), [documentos, roles, funcion]);

  // Lo que la lista no resume: cuántos documentos ya están formalizados (aprobados o firmados) y cuántos se crearon sin que se suba su archivo.
  const cifras = useMemo(() => ({
    formalizados: documentos.filter((d) => d.estado === 'Aprobado' || d.estado === 'Firmado').length,
    sinArchivo: documentos.filter((d) => d.versiones.length === 0).length,
  }), [documentos]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (soloPorAprobar ? porAprobar : documentos).filter((d) => {
      if (filtroTipo !== 'todos' && d.tipo !== filtroTipo) return false;
      if (filtroEstado !== 'todos' && d.estado !== filtroEstado) return false;
      return !q || d.nombre.toLowerCase().includes(q) || d.aliadoNombre.toLowerCase().includes(q) || (d.proyectoNombre ?? '').toLowerCase().includes(q);
    });
  }, [documentos, porAprobar, soloPorAprobar, busqueda, filtroTipo, filtroEstado]);

  const puedeLeer = permisos.lee.documentos;

  const contenido = !puedeLeer ? (
    <EmptyState icon={<FileText />} title="Sin acceso a los documentos" description="Tu usuario no tiene una función asignada en Red Campus que lea documentos. Pídesela al líder del área." />
  ) : filtrados.length === 0 ? (
    <EmptyState icon={<FileText />} title="No hay documentos" description={documentos.length === 0 ? 'Aún no hay documentos registrados.' : 'Ninguno coincide con los filtros.'} />
  ) : (
    <DocumentosLista documentos={filtrados} aliados={aliados} proyectos={proyectos} mostrarAliado />
  );

  return (
    <RedCampusPagina
      cargando={cargando}
      resumen={puedeLeer && documentos.length > 0 && (
        <KpiGrid>
          <KpiCard
            icon={FileCheck2} label="Documentos formalizados" value={cifras.formalizados} indice={0}
            progreso={{ porcentaje: pct(cifras.formalizados, documentos.length), etiqueta: `de ${documentos.length}` }}
            contexto="Aprobados o firmados"
          />
          <KpiCard
            icon={FileWarning} label="Sin archivo" value={cifras.sinArchivo} indice={1}
            contexto={cifras.sinArchivo === 0 ? 'Todos tienen su archivo' : 'Creados, falta subir la versión'}
          />
        </KpiGrid>
      )}
      filtros={(
        <FiltrosDesplegable
          activos={(busqueda.trim() ? 1 : 0) + (filtroTipo !== 'todos' ? 1 : 0) + (filtroEstado !== 'todos' ? 1 : 0) + (soloPorAprobar ? 1 : 0)}
          onLimpiar={() => { setBusqueda(''); setFiltroTipo('todos'); setFiltroEstado('todos'); setSoloPorAprobar(false); }}
        >
          <CampoFiltro etiqueta="Buscar">
            <BuscadorFiltro valor={busqueda} onChange={setBusqueda} placeholder="Nombre, aliado o proyecto…" ancho="completo" />
          </CampoFiltro>
          {(porAprobar.length > 0 || soloPorAprobar) && (
            <CampoFiltro etiqueta="Aprobación">
              <SelectorFiltro
                valor={soloPorAprobar ? 'aprobar' : 'todos'} onChange={(v) => setSoloPorAprobar(v === 'aprobar')} valorTodos="todos" todos="Todos los documentos" etiqueta="Filtrar por aprobación" ancho="w-full"
                opciones={[{ value: 'aprobar', label: 'Esperan mi aprobación' }]}
              />
            </CampoFiltro>
          )}
          <CampoFiltro etiqueta="Tipo">
            <SelectorFiltro valor={filtroTipo} onChange={setFiltroTipo} valorTodos="todos" todos="Todos los tipos" etiqueta="Filtrar por tipo" opciones={TIPOS_DOCUMENTO_RED_CAMPUS.map((t) => ({ value: t, label: t }))} ancho="w-full" />
          </CampoFiltro>
          <CampoFiltro etiqueta="Estado">
            <SelectorFiltro valor={filtroEstado} onChange={setFiltroEstado} valorTodos="todos" todos="Todos los estados" etiqueta="Filtrar por estado" opciones={ESTADOS_DOCUMENTO_RED_CAMPUS.map((e) => ({ value: e, label: e }))} ancho="w-full" />
          </CampoFiltro>
        </FiltrosDesplegable>
      )}
      acciones={permisos.documentos.puedeCrear && (
        <Button type="button" onClick={() => setCrearAbierto(true)} className="h-10 gap-1.5 text-sm shadow-xs">
          <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo documento
        </Button>
      )}
      aviso={!permisos.documentos.puedeCrear && puedeLeer && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {textoSoloLecturaRedCampus('los documentos', funcion)}
          {permisos.soloLoSuyo ? ' Ves los documentos de lo que eres responsable o integras el equipo.' : ''}
          {!permisos.soloLoSuyo && !permisos.accesoTotal && funcion && funcion !== 'Líder' ? ' Ves los tipos de documento que tu función aprueba.' : ''}
        </p>
      )}
      extras={<DocumentoDialog open={crearAbierto} onOpenChange={setCrearAbierto} aliados={aliados} proyectos={proyectos} />}
    >
      {contenido}
    </RedCampusPagina>
  );
}
