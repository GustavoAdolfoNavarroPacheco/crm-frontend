import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS, NUMERIC_LIMITS, FECHA_TEXTO_MAX_LENGTH, clampNumber, isValidFechaDDMMYYYY } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import {
  Vacante,
  EstadoVacante,
  ModalidadTrabajo,
  ESTADOS_VACANTE,
  MODALIDADES_TRABAJO,
} from '../data/vacantesData';
import { crearVacanteTechLeap, actualizarVacanteTechLeap } from '../data/vacantesStore';
import { OportunidadTechLeap, ModalidadVinculacion, MODALIDADES_VINCULACION } from '../data/oportunidadesData';
import { useOportunidadesTechLeap } from '../data/oportunidadesStore';
import { HistorialTimeline } from './HistorialTimeline';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';

interface VacanteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Si se pasa, el diálogo edita esta vacante en vez de crear una nueva. */
  vacante?: Vacante | null;
  /** Si se pasa (y no hay `vacante`), la oportunidad/empresa queda fija — es el flujo contextual
   * desde el detalle de una Oportunidad Ganada. Si no se pasa ninguna de las dos, se muestra un
   * selector para elegir entre las oportunidades Ganadas (flujo desde la página de Vacantes). */
  oportunidadFija?: OportunidadTechLeap;
}

const EMPTY_FORM = {
  titulo: '',
  perfilRequerido: '',
  modalidadTrabajo: 'Presencial' as ModalidadTrabajo,
  tipoVinculacion: 'Staffing' as ModalidadVinculacion,
  salarioPresupuesto: 0,
  fechaEsperadaInicio: '',
  duracionEstimada: '',
  cantidadVacantes: 1,
  estado: 'Abierta' as EstadoVacante,
  responsable: '',
  observaciones: '',
};

