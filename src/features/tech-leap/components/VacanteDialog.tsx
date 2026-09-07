import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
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
  observaciones: '',
};

export function VacanteDialog({ open, onOpenChange, vacante, oportunidadFija }: VacanteDialogProps) {
  const oportunidadesGanadas = useOportunidadesTechLeap().filter((o) => o.etapa === 'Ganada');
  const { currentUser } = useAuth();
  const responsable = currentUser?.email || 'Sistema';
  const isEdit = !!vacante;

  const [oportunidadId, setOportunidadId] = useState(oportunidadFija?.id ?? '');
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);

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
        observaciones: vacante.observaciones ?? '',
      });
    } else {
      setOportunidadId(oportunidadFija?.id ?? '');
      setForm({ ...EMPTY_FORM, tipoVinculacion: oportunidadFija?.modalidad ?? 'Staffing' });
    }
  }, [open, vacante, oportunidadFija]);

  const oportunidadSeleccionada = oportunidadFija ?? oportunidadesGanadas.find((o) => o.id === oportunidadId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titulo.trim() || !oportunidadSeleccionada) {
      toast.error('Por favor completa el título y selecciona la oportunidad de origen.');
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">{isEdit ? 'Editar Vacante' : 'Nueva Vacante'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          {/* Oportunidad de origen + Título lado a lado (antes apilados) — junto con el resto
              de estos ajustes, evita el scroll vertical del diálogo en la mayoría de pantallas. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Oportunidad de origen *</Label>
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
              <Label className="text-xs font-semibold">Título de la Vacante *</Label>
              <Input
                required
                value={form.titulo}
                onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                placeholder="Ej: Desarrollador Backend Java Senior"
                className="h-9 text-xs md:text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Perfil requerido / Conocimientos técnicos</Label>
            <Textarea
              value={form.perfilRequerido}
              onChange={(e) => setForm((f) => ({ ...f, perfilRequerido: e.target.value }))}
              placeholder="Experiencia, tecnologías, nivel de inglés, certificaciones..."
              className="text-xs min-h-[70px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                value={form.cantidadVacantes}
                onChange={(e) => setForm((f) => ({ ...f, cantidadVacantes: Number(e.target.value) }))}
                className="h-9 text-xs md:text-xs"
              />
            </div>
          </div>

          {/* Los 3 labels reservan la misma altura (2 líneas a text-xs) y se alinean al final
              (`items-end`), sin importar si el texto de cada uno ocupa 1 o 2 líneas — así los 3
              inputs de abajo arrancan siempre a la misma altura. Antes "Duración" (1 línea) y
              los otros dos (que envuelven a 2 líneas en este ancho de columna) quedaban
              desnivelados porque cada Label ocupaba solo el alto de su propio texto. */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="flex min-h-8 items-end text-xs font-semibold leading-tight">Salario / Presupuesto (COP)</Label>
              <Input
                type="number"
                min={0}
                step={100000}
                value={form.salarioPresupuesto}
                onChange={(e) => setForm((f) => ({ ...f, salarioPresupuesto: Number(e.target.value) }))}
                className="h-9 text-xs md:text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="flex min-h-8 items-end text-xs font-semibold leading-tight">Fecha esperada de inicio</Label>
              <Input
                value={form.fechaEsperadaInicio}
                onChange={(e) => setForm((f) => ({ ...f, fechaEsperadaInicio: e.target.value }))}
                placeholder="DD/MM/YYYY"
                className="h-9 text-xs md:text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="flex min-h-8 items-end text-xs font-semibold leading-tight">Duración</Label>
              <Input
                value={form.duracionEstimada}
                onChange={(e) => setForm((f) => ({ ...f, duracionEstimada: e.target.value }))}
                placeholder="Ej: 6 meses, Indefinido"
                className="h-9 text-xs md:text-xs"
              />
            </div>
          </div>

          {isEdit && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Estado</Label>
              <Select value={form.estado} onValueChange={(v) => setForm((f) => ({ ...f, estado: v as EstadoVacante }))}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ESTADOS_VACANTE.map((e) => <SelectItem key={e} value={e} className="text-xs">{e}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">Observaciones</Label>
            <Textarea
              value={form.observaciones}
              onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
              placeholder="Condiciones particulares, notas para el equipo de Talento..."
              className="text-xs min-h-[60px]"
            />
          </div>

          {isEdit && vacante && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Actividades y Tareas</Label>
              <ActividadesTareasPanel entidadTipo="Vacante" entidadId={vacante.id} entidadNombre={vacante.titulo} />
            </div>
          )}

          {isEdit && vacante && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Historial</Label>
              <HistorialTimeline entidadId={vacante.id} emptyMessage="Todavía no hay eventos de auditoría para esta vacante." className="flex flex-col gap-1.5 max-h-[160px] overflow-y-auto pr-1 text-xs" />
            </div>
          )}

          <DialogFooter className="mt-2 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" size="sm" disabled={loading || !oportunidadSeleccionada}>
              {loading ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Crear Vacante'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
