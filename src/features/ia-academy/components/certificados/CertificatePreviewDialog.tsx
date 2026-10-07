import { useEffect, useState } from 'react';
import { Download, Award, ShieldCheck, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import { toast } from '@/lib/toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Estudiante } from '../../data/estudiantesData';
import { Formacion } from '../../data/formacionesData';
import { CertificateData, COLOR_CERTIFICADO, prepararDatosCertificado } from '../../data/certificadosData';
import { descargarCertificadoPDF } from '../../data/pdfCertificateGenerator';
import { registrarEmisionCertificado } from '../../data/certificadosStore';

interface CertificatePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  estudiante: Estudiante | null;
  formacion?: Formacion | null;
}

export function CertificatePreviewDialog({
  open,
  onOpenChange,
  estudiante,
  formacion,
}: CertificatePreviewDialogProps) {
  const [certData, setCertData] = useState<CertificateData | null>(null);
  const [mostrarOpciones, setMostrarOpciones] = useState(false);
  const [isEmitting, setIsEmitting] = useState(false);

  useEffect(() => {
    if (!open || !estudiante) return;
    const initialData = prepararDatosCertificado(estudiante, formacion || undefined);
    setCertData(initialData);
  }, [open, estudiante, formacion]);

  if (!certData || !estudiante) return null;

  const handleDescargar = () => {
    try {
      descargarCertificadoPDF(certData);
      toast.success('Certificado descargado en PDF', {
        description: `Certificado de ${certData.estudianteNombre}`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al generar el PDF del certificado', { description: message });
    }
  };

  const handleEmitirYDescargar = async () => {
    try {
      setIsEmitting(true);
      await registrarEmisionCertificado(estudiante.id, certData.id);
      descargarCertificadoPDF(certData);
      toast.success('Certificado emitido y descargado', {
        description: `Código registrado: ${certData.id}`,
      });
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al registrar la emisión', { description: message });
    } finally {
      setIsEmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-6">
        <DialogHeader>
          {/* pr-8: dejar espacio libre para la "X" de cerrar del Dialog (absolute right-4
              top-6 dentro de DialogContent) — sin este margen, "Personalizar" se extendía
              hasta el borde y quedaba tapado por la "X". */}
          <div className="flex items-center justify-between gap-2 pr-8">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">Certificado Oficial de Aprobación</DialogTitle>
                <DialogDescription className="text-xs">
                  Previsualización y emisión de certificado oficial de IA Academy
                </DialogDescription>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMostrarOpciones(!mostrarOpciones)}
              className="h-8 gap-1 text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {mostrarOpciones ? 'Ocultar Opciones' : 'Personalizar'}
            </Button>
          </div>
        </DialogHeader>

        {/* Opciones de personalización desplegables */}
        {mostrarOpciones && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs animate-in fade-in">
            <div>
              <Label className="text-[11px] font-semibold">Nombre del Curso / Título</Label>
              <Input
                value={certData.cursoNombre}
                onChange={(e) => setCertData({ ...certData, cursoNombre: e.target.value })}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
            <div>
              <Label className="text-[11px] font-semibold">Horas Académicas</Label>
              <Input
                value={certData.horas}
                onChange={(e) => setCertData({ ...certData, horas: e.target.value })}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
            <div>
              <Label className="text-[11px] font-semibold">Ciudad de Expedición</Label>
              <Input
                value={certData.ciudad}
                onChange={(e) => setCertData({ ...certData, ciudad: e.target.value })}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
            <div>
              <Label className="text-[11px] font-semibold">Nombre de Firma (Director)</Label>
              <Input
                value={certData.directorNombre}
                onChange={(e) => setCertData({ ...certData, directorNombre: e.target.value })}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
            <div>
              <Label className="text-[11px] font-semibold">Cargo de Firma</Label>
              <Input
                value={certData.directorCargo}
                onChange={(e) => setCertData({ ...certData, directorCargo: e.target.value })}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
            <div>
              <Label className="text-[11px] font-semibold">Código de Certificado</Label>
              <Input
                value={certData.id}
                onChange={(e) => setCertData({ ...certData, id: e.target.value })}
                className="h-7 text-xs font-mono mt-1 bg-background"
              />
            </div>
          </div>
        )}

        {/* Lienzo de Previsualización Real — réplica manual en HTML/Tailwind del PDF real
            generado por pdfCertificateGenerator.ts (generarCertificadoPDF). Si cambias el
            texto, el orden o los campos de uno, replica el mismo cambio en el otro: no hay
            una única fuente de verdad, así que pueden desincronizarse silenciosamente. */}
        <div style={{ ['--color-certificado' as string]: COLOR_CERTIFICADO }} className="relative mx-auto w-full max-w-[760px] aspect-[1.414/1] rounded-xl border-4 border-slate-800 bg-white p-6 shadow-2xl text-slate-900 flex flex-col justify-between select-none">
          {/* Borde interior decorativo */}
          <div className="absolute inset-2 border border-(--color-certificado) pointer-events-none rounded-sm" />

          {/* Encabezado */}
          <div className="text-center pt-2">
            <p className="text-[11px] font-bold tracking-widest text-(--color-certificado) uppercase">
              IA ACADEMY · CAMPUSLANDS
            </p>
            <h3 className="text-base sm:text-lg font-bold tracking-wide text-slate-900 mt-0.5">
              CERTIFICADO DE APROBACIÓN
            </h3>
            <div className="mx-auto w-16 h-[2px] bg-(--color-certificado) mt-1" />
          </div>

          {/* Cuerpo */}
          <div className="text-center space-y-1.5 my-auto px-4">
            <p className="text-xs text-slate-600">Hace constar que</p>
            <h2 className="text-lg sm:text-2xl font-extrabold text-slate-950 tracking-tight">
              {certData.estudianteNombre}
            </h2>
            <p className="text-xs text-slate-600">
              Identificado(a) con C.C. No. <strong className="text-slate-900">{certData.estudianteDocumento}</strong>
            </p>
            <p className="text-xs text-slate-600 pt-1">
              Cursó y aprobó satisfactoriamente la formación en
            </p>
            <h4 className="text-base sm:text-xl font-bold text-(--color-certificado)">
              {certData.cursoNombre}
            </h4>
            <p className="text-[11px] text-slate-500 max-w-lg mx-auto">
              Con una intensidad horaria de {certData.horas} horas académicas y fecha de finalización {certData.fechaFinalizacionLabel || 'del programa'}.
            </p>
            <p className="text-[10px] text-slate-500 pt-1">
              Se expide en {certData.ciudad}, el {certData.dia} de {certData.mes} del {certData.anio}.
            </p>
          </div>

          {/* Firmas y Pie */}
          <div className="pt-2">
            <div className="w-48 mx-auto text-center border-t border-slate-400 pt-1">
              <p className="text-xs font-bold text-slate-900">{certData.directorNombre}</p>
              <p className="text-[10px] text-slate-600">{certData.directorCargo}</p>
            </div>
            <div className="text-center pt-2">
              <p className="text-[9px] font-mono text-slate-500">
                Código de Verificación: {certData.id} · Campuslands CRM
              </p>
            </div>
          </div>
        </div>

        {/* Acciones */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Formato: <strong>PDF Vectorial A4 Landscape</strong></span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDescargar}
              className="gap-1.5"
            >
              <Download className="h-4 w-4" />
              Descargar PDF
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isEmitting}
              onClick={handleEmitirYDescargar}
              className="gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isEmitting ? 'Emitiendo...' : 'Emitir y Guardar'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
