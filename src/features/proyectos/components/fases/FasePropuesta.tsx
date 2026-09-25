import { useState, useEffect, useRef, type ReactNode } from 'react';
import { Trash2, FileText, CheckCircle2, Presentation, HandCoins, UploadCloud, ExternalLink, X, type LucideIcon } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { useData } from '@/contexts/DataContext';
import { Proyecto, PropuestaData } from '@/types';
import { NUMERIC_LIMITS, clampNumber, validarArchivoPdf, FECHA_HISTORICA_MIN, dateInputMaxYearsFromNow } from '@/lib/validation';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { CampoFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { cn } from '@/lib/utils';
import { PieFase, TarjetaFase } from './TarjetaFase';

interface FasePropuestaProps {
  proyecto: Proyecto;
}

export function FasePropuesta({ proyecto }: FasePropuestaProps) {
  const { updateProyecto, uploadFile } = useData();
  const { toast } = useToast();

  const [pdfArchivos, setPdfArchivos] = useState<string[]>(
    proyecto.propuesta?.pdfArchivos ||
    (proyecto.propuesta?.pdfArchivo ? [proyecto.propuesta.pdfArchivo] : [])
  );
  const [costoAproximado, setCostoAproximado] = useState(proyecto.propuesta?.costoAproximado || 0);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [comercialArchivos, setComercialArchivos] = useState<string[]>(proyecto.propuesta?.archivosComercial || []);
  const [selectedComercialFiles, setSelectedComercialFiles] = useState<File[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const initialDate = proyecto.fechasFases?.['propuesta']
    ? new Date(proyecto.fechasFases['propuesta']).toISOString().split('T')[0]
    : '';
  const [phaseDate, setPhaseDate] = useState(initialDate);

  useEffect(() => {
    setPdfArchivos(
      proyecto.propuesta?.pdfArchivos ||
      (proyecto.propuesta?.pdfArchivo ? [proyecto.propuesta.pdfArchivo] : [])
    );
    setComercialArchivos(proyecto.propuesta?.archivosComercial || []);
    setCostoAproximado(proyecto.propuesta?.costoAproximado || 0);
    const newDate = proyecto.fechasFases?.['propuesta']
      ? new Date(proyecto.fechasFases['propuesta']).toISOString().split('T')[0]
      : '';
    setPhaseDate(newDate);
  }, [proyecto.id, proyecto.propuesta, proyecto.fechasFases]);

  const cleanFileName = (path: string) => {
    try {
      const decodedPath = decodeURIComponent(path);
      const fileName = decodedPath.split('/').pop()?.split('?')[0] || 'Archivo';
      return fileName.replace(/^(propuesta|comercial)_\d+_/, '');
    } catch (error) {
      return path.split('/').pop()?.split('?')[0] || 'Archivo';
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      let updatedPdfArchivos = [...pdfArchivos];
      let updatedComercialArchivos = [...comercialArchivos];

      if (selectedFiles.length > 0) {
        const uploadedUrls = await Promise.all(selectedFiles.map(async (file) => {
          const path = `proyectos/${proyecto.id}/propuesta_${Date.now()}_${file.name}`;
          return await uploadFile(file, path);
        }));
        updatedPdfArchivos = [...updatedPdfArchivos, ...uploadedUrls];
      }

      if (selectedComercialFiles.length > 0) {
        const uploadedUrls = await Promise.all(selectedComercialFiles.map(async (file) => {
          const path = `proyectos/${proyecto.id}/comercial_${Date.now()}_${file.name}`;
          return await uploadFile(file, path);
        }));
        updatedComercialArchivos = [...updatedComercialArchivos, ...uploadedUrls];
      }

      const propuesta: PropuestaData = {
        tipo: 'tecnica',
        pdfArchivos: updatedPdfArchivos,
        pdfArchivo: updatedPdfArchivos[0] || undefined,
        archivosComercial: updatedComercialArchivos,
        costoAproximado: costoAproximado,
      };

      const now = new Date();
      const dateToSave = phaseDate ? (() => {
        const [y, m, d] = phaseDate.split('-').map(Number);
        return new Date(y, m - 1, d);
      })() : undefined;

      await updateProyecto(proyecto.id, {
        propuesta,
        valorAproximado: costoAproximado,
        fechasFases: {
          ...proyecto.fechasFases,
          propuesta: dateToSave as Date
        },
        metadataFases: {
          ...proyecto.metadataFases,
          propuesta: {
            ...proyecto.metadataFases?.['propuesta'],
            lastUpdated: now
          }
        },
        faseActual: 'propuesta',
        etapaActual: 'START',
        faseGuardada: 'propuesta',
        etapaGuardada: 'START'
      });

      toast({
        title: "Fase actualizada",
        description: phaseDate
          ? "La propuesta ha sido guardada."
          : "La fecha de la propuesta ha sido eliminada."
      });

      setSelectedFiles([]);
      setSelectedComercialFiles([]);

      setPdfArchivos(updatedPdfArchivos);
      setComercialArchivos(updatedComercialArchivos);
    } catch (error) {
      console.error('Error saving propuesta:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo guardar la propuesta."
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveSavedFile = (index: number) => {
    setPdfArchivos(prev => prev.filter((_, i) => i !== index));
  };

  const handleRemoveSavedComercialFile = (index: number) => {
    setComercialArchivos(prev => prev.filter((_, i) => i !== index));
  };

  const handleRemoveSelectedFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleRemoveSelectedComercialFile = (index: number) => {
    setSelectedComercialFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Valida y agrega PDFs (del selector o arrastrados) a los pendientes de un grupo.
  const agregarArchivos = (files: File[], grupo: 'tecnica' | 'comercial') => {
    if (files.length === 0) return;
    const invalido = files.map(f => validarArchivoPdf(f)).find(Boolean);
    if (invalido) {
      toast({ variant: "destructive", title: "Archivo no válido", description: invalido });
      return;
    }
    if (grupo === 'tecnica') setSelectedFiles(prev => [...prev, ...files]);
    else setSelectedComercialFiles(prev => [...prev, ...files]);
  };

  const pendientes = selectedFiles.length + selectedComercialFiles.length;

  return (
    <TarjetaFase
      icon={Presentation}
      titulo="Propuesta"
      descripcion="Documentos de la propuesta técnica y comercial, y el costo aproximado presentado al cliente."
      pie={
        <PieFase
          idFecha="fecha-propuesta"
          fecha={phaseDate}
          onFecha={setPhaseDate}
          fechaMin={FECHA_HISTORICA_MIN}
          fechaMax={dateInputMaxYearsFromNow(2)}
          ultimoGuardado={proyecto.metadataFases?.['propuesta']?.lastUpdated}
          onGuardar={handleSave}
          guardando={isSaving}
          textoGuardar={pendientes > 0 ? `Guardar y subir ${pendientes === 1 ? '1 archivo' : `${pendientes} archivos`}` : 'Guardar propuesta'}
        />
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <BloquePropuesta icon={FileText} titulo="Propuesta técnica" descripcion="Documento con la solución, arquitectura y alcance técnico.">
          <ListaDocumentos
            id="propuesta-tecnica"
            etiqueta="Documentos (PDF)"
            guardados={pdfArchivos}
            pendientes={selectedFiles}
            nombreDe={cleanFileName}
            onAgregar={(files) => agregarArchivos(files, 'tecnica')}
            onQuitarGuardado={handleRemoveSavedFile}
            onQuitarPendiente={handleRemoveSelectedFile}
            deshabilitado={isSaving}
          />
        </BloquePropuesta>

        <BloquePropuesta icon={HandCoins} titulo="Propuesta comercial" descripcion="Costo presentado al cliente y sus documentos comerciales.">
          <CampoFormulario id="costoAproximado" label="Costo aproximado" ayuda="Se guarda también como valor aproximado del proyecto.">
            <CurrencyInput
              id="costoAproximado"
              value={costoAproximado}
              onChange={(val) => setCostoAproximado(clampNumber(val, 0, NUMERIC_LIMITS.montoMaximo))}
              max={NUMERIC_LIMITS.montoMaximo}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
          <ListaDocumentos
            id="propuesta-comercial"
            etiqueta="Documentos comerciales (PDF)"
            guardados={comercialArchivos}
            pendientes={selectedComercialFiles}
            nombreDe={cleanFileName}
            onAgregar={(files) => agregarArchivos(files, 'comercial')}
            onQuitarGuardado={handleRemoveSavedComercialFile}
            onQuitarPendiente={handleRemoveSelectedComercialFile}
            deshabilitado={isSaving}
          />
        </BloquePropuesta>
      </div>
    </TarjetaFase>
  );
}

function BloquePropuesta({ icon: Icon, titulo, descripcion, children }: { icon: LucideIcon; titulo: string; descripcion: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/10 p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{titulo}</h3>
          <p className="text-xs text-muted-foreground">{descripcion}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

interface ListaDocumentosProps {
  id: string;
  etiqueta: string;
  guardados: string[];
  pendientes: File[];
  nombreDe: (url: string) => string;
  onAgregar: (files: File[]) => void;
  onQuitarGuardado: (indice: number) => void;
  onQuitarPendiente: (indice: number) => void;
  deshabilitado?: boolean;
}

/** Zona para arrastrar o elegir varios PDF, y la lista de lo guardado (abrir) y lo pendiente
 * (se sube al guardar la fase). Quitar un guardado también se aplica al guardar. */
function ListaDocumentos({ id, etiqueta, guardados, pendientes, nombreDe, onAgregar, onQuitarGuardado, onQuitarPendiente, deshabilitado }: ListaDocumentosProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const total = guardados.length + pendientes.length;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium leading-none text-foreground">{etiqueta}</label>
        {total > 0 && <span className="text-[11px] tabular-nums text-muted-foreground">{total === 1 ? '1 archivo' : `${total} archivos`}</span>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          onAgregar(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      <button
        id={id}
        type="button"
        disabled={deshabilitado}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          onAgregar(Array.from(e.dataTransfer.files ?? []));
        }}
        className={cn(
          'group flex w-full items-center gap-3 rounded-lg border-2 border-dashed px-4 py-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
          arrastrando ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/50 hover:bg-primary/[0.03]',
        )}
      >
        <UploadCloud className={cn('h-5 w-5 shrink-0 transition-colors', arrastrando ? 'text-primary' : 'text-muted-foreground group-hover:text-primary')} aria-hidden="true" />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-medium text-foreground">
            Arrastra los PDF aquí o <span className="text-primary">selecciónalos</span>
          </span>
          <span className="text-xs text-muted-foreground">Puedes agregar varios a la vez</span>
        </span>
      </button>

      {total > 0 && (
        <ul className="flex flex-col gap-1.5">
          {guardados.map((url, indice) => (
            <li key={`g-${url}-${indice}`} className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm font-medium text-foreground hover:text-primary hover:underline">
                  <span className="truncate" title={nombreDe(url)}>{nombreDe(url)}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                </a>
                <p className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Guardado
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onQuitarGuardado(indice)}
                disabled={deshabilitado}
                title="Quitar archivo (se aplica al guardar)"
                aria-label={`Quitar ${nombreDe(url)}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
          {pendientes.map((file, indice) => (
            <li key={`p-${file.name}-${indice}`} className="flex items-center gap-3 rounded-lg border border-dashed border-primary/40 bg-primary/[0.03] px-3 py-2 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground" title={file.name}>{file.name}</p>
                <p className="text-[11px] text-primary">Pendiente · se sube al guardar · {(file.size / 1024 / 1024).toLocaleString('es-CO', { maximumFractionDigits: 1 })} MB</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onQuitarPendiente(indice)}
                disabled={deshabilitado}
                title="Quitar archivo seleccionado"
                aria-label={`Quitar ${file.name}`}
              >
                <X className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
