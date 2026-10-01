import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario, SelectorSegmentado } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { TEXT_LIMITS, NUMERIC_LIMITS, FECHA_TEXTO_MAX_LENGTH, clampNumber } from '@/lib/validation';
import { erroresVisibles, resumenProblemas, validarFormulario } from '@/lib/validarFormulario';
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
import { ETIQUETAS_VACANTE, esquemaVacante } from '../data/validacionFormulariosTechLeap';
import { SelectorMultipleCatalogo } from '@/components/shared/formulario/SelectorMultipleCatalogo';
import { AREAS_TECNICAS, EXPERIENCIA_NIVELES, JORNADAS, JORNADA_DESCRIPCION, TECNOLOGIAS, type Jornada } from '../data/matchingCatalogos';
import { inferirAnios, inferirTecnologias } from '../data/matchingCandidatos';
import { HistorialTimeline } from './HistorialTimeline';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';
import { useRequisitosPendientes } from '../hooks/useRequisitosPendientes';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';
import { AvisoSoloLectura } from '../components/AvisoSoloLectura';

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
  // Requisitos del perfil para el matching con candidatos.
  areasRequeridas: [] as string[],
  tecnologiasRequeridas: [] as string[],
  tecnologiasDeseables: [] as string[],
  experienciaMinimaAnios: '',
  jornada: '' as Jornada | '',
};

