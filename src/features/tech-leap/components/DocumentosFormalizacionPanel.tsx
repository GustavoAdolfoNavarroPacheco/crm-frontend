import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Paperclip, Upload, Trash2, History, Lock, ChevronDown, HardDriveUpload, FileText, X } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS, FILE_SIZE_LIMITS, formatFileSizeMB } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { subirArchivoDrive } from '@/services/googleWorkspaceService';
import { useGoogleWorkspaceAction } from '../hooks/useGoogleWorkspaceAction';
import {
  DocumentoFormalizacion,
  EstadoDocumentoFormalizacion,
  ESTADOS_DOCUMENTO_FORMALIZACION,
  ESTADO_DOCUMENTO_FORMALIZACION_STYLES,
  ESTADOS_DOCUMENTO_BLOQUEADOS,
  TipoDocumentoFormalizacion,
  TIPOS_DOCUMENTO_FORMALIZACION,
  AREA_APROBADORA_POR_TIPO,
  EntidadDocumentoFormalizacion,
  puedeCambiarEstadoDocumentoFormalizacion,
  ESTADOS_APROBATORIOS,
} from '../data/documentosFormalizacionData';
import {
  useDocumentosFormalizacion,
  crearDocumentoFormalizacion,
  subirNuevaVersionDocumento,
  cambiarEstadoDocumentoFormalizacion,
  eliminarDocumentoFormalizacion,
} from '../data/documentosFormalizacionStore';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';

interface DocumentosFormalizacionPanelProps {
  entidadTipo: EntidadDocumentoFormalizacion;
  entidadId: string;
  entidadNombre: string;
}

// Ninguno de los dos <input type="file"> de este panel tenía `accept` ni validación de tamaño —
// cualquier archivo, de cualquier tamaño, subía directo a Storage. Cotizaciones/propuestas y
// acuerdos/contratos son casi siempre PDF/Word/Excel (a veces una imagen del documento firmado
// escaneado), así que se acota a esos formatos con el mismo tope de 15 MB ya usado en otros
// adjuntos del CRM (FormacionForm.tsx, hoja de vida de Candidato).
const EXTENSIONES_DOCUMENTO_ACEPTADAS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png'];
const ACCEPT_DOCUMENTO = '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png';

function validarArchivoFormalizacion(file: File): string | null {
  const extension = file.name.toLowerCase().split('.').pop() ?? '';
  if (!EXTENSIONES_DOCUMENTO_ACEPTADAS.includes(extension)) {
    return 'Formato no permitido. Solo PDF, Word, Excel o imagen (JPG/PNG).';
  }
  if (file.size > FILE_SIZE_LIMITS.documento) {
    return `El archivo pesa ${formatFileSizeMB(file.size)}; el máximo permitido es ${formatFileSizeMB(FILE_SIZE_LIMITS.documento)}.`;
  }
  return null;
}

/** Panel reutilizable de Documentos de formalización (§5.7 de la especificación) — se embebe
 * en Oportunidad (cotizaciones/propuestas) y Vinculación (acuerdos/contratos). */
