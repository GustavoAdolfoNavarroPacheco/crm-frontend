import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightLeft, Download, FileText, History, Pencil, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { toast } from '@/lib/toast';
import { urlDeArchivo } from '../data/almacenamientoDocumentos';
import { eliminarDocumento } from '../data/documentosStore';
import { ESTILO_ESTADO_DOCUMENTO } from '../data/estilosRedCampus';
import type { AliadoRedCampus, DocumentoRedCampus, ProyectoRedCampus, VersionDocumentoRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { nombrePersona, useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import {
  estadosSiguientesDocumento, formatearTamano, funcionAprobadora, puedeEditarContenidoDocumentoRedCampus, puedeEliminarDocumentoRedCampus,
} from '../reglas/documentos';
import { DocumentoDialog } from './DocumentoDialog';
import { EstadoDocumentoDialog } from './EstadoDocumentoDialog';
import { MotivoDialog } from './MotivoDialog';
import { VersionDocumentoDialog } from './VersionDocumentoDialog';
import { fechaCorta } from './comunes/formatoRedCampus';
import { MenuAcciones, type AccionMenu } from './comunes/MenuAcciones';
import { GrupoFilas } from './comunes/RedCampusPagina';

interface DocumentosListaProps {
  documentos: DocumentoRedCampus[];
  aliados: AliadoRedCampus[];
  proyectos: ProyectoRedCampus[];
  /** Muestra el aliado (con enlace a su ficha si quien mira puede leer aliados) en cada documento: en la ficha del propio aliado sobra. */
  mostrarAliado?: boolean;
  vacio?: string;
}

/** Abre el archivo de una versión en otra pestaña. La dirección se pide en este momento: Storage comprueba entonces que la persona puede leerlo. */
async function abrirVersion(v: VersionDocumentoRedCampus): Promise<void> {
  try {
    window.open(await urlDeArchivo(v.ruta), '_blank', 'noopener,noreferrer');
  } catch (err) {
    console.error('Error al abrir el archivo:', err);
    toast.error('No se pudo abrir el archivo', { description: err instanceof Error ? err.message : 'Error desconocido' });
  }
}

/**
 * Los documentos en filas de dos líneas: nombre y estado; tipo, aliado y versión. Abrir la última versión es la única acción a la vista;
 * subir una versión, ver el historial, cambiar el estado, editar y eliminar van en «⋯». El detalle de cada versión (archivo, tamaño, quién y cuándo)
 * solo aparece al abrir el historial.
 */
export function DocumentosLista({ documentos, aliados, proyectos, mostrarAliado = false, vacio = 'No hay documentos.' }: DocumentosListaProps) {
  const permisos = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const { roles, funcion } = permisos;

  const [verVersiones, setVerVersiones] = useState<string | null>(null);
  const [aSubir, setASubir] = useState<DocumentoRedCampus | null>(null);
  const [aCambiar, setACambiar] = useState<DocumentoRedCampus | null>(null);
  const [enEdicion, setEnEdicion] = useState<DocumentoRedCampus | null>(null);
  const [aEliminar, setAEliminar] = useState<DocumentoRedCampus | null>(null);

  if (documentos.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{vacio}</p>;

  return (
    <>
      <GrupoFilas>
        {documentos.map((d) => {
          const ultima = d.versiones[0];
          const abiertas = verVersiones === d.id;
          const acciones: AccionMenu[] = [];
          if (d.versiones.length > 1) acciones.push({ id: 'versiones', etiqueta: abiertas ? `Ocultar las ${d.versiones.length} versiones de ${d.nombre}` : `Ver las ${d.versiones.length} versiones de ${d.nombre}`, icon: History, onSelect: () => setVerVersiones(abiertas ? null : d.id) });
          if (puedeEditarContenidoDocumentoRedCampus(d, roles, funcion)) {
            acciones.push({ id: 'subir', etiqueta: `Subir una versión de ${d.nombre}`, icon: Upload, onSelect: () => setASubir(d) });
          }
          if (estadosSiguientesDocumento(d, roles, funcion).length > 0) acciones.push({ id: 'estado', etiqueta: `Cambiar el estado de ${d.nombre}`, icon: ArrowRightLeft, onSelect: () => setACambiar(d) });
          if (puedeEditarContenidoDocumentoRedCampus(d, roles, funcion)) acciones.push({ id: 'editar', etiqueta: `Editar ${d.nombre}`, icon: Pencil, onSelect: () => setEnEdicion(d) });
          if (puedeEliminarDocumentoRedCampus(d, roles, funcion)) acciones.push({ id: 'eliminar', etiqueta: `Eliminar ${d.nombre}`, icon: Trash2, destructiva: true, onSelect: () => setAEliminar(d) });

          const aliado = mostrarAliado ? (permisos.puedeLeer ? <Link to={`/red-campus/aliados/${d.aliadoId}`} className="text-primary hover:underline">{d.aliadoNombre}</Link> : d.aliadoNombre) : null;
          const motivo = d.motivoEstado && (d.estado === 'Rechazado' || d.estado === 'Borrador' || d.estado === 'En revisión') ? d.motivoEstado : null;

          return (
            <li key={d.id} className="px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><FileText className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground" title={d.nombre}>{d.nombre}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                    <span>{d.tipo}</span>
                    {aliado && <><span aria-hidden="true">·</span>{aliado}</>}
                    {d.proyectoNombre && <><span aria-hidden="true">·</span><span>{d.proyectoNombre}</span></>}
                    <span aria-hidden="true">·</span>
                    <span>{ultima ? `Versión ${ultima.version}` : 'Sin archivo todavía'}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <EtiquetaEstado estilo={ESTILO_ESTADO_DOCUMENTO[d.estado]}>{d.estado}</EtiquetaEstado>
                  {ultima && (
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label={`Abrir la versión ${ultima.version} de ${d.nombre}`} title="Abrir la última versión" onClick={() => void abrirVersion(ultima)}>
                      <Download className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                  <MenuAcciones etiqueta={`Más acciones de ${d.nombre}`} acciones={acciones} />
                </div>
              </div>

              {(motivo || d.estado === 'En revisión') && (
                <p className="ml-12 mt-2 text-xs text-muted-foreground">
                  {d.estado === 'En revisión' && <>Lo aprueba {funcionAprobadora(d.tipo)}{motivo ? ' · ' : ''}</>}
                  {motivo}
                </p>
              )}

              {abiertas && (
                <ol className="ml-12 mt-3 flex flex-col gap-1.5 border-t border-border pt-3" aria-label={`Versiones de ${d.nombre}`}>
                  {d.versiones.map((v) => (
                    <li key={v.version} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="min-w-0 text-muted-foreground">
                        <span className="font-medium text-foreground">Versión {v.version}</span> · {v.nombreArchivo} ({formatearTamano(v.tamano)}) · {nombrePersona(personas, v.subidoPor)}, {fechaCorta(v.fecha)}
                        {v.comentario && <> · «{v.comentario}»</>}
                      </span>
                      <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" aria-label={`Abrir la versión ${v.version} de ${d.nombre}`} onClick={() => void abrirVersion(v)}>
                        <Download className="h-3 w-3" aria-hidden="true" /> Abrir
                      </Button>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </GrupoFilas>

      <VersionDocumentoDialog open={!!aSubir} onOpenChange={(abierto) => { if (!abierto) setASubir(null); }} documento={aSubir} />
      <EstadoDocumentoDialog open={!!aCambiar} onOpenChange={(abierto) => { if (!abierto) setACambiar(null); }} documento={aCambiar} />
      <DocumentoDialog open={!!enEdicion} onOpenChange={(abierto) => { if (!abierto) setEnEdicion(null); }} aliados={aliados} proyectos={proyectos} documento={enEdicion} />

      <MotivoDialog
        open={!!aEliminar}
        onOpenChange={(abierto) => { if (!abierto) setAEliminar(null); }}
        titulo="Eliminar el documento"
        descripcion={aEliminar ? `${aEliminar.nombre} y sus ${aEliminar.versiones.length} versión(es) se borran para siempre. Queda el registro de quién lo eliminó y por qué.` : undefined}
        textoConfirmar="Eliminar"
        onConfirmar={async (motivo) => {
          if (!aEliminar) return;
          await eliminarDocumento(aEliminar, motivo, permisos.email);
          toast.success('Documento eliminado');
        }}
      />
    </>
  );
}
