import { useState, useEffect } from 'react';
import { Plus, Trash2, Calendar, Users, ListChecks, CalendarClock, PackageCheck } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { useData } from '@/contexts/DataContext';
import { Proyecto, EntregaItem } from '@/types';
import { TEXT_LIMITS, FECHA_HISTORICA_MIN, dateInputMaxYearsFromNow } from '@/lib/validation';
import { cn } from '@/lib/utils';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { CampoFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { PieFase, TarjetaFase } from './TarjetaFase';

interface FaseEntregaProps {
  proyecto: Proyecto;
  faseId: string;
}

export function FaseEntrega({ proyecto, faseId }: FaseEntregaProps) {
  const { updateProyecto } = useData();
  const { toast } = useToast();
  const [newItem, setNewItem] = useState('');
  const [newItemDate, setNewItemDate] = useState('');

  // Phase completion date
  const initialDate = proyecto.fechasFases?.[faseId]
    ? new Date(proyecto.fechasFases[faseId]).toISOString().split('T')[0]
    : '';
  const [phaseDate, setPhaseDate] = useState(initialDate);

  // Metadata (Meeting & Comments)
  const initialMetadata = proyecto.metadataFases?.[faseId] || {};
  const [meetingDate, setMeetingDate] = useState(
    initialMetadata.fechaReunion
      ? new Date(initialMetadata.fechaReunion).toISOString().split('T')[0]
      : ''
  );
  const [comment, setComment] = useState(initialMetadata.comentario || '');
  const [isSaving, setIsSaving] = useState(false);

  // Sync state with props when proyecto changes
  useEffect(() => {
    const newDate = proyecto.fechasFases?.[faseId]
      ? new Date(proyecto.fechasFases[faseId]).toISOString().split('T')[0]
      : '';
    setPhaseDate(newDate);

    const newMetadata = proyecto.metadataFases?.[faseId] || {};
    const newMeetingDate = newMetadata.fechaReunion
      ? new Date(newMetadata.fechaReunion).toISOString().split('T')[0]
      : '';
    setMeetingDate(newMeetingDate);
    setComment(newMetadata.comentario || '');
  }, [proyecto.id, faseId, proyecto.fechasFases, proyecto.metadataFases]);

  const handleSavePhase = async () => {
    const dateToSave = phaseDate ? (() => {
      const [y, m, d] = phaseDate.split('-').map(Number);
      return new Date(y, m - 1, d);
    })() : undefined;

    const meetingDateToSave = meetingDate ? (() => {
      const [y, m, d] = meetingDate.split('-').map(Number);
      return new Date(y, m - 1, d);
    })() : undefined;

    const now = new Date();
    setIsSaving(true);
    try {
      await updateProyecto(proyecto.id, {
        fechasFases: {
          ...proyecto.fechasFases,
          [faseId]: dateToSave as Date
        },
        metadataFases: {
          ...(proyecto.metadataFases || {}),
          [faseId]: {
            fechaReunion: meetingDateToSave,
            comentario: comment,
            lastUpdated: now
          }
        },
        faseActual: faseId as any,
        etapaActual: 'DEVELOP',
        faseGuardada: faseId as any,
        etapaGuardada: 'DEVELOP'
      });

      toast({
        title: "Fase actualizada",
        description: phaseDate
          ? "La fase de entrega ha sido marcada como completada."
          : "La fase de entrega ha sido desmarcada."
      });
    } catch (error) {
      console.error('Error saving phase:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo guardar la fase de entrega."
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Determine items based on faseId using maps or legacy props
  const getItems = (): EntregaItem[] => {
    // Try to get from map first (new data structure)
    if (proyecto.entregasMap && proyecto.entregasMap[faseId]) {
      return proyecto.entregasMap[faseId];
    }

    // Fallback to legacy properties for existing data
    if (faseId === 'entrega1') return proyecto.entrega1 || [];
    if (faseId === 'entrega2') return proyecto.entrega2 || [];
    if (faseId === 'entrega3') return proyecto.entrega3 || [];

    return [];
  };

  const items = getItems();

  const handleUpdateItems = (newItems: EntregaItem[]) => {

    const isLegacy = ['entrega1', 'entrega2', 'entrega3'].includes(faseId);

    const updates: Partial<Proyecto> = {};

    // Always update map
    updates.entregasMap = {
      ...(proyecto.entregasMap || {}),
      [faseId]: newItems
    };

    if (isLegacy) {
      if (faseId === 'entrega1') updates.entrega1 = newItems;
      if (faseId === 'entrega2') updates.entrega2 = newItems;
      if (faseId === 'entrega3') updates.entrega3 = newItems;
    }

    updateProyecto(proyecto.id, updates);
  };


  const handleAddItem = () => {
    if (!newItem.trim()) return;
    const item: EntregaItem = {
      id: Math.random().toString(36).substr(2, 9),
      descripcion: newItem,
      completado: false,
      fecha: newItemDate ? (() => {
        const [y, m, d] = newItemDate.split('-').map(Number);
        return new Date(y, m - 1, d);
      })() : undefined,
    };
    handleUpdateItems([...items, item]);
    setNewItem('');
    setNewItemDate('');
  };

  const handleToggleItem = (id: string) => {
    const updatedItems = items.map(item =>
      item.id === id ? { ...item, completado: !item.completado } : item
    );
    handleUpdateItems(updatedItems);
  };

  const handleDeleteItem = (id: string) => {
    handleUpdateItems(items.filter(item => item.id !== id));
  };

  const completados = items.filter(i => i.completado).length;
  const total = items.length;

  // Determine title based on faseId
  const getTitle = () => {
    const ordenItem = proyecto.fasesOrden?.find(f => f.id === faseId);
    if (ordenItem) return ordenItem.label;

    // Fallback for defaults
    if (faseId === 'entrega1') return 'Entrega 1';
    if (faseId === 'entrega2') return 'Entrega 2';
    if (faseId === 'entrega3') return 'Entrega 3';
    return 'Entrega';
  }

  // Estado del checklist para la franja de estadísticas.
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fechaDe = (item: EntregaItem) => (item.fecha ? new Date(item.fecha) : null);
  const pendientesConFecha = items
    .filter(i => !i.completado && fechaDe(i))
    .sort((a, b) => fechaDe(a)!.getTime() - fechaDe(b)!.getTime());
  const vencidos = pendientesConFecha.filter(i => fechaDe(i)! < hoy).length;
  const proximo = pendientesConFecha.find(i => fechaDe(i)! >= hoy);
  const porcentaje = total > 0 ? Math.round((completados / total) * 100) : 0;
  const formatoCorto = (d: Date) => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="flex w-full flex-col gap-4">
      {/* Estadísticas de la entrega, fuera de la tarjeta (bajo las pestañas), igual que Factura. */}
      <KpiGrid>
        <KpiCard
          indice={0}
          icon={ListChecks}
          label="Checklist completado"
          value={total > 0 ? `${completados} de ${total}` : '—'}
          progreso={total > 0 ? { porcentaje, etiqueta: `${porcentaje} %${porcentaje === 100 ? ' · todo listo' : ''}` } : undefined}
          contexto={total > 0 ? undefined : 'Aún no hay elementos'}
        />
        <KpiCard
          indice={1}
          icon={CalendarClock}
          label="Próximo pendiente"
          value={proximo ? formatoCorto(fechaDe(proximo)!) : '—'}
          contexto={
            vencidos > 0
              ? `${vencidos} ${vencidos === 1 ? 'pendiente vencido' : 'pendientes vencidos'}`
              : proximo ? proximo.descripcion : 'Sin pendientes con fecha'
          }
        />
        <KpiCard
          indice={2}
          icon={Users}
          label="Reunión de entrega"
          value={meetingDate ? formatoCorto(new Date(`${meetingDate}T12:00:00`)) : '—'}
          contexto={meetingDate ? 'Se guarda con «Guardar fase»' : 'Sin fecha de reunión'}
        />
      </KpiGrid>

      <TarjetaFase
        icon={PackageCheck}
        titulo={getTitle()}
        descripcion="Checklist de lo que se entrega, la reunión con el cliente y sus observaciones."
        pie={
          <PieFase
            idFecha={`fecha-${faseId}`}
            fecha={phaseDate}
            onFecha={setPhaseDate}
            fechaMin={FECHA_HISTORICA_MIN}
            fechaMax={dateInputMaxYearsFromNow(2)}
            ultimoGuardado={proyecto.metadataFases?.[faseId]?.lastUpdated}
            onGuardar={handleSavePhase}
            guardando={isSaving}
          />
        }
      >
        <div className="flex flex-col gap-6">
          {/* Checklist: cada cambio se guarda al instante (igual que antes). */}
          <section className="flex flex-col gap-3" aria-labelledby={`${faseId}-checklist`}>
            <div className="flex items-center justify-between gap-2">
              <h3 id={`${faseId}-checklist`} className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">Checklist</h3>
              <span className="text-[11px] text-muted-foreground">Los cambios del checklist se guardan al instante</span>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-3 sm:flex-row">
              <Input
                placeholder="Agregar elemento al checklist…"
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
                maxLength={TEXT_LIMITS.titulo}
                aria-label="Nuevo elemento del checklist"
                className={cn(CONTROL, 'flex-1')}
              />
              <InputFecha
                value={newItemDate}
                onChange={(e) => setNewItemDate(e.target.value)}
                aria-label="Fecha límite del elemento (opcional)"
                title="Fecha límite (opcional)"
                className="sm:w-48"
              />
              <Button onClick={handleAddItem} disabled={!newItem.trim()} className="h-10 gap-2">
                <Plus className="h-4 w-4" />
                Agregar
              </Button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-border px-4 py-8 text-center">
                <ListChecks className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
                <p className="text-sm font-medium text-foreground">No hay elementos en el checklist</p>
                <p className="text-xs text-muted-foreground">Agrega lo que incluye esta entrega; Enter también agrega.</p>
              </div>
            ) : (
              <ul className="overflow-hidden rounded-xl border border-border divide-y divide-border/70">
                {items.map((item, indice) => {
                  const fecha = fechaDe(item);
                  const vencido = !item.completado && !!fecha && fecha < hoy;
                  return (
                    <li
                      key={item.id}
                      className={cn(
                        'group flex items-center gap-3 px-4 py-3 transition-colors animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards motion-reduce:animate-none',
                        item.completado ? 'bg-muted/20' : 'hover:bg-muted/30',
                      )}
                      style={{ animationDelay: `${Math.min(indice, 10) * 30}ms`, animationDuration: '300ms' }}
                    >
                      <Checkbox
                        id={`${faseId}-item-${item.id}`}
                        checked={item.completado}
                        onCheckedChange={() => handleToggleItem(item.id)}
                        className="h-5 w-5"
                      />
                      <label htmlFor={`${faseId}-item-${item.id}`} className="min-w-0 flex-1 cursor-pointer">
                        <span className={cn('block text-sm transition-colors', item.completado ? 'text-muted-foreground line-through' : 'font-medium text-foreground')}>
                          {item.descripcion}
                        </span>
                      </label>
                      {fecha && (
                        <span
                          className={cn(
                            'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] tabular-nums',
                            vencido ? 'bg-destructive/10 font-medium text-destructive' : 'bg-muted text-muted-foreground',
                          )}
                          title={vencido ? 'Vencido' : 'Fecha límite'}
                        >
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {formatoCorto(fecha)}
                        </span>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-muted-foreground opacity-100 transition-opacity hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                        onClick={() => handleDeleteItem(item.id)}
                        title="Eliminar"
                        aria-label={`Eliminar ${item.descripcion}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Detalles: se guardan con "Guardar fase". */}
          <section className="flex flex-col gap-3 border-t border-border pt-6" aria-labelledby={`${faseId}-detalles`}>
            <h3 id={`${faseId}-detalles`} className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">Detalles de la entrega</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[15rem_minmax(0,1fr)]">
              <CampoFormulario id={`${faseId}-reunion`} label="Fecha de reunión">
                <InputFecha
                  id={`${faseId}-reunion`}
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  min={FECHA_HISTORICA_MIN}
                  max={dateInputMaxYearsFromNow(2)}
                />
              </CampoFormulario>
              <CampoFormulario
                id={`${faseId}-comentario`}
                label="Comentarios / observaciones"
                accionLabel={
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {comment.length.toLocaleString('es-CO')} / {TEXT_LIMITS.comentarioLargo.toLocaleString('es-CO')}
                  </span>
                }
              >
                <Textarea
                  id={`${faseId}-comentario`}
                  placeholder="Qué se entregó, acuerdos con el cliente y próximos pasos…"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={TEXT_LIMITS.comentarioLargo}
                  rows={4}
                  className={CONTROL_AREA}
                />
              </CampoFormulario>
            </div>
          </section>
        </div>
      </TarjetaFase>
    </div>
  );
}