export function DocumentosFormalizacionPanel({ entidadTipo, entidadId, entidadNombre }: DocumentosFormalizacionPanelProps) {
  const { currentUser, roles } = useAuth();
  const { allowedUsers } = useData();
  const { ejecutar } = useGoogleWorkspaceAction();
  const responsable = currentUser?.email || 'Sistema';
  // Quien redacta o aprueba documentos de formalización (Comercial, Administrativa/Jurídica, Líderes). Sin permiso no se suscribe.
  const puedeVer = usePermisosSensiblesTechLeap().documentosFormalizacion;
  const documentos = useDocumentosFormalizacion(entidadId, puedeVer);
  // Función asignada a quien está logueado (§9.1/§9.2) — determina qué tipos de documento
  // puede aprobar/rechazar. Ver puedeAprobarDocumentoTechLeap() en lib/permissions.ts.
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === responsable.toLowerCase())?.funcionTechLeap;
  // G-03: un documento bloqueado (aprobado, pendiente de firma o firmado) solo lo tocan quien aprueba su tipo o los Líderes.
  const puedeTocarDocumento = (doc: DocumentoFormalizacion) => puedeCambiarEstadoDocumentoFormalizacion({ estadoActual: doc.estado, nuevoEstado: doc.estado, tipo: doc.tipo }, roles, miFuncion);
  const nombreDe = (correo: string) => allowedUsers.find((u) => u.email.toLowerCase() === correo.toLowerCase())?.nombre || correo;

  const [tipo, setTipo] = useState<TipoDocumentoFormalizacion>('Cotización');
  const [nombre, setNombre] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [creando, setCreando] = useState(false);
  const [subiendoADrive, setSubiendoADrive] = useState(false);
  const nuevoFileInputRef = useRef<HTMLInputElement>(null);

  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const [subiendoVersionId, setSubiendoVersionId] = useState<string | null>(null);
  const versionFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [eliminarTarget, setEliminarTarget] = useState<DocumentoFormalizacion | null>(null);
  const [eliminarOpen, setEliminarOpen] = useState(false);

  const handleCrear = async () => {
    if (!nombre.trim() || !archivo) {
      toast.error('Ponle un nombre al documento y adjunta el archivo.');
      return;
    }
    setCreando(true);
    try {
      await crearDocumentoFormalizacion({ entidadTipo, entidadId, entidadNombre, tipo, nombre: nombre.trim(), file: archivo, subidoPor: responsable });
      toast.success('Documento agregado');
      setNombre('');
      setArchivo(null);
      if (nuevoFileInputRef.current) nuevoFileInputRef.current.value = '';
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al agregar el documento', { description: message });
    } finally {
      setCreando(false);
    }
  };

  // Sube el mismo archivo YA seleccionado localmente a Google Drive del usuario (§7) — es una
  // copia aparte, independiente de Firebase Storage: no reemplaza el flujo existente ni queda
  // referenciada en el documento de Firestore, solo aparece en el Drive del usuario.
  const handleSubirADrive = async () => {
    if (!archivo) return;
    setSubiendoADrive(true);
    try {
      const resultado = await ejecutar((token) => subirArchivoDrive(token, archivo, { nombre: nombre.trim() || archivo.name }));
      if (!resultado) return; // token expirado — ya se mostró el toast de reconectar
      toast.success('Copia subida a Google Drive', {
        action: { label: 'Ver en Drive', onClick: () => window.open(resultado.webViewLink, '_blank', 'noopener,noreferrer') },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo subir a Drive', { description: message });
    } finally {
      setSubiendoADrive(false);
    }
  };

  const handleSubirVersion = async (doc: DocumentoFormalizacion, file: File) => {
    setSubiendoVersionId(doc.id);
    try {
      await subirNuevaVersionDocumento(doc, file, responsable);
      toast.success('Nueva versión subida');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al subir la nueva versión', { description: message });
    } finally {
      setSubiendoVersionId(null);
      const input = versionFileInputRefs.current[doc.id];
      if (input) input.value = '';
    }
  };

  const handleCambiarEstado = async (doc: DocumentoFormalizacion, nuevoEstado: EstadoDocumentoFormalizacion) => {
    if (!puedeCambiarEstadoDocumentoFormalizacion({ estadoActual: doc.estado, nuevoEstado, tipo: doc.tipo }, roles, miFuncion)) {
      toast.error('No autorizado', {
        description: ESTADOS_DOCUMENTO_BLOQUEADOS.includes(doc.estado)
          ? `El documento está en "${doc.estado}": solo quien aprueba ${doc.tipo} ("${AREA_APROBADORA_POR_TIPO[doc.tipo]}") o los Líderes puede cambiarlo.`
          : `Este cambio requiere la función "${AREA_APROBADORA_POR_TIPO[doc.tipo]}".`,
      });
      return;
    }
    try {
      await cambiarEstadoDocumentoFormalizacion(doc, nuevoEstado, responsable);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al cambiar el estado', { description: message });
    }
  };

  const confirmEliminar = async () => {
    if (!eliminarTarget) return;
    try {
      await eliminarDocumentoFormalizacion(eliminarTarget, responsable);
      toast.success('Documento eliminado');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar el documento', { description: message });
      throw err;
    }
  };


  const quitarArchivo = () => {
    setArchivo(null);
    if (nuevoFileInputRef.current) nuevoFileInputRef.current.value = '';
  };

  if (!puedeVer) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        Solo quien redacta o aprueba documentos de formalización los ve.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* div, no <form>: este panel se embebe dentro del <form> de FormularioDialogo (un <form> anidado es HTML inválido). */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <p className="text-sm font-medium text-foreground">Agregar documento</p>
        <div className="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)]">
          <Select value={tipo} onValueChange={(v) => setTipo(v as TipoDocumentoFormalizacion)}>
            <SelectTrigger className={CONTROL_SELECT} aria-label="Tipo de documento"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TIPOS_DOCUMENTO_FORMALIZACION.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleCrear(); } }}
            placeholder="Nombre del documento"
            aria-label="Nombre del documento"
            maxLength={TEXT_LIMITS.titulo}
            className={CONTROL}
          />
        </div>
        <input
          ref={nuevoFileInputRef}
          type="file"
          accept={ACCEPT_DOCUMENTO}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const error = validarArchivoFormalizacion(file);
            if (error) {
              toast.error('Archivo no válido', { description: error });
              if (nuevoFileInputRef.current) nuevoFileInputRef.current.value = '';
              return;
            }
            setArchivo(file);
          }}
        />
        {archivo ? (
          <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2 animate-in fade-in-0 motion-reduce:animate-none">
            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-foreground">{archivo.name}</p>
              <p className="text-xs text-muted-foreground">{formatFileSizeMB(archivo.size)}</p>
            </div>
            <button
              type="button"
              onClick={quitarArchivo}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Quitar archivo"
              title="Quitar archivo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => nuevoFileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Adjuntar archivo
            <span className="text-xs">· PDF, Word, Excel o imagen, máx. {formatFileSizeMB(FILE_SIZE_LIMITS.documento)}</span>
          </button>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {archivo && (
            <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" disabled={subiendoADrive} onClick={handleSubirADrive} title="Sube una copia aparte a tu Google Drive, sin reemplazar el almacenamiento del CRM">
              <HardDriveUpload className="h-3.5 w-3.5" aria-hidden="true" />
              {subiendoADrive ? 'Subiendo...' : 'Subir también a Drive'}
            </Button>
          )}
          <Button type="button" size="sm" className="h-9" disabled={creando} onClick={() => void handleCrear()}>
            {creando ? 'Guardando...' : 'Agregar documento'}
          </Button>
        </div>
      </div>

      {documentos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <FileText className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Todavía no hay documentos de formalización.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {documentos.length === 1 ? '1 documento' : `${documentos.length} documentos`}
          </p>
          {documentos.map((doc, indice) => {
            const estilo = ESTADO_DOCUMENTO_FORMALIZACION_STYLES[doc.estado];
            const bloqueado = ESTADOS_DOCUMENTO_BLOQUEADOS.includes(doc.estado);
            const ultimaVersion = doc.versiones[0];
            const expandido = expandidoId === doc.id;
            return (
              <div
                key={doc.id}
                className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/20 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards motion-reduce:animate-none"
                style={{ animationDelay: `${Math.min(indice, 10) * 30}ms` }}
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-medium text-foreground" title={doc.nombre}>{doc.nombre}</p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {bloqueado && <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-label="Bloqueado" />}
                        <span className={cn('inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium', estilo.badge)}>{doc.estado}</span>
                        <button
                          type="button"
                          onClick={() => { setEliminarTarget(doc); setEliminarOpen(true); }}
                          disabled={!puedeTocarDocumento(doc)}
                          className="rounded-md p-1 text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                          aria-label={`Eliminar documento ${doc.nombre}`}
                          title={puedeTocarDocumento(doc) ? 'Eliminar documento' : 'Solo quien aprueba este tipo o los Líderes puede eliminar un documento bloqueado'}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {doc.tipo} · aprueba {AREA_APROBADORA_POR_TIPO[doc.tipo]} · v{ultimaVersion?.version}
                    </p>
                    {ultimaVersion && (
                      <a href={ultimaVersion.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex max-w-full items-center gap-1.5 text-xs text-primary hover:underline">
                        <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{ultimaVersion.nombreArchivo}</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <Select value={doc.estado} onValueChange={(v) => handleCambiarEstado(doc, v as EstadoDocumentoFormalizacion)}>
                    <SelectTrigger className={cn(CONTROL_SELECT, 'h-9 min-w-[180px] flex-1 sm:max-w-[240px]')} aria-label={`Estado de ${doc.nombre}`} disabled={!puedeTocarDocumento(doc)}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ESTADOS_DOCUMENTO_FORMALIZACION.map((e) => {
                        const noPermitido = !puedeCambiarEstadoDocumentoFormalizacion({ estadoActual: doc.estado, nuevoEstado: e, tipo: doc.tipo }, roles, miFuncion);
                        const requiereAprobacion = ESTADOS_APROBATORIOS.includes(e);
                        return (
                          <SelectItem key={e} value={e} disabled={noPermitido}>
                            {e}{noPermitido && requiereAprobacion ? ` (requiere ${AREA_APROBADORA_POR_TIPO[doc.tipo]})` : ''}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  <input
                    ref={(el) => { versionFileInputRefs.current[doc.id] = el; }}
                    type="file"
                    accept={ACCEPT_DOCUMENTO}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const error = validarArchivoFormalizacion(f);
                      if (error) {
                        toast.error('Archivo no válido', { description: error });
                        const input = versionFileInputRefs.current[doc.id];
                        if (input) input.value = '';
                        return;
                      }
                      handleSubirVersion(doc, f);
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1.5"
                    disabled={bloqueado || subiendoVersionId === doc.id}
                    title={bloqueado ? `No admite nuevas versiones en estado "${doc.estado}"` : 'Subir nueva versión'}
                    onClick={() => versionFileInputRefs.current[doc.id]?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {subiendoVersionId === doc.id ? 'Subiendo...' : 'Nueva versión'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="ml-auto h-9 gap-1.5 text-muted-foreground"
                    aria-expanded={expandido}
                    onClick={() => setExpandidoId(expandido ? null : doc.id)}
                  >
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    {doc.versiones.length === 1 ? '1 versión' : `${doc.versiones.length} versiones`}
                    <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-200', expandido && 'rotate-180')} aria-hidden="true" />
                  </Button>
                </div>

                {expandido && (
                  <ol className="relative ml-1.5 mt-3 border-l border-border animate-in fade-in-0 slide-in-from-top-1 motion-reduce:animate-none">
                    {doc.versiones.map((v, i) => (
                      <li key={v.version} className="relative pb-3 pl-5 text-xs last:pb-0">
                        <span className={cn('absolute left-[-5px] top-1 h-2.5 w-2.5 rounded-full border-2 border-card', i === 0 ? 'bg-primary' : 'bg-muted-foreground/40')} aria-hidden="true" />
                        <a href={v.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">v{v.version} — {v.nombreArchivo}</a>
                        <p className="mt-0.5 text-xs text-muted-foreground">{nombreDe(v.subidoPor)} · {new Date(v.fecha).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
                        {v.comentario && <p className="mt-1 italic text-muted-foreground">“{v.comentario}”</p>}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={eliminarOpen}
        onOpenChange={(o) => { if (!o) setEliminarOpen(false); }}
        title="Eliminar documento"
        description={`¿Estás seguro de eliminar "${eliminarTarget?.nombre}" y todas sus versiones? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={confirmEliminar}
      />
    </div>
  );
}