const OPCIONES_TECNOLOGIA = TECNOLOGIAS.map((t) => ({ id: t.id, nombre: t.nombre, grupo: t.categoria }));
const OPCIONES_AREA = AREAS_TECNICAS.map((a) => ({ id: a.id, nombre: a.nombre }));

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
  // Motivo del cambio de estado (solo al editar y si el estado cambia) — va al historial.
  const [motivoEstado, setMotivoEstado] = useState('');
  const { manejarRequisitos, dialogoRequisitos } = useRequisitosPendientes();
  const permisos = usePermisosEscrituraTechLeap();
  const soloLectura = !permisos.vacantes;
  const [loading, setLoading] = useState(false);
  // Errores de "obligatorio" solo tras el primer intento de guardar (ver CrearOportunidadTechLeapDialog).
  const [intentado, setIntentado] = useState(false);
  // Valor de "Fecha esperada de inicio" tal como venía guardado al abrir el diálogo — algunas
  // vacantes ya existentes tienen esa fecha en un formato distinto a DD/MM/AAAA (se guardaron
  // antes de que este campo tuviera formato exigido). Validar el formato SOLO cuando el usuario
  // cambia el valor (no contra el que ya traía) evita bloquear "Guardar Cambios" en un registro
  // real por un dato antiguo que la persona ni siquiera está tocando — encontrado en vivo
  // probando esta misma vacante.
  const fechaInicioCargadaRef = useRef('');

  useEffect(() => {
    if (!open) return;
    setIntentado(false);
    setMotivoEstado('');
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
        areasRequeridas: vacante.areasRequeridas ?? [],
        // Las vacantes anteriores solo traen el perfil en texto: se proponen las tecnologías y los años que se
        // leen de ahí para que la persona los confirme (se guardan al pulsar «Guardar cambios»).
        tecnologiasRequeridas: vacante.tecnologiasRequeridas?.length ? vacante.tecnologiasRequeridas : inferirTecnologias(`${vacante.titulo} ${vacante.perfilRequerido}`),
        tecnologiasDeseables: vacante.tecnologiasDeseables ?? [],
        experienciaMinimaAnios: String(vacante.experienciaMinimaAnios ?? inferirAnios(vacante.perfilRequerido) ?? ''),
        jornada: vacante.jornada ?? '',
      });
      fechaInicioCargadaRef.current = vacante.fechaEsperadaInicio;
    } else {
      setOportunidadId(oportunidadFija?.id ?? '');
      setForm({ ...EMPTY_FORM, tipoVinculacion: oportunidadFija?.modalidad ?? 'Staffing', responsable: currentUser?.email || '' });
      fechaInicioCargadaRef.current = '';
    }
  }, [open, vacante, oportunidadFija, currentUser]);

  const oportunidadSeleccionada = oportunidadFija ?? oportunidadesTodas.find((o) => o.id === oportunidadId);
  const cambiaEstado = isEdit && !!vacante && form.estado !== vacante.estado;
  // Una sola fuente de reglas (data/validacionFormulariosTechLeap.ts): pinta los errores y decide si se guarda.
  const validacion = validarFormulario(
    esquemaVacante({ fechaCargada: fechaInicioCargadaRef.current, cambiaEstado }),
    { oportunidad: oportunidadSeleccionada?.id ?? '', titulo: form.titulo, responsable: form.responsable, fecha: form.fechaEsperadaInicio, motivo: motivoEstado },
  );
  const errores = erroresVisibles(validacion, intentado);

  const handleSubmit = async (e?: React.FormEvent, omitir = false) => {
    e?.preventDefault();
    setIntentado(true);
    if (!validacion.valido || !oportunidadSeleccionada) {
      toast.error(resumenProblemas(validacion, ETIQUETAS_VACANTE));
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
          areasRequeridas: form.areasRequeridas,
          tecnologiasRequeridas: form.tecnologiasRequeridas,
          tecnologiasDeseables: form.tecnologiasDeseables,
          // null (no undefined) para poder borrar un dato ya guardado: Firestore descarta los undefined al actualizar.
          experienciaMinimaAnios: form.experienciaMinimaAnios === '' ? null : Number(form.experienciaMinimaAnios),
          jornada: form.jornada || null,
        }, responsable, motivoEstado, { omitirRequisitos: omitir });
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
          areasRequeridas: form.areasRequeridas,
          tecnologiasRequeridas: form.tecnologiasRequeridas,
          tecnologiasDeseables: form.tecnologiasDeseables,
          // null (no undefined) para poder borrar un dato ya guardado: Firestore descarta los undefined al actualizar.
          experienciaMinimaAnios: form.experienciaMinimaAnios === '' ? null : Number(form.experienciaMinimaAnios),
          jornada: form.jornada || null,
        }, responsable);
        toast.success('Vacante creada exitosamente');
      }
      onOpenChange(false);
    } catch (err) {
      if (manejarRequisitos(err, () => handleSubmit(undefined, true))) return;
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error(isEdit ? 'Error al actualizar la vacante' : 'Error al crear la vacante', { description: message });
    } finally {
      setLoading(false);
    }
  };

  const campos = (
    <>
      <SeccionFormulario titulo="Información general">
        <CampoFormulario
          id="vac-oportunidad"
          label="Oportunidad de origen"
          requerido
          error={errores.oportunidad}
          ayuda={!oportunidadFija && !isEdit ? 'Solo aparecen las oportunidades en etapa Ganada.' : undefined}
        >
          {oportunidadFija || isEdit ? (
            <div id="vac-oportunidad" className="flex h-10 items-center gap-2 rounded-md border border-border bg-muted/40 px-3 text-sm text-muted-foreground">
              <Building2 className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {oportunidadSeleccionada ? (
                  <>
                    <span className="text-foreground">{oportunidadSeleccionada.nombre}</span> · {oportunidadSeleccionada.empresaNombre}
                  </>
                ) : '—'}
              </span>
            </div>
          ) : (
            <Select value={oportunidadId} onValueChange={setOportunidadId}>
              <SelectTrigger id="vac-oportunidad" aria-invalid={!!errores.oportunidad} className={CONTROL_SELECT}>
                <SelectValue placeholder="Selecciona una oportunidad ganada" />
              </SelectTrigger>
              <SelectContent>
                {oportunidadesGanadas.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-muted-foreground">No hay oportunidades ganadas todavía.</div>
                ) : (
                  oportunidadesGanadas.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.nombre} · {o.empresaNombre}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          )}
        </CampoFormulario>

        <FilaFormulario>
          <CampoFormulario id="vac-titulo" label="Título de la vacante" requerido error={errores.titulo} className={cn(!isEdit && 'sm:col-span-2')}>
            <Input
              id="vac-titulo"
              autoFocus={!isEdit}
              value={form.titulo}
              onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
              placeholder="Ej: Desarrollador backend Java senior"
              maxLength={TEXT_LIMITS.titulo}
              aria-invalid={!!errores.titulo}
              className={CONTROL}
            />
          </CampoFormulario>
          {isEdit && (
            <CampoFormulario id="vac-estado" label="Estado">
              <Select value={form.estado} onValueChange={(v) => setForm((f) => ({ ...f, estado: v as EstadoVacante }))}>
                <SelectTrigger id="vac-estado" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ESTADOS_VACANTE.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                </SelectContent>
              </Select>
            </CampoFormulario>
          )}
        </FilaFormulario>
        {cambiaEstado && (
          <CampoFormulario id="vac-motivo-estado" label={`Motivo del cambio a «${form.estado}»`} requerido error={errores.motivo} className="animate-in fade-in-0 slide-in-from-top-1 duration-200">
            <Textarea
              id="vac-motivo-estado"
              value={motivoEstado}
              onChange={(e) => setMotivoEstado(e.target.value)}
              placeholder="Por qué cambia; queda en el historial con tu nombre y la fecha."
              maxLength={TEXT_LIMITS.comentarioCorto}
              aria-invalid={!!errores.motivo}
              className={CONTROL_AREA}
            />
          </CampoFormulario>
        )}

        <FilaFormulario>
          <CampoFormulario id="vac-responsable" label="Responsable" requerido error={errores.responsable}>
            <Select value={form.responsable} onValueChange={(v) => setForm((f) => ({ ...f, responsable: v }))}>
              <SelectTrigger id="vac-responsable" aria-invalid={!!errores.responsable} className={CONTROL_SELECT}>
                <SelectValue placeholder="Selecciona responsable" />
              </SelectTrigger>
              <SelectContent>
                {asignables.map((u) => <SelectItem key={u.id} value={u.email}>{u.nombre || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="vac-cantidad" label="Cantidad de vacantes">
            <Input
              id="vac-cantidad"
              type="number"
              inputMode="numeric"
              min={1}
              max={NUMERIC_LIMITS.cantidadMaximo}
              value={form.cantidadVacantes}
              onChange={(e) => setForm((f) => ({ ...f, cantidadVacantes: clampNumber(parseInt(e.target.value, 10) || 0, 1, NUMERIC_LIMITS.cantidadMaximo) }))}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Condiciones">
        <FilaFormulario>
          <CampoFormulario id="vac-modalidad-trabajo" label="Modalidad de trabajo">
            <SelectorSegmentado
              id="vac-modalidad-trabajo"
              etiqueta="Modalidad de trabajo"
              opciones={MODALIDADES_TRABAJO}
              valor={form.modalidadTrabajo}
              onChange={(v) => setForm((f) => ({ ...f, modalidadTrabajo: v }))}
            />
          </CampoFormulario>
          <CampoFormulario id="vac-vinculacion" label="Tipo de vinculación">
            <Select value={form.tipoVinculacion} onValueChange={(v) => setForm((f) => ({ ...f, tipoVinculacion: v as ModalidadVinculacion }))}>
              <SelectTrigger id="vac-vinculacion" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>
                {MODALIDADES_VINCULACION.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario columnas={3}>
          <CampoFormulario id="vac-salario" label="Salario / presupuesto">
            <CurrencyInput
              id="vac-salario"
              value={form.salarioPresupuesto}
              onChange={(val) => setForm((f) => ({ ...f, salarioPresupuesto: val }))}
              max={NUMERIC_LIMITS.montoMaximo}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="vac-inicio" label="Inicio esperado" error={errores.fecha}>
            <Input
              id="vac-inicio"
              value={form.fechaEsperadaInicio}
              onChange={(e) => setForm((f) => ({ ...f, fechaEsperadaInicio: e.target.value }))}
              placeholder="DD/MM/AAAA"
              inputMode="numeric"
              maxLength={FECHA_TEXTO_MAX_LENGTH}
              aria-invalid={!!errores.fecha}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="vac-duracion" label="Duración">
            <Input
              id="vac-duracion"
              value={form.duracionEstimada}
              onChange={(e) => setForm((f) => ({ ...f, duracionEstimada: e.target.value }))}
              placeholder="Ej: 6 meses"
              maxLength={TEXT_LIMITS.cargo}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario
        titulo="Requisitos del perfil"
        descripcion="Ordenan a los candidatos al postular."
      >
        <CampoFormulario id="vac-areas" label="Habilidades técnicas (áreas)">
          <SelectorMultipleCatalogo
            id="vac-areas"
            opciones={OPCIONES_AREA}
            valor={form.areasRequeridas}
            onChange={(areasRequeridas) => setForm((f) => ({ ...f, areasRequeridas }))}
            placeholder="Selecciona las áreas"
            buscarPlaceholder="Buscar área…"
          />
        </CampoFormulario>
        <CampoFormulario id="vac-tec-requeridas" label="Tecnologías requeridas" ayuda="Pesan el doble que las deseables.">
          <SelectorMultipleCatalogo
            id="vac-tec-requeridas"
            opciones={OPCIONES_TECNOLOGIA}
            valor={form.tecnologiasRequeridas}
            onChange={(tecnologiasRequeridas) => setForm((f) => ({ ...f, tecnologiasRequeridas, tecnologiasDeseables: f.tecnologiasDeseables.filter((id) => !tecnologiasRequeridas.includes(id)) }))}
            placeholder="Selecciona las tecnologías"
            buscarPlaceholder="Buscar tecnología…"
          />
        </CampoFormulario>
        <CampoFormulario id="vac-tec-deseables" label="Tecnologías deseables">
          <SelectorMultipleCatalogo
            id="vac-tec-deseables"
            opciones={OPCIONES_TECNOLOGIA}
            valor={form.tecnologiasDeseables}
            onChange={(tecnologiasDeseables) => setForm((f) => ({ ...f, tecnologiasDeseables }))}
            deshabilitadas={form.tecnologiasRequeridas}
            placeholder="Selecciona las tecnologías"
            buscarPlaceholder="Buscar tecnología…"
          />
        </CampoFormulario>
        <FilaFormulario>
          <CampoFormulario id="vac-experiencia" label="Experiencia mínima">
            <Select value={form.experienciaMinimaAnios || 'ninguno'} onValueChange={(v) => setForm((f) => ({ ...f, experienciaMinimaAnios: v === 'ninguno' ? '' : v }))}>
              <SelectTrigger id="vac-experiencia" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ninguno">Sin mínimo</SelectItem>
                {EXPERIENCIA_NIVELES.map((n) => <SelectItem key={n.anios} value={String(n.anios)}>{n.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="vac-jornada" label="Jornada">
            <Select value={form.jornada || 'ninguna'} onValueChange={(v) => setForm((f) => ({ ...f, jornada: v === 'ninguna' ? '' : (v as Jornada) }))}>
              <SelectTrigger id="vac-jornada" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ninguna">Sin preferencia</SelectItem>
                {JORNADAS.map((j) => <SelectItem key={j} value={j}>{j} · {JORNADA_DESCRIPCION[j]}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Perfil buscado">
        <CampoFormulario id="vac-perfil" label="Perfil requerido y conocimientos técnicos">
          <Textarea
            id="vac-perfil"
            value={form.perfilRequerido}
            onChange={(e) => setForm((f) => ({ ...f, perfilRequerido: e.target.value }))}
            placeholder="Experiencia, tecnologías, nivel de inglés, certificaciones…"
            maxLength={TEXT_LIMITS.comentarioLargo}
            className={CONTROL_AREA}
          />
        </CampoFormulario>
        <CampoFormulario id="vac-observaciones" label="Observaciones">
          <Textarea
            id="vac-observaciones"
            value={form.observaciones}
            onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
            placeholder="Condiciones particulares, notas para el equipo de Talento…"
            maxLength={TEXT_LIMITS.comentarioCorto}
            className={cn(CONTROL_AREA, 'min-h-[72px]')}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </>
  );

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      minimo
      titulo={isEdit ? 'Editar vacante' : 'Nueva vacante'}
      descripcion={isEdit ? vacante?.empresaNombre : 'Define el cargo que la empresa necesita cubrir y sus condiciones.'}
      tamano={isEdit ? 'lg' : 'md'}
      onSubmit={handleSubmit}
      textoEnviar={isEdit ? 'Guardar cambios' : 'Crear vacante'}
      textoEnviando={isEdit ? 'Guardando…' : 'Creando…'}
      enviando={loading}
      deshabilitado={!!errores.fecha || soloLectura}
    >
      {dialogoRequisitos}
      {soloLectura && <AvisoSoloLectura texto={textoSoloLectura('vacantes', permisos.funcion)} />}
      {isEdit && vacante ? (
        // En edición, formulario a la izquierda y seguimiento (actividades + historial) a la
        // derecha: sumar esos paneles debajo del formulario obligaba a desplazarse mucho más.
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col">{campos}</div>
          <div className="flex min-w-0 flex-col lg:border-l lg:border-border/70 lg:pl-6">
            <SeccionFormulario titulo="Actividades y tareas">
              <ActividadesTareasPanel entidadTipo="Vacante" entidadId={vacante.id} entidadNombre={vacante.titulo} />
            </SeccionFormulario>
            <SeccionFormulario titulo="Historial">
              <HistorialTimeline entidadId={vacante.id} emptyMessage="Todavía no hay eventos de auditoría para esta vacante." className="flex flex-col gap-1.5 text-xs" />
            </SeccionFormulario>
          </div>
        </div>
      ) : (
        campos
      )}
    </FormularioDialogo>
  );
}