export function VacanteDialog({ open, onOpenChange, vacante, oportunidadFija }: VacanteDialogProps) {
  // Lista completa (no solo "Ganada") para poder resolver el nombre de la Oportunidad de origen
  // en modo edición: la vacante sigue referenciando la misma oportunidadId aunque esta, después
  // de crear la vacante, cambie de etapa (reapertura, regresión) — filtrar acá dejaría el campo
  // en blanco para una vacante real y ya guardada. El filtro a "Ganada" solo debe limitar qué
  // opciones son SELECCIONABLES al crear una vacante nueva.
  const oportunidadesTodas = useOportunidadesTechLeap();
  const oportunidadesGanadas = oportunidadesTodas.filter((o) => o.etapa === 'Ganada');
  const { currentUser } = useAuth();
  const { allowedUsers } = useData();
  const responsable = currentUser?.email || 'Sistema';
  const isEdit = !!vacante;
  // Mismo criterio que TareaDialog.tsx / CrearOportunidadTechLeapDialog.tsx.
  const asignables = allowedUsers.filter((u) => u.roles.includes('tech-leap') || u.roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r)));

  const [oportunidadId, setOportunidadId] = useState(oportunidadFija?.id ?? '');
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  // Valor de "Fecha esperada de inicio" tal como venía guardado al abrir el diálogo — algunas
  // vacantes ya existentes tienen esa fecha en un formato distinto a DD/MM/AAAA (se guardaron
  // antes de que este campo tuviera formato exigido). Validar el formato SOLO cuando el usuario
  // cambia el valor (no contra el que ya traía) evita bloquear "Guardar Cambios" en un registro
  // real por un dato antiguo que la persona ni siquiera está tocando — encontrado en vivo
  // probando esta misma vacante.
  const fechaInicioCargadaRef = useRef('');

  useEffect(() => {
    if (!open) return;
    if (vacante) {
      setOportunidadId(vacante.oportunidadId);
      setForm({
        titulo: vacante.titulo,
        perfilRequerido: vacante.perfilRequerido,
        modalidadTrabajo: vacante.modalidadTrabajo,
        tipoVinculacion: vacante.tipoVinculacion,
        salarioPresupuesto: vacante.salarioPresupuesto ?? 0,
        fechaEsperadaInicio: vacante.fechaEsperadaInicio,
        duracionEstimada: vacante.duracionEstimada ?? '',
        cantidadVacantes: vacante.cantidadVacantes,
        estado: vacante.estado,
        responsable: vacante.responsable,
        observaciones: vacante.observaciones ?? '',
      });
      fechaInicioCargadaRef.current = vacante.fechaEsperadaInicio;
    } else {
      setOportunidadId(oportunidadFija?.id ?? '');
      setForm({ ...EMPTY_FORM, tipoVinculacion: oportunidadFija?.modalidad ?? 'Staffing', responsable: currentUser?.email || '' });
      fechaInicioCargadaRef.current = '';
    }
  }, [open, vacante, oportunidadFija, currentUser]);

  const oportunidadSeleccionada = oportunidadFija ?? oportunidadesTodas.find((o) => o.id === oportunidadId);
  const fechaInicioInvalida =
    form.fechaEsperadaInicio.trim().length > 0 &&
    form.fechaEsperadaInicio !== fechaInicioCargadaRef.current &&
    !isValidFechaDDMMYYYY(form.fechaEsperadaInicio);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titulo.trim() || !oportunidadSeleccionada) {
      toast.error('Por favor completa el título y selecciona la oportunidad de origen.');
      return;
    }
    if (!form.responsable) {
      toast.error('Selecciona un responsable para la vacante.');
      return;
    }
    if (fechaInicioInvalida) {
      toast.error('La fecha esperada de inicio no tiene un formato válido (DD/MM/AAAA).');
      return;
    }

    setLoading(true);
    try {
      if (isEdit && vacante) {
        await actualizarVacanteTechLeap(vacante, {
          titulo: form.titulo.trim(),
          perfilRequerido: form.perfilRequerido.trim(),
          modalidadTrabajo: form.modalidadTrabajo,
          tipoVinculacion: form.tipoVinculacion,
          salarioPresupuesto: form.salarioPresupuesto || undefined,
          fechaEsperadaInicio: form.fechaEsperadaInicio.trim(),
          duracionEstimada: form.duracionEstimada.trim() || undefined,
          cantidadVacantes: Number(form.cantidadVacantes) || 1,
          estado: form.estado,
          responsable: form.responsable,
          observaciones: form.observaciones.trim() || undefined,
        }, responsable);
        toast.success('Vacante actualizada');
      } else {
        await crearVacanteTechLeap({
          oportunidadId: oportunidadSeleccionada.id,
          empresaId: oportunidadSeleccionada.empresaId,
          empresaNombre: oportunidadSeleccionada.empresaNombre,
          titulo: form.titulo.trim(),
          perfilRequerido: form.perfilRequerido.trim(),
          modalidadTrabajo: form.modalidadTrabajo,
          tipoVinculacion: form.tipoVinculacion,
          salarioPresupuesto: form.salarioPresupuesto || undefined,
          fechaEsperadaInicio: form.fechaEsperadaInicio.trim(),
          duracionEstimada: form.duracionEstimada.trim() || undefined,
          cantidadVacantes: Number(form.cantidadVacantes) || 1,
          estado: form.estado,
          responsable: form.responsable,
          observaciones: form.observaciones.trim() || undefined,
        }, responsable);
        toast.success('Vacante creada exitosamente');
      }
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error(isEdit ? 'Error al actualizar la vacante' : 'Error al crear la vacante', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('max-h-[90vh] overflow-y-auto', isEdit ? 'max-w-4xl' : 'max-w-2xl')}>
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">{isEdit ? 'Editar Vacante' : 'Nueva Vacante'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          {/* En edición, los campos del formulario van a la izquierda y Actividades/Historial a
              la derecha (en vez de apilados debajo) — sin este layout de 2 columnas, sumar esos
              dos paneles al fondo del formulario original hacía imposible ver todo el diálogo
              sin scroll interno, sin importar cuánto se comprimieran los campos de arriba. En
              creación (sin esos paneles) se mantiene la columna única ya validada. */}
          <div className={cn('grid grid-cols-1 gap-4', isEdit && 'lg:grid-cols-2 lg:gap-6')}>
            <div className={cn('flex flex-col gap-4', isEdit && 'gap-3')}>
              {/* Oportunidad de origen + Título lado a lado (antes apilados); en edición se les
                  suma Estado en la misma fila (y se retira su bloque propio de más abajo) para
                  ganar la fila completa que le faltaba a esta columna para no necesitar scroll.
                  Mismo problema de nivelación que en la fila Salario/Fecha/Duración: a este ancho
                  de columna "Oportunidad de origen *" y "Título de la Vacante *" envuelven a 2
                  líneas mientras "Estado" es 1 sola — sin reservar la misma altura para las 3
                  labels, sus inputs de abajo quedaban a distinta altura. */}
              <div className={cn('grid grid-cols-1 sm:grid-cols-2 gap-3', isEdit && 'md:grid-cols-3')}>
                <div className="space-y-1.5">
                  <Label className="flex min-h-10 items-end text-xs font-semibold leading-tight">Oportunidad de origen *</Label>
                  {oportunidadFija || isEdit ? (
                    <div className="flex h-9 items-center gap-2 rounded-md border bg-muted/40 px-3 text-xs text-muted-foreground">
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {oportunidadSeleccionada ? `${oportunidadSeleccionada.nombre} — ${oportunidadSeleccionada.empresaNombre}` : '—'}
                      </span>
                    </div>
                  ) : (
                    <Select value={oportunidadId} onValueChange={setOportunidadId}>
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue placeholder="Selecciona una oportunidad ganada..." />
                      </SelectTrigger>
                      <SelectContent>
                        {oportunidadesGanadas.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-muted-foreground">No hay oportunidades ganadas todavía.</div>
                        ) : (
                          oportunidadesGanadas.map((o) => (
                            <SelectItem key={o.id} value={o.id} className="text-xs">
                              {o.nombre} — {o.empresaNombre}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="flex min-h-10 items-end text-xs font-semibold leading-tight">Título de la Vacante *</Label>
                  <Input
                    required
                    value={form.titulo}
                    onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                    placeholder="Ej: Desarrollador Backend Java Senior"
                    maxLength={TEXT_LIMITS.titulo}
                    className="h-9 text-xs md:text-xs"
                  />
                </div>

                {isEdit && (
                  <div className="space-y-1.5">
                    <Label className="flex min-h-10 items-end text-xs font-semibold leading-tight">Estado</Label>
                    <Select value={form.estado} onValueChange={(v) => setForm((f) => ({ ...f, estado: v as EstadoVacante }))}>
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ESTADOS_VACANTE.map((e) => <SelectItem key={e} value={e} className="text-xs">{e}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Perfil requerido / Conocimientos técnicos</Label>
                <Textarea
                  value={form.perfilRequerido}
                  onChange={(e) => setForm((f) => ({ ...f, perfilRequerido: e.target.value }))}
                  placeholder="Experiencia, tecnologías, nivel de inglés, certificaciones..."
                  maxLength={TEXT_LIMITS.comentarioLargo}
                  className="text-xs min-h-[56px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Responsable</Label>
                  <Select value={form.responsable} onValueChange={(v) => setForm((f) => ({ ...f, responsable: v }))}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Selecciona responsable" /></SelectTrigger>
                    <SelectContent>
                      {asignables.map((u) => <SelectItem key={u.id} value={u.email} className="text-xs">{u.nombre || u.email}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Modalidad de trabajo</Label>
                  <Select value={form.modalidadTrabajo} onValueChange={(v) => setForm((f) => ({ ...f, modalidadTrabajo: v as ModalidadTrabajo }))}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {MODALIDADES_TRABAJO.map((m) => <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Tipo de vinculación</Label>
                  <Select value={form.tipoVinculacion} onValueChange={(v) => setForm((f) => ({ ...f, tipoVinculacion: v as ModalidadVinculacion }))}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {MODALIDADES_VINCULACION.map((m) => <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Cantidad</Label>
                  <Input
                    type="number"
                    min={1}
                    max={NUMERIC_LIMITS.cantidadMaximo}
                    value={form.cantidadVacantes}
                    onChange={(e) => setForm((f) => ({ ...f, cantidadVacantes: clampNumber(parseInt(e.target.value, 10) || 0, 1, NUMERIC_LIMITS.cantidadMaximo) }))}
                    className="h-9 text-xs md:text-xs"
                  />
                </div>
              </div>

              {/* Los 3 labels reservan la misma altura (2 líneas a text-xs) y se alinean al final
                  (`items-end`), sin importar si el texto de cada uno ocupa 1 o 2 líneas — así los
                  3 inputs de abajo arrancan siempre a la misma altura. */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="flex min-h-8 items-end text-xs font-semibold leading-tight">Salario / Presupuesto (COP)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={NUMERIC_LIMITS.montoMaximo}
                    step={100000}
                    value={form.salarioPresupuesto}
                    onChange={(e) => setForm((f) => ({ ...f, salarioPresupuesto: clampNumber(Number(e.target.value), 0, NUMERIC_LIMITS.montoMaximo) }))}
                    className="h-9 text-xs md:text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="flex min-h-8 items-end text-xs font-semibold leading-tight">Fecha esperada de inicio</Label>
                  <Input
                    value={form.fechaEsperadaInicio}
                    onChange={(e) => setForm((f) => ({ ...f, fechaEsperadaInicio: e.target.value }))}
                    placeholder="DD/MM/YYYY"
                    maxLength={FECHA_TEXTO_MAX_LENGTH}
                    className={cn('h-9 text-xs md:text-xs', fechaInicioInvalida && 'border-destructive focus-visible:ring-destructive')}
                  />
                  {fechaInicioInvalida && <p className="mt-1 text-[11px] text-destructive">Formato inválido — usa DD/MM/AAAA.</p>}
                </div>
                <div className="space-y-1.5">
                  <Label className="flex min-h-8 items-end text-xs font-semibold leading-tight">Duración</Label>
                  <Input
                    value={form.duracionEstimada}
                    onChange={(e) => setForm((f) => ({ ...f, duracionEstimada: e.target.value }))}
                    placeholder="Ej: 6 meses, Indefinido"
                    maxLength={TEXT_LIMITS.cargo}
                    className="h-9 text-xs md:text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Observaciones</Label>
                <Textarea
                  value={form.observaciones}
                  onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
                  placeholder="Condiciones particulares, notas para el equipo de Talento..."
                  maxLength={TEXT_LIMITS.comentarioCorto}
                  className="text-xs min-h-[60px]"
                />
              </div>
            </div>

            {isEdit && vacante && (
              <div className="flex flex-col gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Actividades y Tareas</Label>
                  <ActividadesTareasPanel entidadTipo="Vacante" entidadId={vacante.id} entidadNombre={vacante.titulo} />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Historial</Label>
                  {/* Tope más bajo que en otros usos de este mismo timeline (120px en vez de
                      160px): dentro del layout de 2 columnas de este diálogo, en el caso extremo
                      de una vacante con muchas actividades registradas (la lista de al lado
                      también tiene su propio tope interno de 260px) esta columna es la que más
                      puede crecer — bajar este tope dentro del suyo evita que ese escenario
                      extremo vuelva a forzar scroll en el diálogo completo. */}
                  <HistorialTimeline entidadId={vacante.id} emptyMessage="Todavía no hay eventos de auditoría para esta vacante." className="flex flex-col gap-1.5 max-h-[120px] overflow-y-auto pr-1 text-xs" />
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="mt-2 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" size="sm" disabled={loading || !oportunidadSeleccionada || fechaInicioInvalida}>
              {loading ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Crear Vacante'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
