import { useState, useEffect } from 'react';
import { Rocket, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useData } from '@/contexts/DataContext';
import { Proyecto } from '@/types';
import { validarArchivoPdf, FECHA_HISTORICA_MIN, dateInputMaxYearsFromNow } from '@/lib/validation';
import { ZonaArchivo } from '@/components/shared/formulario/ZonaArchivo';
import { PieFase, TarjetaFase } from './TarjetaFase';

interface FaseKickOffProps {
  proyecto: Proyecto;
}

export function FaseKickOff({ proyecto }: FaseKickOffProps) {
  const { updateProyecto, uploadFile } = useData();
  const { toast } = useToast();
  const [kickoffPdf, setKickoffPdf] = useState(proyecto.kickoffPdf || '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const initialDate = proyecto.fechasFases?.['kickoff']
    ? new Date(proyecto.fechasFases['kickoff']).toISOString().split('T')[0]
    : '';
  const [phaseDate, setPhaseDate] = useState(initialDate);

  // Sync state with props when proyecto changes
  useEffect(() => {
    setKickoffPdf(proyecto.kickoffPdf || '');
    const newDate = proyecto.fechasFases?.['kickoff']
      ? new Date(proyecto.fechasFases['kickoff']).toISOString().split('T')[0]
      : '';
    setPhaseDate(newDate);
  }, [proyecto.id, proyecto.kickoffPdf, proyecto.fechasFases]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      let finalPdfUrl = kickoffPdf;

      if (selectedFile) {
        const path = `proyectos/${proyecto.id}/kickoff_${Date.now()}.pdf`;
        finalPdfUrl = await uploadFile(selectedFile, path);
      }

      const now = new Date();
      const dateToSave = phaseDate ? (() => {
        const [y, m, d] = phaseDate.split('-').map(Number);
        return new Date(y, m - 1, d);
      })() : undefined;

      await updateProyecto(proyecto.id, {
        kickoffPdf: finalPdfUrl || undefined,
        fechasFases: {
          ...proyecto.fechasFases,
          kickoff: dateToSave as Date
        },
        metadataFases: {
          ...proyecto.metadataFases,
          kickoff: {
            ...proyecto.metadataFases?.['kickoff'],
            lastUpdated: now
          }
        },
        faseActual: 'kickoff',
        etapaActual: 'DEVELOP',
        faseGuardada: 'kickoff',
        etapaGuardada: 'DEVELOP'
      });

      toast({
        title: "Fase actualizada",
        description: phaseDate
          ? "La fase de Kick Off ha sido marcada como completada."
          : "Se ha eliminado la fecha de finalización de Kick Off."
      });
      setKickoffPdf(finalPdfUrl);
      setSelectedFile(null);
    } catch (error) {
      console.error('Error saving kickoff:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo guardar la fase de Kick Off."
      });
    } finally {
      setIsSaving(false);
    }
  };

  const seleccionarArchivo = (file: File) => {
    const error = validarArchivoPdf(file);
    if (error) {
      toast({ variant: "destructive", title: "Archivo no válido", description: error });
      return;
    }
    setSelectedFile(file);
    setKickoffPdf(file.name);
  };

  const quitarArchivo = () => {
    setSelectedFile(null);
    setKickoffPdf('');
  };

  // Acta mostrada: la recién elegida (pendiente de subir) o la ya guardada (URL).
  const actaMostrada = selectedFile
    ? { nombre: selectedFile.name, detalle: `Se subirá al guardar · ${(selectedFile.size / 1024 / 1024).toLocaleString('es-CO', { maximumFractionDigits: 1 })} MB` }
    : kickoffPdf
      ? { nombre: 'Acta de Kick Off', detalle: 'Guardada · clic para abrir', url: kickoffPdf.startsWith('http') ? kickoffPdf : undefined }
      : null;

  return (
    <TarjetaFase
      icon={Rocket}
      titulo="Kick Off"
      descripcion="Reunión de inicio con el cliente: sube el acta firmada y registra cuándo se hizo."
      pie={
        <PieFase
          idFecha="fecha-kickoff"
          fecha={phaseDate}
          onFecha={setPhaseDate}
          fechaMin={FECHA_HISTORICA_MIN}
          fechaMax={dateInputMaxYearsFromNow(2)}
          ultimoGuardado={proyecto.metadataFases?.['kickoff']?.lastUpdated}
          onGuardar={handleSave}
          guardando={isSaving}
          textoGuardar={selectedFile ? 'Guardar y subir acta' : 'Guardar fase'}
        />
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* Dos columnas con la misma estructura (título arriba + recuadro) para que los recuadros
            queden a la misma altura: la zona del archivo se estira al alto de la guía. */}
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="acta-kickoff" className="flex min-h-5 items-center text-[13px] font-medium leading-none text-foreground">
            Acta de Kick Off (PDF)
          </label>
          <div className="flex flex-1 flex-col [&>button]:flex-1 [&>button]:justify-center">
            <ZonaArchivo
              id="acta-kickoff"
              archivo={actaMostrada}
              onSeleccionar={seleccionarArchivo}
              onQuitar={quitarArchivo}
              accept=".pdf"
              formatos="Solo PDF"
              disabled={isSaving}
            />
          </div>
        </div>

        {/* Guía breve de qué debería dejar el acta (solo informativa). */}
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="flex min-h-5 items-center text-[13px] font-medium leading-none text-foreground">El acta suele incluir</p>
          <ul className="flex flex-1 flex-col justify-center gap-2 rounded-lg border border-border bg-muted/10 px-5 py-4">
            {[
              'Participantes y responsables de cada parte',
              'Objetivos y alcance acordados',
              'Cronograma de entregas y facturas',
              'Canales y frecuencia de comunicación',
            ].map((punto) => (
              <li key={punto} className="flex items-start gap-2 text-sm text-foreground">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                {punto}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </TarjetaFase>
  );
}
