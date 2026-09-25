import { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Loader2, ListChecks, FileText, Paperclip, X, ExternalLink, AlertCircle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CampoFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { useData } from '@/contexts/DataContext';
import { Proyecto, AlcanceItem } from '@/types';
import { cn, formatCurrency } from '@/lib/utils';
import { TEXT_LIMITS, NUMERIC_LIMITS, validarArchivoPdf, FECHA_HISTORICA_MIN, dateInputMaxYearsFromNow } from '@/lib/validation';
import { PieFase, TarjetaFase } from './TarjetaFase';

interface FaseAlcancesProps {
  proyecto: Proyecto;
}

export function FaseAlcances({ proyecto }: FaseAlcancesProps) {
  const { updateProyecto, uploadFile } = useData();
  const { toast } = useToast();
  const [newAlcance, setNewAlcance] = useState({ descripcion: '', costo: 0, pdfArchivo: '' });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [addingAlcance, setAddingAlcance] = useState(false);
  const [isSavingPhase, setIsSavingPhase] = useState(false);
  // "Falta la descripción" solo después de intentar agregar.
  const [intentado, setIntentado] = useState(false);
  const [eliminar, setEliminar] = useState<AlcanceItem | null>(null);
  const [recienAgregado, setRecienAgregado] = useState<string | null>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const descripcionRef = useRef<HTMLInputElement>(null);

  const initialDate = proyecto.fechasFases?.['alcances']
    ? new Date(proyecto.fechasFases['alcances']).toISOString().split('T')[0]
    : '';
  const [phaseDate, setPhaseDate] = useState(initialDate);

  // Sync state with props when proyecto changes
  useEffect(() => {
    const newDate = proyecto.fechasFases?.['alcances']
      ? new Date(proyecto.fechasFases['alcances']).toISOString().split('T')[0]
      : '';
    setPhaseDate(newDate);
  }, [proyecto.id, proyecto.fechasFases]);

  // El resaltado del alcance recién agregado se apaga solo.
  useEffect(() => {
    if (!recienAgregado) return;
    const t = setTimeout(() => setRecienAgregado(null), 2400);
    return () => clearTimeout(t);
  }, [recienAgregado]);

  const handleSavePhase = async () => {
    const dateToSave = phaseDate ? (() => {
      const [y, m, d] = phaseDate.split('-').map(Number);
      return new Date(y, m - 1, d);
    })() : undefined;

    const now = new Date();
    setIsSavingPhase(true);
    try {
      await updateProyecto(proyecto.id, {
        fechasFases: {
          ...proyecto.fechasFases,
          alcances: dateToSave as Date
        },
        metadataFases: {
          ...(proyecto.metadataFases || {}),
          alcances: {
            ...proyecto.metadataFases?.['alcances'],
            lastUpdated: now
          }
        },
        faseActual: 'alcances',
        etapaActual: 'START',
        faseGuardada: 'alcances',
        etapaGuardada: 'START'
      });

      toast({
        title: "Fase actualizada",
        description: phaseDate
          ? "La fase de alcances ha sido marcada como completada."
          : "La fase de alcances ha sido desmarcada."
      });
    } catch (error) {
      console.error('Error saving phase:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo guardar la fase de alcances."
      });
    } finally {
      setIsSavingPhase(false);
    }
  };

  const handleAddAlcance = async () => {
    setIntentado(true);
    if (!newAlcance.descripcion.trim()) {
      descripcionRef.current?.focus();
      return;
    }

    setAddingAlcance(true);
    try {
      let pdfUrl = '';
      if (selectedFile) {
        const path = `proyectos/${proyecto.id}/alcances/${Date.now()}_${selectedFile.name.replace(/\s+/g, '_')}`;
        pdfUrl = await uploadFile(selectedFile, path);
      }

      const alcance: AlcanceItem = {
        id: Math.random().toString(36).substr(2, 9),
        descripcion: newAlcance.descripcion,
        costo: newAlcance.costo,
        pdfArchivo: pdfUrl || undefined,
      };

      await updateProyecto(proyecto.id, { alcances: [...(proyecto.alcances || []), alcance] });
      setNewAlcance({ descripcion: '', costo: 0, pdfArchivo: '' });
      setSelectedFile(null);
      setIntentado(false);
      setRecienAgregado(alcance.id);
      descripcionRef.current?.focus();
    } catch (error) {
      console.error('Error adding alcance:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo agregar el alcance."
      });
    } finally {
      setAddingAlcance(false);
    }
  };

  const handleDeleteAlcance = (id: string) => {
    updateProyecto(proyecto.id, {
      alcances: (proyecto.alcances || []).filter(a => a.id !== id)
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const error = validarArchivoPdf(file);
    if (error) {
      toast({ variant: "destructive", title: "Archivo no válido", description: error });
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
    setNewAlcance(prev => ({ ...prev, pdfArchivo: file.name }));
  };

  const quitarArchivo = () => {
    setSelectedFile(null);
    setNewAlcance(prev => ({ ...prev, pdfArchivo: '' }));
    if (archivoRef.current) archivoRef.current.value = '';
  };

  const alcances = proyecto.alcances || [];
  const total = alcances.reduce((sum, a) => sum + (a.costo || 0), 0);
  const faltaDescripcion = intentado && !newAlcance.descripcion.trim();

  return (
    <TarjetaFase
      icon={ListChecks}
      titulo="Alcances del proyecto"
      descripcion="Lista lo que incluye el proyecto, con su costo y, si aplica, el PDF de soporte."
      pie={
        <PieFase
          idFecha="fecha-alcances"
          fecha={phaseDate}
          onFecha={setPhaseDate}
          fechaMin={FECHA_HISTORICA_MIN}
          fechaMax={dateInputMaxYearsFromNow(2)}
          ultimoGuardado={proyecto.metadataFases?.['alcances']?.lastUpdated}
          onGuardar={handleSavePhase}
          guardando={isSavingPhase}
        />
      }
    >
      <div className="flex flex-col gap-5">
        {/* Agregar alcance: una sola fila (Enter en la descripción también agrega). */}
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">Agregar alcance</p>
          <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[minmax(0,1fr)_12rem_auto_auto]">
            <CampoFormulario id="alcance-descripcion" label="Descripción" requerido error={faltaDescripcion && 'Escribe qué incluye este alcance.'}>
              <Input
                ref={descripcionRef}
                id="alcance-descripcion"
                placeholder="Ej: Módulo de reportes"
                value={newAlcance.descripcion}
                onChange={(e) => setNewAlcance(prev => ({ ...prev, descripcion: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddAlcance();
                  }
                }}
                maxLength={TEXT_LIMITS.comentarioCorto}
                aria-invalid={faltaDescripcion}
                disabled={addingAlcance}
                className={CONTROL}
              />
            </CampoFormulario>
            <CampoFormulario id="alcance-costo" label="Costo">
              <CurrencyInput
                id="alcance-costo"
                value={newAlcance.costo}
                onChange={(val) => setNewAlcance(prev => ({ ...prev, costo: val }))}
                max={NUMERIC_LIMITS.montoMaximo}
                disabled={addingAlcance}
                className={cn(CONTROL, 'tabular-nums')}
              />
            </CampoFormulario>
            <CampoFormulario id="alcance-pdf" label="PDF (opcional)">
              <input ref={archivoRef} type="file" accept=".pdf" className="hidden" onChange={handleFileChange} />
              {selectedFile ? (
                <div className="flex h-10 max-w-[220px] items-center gap-2 rounded-md border border-primary/30 bg-primary/5 pl-3 pr-1 animate-in fade-in-0 zoom-in-95 duration-150">
                  <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground" title={selectedFile.name}>{selectedFile.name}</span>
                  <button
                    type="button"
                    onClick={quitarArchivo}
                    aria-label={`Quitar ${selectedFile.name}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <Button
                  id="alcance-pdf"
                  type="button"
                  variant="outline"
                  onClick={() => archivoRef.current?.click()}
                  disabled={addingAlcance}
                  className="h-10 gap-2 bg-card font-normal text-muted-foreground"
                >
                  <Paperclip className="h-4 w-4" />
                  Adjuntar PDF
                </Button>
              )}
            </CampoFormulario>
            {/* Mismo alto de etiqueta que los campos, para que el botón quede alineado. */}
            <div className="flex flex-col gap-1.5">
              <span className="hidden min-h-5 md:block" aria-hidden="true" />
              <Button onClick={handleAddAlcance} disabled={addingAlcance} className="h-10 gap-2">
                {addingAlcance ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Agregar
              </Button>
            </div>
          </div>
        </div>

        {/* Lista de alcances con su peso en el total. */}
        <div className="overflow-hidden rounded-xl border border-border">
          {alcances.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <ListChecks className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">Aún no hay alcances</p>
              <p className="text-xs text-muted-foreground">Agrega el primero con el formulario de arriba.</p>
            </div>
          ) : (
            <>
              <div className="hidden grid-cols-[2rem_minmax(0,1fr)_8rem_9rem_2.5rem] gap-3 border-b border-border bg-muted/30 px-4 py-2.5 text-xs font-medium text-muted-foreground sm:grid">
                <span>#</span>
                <span>Descripción</span>
                <span>Soporte</span>
                <span className="text-right">Costo</span>
                <span className="sr-only">Acciones</span>
              </div>
              <ul className="divide-y divide-border/70">
                {alcances.map((alcance, indice) => {
                  const peso = total > 0 ? ((alcance.costo || 0) / total) * 100 : 0;
                  return (
                    <li
                      key={alcance.id}
                      className={cn(
                        'group grid grid-cols-[2rem_minmax(0,1fr)_2.5rem] items-center gap-3 px-4 py-3 transition-colors duration-500 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards motion-reduce:animate-none sm:grid-cols-[2rem_minmax(0,1fr)_8rem_9rem_2.5rem]',
                        recienAgregado === alcance.id ? 'bg-primary/[0.06]' : 'hover:bg-muted/30',
                      )}
                      style={{ animationDelay: `${Math.min(indice, 10) * 30}ms`, animationDuration: '300ms' }}
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[11px] font-semibold tabular-nums text-muted-foreground">
                        {indice + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground" title={alcance.descripcion}>{alcance.descripcion}</p>
                        {total > 0 && (
                          <div className="mt-1.5 flex items-center gap-2" title={`${Math.round(peso)} % del total`}>
                            <div className="h-1 w-full max-w-[220px] overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-primary/40 transition-[width] duration-700 ease-out" style={{ width: `${peso}%` }} />
                            </div>
                            <span className="text-[11px] tabular-nums text-muted-foreground">{Math.round(peso)}%</span>
                          </div>
                        )}
                        {/* En móvil, soporte y costo van bajo la descripción. */}
                        <p className="mt-1 text-xs tabular-nums text-muted-foreground sm:hidden">{formatCurrency(alcance.costo || 0)}</p>
                      </div>
                      <div className="hidden sm:block">
                        {alcance.pdfArchivo ? (
                          <a
                            href={alcance.pdfArchivo}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Ver PDF
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground/60">Sin PDF</span>
                        )}
                      </div>
                      <span className="hidden text-right text-sm font-medium tabular-nums text-foreground sm:block">{formatCurrency(alcance.costo || 0)}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground opacity-100 transition-opacity hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                        onClick={() => setEliminar(alcance)}
                        title="Eliminar alcance"
                        aria-label={`Eliminar ${alcance.descripcion}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-border bg-primary/[0.04] px-4 py-3">
                <span className="text-sm text-muted-foreground">
                  Total · {alcances.length === 1 ? '1 alcance' : `${alcances.length} alcances`}
                </span>
                <span className="text-lg font-semibold tabular-nums text-primary">{formatCurrency(total)}</span>
              </div>
            </>
          )}
        </div>

        {alcances.some(a => !a.costo) && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Hay alcances sin costo: no suman al total.
          </p>
        )}
      </div>

      <ConfirmDialog
        open={!!eliminar}
        onOpenChange={(open) => { if (!open) setEliminar(null); }}
        title="Eliminar alcance"
        description={eliminar ? `¿Eliminar «${eliminar.descripcion}»${eliminar.costo ? ` (${formatCurrency(eliminar.costo)})` : ''}?` : ''}
        confirmLabel="Eliminar"
        onConfirm={() => { if (eliminar) handleDeleteAlcance(eliminar.id); }}
      />
    </TarjetaFase>
  );
}
