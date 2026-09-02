import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Paperclip, Upload, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useData } from '@/contexts/DataContext';
import { Candidato } from '../data/candidatosData';
import { crearCandidatoTechLeap, actualizarCandidatoTechLeap } from '../data/candidatosStore';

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
  const { uploadFile, deleteFile } = useData();
  const isEdit = !!candidato;

  const [form, setForm] = useState(EMPTY_FORM);
  const [hojaVidaUrl, setHojaVidaUrl] = useState<string | undefined>();
  const [hojaVidaNombre, setHojaVidaNombre] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    } else {
      setForm(EMPTY_FORM);
      setHojaVidaUrl(undefined);
      setHojaVidaNombre(undefined);
    }
  }, [open, candidato]);

  const handleUploadHojaVida = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const docId = candidato?.id || form.documento.trim() || `temp_${Date.now()}`;
      const path = `tech-leap/candidatos/${docId}/cv_${Date.now()}_${file.name}`;
      const url = await uploadFile(file, path);
      setHojaVidaUrl(url);
      setHojaVidaNombre(file.name);
      toast.success('Hoja de vida cargada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al cargar la hoja de vida', { description: message });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleQuitarHojaVida = async () => {
    if (hojaVidaUrl) {
      try { await deleteFile(hojaVidaUrl); } catch { /* el archivo puede ya no existir en Storage */ }
    }
    setHojaVidaUrl(undefined);
    setHojaVidaNombre(undefined);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombreCompleto.trim() || !form.documento.trim()) {
      toast.error('Por favor completa el nombre y el documento del candidato.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        nombreCompleto: form.nombreCompleto.trim(),
        email: form.email.trim() || undefined,
        telefono: form.telefono.trim() || undefined,
        experiencia: form.experiencia.trim(),
        habilidadesTecnicas: form.habilidadesTecnicas.trim(),
        disponibilidad: form.disponibilidad.trim(),
        hojaVidaUrl,
        hojaVidaNombre,
        resultadosEvaluacion: form.resultadosEvaluacion.trim() || undefined,
        observaciones: form.observaciones.trim() || undefined,
      };

      if (isEdit && candidato) {
        await actualizarCandidatoTechLeap(candidato.id, payload);
        toast.success('Candidato actualizado');
      } else {
        await crearCandidatoTechLeap({ ...payload, documento: form.documento.trim() });
        toast.success('Candidato agregado al banco de talento');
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
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">{isEdit ? 'Editar Candidato' : 'Nuevo Candidato'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Nombre completo *</Label>
              <Input
                required
                value={form.nombreCompleto}
                onChange={(e) => setForm((f) => ({ ...f, nombreCompleto: e.target.value }))}
                placeholder="Ej: Juana Pérez Gómez"
                className="h-9 text-xs"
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
                className="h-9 text-xs disabled:opacity-70"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Correo</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="correo@ejemplo.com"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Teléfono</Label>
              <Input
                value={form.telefono}
                onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                placeholder="Ej: 300 123 4567"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Experiencia</Label>
            <Textarea
              value={form.experiencia}
              onChange={(e) => setForm((f) => ({ ...f, experiencia: e.target.value }))}
              placeholder="Años de experiencia, roles anteriores, sectores..."
              className="text-xs min-h-[60px]"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Habilidades técnicas</Label>
            <Textarea
              value={form.habilidadesTecnicas}
              onChange={(e) => setForm((f) => ({ ...f, habilidadesTecnicas: e.target.value }))}
              placeholder="Tecnologías, herramientas, certificaciones, nivel de inglés..."
              className="text-xs min-h-[60px]"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Disponibilidad</Label>
            <Input
              value={form.disponibilidad}
              onChange={(e) => setForm((f) => ({ ...f, disponibilidad: e.target.value }))}
              placeholder="Ej: Inmediata, 15 días, 30 días"
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Hoja de vida</Label>
            {hojaVidaUrl ? (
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
                  onChange={handleUploadHojaVida}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 text-xs"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  {uploading ? 'Cargando...' : 'Adjuntar hoja de vida'}
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Resultados de entrevistas / pruebas</Label>
            <Textarea
              value={form.resultadosEvaluacion}
              onChange={(e) => setForm((f) => ({ ...f, resultadosEvaluacion: e.target.value }))}
              placeholder="Notas generales de evaluación del candidato..."
              className="text-xs min-h-[60px]"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">Observaciones</Label>
            <Textarea
              value={form.observaciones}
              onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
              placeholder="Notas adicionales para el equipo de Talento..."
              className="text-xs min-h-[60px]"
            />
          </div>

          <DialogFooter className="mt-2 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" size="sm" disabled={loading || uploading}>
              {loading ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Agregar Candidato'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
