import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Paperclip, Upload, Trash2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  TEXT_LIMITS,
  EMAIL_MAX_LENGTH,
  CELULAR_MAX_LENGTH,
  FILE_SIZE_LIMITS,
  formatFileSizeMB,
  isValidEmail,
  isValidCelular,
} from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { Candidato } from '../data/candidatosData';
import {
  crearCandidatoTechLeap,
  actualizarCandidatoTechLeap,
  uploadHojaVidaCandidato,
  deleteHojaVidaCandidato,
  normalizeDocumento,
} from '../data/candidatosStore';
import { HistorialTimeline } from './HistorialTimeline';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';
import { EnviarCorreoDialog } from './EnviarCorreoDialog';

interface CandidatoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Si se pasa, el diálogo edita este candidato en vez de crear uno nuevo. */
  candidato?: Candidato | null;
}

const EMPTY_FORM = {
  nombreCompleto: '',
  documento: '',
  email: '',
  telefono: '',
  experiencia: '',
  habilidadesTecnicas: '',
  disponibilidad: '',
  resultadosEvaluacion: '',
  observaciones: '',
};

export function CandidatoDialog({ open, onOpenChange, candidato }: CandidatoDialogProps) {
  const { currentUser } = useAuth();
  const responsable = currentUser?.email || 'Sistema';
  const isEdit = !!candidato;

  const [form, setForm] = useState(EMPTY_FORM);
  // hojaVidaUrl/hojaVidaNombre reflejan la hoja de vida ya persistida (o su ausencia); un
  // archivo recién seleccionado vive en `pendingFile` y no toca Storage hasta guardar — así,
  // si el usuario cancela el diálogo, nunca se sube ni se borra nada de Storage (ver auditoría
  // del módulo: antes, adjuntar/quitar escribía en Storage al instante y "Cancelar" dejaba
  // archivos huérfanos o el documento apuntando a un archivo ya borrado).
  const [hojaVidaUrl, setHojaVidaUrl] = useState<string | undefined>();
  const [hojaVidaNombre, setHojaVidaNombre] = useState<string | undefined>();
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [enviarCorreoOpen, setEnviarCorreoOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Hoja de vida que tenía el candidato al abrir el diálogo — se usa para saber, después de
  // guardar con éxito, si hay que borrar el archivo anterior de Storage (fue quitado o
  // reemplazado). No es estado porque no debe cambiar mientras el diálogo está abierto.
  const originalHojaVidaUrlRef = useRef<string | undefined>(undefined);
  // Email/teléfono tal como venían guardados al abrir el diálogo — algunos candidatos ya
  // existentes tienen esos campos en formatos que la validación no aceptaría si se tecleasen
  // hoy. Solo se valida el formato cuando el usuario CAMBIA el valor, nunca contra el que ya
  // traía el registro — evita bloquear "Guardar Cambios" por un dato antiguo sin tocar (mismo
  // problema real encontrado en VacanteDialog.tsx).
  const cargadoRef = useRef({ email: '', telefono: '' });

  useEffect(() => {
    if (!open) return;
    if (candidato) {
      setForm({
        nombreCompleto: candidato.nombreCompleto,
        documento: candidato.documento,
        email: candidato.email ?? '',
        telefono: candidato.telefono ?? '',
        experiencia: candidato.experiencia,
        habilidadesTecnicas: candidato.habilidadesTecnicas,
        disponibilidad: candidato.disponibilidad,
        resultadosEvaluacion: candidato.resultadosEvaluacion ?? '',
        observaciones: candidato.observaciones ?? '',
      });
      setHojaVidaUrl(candidato.hojaVidaUrl);
      setHojaVidaNombre(candidato.hojaVidaNombre);
      originalHojaVidaUrlRef.current = candidato.hojaVidaUrl;
      cargadoRef.current = { email: candidato.email ?? '', telefono: candidato.telefono ?? '' };
    } else {
      setForm(EMPTY_FORM);
      setHojaVidaUrl(undefined);
      setHojaVidaNombre(undefined);
      originalHojaVidaUrlRef.current = undefined;
      cargadoRef.current = { email: '', telefono: '' };
    }
    setPendingFile(null);
  }, [open, candidato]);

  const handleSeleccionarHojaVida = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // El atributo `accept` del input es solo una sugerencia del selector de archivos del
    // sistema operativo — no bloquea nada (un archivo renombrado o arrastrado lo evade sin
    // problema). La extensión sí se revalida aquí; el tamaño nunca se validaba.
    const extension = file.name.toLowerCase().split('.').pop() ?? '';
    if (!['pdf', 'doc', 'docx'].includes(extension)) {
      toast.error('Formato no permitido', { description: 'Solo se aceptan archivos PDF, DOC o DOCX.' });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > FILE_SIZE_LIMITS.documento) {
      toast.error('Archivo demasiado grande', {
        description: `El archivo pesa ${formatFileSizeMB(file.size)}; el máximo permitido es ${formatFileSizeMB(FILE_SIZE_LIMITS.documento)}.`,
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setPendingFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleQuitarHojaVida = () => {
    if (pendingFile) {
      // Nunca se llegó a subir a Storage — no hay nada que borrar.
      setPendingFile(null);
      return;
    }
    setHojaVidaUrl(undefined);
    setHojaVidaNombre(undefined);
  };

  const emailInvalido = form.email.trim().length > 0 && form.email !== cargadoRef.current.email && !isValidEmail(form.email);
  const telefonoInvalido = form.telefono.trim().length > 0 && form.telefono !== cargadoRef.current.telefono && !isValidCelular(form.telefono);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombreCompleto.trim() || !form.documento.trim()) {
      toast.error('Por favor completa el nombre y el documento del candidato.');
      return;
    }
    if (emailInvalido || telefonoInvalido) {
      toast.error('Revisa los campos marcados en rojo antes de continuar.');
      return;
    }

    setLoading(true);
    try {
      let finalHojaVidaUrl = hojaVidaUrl;
      let finalHojaVidaNombre = hojaVidaNombre;

      if (pendingFile) {
        const docId = candidato?.id || normalizeDocumento(form.documento.trim());
        const subida = await uploadHojaVidaCandidato(pendingFile, docId);
        finalHojaVidaUrl = subida.url;
        finalHojaVidaNombre = subida.nombre;
      }

      const payload = {
        nombreCompleto: form.nombreCompleto.trim(),
        email: form.email.trim() || undefined,
        telefono: form.telefono.trim() || undefined,
        experiencia: form.experiencia.trim(),
        habilidadesTecnicas: form.habilidadesTecnicas.trim(),
        disponibilidad: form.disponibilidad.trim(),
        hojaVidaUrl: finalHojaVidaUrl,
        hojaVidaNombre: finalHojaVidaNombre,
        resultadosEvaluacion: form.resultadosEvaluacion.trim() || undefined,
        observaciones: form.observaciones.trim() || undefined,
      };

      if (isEdit && candidato) {
        await actualizarCandidatoTechLeap(candidato.id, payload, responsable);
        toast.success('Candidato actualizado');
      } else {
        await crearCandidatoTechLeap({ ...payload, documento: form.documento.trim() }, responsable);
        toast.success('Candidato agregado al banco de talento');
      }

      // Solo después de confirmar el guardado borramos la hoja de vida anterior (si se quitó
      // o se reemplazó) — así nunca queda el documento apuntando a un archivo ya eliminado.
      const originalUrl = originalHojaVidaUrlRef.current;
      if (originalUrl && originalUrl !== finalHojaVidaUrl) {
        await deleteHojaVidaCandidato(originalUrl);
      }

      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error(isEdit ? 'Error al actualizar el candidato' : 'Error al crear el candidato', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('max-h-[90vh] overflow-y-auto', isEdit ? 'max-w-4xl' : 'max-w-2xl')}>
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">{isEdit ? 'Editar Candidato' : 'Nuevo Candidato'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          {/* En edición, los campos del formulario van a la izquierda y Actividades/Historial a
              la derecha (en vez de apilados debajo) — mismo patrón aplicado en "Editar Vacante":
              sin este layout de 2 columnas, sumar esos dos paneles al fondo del formulario hacía
              imposible ver todo el diálogo sin scroll interno. En creación (sin esos paneles) se
              mantiene la columna única ya validada. */}
          <div className={cn('grid grid-cols-1 gap-4', isEdit && 'lg:grid-cols-2 lg:gap-6')}>
            <div className={cn('flex flex-col gap-4', isEdit && 'gap-3')}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Nombre completo *</Label>
                  <Input
                    required
                    value={form.nombreCompleto}
                    onChange={(e) => setForm((f) => ({ ...f, nombreCompleto: e.target.value }))}
                    placeholder="Ej: Juana Pérez Gómez"
                    maxLength={TEXT_LIMITS.nombreCorto}
                    className="h-9 text-xs md:text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Documento *</Label>
                  <Input
                    required
                    disabled={isEdit}
                    value={form.documento}
                    onChange={(e) => setForm((f) => ({ ...f, documento: e.target.value }))}
                    placeholder="Cédula / documento de identidad"
                    maxLength={TEXT_LIMITS.identificador}
                    className="h-9 text-xs md:text-xs disabled:opacity-70"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    Correo
                    {isEdit && candidato && form.email && !emailInvalido && (
                      <button type="button" onClick={() => setEnviarCorreoOpen(true)} className="text-primary hover:text-primary/80 transition-colors" title="Enviar correo por Gmail">
                        <Mail className="h-3 w-3" />
                      </button>
                    )}
                  </Label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="correo@ejemplo.com"
                    maxLength={EMAIL_MAX_LENGTH}
                    className={cn('h-9 text-xs md:text-xs', emailInvalido && 'border-destructive focus-visible:ring-destructive')}
                  />
                  {emailInvalido && <p className="mt-1 text-[11px] text-destructive">Correo inválido.</p>}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Teléfono</Label>
                  <Input
                    value={form.telefono}
                    onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                    placeholder="Ej: 300 123 4567"
                    maxLength={CELULAR_MAX_LENGTH}
                    className={cn('h-9 text-xs md:text-xs', telefonoInvalido && 'border-destructive focus-visible:ring-destructive')}
                  />
                  {telefonoInvalido && <p className="mt-1 text-[11px] text-destructive">Teléfono inválido (7 a 20 caracteres).</p>}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Disponibilidad</Label>
                  <Input
                    value={form.disponibilidad}
                    onChange={(e) => setForm((f) => ({ ...f, disponibilidad: e.target.value }))}
                    placeholder="Ej: Inmediata, 15 días, 30 días"
                    maxLength={TEXT_LIMITS.cargo}
                    className="h-9 text-xs md:text-xs"
                  />
                </div>
              </div>

              {/* Experiencia y Habilidades técnicas lado a lado (antes apiladas verticalmente). */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Experiencia</Label>
                  <Textarea
                    value={form.experiencia}
                    onChange={(e) => setForm((f) => ({ ...f, experiencia: e.target.value }))}
                    placeholder="Años de experiencia, roles anteriores, sectores..."
                    maxLength={TEXT_LIMITS.comentarioLargo}
                    className="text-xs min-h-[56px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Habilidades técnicas</Label>
                  <Textarea
                    value={form.habilidadesTecnicas}
                    onChange={(e) => setForm((f) => ({ ...f, habilidadesTecnicas: e.target.value }))}
                    placeholder="Tecnologías, herramientas, certificaciones, nivel de inglés..."
                    maxLength={TEXT_LIMITS.comentarioLargo}
                    className="text-xs min-h-[56px]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Hoja de vida</Label>
                {pendingFile ? (
                  <div className="flex items-center gap-2 rounded-md border border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-xs">
                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="flex-1 truncate text-foreground">{pendingFile.name}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">Se subirá al guardar</span>
                    <button type="button" onClick={handleQuitarHojaVida} className="shrink-0 text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : hojaVidaUrl ? (
                  <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <a href={hojaVidaUrl} target="_blank" rel="noopener noreferrer" className="flex-1 truncate text-primary hover:underline">
                      {hojaVidaNombre || 'Hoja de vida'}
                    </a>
                    <button type="button" onClick={handleQuitarHojaVida} className="shrink-0 text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      onChange={handleSeleccionarHojaVida}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5 text-xs"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Adjuntar hoja de vida
                    </Button>
                  </div>
                )}
              </div>

              {/* "Resultados de entrevistas / pruebas" envuelve a 2 líneas a este ancho de
                  columna mientras "Observaciones" es 1 sola — mismo problema de nivelación ya
                  visto en otras filas/diálogos: sin reservar la misma altura para ambas labels,
                  sus textareas de abajo quedaban a distinta altura. */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="flex min-h-10 items-end text-xs font-semibold leading-tight">Resultados de entrevistas / pruebas</Label>
                  <Textarea
                    value={form.resultadosEvaluacion}
                    onChange={(e) => setForm((f) => ({ ...f, resultadosEvaluacion: e.target.value }))}
                    placeholder="Notas generales de evaluación del candidato..."
                    maxLength={TEXT_LIMITS.comentarioLargo}
                    className="text-xs min-h-[56px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="flex min-h-10 items-end text-xs font-medium leading-tight text-muted-foreground">Observaciones</Label>
                  <Textarea
                    value={form.observaciones}
                    onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
                    placeholder="Notas adicionales para el equipo de Talento..."
                    maxLength={TEXT_LIMITS.comentarioCorto}
                    className="text-xs min-h-[56px]"
                  />
                </div>
              </div>
            </div>

            {isEdit && candidato && (
              <div className="flex flex-col gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Actividades y Tareas</Label>
                  <ActividadesTareasPanel entidadTipo="Candidato" entidadId={candidato.id} entidadNombre={candidato.nombreCompleto} />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Historial</Label>
                  {/* Tope más bajo que en otros usos de este mismo timeline (120px en vez de
                      160px) — mismo motivo que en "Editar Vacante": deja margen para el caso
                      extremo de un candidato con muchas actividades registradas sin volver a
                      forzar scroll en el diálogo completo. */}
                  <HistorialTimeline entidadId={candidato.id} emptyMessage="Todavía no hay eventos de auditoría para este candidato." className="flex flex-col gap-1.5 max-h-[120px] overflow-y-auto pr-1 text-xs" />
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="mt-2 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" size="sm" disabled={loading || emailInvalido || telefonoInvalido}>
              {loading ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Agregar Candidato'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
      {isEdit && candidato && (
        <EnviarCorreoDialog
          open={enviarCorreoOpen}
          onOpenChange={setEnviarCorreoOpen}
          entidadTipo="Candidato"
          entidadId={candidato.id}
          entidadNombre={candidato.nombreCompleto}
          destinatario={form.email}
        />
      )}
    </Dialog>
  );
}
