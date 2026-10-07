import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, Download, SlidersHorizontal, Loader2 } from 'lucide-react';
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
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { CampoFiltro, CONTROL_BARRA } from '@/components/shared/filtros/ControlesFiltro';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Estudiante } from '../../data/estudiantesData';
import { Formacion, Sesion } from '../../data/formacionesData';
import { useAsistencia, calcularMetricasEstudiante } from '../../data/asistenciaStore';
import { CertificateData, prepararDatosCertificado } from '../../data/certificadosData';
import { descargarCertificadosLote } from '../../data/pdfCertificateGenerator';
import { registrarEmisionCertificadosLote, verificarCodigosDisponibles } from '../../data/certificadosStore';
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

  // Al abrir el diálogo, la selección parte de lo que indica el interruptor (antes quedaba vacía aunque «solo aprobados» estuviera activo).
  useEffect(() => {
    if (!open) return;
    setSelectedIds(
      new Set(estudiantesConMetricas.filter((item) => !soloAprobados || item.aprobado).map((item) => item.estudiante.id)),
    );
    // Solo al abrir: los cambios posteriores los maneja el propio usuario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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
      (item) => !item.estudiante.nombre?.trim() || !item.estudiante.cedula?.trim(),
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

      const emisiones = certificados.map((c) => ({ estudianteId: c.estudianteId, certificadoCodigo: c.id }));

      // 1. Comprobar los códigos ANTES de descargar: si alguno ya pertenece a otro estudiante, no se entrega ningún PDF
      //    que luego no se pueda registrar.
      await verificarCodigosDisponibles(emisiones);

      // 2. Descarga por lote
      await descargarCertificadosLote(certificados, (actual, total) => {
        setProgreso({ actual, total });
      });

      // 3. Registro masivo en Firestore
      await registrarEmisionCertificadosLote(emisiones);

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

  const seleccionados = selectedIds.size;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent ocultarCierre className="max-h-[90vh] max-w-3xl gap-5 overflow-y-auto p-6 [&>*]:min-w-0">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/5 text-primary">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-lg font-semibold">Generador masivo de certificados</DialogTitle>
                <DialogDescription className="truncate text-sm">
                  {formacion.nombre} · {estudiantes.length} {estudiantes.length === 1 ? 'estudiante inscrito' : 'estudiantes inscritos'}
                </DialogDescription>
              </div>
            </div>

          </div>
        </DialogHeader>

        {/* Quién recibe certificado */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3">
            <Switch id="solo-aprobados" checked={soloAprobados} onCheckedChange={handleToggleSoloAprobados} />
            <Label htmlFor="solo-aprobados" className="cursor-pointer text-sm font-medium text-foreground">
              Solo estudiantes aprobados <span className="font-normal text-muted-foreground">(asistencia ≥ 80 %)</span>
            </Label>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm tabular-nums text-muted-foreground">
              {seleccionados} de {estudiantes.length} {seleccionados === 1 ? 'seleccionado' : 'seleccionados'}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMostrarOpciones(!mostrarOpciones)}
              aria-expanded={mostrarOpciones}
              className="shrink-0 bg-card shadow-xs hover:border-primary/30 hover:text-primary"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Parámetros
            </Button>
          </div>
        </div>

        {/* Parámetros de emisión */}
        {mostrarOpciones && (
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/30 p-4 animate-in fade-in sm:grid-cols-3">
            <div className="sm:col-span-2">
              <CampoFiltro etiqueta="Nombre del curso en el certificado">
                <Input value={cursoNombre} onChange={(e) => setCursoNombre(e.target.value)} className={cn(CONTROL_BARRA, 'bg-card')} />
              </CampoFiltro>
            </div>
            <CampoFiltro etiqueta="Intensidad horaria">
              <Input value={horas} onChange={(e) => setHoras(e.target.value)} className={cn(CONTROL_BARRA, 'bg-card')} />
            </CampoFiltro>
            <CampoFiltro etiqueta="Ciudad">
              <Input value={ciudad} onChange={(e) => setCiudad(e.target.value)} className={cn(CONTROL_BARRA, 'bg-card')} />
            </CampoFiltro>
            <CampoFiltro etiqueta="Firma del director">
              <Input value={directorNombre} onChange={(e) => setDirectorNombre(e.target.value)} className={cn(CONTROL_BARRA, 'bg-card')} />
            </CampoFiltro>
            <CampoFiltro etiqueta="Cargo">
              <Input value={directorCargo} onChange={(e) => setDirectorCargo(e.target.value)} className={cn(CONTROL_BARRA, 'bg-card')} />
            </CampoFiltro>
          </div>
        )}

        {/* Lista de estudiantes */}
        <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card shadow-xs">
          <div className="flex items-center justify-between gap-4 border-b border-border bg-muted/40 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <label className="flex cursor-pointer items-center gap-2.5">
              <Checkbox
                checked={seleccionados === estudiantes.length && estudiantes.length > 0}
                onCheckedChange={(c) => toggleSelectAll(c === true)}
                aria-label="Seleccionar todos los estudiantes"
              />
              Estudiante
            </label>
            <div className="flex shrink-0 items-center gap-3">
              <span className="w-[104px]">Asistencia</span>
              <span className="w-[136px]">Estado</span>
            </div>
          </div>

          <div className="max-h-[300px] divide-y divide-border overflow-y-auto overflow-x-hidden">
            {estudiantesConMetricas.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">No hay estudiantes vinculados a esta formación.</p>
            ) : (
              estudiantesConMetricas.map(({ estudiante, metricas, aprobado }) => (
                <div key={estudiante.id} className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-muted/20">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                    <Checkbox
                      checked={selectedIds.has(estudiante.id)}
                      onCheckedChange={(c) => toggleSelectOne(estudiante.id, c === true)}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{estudiante.nombre}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        C.C. {estudiante.cedula || 'N/A'} · {estudiante.correo}
                      </p>
                    </div>
                  </label>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="w-[104px]">
                      <EtiquetaEstado
                        punto={false}
                        estilo={
                          aprobado
                            ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                            : 'border-rose-500/20 bg-rose-500/5 text-rose-700 dark:text-rose-300'
                        }
                      >
                        {metricas.porcentaje}% ({metricas.asistencias}/{metricas.totalSesiones})
                      </EtiquetaEstado>
                    </span>
                    <span className="w-[136px]">
                      <EtiquetaEstado
                        estilo={
                          aprobado
                            ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                            : 'border-border bg-muted/40 text-muted-foreground'
                        }
                      >
                        {aprobado ? 'Aprobado' : 'No cumple quórum'}
                      </EtiquetaEstado>
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Barra de progreso de generación */}
        {isGenerating && (
          <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
            <div className="flex items-center justify-between text-foreground">
              <span className="flex items-center gap-2 font-medium">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                Generando y descargando certificados…
              </span>
              <span className="font-mono text-xs">{progreso.actual} / {progreso.total}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-200"
                style={{ width: `${(progreso.actual / Math.max(1, progreso.total)) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Acciones del pie */}
        <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" className="bg-card shadow-xs" onClick={() => onOpenChange(false)} disabled={isGenerating}>
            Cancelar
          </Button>
          <Button type="button" disabled={isGenerating || seleccionados === 0} onClick={handleGenerarMasivo}>
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generando ({progreso.actual}/{progreso.total})…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Generar {seleccionados} {seleccionados === 1 ? 'certificado' : 'certificados'} (PDF)
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
