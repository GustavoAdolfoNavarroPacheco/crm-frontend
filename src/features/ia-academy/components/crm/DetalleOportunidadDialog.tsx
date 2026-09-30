import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, Circle, GraduationCap, User, Send } from 'lucide-react';
import { toast } from '@/lib/toast';
import {
  OportunidadCrm,
  ETAPAS_OPORTUNIDAD,
  PROBABILIDADES_OPORTUNIDAD,
  EtapaOportunidad,
  ProbabilidadOportunidad,
  ETAPA_COLOR,
  ETAPA_COLOR_FALLBACK,
  formatMonedaCop,
} from '../../data/crmOportunidadesData';
import {
  actualizarOportunidad,
  cambiarEtapaOportunidad,
  toggleChecklistItem,
  agregarNotaBitacora,
  convertirOportunidadEnFormacion,
} from '../../data/crmOportunidadesStore';
import { TRAINERS_FORMACION } from '../../data/formacionesData';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

interface DetalleOportunidadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  oportunidad: OportunidadCrm | null;
}

export function DetalleOportunidadDialog({
  open,
  onOpenChange,
  oportunidad,
}: DetalleOportunidadDialogProps) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'info' | 'checklist' | 'bitacora'>('info');
  const [nuevaNota, setNuevaNota] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [trainerParaConversion, setTrainerParaConversion] = useState(TRAINERS_FORMACION[0] || 'Jorge Cristancho');

  // Estado editable
  const [valorEstimado, setValorEstimado] = useState(oportunidad?.valorEstimado || 0);
  const [etapa, setEtapa] = useState<EtapaOportunidad>(oportunidad?.etapa || 'Identificación');
  const [probabilidad, setProbabilidad] = useState<ProbabilidadOportunidad>(oportunidad?.probabilidad || 'Media');
  const [observaciones, setObservaciones] = useState(oportunidad?.observaciones || '');

  // Sincronizar cuando cambia la oportunidad
  React.useEffect(() => {
    if (oportunidad) {
      setValorEstimado(oportunidad.valorEstimado);
      setEtapa(oportunidad.etapa);
      setProbabilidad(oportunidad.probabilidad);
      setObservaciones(oportunidad.observaciones || '');
    }
  }, [oportunidad]);

  if (!oportunidad) return null;

  const estiloEtapa = ETAPA_COLOR[oportunidad.etapa] ?? ETAPA_COLOR_FALLBACK;

  const handleGuardarCambios = async () => {
    try {
      setIsSaving(true);
      await actualizarOportunidad(oportunidad.id, {
        valorEstimado: Number(valorEstimado) || 0,
        probabilidad,
        observaciones: observaciones.trim(),
      });

      if (etapa !== oportunidad.etapa) {
        await cambiarEtapaOportunidad(oportunidad.id, etapa);
      }

      toast.success('Oportunidad actualizada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      console.error('Error al guardar cambios:', err);
      toast.error('Error al actualizar oportunidad', { description: message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleChecklist = async (itemId: string) => {
    try {
      await toggleChecklistItem(oportunidad, itemId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar tarea', { description: message });
    }
  };

  const handleAgregarNota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevaNota.trim()) return;

    try {
      await agregarNotaBitacora(oportunidad, nuevaNota.trim(), 'Comercial');
      setNuevaNota('');
      toast.success('Nota agregada a la bitácora');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al agregar nota', { description: message });
    }
  };

  const handleConvertirEnFormacion = async () => {
    try {
      setIsConverting(true);
      const formacionId = await convertirOportunidadEnFormacion(oportunidad, trainerParaConversion);
      toast.success('¡Formación creada en el catálogo!', {
        description: 'Se creó el programa oficial a partir de esta oportunidad ganada.',
      });
      onOpenChange(false);
      navigate(`/ia-academy/formaciones/${formacionId}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      console.error('Error al convertir en formación:', err);
      toast.error('Error al convertir en formación', { description: message });
    } finally {
      setIsConverting(false);
    }
  };

  const checklistCompletados = oportunidad.checklist?.filter((c) => c.completada).length || 0;
  const checklistTotal = oportunidad.checklist?.length || 0;
  const pctChecklist = checklistTotal > 0 ? Math.round((checklistCompletados / checklistTotal) * 100) : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold',
                  estiloEtapa.badge,
                )}
              >
                {oportunidad.etapa}
              </span>
              <span className="text-xs text-muted-foreground">• {oportunidad.empresa}</span>
            </div>
            <span className="text-base font-bold text-foreground">
              {formatMonedaCop(oportunidad.valorEstimado)}
            </span>
          </div>
          <DialogTitle className="text-xl font-bold text-foreground mt-1">
            {oportunidad.nombre}
          </DialogTitle>
        </DialogHeader>

        {/* Banner si ya fue convertida */}
        {oportunidad.convertidaAFormacion && (
          <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Oportunidad Ganada convertida en formación activa del catálogo.</span>
            </div>
            {oportunidad.formacionIdCreada && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs bg-card"
                onClick={() => {
                  onOpenChange(false);
                  navigate(`/ia-academy/formaciones/${oportunidad.formacionIdCreada}`);
                }}
              >
                Ver Formación
              </Button>
            )}
          </div>
        )}

        {/* Pestañas */}
        <div className="flex border-b border-border text-xs font-semibold gap-4 mt-2">
          <button
            type="button"
            onClick={() => setTab('info')}
            className={cn(
              'pb-2 border-b-2 transition-colors',
              tab === 'info'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            Información & Cierre
          </button>
          <button
            type="button"
            onClick={() => setTab('checklist')}
            className={cn(
              'pb-2 border-b-2 flex items-center gap-1.5 transition-colors',
              tab === 'checklist'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <span>Checklist</span>
            <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-foreground font-bold">
              {pctChecklist}%
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('bitacora')}
            className={cn(
              'pb-2 border-b-2 flex items-center gap-1.5 transition-colors',
              tab === 'bitacora'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <span>Bitácora</span>
            <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-foreground font-bold">
              {oportunidad.bitacora?.length || 0}
            </span>
          </button>
        </div>

        {/* Contenido Pestaña 1: Información */}
        {tab === 'info' && (
          <div className="flex flex-col gap-4 mt-3 text-xs">
            {/* Contacto Info Card */}
            <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
              <p className="font-semibold text-foreground flex items-center gap-1.5 mb-2">
                <User className="h-3.5 w-3.5 text-primary" />
                Interlocutor Comercial
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-muted-foreground">
                <div>
                  <span className="block text-[10px] font-semibold text-foreground">Nombre</span>
                  <span>{oportunidad.contactoNombre}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-foreground">Correo</span>
                  <span>{oportunidad.contactoEmail}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-foreground">Teléfono</span>
                  <span>{oportunidad.contactoTelefono || '—'}</span>
                </div>
              </div>
            </div>

            {/* Ajuste de Etapa y Probabilidad */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-foreground">Etapa en Pipeline</label>
                <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidad)}>
                  <SelectTrigger className="mt-1 h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ETAPAS_OPORTUNIDAD.map((et) => (
                      <SelectItem key={et} value={et}>
                        {et}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="font-semibold text-foreground">Probabilidad</label>
                <Select value={probabilidad} onValueChange={(v) => setProbabilidad(v as ProbabilidadOportunidad)}>
                  <SelectTrigger className="mt-1 h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROBABILIDADES_OPORTUNIDAD.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="font-semibold text-foreground">Valor Estimado (COP)</label>
                <Input
                  type="number"
                  value={valorEstimado}
                  onChange={(e) => setValorEstimado(Number(e.target.value))}
                  className="mt-1 h-8 text-xs font-bold"
                />
              </div>
            </div>

            {/* Observaciones */}
            <div>
              <label className="font-semibold text-foreground">Observaciones / Requerimientos</label>
              <Textarea
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Notas de negociación o acuerdos especiales..."
                className="mt-1 text-xs min-h-[60px]"
              />
            </div>

            {/* Conversión a Formación */}
            {!oportunidad.convertidaAFormacion && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                <p className="font-bold text-foreground flex items-center gap-1.5">
                  <GraduationCap className="h-4 w-4 text-primary" />
                  Convertir Oportunidad a Formación Oficial
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Al ganar el negocio, transfiérelo automáticamente al catálogo de formaciones asignando un trainer.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Select value={trainerParaConversion} onValueChange={setTrainerParaConversion}>
                    <SelectTrigger className="h-8 w-[180px] text-xs bg-card">
                      <SelectValue placeholder="Asignar trainer" />
                    </SelectTrigger>
                    <SelectContent>
                      {TRAINERS_FORMACION.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isConverting}
                    onClick={handleConvertirEnFormacion}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    {isConverting ? 'Convirtiendo...' : 'Convertir en Formación'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Contenido Pestaña 2: Checklist */}
        {tab === 'checklist' && (
          <div className="flex flex-col gap-3 mt-3 text-xs">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{checklistCompletados} de {checklistTotal} tareas completadas</span>
              <span className="font-bold text-foreground">{pctChecklist}% avance</span>
            </div>

            <div className="flex flex-col gap-1.5">
              {oportunidad.checklist?.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleChecklist(item.id)}
                  className={cn(
                    'flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors',
                    item.completada
                      ? 'border-emerald-500/30 bg-emerald-500/5 text-muted-foreground'
                      : 'border-border bg-card hover:bg-muted/30 text-foreground',
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.completada ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                    <span className={cn('truncate font-medium', item.completada && 'line-through opacity-80')}>
                      {item.tarea}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-muted-foreground shrink-0 px-2 py-0.5 rounded-md bg-muted">
                    {item.etapa}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Contenido Pestaña 3: Bitácora */}
        {tab === 'bitacora' && (
          <div className="flex flex-col gap-3 mt-3 text-xs">
            {/* Formulario nueva nota */}
            <form onSubmit={handleAgregarNota} className="flex gap-2">
              <Input
                value={nuevaNota}
                onChange={(e) => setNuevaNota(e.target.value)}
                placeholder="Registrar llamada, acuerdo o avance comercial..."
                className="h-8 text-xs flex-1"
              />
              <Button type="submit" size="sm" className="h-8 gap-1 text-xs">
                <Send className="h-3 w-3" />
                Registrar
              </Button>
            </form>

            {/* Listado de notas */}
            <div className="flex flex-col gap-2 mt-2 max-h-[250px] overflow-y-auto pr-1">
              {(!oportunidad.bitacora || oportunidad.bitacora.length === 0) ? (
                <p className="text-center py-6 text-muted-foreground text-xs">
                  No hay notas en la bitácora aún.
                </p>
              ) : (
                oportunidad.bitacora.map((nota) => (
                  <div key={nota.id} className="rounded-lg border border-border bg-card p-2.5 shadow-sm text-xs">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span className="font-bold text-foreground">{nota.usuario}</span>
                      <span>{new Date(nota.fecha).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-foreground">{nota.comentario}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <DialogFooter className="mt-4 gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {tab === 'info' && (
            <Button size="sm" disabled={isSaving} onClick={handleGuardarCambios}>
              {isSaving ? 'Guardando...' : 'Guardar Cambios'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
