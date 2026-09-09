import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Paperclip, Upload, Trash2, History, Lock, ChevronDown, ChevronUp, HardDriveUpload } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS, FILE_SIZE_LIMITS, formatFileSizeMB } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { puedeAprobarDocumentoTechLeap } from '@/lib/permissions';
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
} from '../data/documentosFormalizacionData';
import {
  useDocumentosFormalizacion,
  crearDocumentoFormalizacion,
  subirNuevaVersionDocumento,
  cambiarEstadoDocumentoFormalizacion,
  eliminarDocumentoFormalizacion,
} from '../data/documentosFormalizacionStore';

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
  const documentos = useDocumentosFormalizacion(entidadId);
  // Función asignada a quien está logueado (§9.1/§9.2) — determina qué tipos de documento
  // puede aprobar/rechazar. Ver puedeAprobarDocumentoTechLeap() en lib/permissions.ts.
  const miFuncion = allowedUsers.find((u) => u.email.toLowerCase() === responsable.toLowerCase())?.funcionTechLeap;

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

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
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
    if (
      (nuevoEstado === 'Aprobado' || nuevoEstado === 'Rechazado') &&
      !puedeAprobarDocumentoTechLeap(roles, miFuncion, AREA_APROBADORA_POR_TIPO[doc.tipo])
    ) {
      toast.error('No autorizado', {
        description: `Este documento requiere la función "${AREA_APROBADORA_POR_TIPO[doc.tipo]}" para aprobarlo o rechazarlo.`,
      });
      return;
    }
    try {
      await cambiarEstadoDocumentoFormalizacion(doc.id, nuevoEstado, responsable);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al cambiar el estado', { description: message });
    }
  };

  const confirmEliminar = async () => {
    if (!eliminarTarget) return;
    try {
      await eliminarDocumentoFormalizacion(eliminarTarget);
      toast.success('Documento eliminado');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar el documento', { description: message });
      throw err;
    }
  };

  return (
    <div className="flex flex-col gap-3 text-xs">
      <form onSubmit={handleCrear} className="flex flex-col gap-2 rounded-lg border border-border bg-card p-2.5 shadow-sm">
        <div className="flex gap-2">
          <Select value={tipo} onValueChange={(v) => setTipo(v as TipoDocumentoFormalizacion)}>
            <SelectTrigger className="h-8 w-[170px] shrink-0 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TIPOS_DOCUMENTO_FORMALIZACION.map((t) => <SelectItem key={t} value={t} className="text-xs">{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre del documento" maxLength={TEXT_LIMITS.titulo} className="h-8 flex-1 text-xs" />
        </div>
        <div className="flex items-center gap-2">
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
          <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 text-xs" onClick={() => nuevoFileInputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            {archivo ? archivo.name : 'Adjuntar archivo'}
          </Button>
          {archivo && (
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 text-xs" disabled={subiendoADrive} onClick={handleSubirADrive} title="Sube una copia aparte a tu Google Drive, sin reemplazar el almacenamiento del CRM">
              <HardDriveUpload className="h-3.5 w-3.5" />
              {subiendoADrive ? 'Subiendo...' : 'Subir también a Drive'}
            </Button>
          )}
          <Button type="submit" size="sm" className="h-7 ml-auto text-xs" disabled={creando}>
            {creando ? 'Guardando...' : 'Agregar documento'}
          </Button>
        </div>
      </form>

      <div className="flex flex-col gap-2 max-h-[320px] overflow-y-auto pr-1">
        {documentos.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">Todavía no hay documentos de formalización.</p>
        ) : (
          documentos.map((doc) => {
            const estilo = ESTADO_DOCUMENTO_FORMALIZACION_STYLES[doc.estado];
            const bloqueado = ESTADOS_DOCUMENTO_BLOQUEADOS.includes(doc.estado);
            const ultimaVersion = doc.versiones[0];
            const expandido = expandidoId === doc.id;
            return (
              <div key={doc.id} className="rounded-lg border border-border bg-card p-2.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground truncate">{doc.nombre}</p>
                    <p className="text-[10px] text-muted-foreground">{doc.tipo} · aprueba {AREA_APROBADORA_POR_TIPO[doc.tipo]} · v{ultimaVersion?.version}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {bloqueado && <Lock className="h-3 w-3 text-muted-foreground" />}
                    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold', estilo.badge)}>{doc.estado}</span>
                    <button type="button" onClick={() => setExpandidoId(expandido ? null : doc.id)} className="text-muted-foreground hover:text-foreground transition-colors" title="Ver versiones">
                      {expandido ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                    <button type="button" onClick={() => { setEliminarTarget(doc); setEliminarOpen(true); }} className="text-muted-foreground hover:text-destructive transition-colors" title="Eliminar documento">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {ultimaVersion && (
                  <a href={ultimaVersion.url} target="_blank" rel="noopener noreferrer" className="mt-1.5 flex items-center gap-1.5 text-primary hover:underline">
                    <Paperclip className="h-3 w-3 shrink-0" />
                    <span className="truncate">{ultimaVersion.nombreArchivo}</span>
                  </a>
                )}

                <div className="mt-2 flex items-center gap-2">
                  <Select value={doc.estado} onValueChange={(v) => handleCambiarEstado(doc, v as EstadoDocumentoFormalizacion)}>
                    <SelectTrigger className="h-7 flex-1 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ESTADOS_DOCUMENTO_FORMALIZACION.map((e) => {
                        const requiereAprobacion = e === 'Aprobado' || e === 'Rechazado';
                        const funcionRequerida = AREA_APROBADORA_POR_TIPO[doc.tipo];
                        const bloqueado = requiereAprobacion && !puedeAprobarDocumentoTechLeap(roles, miFuncion, funcionRequerida);
                        return (
                          <SelectItem key={e} value={e} disabled={bloqueado} className="text-xs">
                            {e}{bloqueado ? ` (requiere ${funcionRequerida})` : ''}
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
                    className="h-7 shrink-0 gap-1.5 text-xs"
                    disabled={bloqueado || subiendoVersionId === doc.id}
                    title={bloqueado ? `No admite nuevas versiones en estado "${doc.estado}"` : 'Subir nueva versión'}
                    onClick={() => versionFileInputRefs.current[doc.id]?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {subiendoVersionId === doc.id ? 'Subiendo...' : 'Nueva versión'}
                  </Button>
                </div>

                {expandido && (
                  <div className="mt-2 flex flex-col gap-1.5 rounded-md border border-border bg-muted/30 p-2">
                    <p className="flex items-center gap-1 text-[10px] font-semibold uppercase text-muted-foreground">
                      <History className="h-3 w-3" /> Historial de versiones
                    </p>
                    {doc.versiones.map((v) => (
                      <div key={v.version} className="text-[11px]">
                        <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">v{v.version} — {v.nombreArchivo}</a>
                        <span className="text-muted-foreground"> · {v.subidoPor} · {new Date(v.fecha).toLocaleString('es-CO')}</span>
                        {v.comentario && <p className="italic text-muted-foreground">"{v.comentario}"</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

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
