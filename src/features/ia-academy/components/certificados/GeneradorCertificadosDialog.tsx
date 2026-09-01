import { useMemo, useState } from 'react';
import { GraduationCap, Download, SlidersHorizontal, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Estudiante } from '../../data/estudiantesData';
import { Formacion, Sesion } from '../../data/formacionesData';
import { useAsistencia, calcularMetricasEstudiante } from '../../data/asistenciaStore';
import { CertificateData, prepararDatosCertificado } from '../../data/certificadosData';
import { descargarCertificadosLote } from '../../data/pdfCertificateGenerator';
import { registrarEmisionCertificadosLote } from '../../data/certificadosStore';
import { cn } from '@/lib/utils';

interface GeneradorCertificadosDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formacion: Formacion;
  estudiantes: Estudiante[];
  sesiones: Sesion[];
}

export function GeneradorCertificadosDialog({
  open,
  onOpenChange,
  formacion,
  estudiantes,
  sesiones,
}: GeneradorCertificadosDialogProps) {
  const registros = useAsistencia();
  const sesionIds = useMemo(() => sesiones.map((s) => s.id), [sesiones]);

  // Métricas por estudiante
  const estudiantesConMetricas = useMemo(() => {
    return estudiantes.map((e) => {
      const metricas = calcularMetricasEstudiante(e.id, sesionIds, registros);
      const aprobado = metricas.porcentaje >= 80;
      return { estudiante: e, metricas, aprobado };
    });
  }, [estudiantes, sesionIds, registros]);

  // Selección de estudiantes
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [soloAprobados, setSoloAprobados] = useState(true);
  const [mostrarOpciones, setMostrarOpciones] = useState(false);

  // Parámetros de emisión
  const [cursoNombre, setCursoNombre] = useState(formacion.nombre || 'Inteligencia Artificial Aplicada');
  const [horas, setHoras] = useState<number | string>(formacion.horasTotales || 40);
  const [ciudad, setCiudad] = useState('Floridablanca, Santander');
  const [directorNombre, setDirectorNombre] = useState('Diego Tarazona');
  const [directorCargo, setDirectorCargo] = useState('Director General');

  // Estado de descarga
  const [isGenerating, setIsGenerating] = useState(false);
  const [progreso, setProgreso] = useState({ actual: 0, total: 0 });

  // Inicializar selección según `soloAprobados`
  const handleToggleSoloAprobados = (checked: boolean) => {
    setSoloAprobados(checked);
    if (checked) {
      const aprobados = estudiantesConMetricas.filter((item) => item.aprobado).map((item) => item.estudiante.id);
      setSelectedIds(new Set(aprobados));
    } else {
      setSelectedIds(new Set(estudiantes.map((e) => e.id)));
    }
  };

  const toggleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(estudiantes.map((e) => e.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleGenerarMasivo = async () => {
    const seleccionados = estudiantesConMetricas.filter((item) => selectedIds.has(item.estudiante.id));
    if (seleccionados.length === 0) {
      toast.error('Selecciona al menos un estudiante para generar certificados.');
      return;
    }

    // Sin esta validación, un estudiante con datos incompletos genera silenciosamente un
    // certificado oficial con "NOMBRE DEL ESTUDIANTE" o el documento en blanco impreso tal
    // cual (prepararDatosCertificado cae a esos textos de relleno en vez de fallar).
    const incompletos = seleccionados.filter(
      (item) => !item.estudiante.nombre?.trim() || !(item.estudiante.documento || item.estudiante.cedula)?.trim(),
    );
    const validos = seleccionados.filter((item) => !incompletos.includes(item));

    if (validos.length === 0) {
      toast.error('Ningún estudiante seleccionado tiene nombre y documento completos.', {
        description: 'Corrige sus datos en Estudiantes antes de generar el certificado.',
      });
      return;
    }

    if (incompletos.length > 0) {
      toast.warning(`${incompletos.length} estudiante(s) omitido(s) por datos incompletos`, {
        description: incompletos.map((i) => i.estudiante.nombre || i.estudiante.correo || i.estudiante.id).join(', '),
      });
    }

    try {
      setIsGenerating(true);
      setProgreso({ actual: 0, total: validos.length });

      const certificados: CertificateData[] = validos.map((item) => {
        return prepararDatosCertificado(item.estudiante, formacion, {
          cursoNombre,
          horas,
          ciudad,
          directorNombre,
          directorCargo,
        });
      });

      // 1. Descarga por lote
      await descargarCertificadosLote(certificados, (actual, total) => {
        setProgreso({ actual, total });
      });

      // 2. Registro masivo en Firestore
      await registrarEmisionCertificadosLote(
        certificados.map((c) => ({ estudianteId: c.estudianteId, certificadoCodigo: c.id })),
      );

      toast.success('Certificados generados y descargados', {
        description: `Se procesaron ${certificados.length} certificados oficiales.`,
      });

      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error durante la generación masiva de certificados.', { description: message });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-6">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">Generador Masivo de Certificados</DialogTitle>
                <DialogDescription className="text-xs">
                  {formacion.nombre} · {estudiantes.length} estudiantes inscritos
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
              {mostrarOpciones ? 'Ocultar Opciones' : 'Parámetros'}
            </Button>
          </div>
        </DialogHeader>

        {/* Parámetros de emisión */}
        {mostrarOpciones && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs animate-in fade-in">
            <div className="sm:col-span-2">
              <Label className="text-[11px] font-semibold">Nombre del Curso en Certificado</Label>
              <Input
                value={cursoNombre}
                onChange={(e) => setCursoNombre(e.target.value)}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
            <div>
              <Label className="text-[11px] font-semibold">Intensidad Horaria</Label>
              <Input
                value={horas}
                onChange={(e) => setHoras(e.target.value)}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
            <div>
              <Label className="text-[11px] font-semibold">Ciudad</Label>
              <Input
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value)}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
            <div>
              <Label className="text-[11px] font-semibold">Firma Director</Label>
              <Input
                value={directorNombre}
                onChange={(e) => setDirectorNombre(e.target.value)}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
            <div>
              <Label className="text-[11px] font-semibold">Cargo</Label>
              <Input
                value={directorCargo}
                onChange={(e) => setDirectorCargo(e.target.value)}
                className="h-7 text-xs mt-1 bg-background"
              />
            </div>
          </div>
        )}

        {/* Filtro inteligente de aprobados */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
          <div className="flex items-center gap-3">
            <Switch
              id="solo-aprobados"
              checked={soloAprobados}
              onCheckedChange={handleToggleSoloAprobados}
            />
            <Label htmlFor="solo-aprobados" className="cursor-pointer text-xs font-medium text-foreground">
              Seleccionar solo estudiantes aprobados (Asistencia ≥ 80%)
            </Label>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {selectedIds.size} de {estudiantes.length} seleccionados
            </span>
          </div>
        </div>

        {/* Lista de estudiantes para certificación */}
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between bg-muted/50 px-4 py-2 text-xs font-semibold text-foreground border-b border-border">
            <div className="flex items-center gap-2">
              <Checkbox
                checked={selectedIds.size === estudiantes.length && estudiantes.length > 0}
                onCheckedChange={(c) => toggleSelectAll(c === true)}
              />
              <span>Estudiante</span>
            </div>
            <div className="flex items-center gap-6">
              <span>Asistencia</span>
              <span>Estado</span>
            </div>
          </div>

          <div className="divide-y divide-border max-h-[300px] overflow-y-auto">
            {estudiantesConMetricas.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                No hay estudiantes vinculados a esta formación.
              </p>
            ) : (
              estudiantesConMetricas.map(({ estudiante, metricas, aprobado }) => (
                <div
                  key={estudiante.id}
                  className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/20 transition-colors"
                >
                  <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                    <Checkbox
                      checked={selectedIds.has(estudiante.id)}
                      onCheckedChange={(c) => toggleSelectOne(estudiante.id, c === true)}
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-xs text-foreground truncate">{estudiante.nombre}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        C.C. {estudiante.documento || estudiante.cedula || 'N/A'} · {estudiante.correo}
                      </p>
                    </div>
                  </label>

                  <div className="flex items-center gap-4 shrink-0">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold border',
                        aprobado
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
                      )}
                    >
                      {metricas.porcentaje}% ({metricas.asistencias}/{metricas.totalSesiones})
                    </span>

                    <span
                      className={cn(
                        'text-[10px] font-medium',
                        aprobado ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground',
                      )}
                    >
                      {aprobado ? 'Aprobado' : 'No cumple quórum'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Barra de progreso de generación */}
        {isGenerating && (
          <div className="space-y-1.5 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs">
            <div className="flex items-center justify-between text-foreground">
              <span className="font-semibold flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                Generando y descargando certificados...
              </span>
              <span className="font-mono">{progreso.actual} / {progreso.total}</span>
            </div>
            <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-primary h-full rounded-full transition-all duration-200"
                style={{ width: `${(progreso.actual / Math.max(1, progreso.total)) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Acciones del pie */}
        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={isGenerating || selectedIds.size === 0}
            onClick={handleGenerarMasivo}
            className="gap-1.5 text-xs shadow-sm"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Generando ({progreso.actual}/{progreso.total})...
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                Generar {selectedIds.size} Certificados (PDF)
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
