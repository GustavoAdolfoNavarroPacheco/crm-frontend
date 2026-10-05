import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2, Info, Loader2, Pencil } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario, SelectorSegmentado } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { PestanasDialogo, type PestanaDialogo } from '@/components/shared/formulario/PestanasDialogo';
import { DatosLectura, EtiquetasLectura } from '@/components/shared/formulario/DatosLectura';
import { DetalleDosColumnas } from '@/components/shared/formulario/DetalleDosColumnas';
import { MetaEncabezado, PESTANAS_BAJO_META } from '@/components/shared/formulario/MetaEncabezado';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { TEXT_LIMITS, NUMERIC_LIMITS, FECHA_TEXTO_MAX_LENGTH, clampNumber } from '@/lib/validation';
import { erroresVisibles, resumenProblemas, validarFormulario } from '@/lib/validarFormulario';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import {
  Vacante,
  EstadoVacante,
  ModalidadTrabajo,
  ESTADOS_VACANTE,
  ESTADO_VACANTE_STYLES,
  MODALIDADES_TRABAJO,
} from '../data/vacantesData';
import { crearVacanteTechLeap, actualizarVacanteTechLeap, useVacantesTechLeap } from '../data/vacantesStore';
import { OportunidadTechLeap, ModalidadVinculacion, MODALIDADES_VINCULACION, formatMonedaCop } from '../data/oportunidadesData';
import { useOportunidadesTechLeap } from '../data/oportunidadesStore';
import { ETIQUETAS_VACANTE, esquemaVacante } from '../data/validacionFormulariosTechLeap';
import { SelectorMultipleCatalogo } from '@/components/shared/formulario/SelectorMultipleCatalogo';
import {
  AREAS_TECNICAS, AREA_POR_ID, EXPERIENCIA_NIVELES, JORNADAS, JORNADA_DESCRIPCION, TECNOLOGIAS, TECNOLOGIA_POR_ID, nombreExperiencia,
  type Jornada,
} from '../data/matchingCatalogos';
import { inferirAnios, inferirTecnologias } from '../data/matchingCandidatos';
import { HistorialTimeline } from './HistorialTimeline';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';
import { EtiquetaEstado } from './pagina/EtiquetaEstado';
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
type FormVacante = typeof EMPTY_FORM;

/** Pestañas del modo edición. «Detalles» se lee y se edita completa con «Editar» / «Guardar». */
type PestanaVacante = 'detalles' | 'actividades' | 'historial';

const PESTANAS: PestanaDialogo<PestanaVacante>[] = [
  { clave: 'detalles', etiqueta: 'Detalles' },
  { clave: 'actividades', etiqueta: 'Actividades' },
  { clave: 'historial', etiqueta: 'Historial' },
];

/** Reglas de validación (esquemaVacante) que aplican al editar. «oportunidad» no: en edición viene fija. */
const VALIDACION_EDICION = ['titulo', 'responsable', 'motivo', 'fecha'];

const OPCIONES_TECNOLOGIA = TECNOLOGIAS.map((t) => ({ id: t.id, nombre: t.nombre, grupo: t.categoria }));
const OPCIONES_AREA = AREAS_TECNICAS.map((a) => ({ id: a.id, nombre: a.nombre }));

function formDeVacante(v: Vacante): FormVacante {
  return {
    titulo: v.titulo,
    perfilRequerido: v.perfilRequerido,
    modalidadTrabajo: v.modalidadTrabajo,
    tipoVinculacion: v.tipoVinculacion,
    salarioPresupuesto: v.salarioPresupuesto ?? 0,
    fechaEsperadaInicio: v.fechaEsperadaInicio,
    duracionEstimada: v.duracionEstimada ?? '',
    cantidadVacantes: v.cantidadVacantes,
    estado: v.estado,
    responsable: v.responsable,
    observaciones: v.observaciones ?? '',
    areasRequeridas: v.areasRequeridas ?? [],
    // Las vacantes anteriores solo traen el perfil en texto: se proponen las tecnologías y los años que se
    // leen de ahí para que la persona los confirme (se guardan al pulsar «Guardar» en Requisitos).
    tecnologiasRequeridas: v.tecnologiasRequeridas?.length ? v.tecnologiasRequeridas : inferirTecnologias(`${v.titulo} ${v.perfilRequerido}`),
    tecnologiasDeseables: v.tecnologiasDeseables ?? [],
    experienciaMinimaAnios: String(v.experienciaMinimaAnios ?? inferirAnios(v.perfilRequerido) ?? ''),
    jornada: v.jornada ?? '',
  };
}

/** Lo que se escribe en Firestore al guardar. `null` (no `undefined`) borra un dato ya guardado. */
function parcheVacante(form: FormVacante): Partial<Vacante> {
  return {
    titulo: form.titulo.trim(),
    estado: form.estado,
    responsable: form.responsable,
    cantidadVacantes: Number(form.cantidadVacantes) || 1,
    observaciones: form.observaciones.trim() || null,
    modalidadTrabajo: form.modalidadTrabajo,
    tipoVinculacion: form.tipoVinculacion,
    salarioPresupuesto: form.salarioPresupuesto || null,
    fechaEsperadaInicio: form.fechaEsperadaInicio.trim(),
    duracionEstimada: form.duracionEstimada.trim() || null,
    perfilRequerido: form.perfilRequerido.trim(),
    areasRequeridas: form.areasRequeridas,
    tecnologiasRequeridas: form.tecnologiasRequeridas,
    tecnologiasDeseables: form.tecnologiasDeseables,
    experienciaMinimaAnios: form.experienciaMinimaAnios === '' ? null : Number(form.experienciaMinimaAnios),
    jornada: form.jornada || null,
  };
}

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
  // Al guardar por pestañas el diálogo sigue abierto: se lee la vacante en vivo para mostrar lo recién guardado.
  const vacantesVivas = useVacantesTechLeap(open && isEdit);
  const vacanteActual = vacante ? (vacantesVivas.find((v) => v.id === vacante.id) ?? vacante) : null;
  // Mismo criterio que TareaDialog.tsx / CrearOportunidadTechLeapDialog.tsx.
  const asignables = allowedUsers.filter((u) => u.roles.includes('tech-leap') || u.roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r)));
  const nombreResponsable = (email: string) => allowedUsers.find((u) => u.email.toLowerCase() === email.toLowerCase())?.nombre?.trim() || email;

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
  // Modo edición: pestaña visible, si «Detalles» se está editando y, si se intenta salir con cambios, a cuál iba.
  const [tab, setTab] = useState<PestanaVacante>('detalles');
  const [editando, setEditando] = useState(false);
  const [pestanaPendiente, setPestanaPendiente] = useState<PestanaVacante | null>(null);
  const contenidoRef = useRef<HTMLDivElement>(null);
  // Valor de "Fecha esperada de inicio" tal como venía guardado al abrir el diálogo — algunas
  // vacantes ya existentes tienen esa fecha en un formato distinto a DD/MM/AAAA (se guardaron
  // antes de que este campo tuviera formato exigido). Validar el formato SOLO cuando el usuario
  // cambia el valor (no contra el que ya traía) evita bloquear "Guardar cambios" en un registro
  // real por un dato antiguo que la persona ni siquiera está tocando — encontrado en vivo
  // probando esta misma vacante.
  const fechaInicioCargadaRef = useRef('');

  useEffect(() => {
    if (!open) return;
    setIntentado(false);
    setMotivoEstado('');
    setTab('detalles');
    setEditando(false);
    setPestanaPendiente(null);
    if (vacante) {
      setOportunidadId(vacante.oportunidadId);
      setForm(formDeVacante(vacante));
      fechaInicioCargadaRef.current = vacante.fechaEsperadaInicio;
    } else {
      setOportunidadId(oportunidadFija?.id ?? '');
      setForm({ ...EMPTY_FORM, tipoVinculacion: oportunidadFija?.modalidad ?? 'Staffing', responsable: currentUser?.email || '' });
      fechaInicioCargadaRef.current = '';
    }
  }, [open, vacante, oportunidadFija, currentUser]);

  // Al pasar a editar, el primer campo de la pestaña recibe el foco.
  useEffect(() => {
    if (!editando) return;
    const id = requestAnimationFrame(() => {
      contenidoRef.current?.querySelector<HTMLElement>('input:not([disabled]):not([type=hidden]), textarea:not([disabled]), button[role=combobox]:not([disabled])')?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [editando, tab]);

  const oportunidadSeleccionada = oportunidadFija ?? oportunidadesTodas.find((o) => o.id === oportunidadId);
  const cambiaEstado = isEdit && !!vacanteActual && form.estado !== vacanteActual.estado;
  // Una sola fuente de reglas (data/validacionFormulariosTechLeap.ts): pinta los errores y decide si se guarda.
  const validacion = validarFormulario(
    esquemaVacante({ fechaCargada: fechaInicioCargadaRef.current, cambiaEstado }),
    { oportunidad: oportunidadSeleccionada?.id ?? '', titulo: form.titulo, responsable: form.responsable, fecha: form.fechaEsperadaInicio, motivo: motivoEstado },
  );
  const errores = erroresVisibles(validacion, intentado);

  const handleCrear = async () => {
    setIntentado(true);
    if (!validacion.valido || !oportunidadSeleccionada) {
      toast.error(resumenProblemas(validacion, ETIQUETAS_VACANTE));
      return;
    }

    setLoading(true);
    try {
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
        experienciaMinimaAnios: form.experienciaMinimaAnios === '' ? null : Number(form.experienciaMinimaAnios),
        jornada: form.jornada || null,
      }, responsable);
      toast.success('Vacante creada exitosamente');
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al crear la vacante', { description: message });
    } finally {
      setLoading(false);
    }
  };

  /** Guarda los detalles de la vacante; el diálogo sigue abierto. */
  const handleGuardar = async (omitir = false) => {
    if (!vacanteActual || tab !== 'detalles') return;
    setIntentado(true);
    const problemas = validacion.problemas.filter((p) => VALIDACION_EDICION.includes(p.campo));
    if (problemas.length > 0) {
      toast.error(resumenProblemas({ valido: false, problemas }, ETIQUETAS_VACANTE));
      return;
    }

    setLoading(true);
    try {
      await actualizarVacanteTechLeap(vacanteActual, parcheVacante(form), responsable, motivoEstado, { omitirRequisitos: omitir });
      toast.success('Cambios guardados');
      setEditando(false);
      setIntentado(false);
      setMotivoEstado('');
    } catch (err) {
      if (manejarRequisitos(err, () => handleGuardar(true))) return;
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar la vacante', { description: message });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isEdit) void handleCrear();
    else if (editando) void handleGuardar();
  };

  /** Deja el formulario como está guardado y sale del modo edición. */
  const descartarCambios = () => {
    if (vacanteActual) {
      setForm(formDeVacante(vacanteActual));
      fechaInicioCargadaRef.current = vacanteActual.fechaEsperadaInicio;
    }
    setMotivoEstado('');
    setIntentado(false);
    setEditando(false);
  };

  const iniciarEdicion = () => {
    descartarCambios();
    setEditando(true);
  };

  const hayCambiosSinGuardar = (() => {
    if (!editando || !vacanteActual) return false;
    const base = formDeVacante(vacanteActual);
    return (Object.keys(base) as (keyof FormVacante)[]).some((k) => JSON.stringify(form[k]) !== JSON.stringify(base[k])) || motivoEstado.trim() !== '';
  })();

  const cambiarPestana = (nueva: PestanaVacante) => {
    if (nueva === tab) return;
    if (hayCambiosSinGuardar) {
      setPestanaPendiente(nueva);
      return;
    }
    descartarCambios();
    setTab(nueva);
  };

  // ── Campos (los mismos en «Nueva vacante» y en «Detalles» al editar; solo cambia cómo se reparten) ──
  const fOportunidad = (
    <CampoFormulario
      id="vac-oportunidad"
      label="Oportunidad de origen"
      requerido={!isEdit}
      error={errores.oportunidad}
      ayuda={!oportunidadFija && !isEdit ? 'Solo aparecen las oportunidades en etapa Ganada.' : undefined}
    >
      {oportunidadFija || isEdit ? (
        <div id="vac-oportunidad" className="flex min-h-10 items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-sm text-muted-foreground">
          <Building2 className="h-4 w-4 shrink-0" />
          <span className="min-w-0 break-words">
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
  );

  const fTitulo = (
    <CampoFormulario id="vac-titulo" label="Título de la vacante" requerido error={errores.titulo}>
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
  );

  const fEstado = (
    <CampoFormulario id="vac-estado" label="Estado">
      <Select value={form.estado} onValueChange={(v) => setForm((f) => ({ ...f, estado: v as EstadoVacante }))}>
        <SelectTrigger id="vac-estado" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
        <SelectContent>
          {ESTADOS_VACANTE.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
        </SelectContent>
      </Select>
    </CampoFormulario>
  );

  const fMotivoEstado = cambiaEstado && (
    <CampoFormulario id="vac-motivo-estado" label={`Motivo del cambio a «${form.estado}»`} requerido error={errores.motivo} className="animate-in fade-in-0 slide-in-from-top-1 duration-200">
      <Textarea
        id="vac-motivo-estado"
        value={motivoEstado}
        onChange={(e) => setMotivoEstado(e.target.value)}
        placeholder="Por qué cambia; queda en el historial con tu nombre y la fecha."
        maxLength={TEXT_LIMITS.comentarioCorto}
        aria-invalid={!!errores.motivo}
        className={cn(CONTROL_AREA, 'min-h-[72px]')}
      />
    </CampoFormulario>
  );

  const fResponsable = (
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
  );

  const fCantidad = (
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
  );

  const fModalidad = (
    <CampoFormulario id="vac-modalidad-trabajo" label="Modalidad de trabajo">
      <SelectorSegmentado
        id="vac-modalidad-trabajo"
        etiqueta="Modalidad de trabajo"
        opciones={MODALIDADES_TRABAJO}
        valor={form.modalidadTrabajo}
        onChange={(v) => setForm((f) => ({ ...f, modalidadTrabajo: v }))}
      />
    </CampoFormulario>
  );

  const fVinculacion = (
    <CampoFormulario id="vac-vinculacion" label="Tipo de vinculación">
      <Select value={form.tipoVinculacion} onValueChange={(v) => setForm((f) => ({ ...f, tipoVinculacion: v as ModalidadVinculacion }))}>
        <SelectTrigger id="vac-vinculacion" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
        <SelectContent>
          {MODALIDADES_VINCULACION.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
        </SelectContent>
      </Select>
    </CampoFormulario>
  );

  const fSalario = (
    <CampoFormulario id="vac-salario" label="Salario / presupuesto">
      <CurrencyInput
        id="vac-salario"
        value={form.salarioPresupuesto}
        onChange={(val) => setForm((f) => ({ ...f, salarioPresupuesto: val }))}
        max={NUMERIC_LIMITS.montoMaximo}
        className={cn(CONTROL, 'font-medium tabular-nums')}
      />
    </CampoFormulario>
  );

  const fInicio = (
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
  );

  const fDuracion = (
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
  );

  const fAreas = (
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
  );

  const fTecRequeridas = (
    <CampoFormulario id="vac-tec-requeridas" label="Tecnologías requeridas">
      <SelectorMultipleCatalogo
        id="vac-tec-requeridas"
        opciones={OPCIONES_TECNOLOGIA}
        valor={form.tecnologiasRequeridas}
        onChange={(tecnologiasRequeridas) => setForm((f) => ({ ...f, tecnologiasRequeridas, tecnologiasDeseables: f.tecnologiasDeseables.filter((id) => !tecnologiasRequeridas.includes(id)) }))}
        placeholder="Selecciona las tecnologías"
        buscarPlaceholder="Buscar tecnología…"
      />
    </CampoFormulario>
  );

  const fTecDeseables = (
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
  );

  const fExperiencia = (
    <CampoFormulario id="vac-experiencia" label="Experiencia mínima">
      <Select value={form.experienciaMinimaAnios || 'ninguno'} onValueChange={(v) => setForm((f) => ({ ...f, experienciaMinimaAnios: v === 'ninguno' ? '' : v }))}>
        <SelectTrigger id="vac-experiencia" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="ninguno">Sin mínimo</SelectItem>
          {EXPERIENCIA_NIVELES.map((n) => <SelectItem key={n.anios} value={String(n.anios)}>{n.nombre}</SelectItem>)}
        </SelectContent>
      </Select>
    </CampoFormulario>
  );

  const fJornada = (
    <CampoFormulario id="vac-jornada" label="Jornada">
      <Select value={form.jornada || 'ninguna'} onValueChange={(v) => setForm((f) => ({ ...f, jornada: v === 'ninguna' ? '' : (v as Jornada) }))}>
        <SelectTrigger id="vac-jornada" className={CONTROL_SELECT}><SelectValue>{form.jornada || 'Sin preferencia'}</SelectValue></SelectTrigger>
        <SelectContent>
          <SelectItem value="ninguna">Sin preferencia</SelectItem>
          {JORNADAS.map((j) => <SelectItem key={j} value={j}>{j} · {JORNADA_DESCRIPCION[j]}</SelectItem>)}
        </SelectContent>
      </Select>
    </CampoFormulario>
  );

  const fPerfil = (
    <CampoFormulario id="vac-perfil" label="Perfil requerido y conocimientos técnicos">
      <Textarea
        id="vac-perfil"
        value={form.perfilRequerido}
        onChange={(e) => setForm((f) => ({ ...f, perfilRequerido: e.target.value }))}
        placeholder="Experiencia, tecnologías, nivel de inglés, certificaciones…"
        maxLength={TEXT_LIMITS.comentarioLargo}
        className={cn(CONTROL_AREA, isEdit && 'min-h-[112px]')}
      />
    </CampoFormulario>
  );

  const fObservaciones = (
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
  );

  const DESCRIPCION_REQUISITOS = 'Ordenan a los candidatos al postular. Las tecnologías requeridas pesan el doble que las deseables.';

  // ── «Nueva vacante»: un solo formulario con todas las secciones ──
  const camposNueva = (
    <>
      {soloLectura && <AvisoSoloLectura texto={textoSoloLectura('vacantes', permisos.funcion)} />}
      <SeccionFormulario titulo="Información general">
        {fOportunidad}
        {fTitulo}
        <FilaFormulario>{fResponsable}{fCantidad}</FilaFormulario>
      </SeccionFormulario>
      <SeccionFormulario titulo="Condiciones">
        <FilaFormulario>{fModalidad}{fVinculacion}</FilaFormulario>
        <FilaFormulario columnas={3}>{fSalario}{fInicio}{fDuracion}</FilaFormulario>
      </SeccionFormulario>
      <SeccionFormulario titulo="Requisitos del perfil" descripcion={DESCRIPCION_REQUISITOS}>
        {fAreas}
        {fTecRequeridas}
        {fTecDeseables}
        <FilaFormulario>{fExperiencia}{fJornada}</FilaFormulario>
      </SeccionFormulario>
      <SeccionFormulario titulo="Perfil buscado">
        {fPerfil}
        {fObservaciones}
      </SeccionFormulario>
    </>
  );

  // ── «Editar vacante»: «Detalles» en dos columnas — lo que describe el cargo a la izquierda, la ficha de
  //    gestión y condiciones a la derecha. Se lee y se edita completa con un solo «Editar» / «Guardar». ──
  const base = vacanteActual ? formDeVacante(vacanteActual) : EMPTY_FORM;
  const requisitosInterpretados = !!vacanteActual && !vacanteActual.tecnologiasRequeridas?.length && base.tecnologiasRequeridas.length > 0;
  const nombresTecnologias = (ids: string[]) => ids.map((id) => TECNOLOGIA_POR_ID.get(id)?.nombre ?? id);
  const chips = (items: string[]) => (items.length > 0 ? <EtiquetasLectura items={items} /> : null);
  const textoLectura = (texto?: string | null) => (
    texto?.trim() ? <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">{texto}</p> : <p className="text-sm text-muted-foreground">—</p>
  );

  const columnaPrincipal = (
    <>
      <SeccionFormulario titulo="Perfil buscado">
        {editando ? <>{fTitulo}{fPerfil}</> : textoLectura(vacanteActual?.perfilRequerido)}
      </SeccionFormulario>
      <SeccionFormulario titulo="Requisitos del perfil" descripcion={DESCRIPCION_REQUISITOS}>
        {editando ? (
          <>
            {fAreas}
            <FilaFormulario>{fTecRequeridas}{fTecDeseables}</FilaFormulario>
            <FilaFormulario>{fExperiencia}{fJornada}</FilaFormulario>
          </>
        ) : (
          <>
            <DatosLectura
              apilado
              columnas={2}
              datos={[
                { etiqueta: 'Habilidades técnicas (áreas)', valor: chips(base.areasRequeridas.map((id) => AREA_POR_ID.get(id)?.nombre ?? id)), completo: true },
                { etiqueta: 'Tecnologías requeridas', valor: chips(nombresTecnologias(base.tecnologiasRequeridas)) },
                { etiqueta: 'Tecnologías deseables', valor: chips(nombresTecnologias(base.tecnologiasDeseables)) },
                { etiqueta: 'Experiencia mínima', valor: base.experienciaMinimaAnios === '' ? 'Sin mínimo' : nombreExperiencia(Number(base.experienciaMinimaAnios)) },
                { etiqueta: 'Jornada', valor: base.jornada || 'Sin preferencia' },
              ]}
            />
            {requisitosInterpretados && (
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Estos requisitos se interpretaron del texto del perfil. Pulsa «Editar» y «Guardar» para confirmarlos.
              </p>
            )}
          </>
        )}
      </SeccionFormulario>
      <SeccionFormulario titulo="Notas del equipo">
        {editando ? fObservaciones : textoLectura(vacanteActual?.observaciones)}
      </SeccionFormulario>
    </>
  );

  const columnaLateral = (
    <>
      <SeccionFormulario titulo="Gestión">
        {editando ? (
          <>
            {fOportunidad}
            {fEstado}
            {fMotivoEstado}
            {fResponsable}
            {fCantidad}
          </>
        ) : (
          vacanteActual && (
            <DatosLectura
              apilado
              datos={[
                { etiqueta: 'Oportunidad de origen', valor: oportunidadSeleccionada ? `${oportunidadSeleccionada.nombre} · ${oportunidadSeleccionada.empresaNombre}` : vacanteActual.empresaNombre },
                { etiqueta: 'Responsable', valor: vacanteActual.responsable ? nombreResponsable(vacanteActual.responsable) : '' },
                { etiqueta: 'Cantidad de vacantes', valor: vacanteActual.cantidadVacantes },
              ]}
            />
          )
        )}
      </SeccionFormulario>
      <SeccionFormulario titulo="Condiciones">
        {editando ? (
          <>
            {fModalidad}
            {fVinculacion}
            {fSalario}
            <FilaFormulario>{fInicio}{fDuracion}</FilaFormulario>
          </>
        ) : (
          vacanteActual && (
            <DatosLectura
              apilado
              columnas={2}
              datos={[
                { etiqueta: 'Modalidad', valor: vacanteActual.modalidadTrabajo },
                { etiqueta: 'Vinculación', valor: vacanteActual.tipoVinculacion },
                { etiqueta: 'Salario / presupuesto', valor: vacanteActual.salarioPresupuesto ? formatMonedaCop(vacanteActual.salarioPresupuesto) : '', completo: true },
                { etiqueta: 'Inicio esperado', valor: vacanteActual.fechaEsperadaInicio },
                { etiqueta: 'Duración', valor: vacanteActual.duracionEstimada },
              ]}
            />
          )
        )}
      </SeccionFormulario>
    </>
  );

  const contenidoEdicion = vacanteActual ? (
    <div ref={contenidoRef} key={`${tab}-${editando}`} className="flex flex-col gap-4 animate-in fade-in-0 duration-200 motion-reduce:animate-none">
      {soloLectura && tab === 'detalles' && <AvisoSoloLectura texto={textoSoloLectura('vacantes', permisos.funcion)} />}
      {tab === 'detalles' && (
        <DetalleDosColumnas principal={columnaPrincipal} lateral={columnaLateral} etiquetaLateral="Gestión y condiciones" />
      )}
      {tab === 'actividades' && <ActividadesTareasPanel entidadTipo="Vacante" entidadId={vacanteActual.id} entidadNombre={vacanteActual.titulo} />}
      {tab === 'historial' && <HistorialTimeline entidadId={vacanteActual.id} emptyMessage="Todavía no hay eventos de auditoría para esta vacante." className="flex flex-col gap-1.5 text-xs" />}
    </div>
  ) : null;

  // Encabezado al editar: la vacante como título y, debajo, su estado y la empresa; visibles en todas las pestañas.
  const metaEdicion = vacanteActual && (
    <MetaEncabezado
      estado={<EtiquetaEstado estilo={ESTADO_VACANTE_STYLES[vacanteActual.estado]?.badge ?? ''}>{vacanteActual.estado}</EtiquetaEstado>}
      empresa={vacanteActual.empresaNombre}
    />
  );

  const cerrar = () => onOpenChange(false);
  const botonCerrar = <Button key="cerrar" type="button" variant="ghost" onClick={cerrar} className="h-10 px-4">Cerrar</Button>;
  // Los `key` distintos hacen que «Editar» (type=button) y «Guardar» (type=submit) sean botones distintos:
  // si React reutilizara el mismo, el clic en «Editar» enviaría el formulario al cambiar su tipo.
  const accionesPie = !isEdit || !vacanteActual
    ? undefined
    : tab !== 'detalles'
      ? <>{botonCerrar}</>
      : editando
        ? (
          <>
            <Button key="cancelar" type="button" variant="ghost" onClick={descartarCambios} disabled={loading} className="h-10 px-4">Cancelar</Button>
            <Button key="guardar" type="submit" disabled={loading || soloLectura || !!errores.fecha} className="h-10 min-w-[140px] gap-2 px-5 shadow-sm">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </>
        )
        : (
          <>
            {botonCerrar}
            {!soloLectura && (
              <Button key="editar" type="button" variant="outline" onClick={iniciarEdicion} className="h-10 gap-2 px-4">
                <Pencil className="h-4 w-4" aria-hidden="true" /> Editar
              </Button>
            )}
          </>
        );
  const notaPie = !isEdit
    ? undefined
    : tab === 'actividades'
      ? 'Los cambios de esta pestaña se guardan al instante'
      : tab === 'historial'
        ? ''
        : editando
          ? hayCambiosSinGuardar ? 'Tienes cambios sin guardar' : 'Editando: los cambios se aplican al guardar'
          : undefined;

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      minimo
      sobretitulo={isEdit && vacanteActual ? 'Editar vacante' : undefined}
      titulo={isEdit && vacanteActual ? vacanteActual.titulo : isEdit ? 'Editar vacante' : 'Nueva vacante'}
      descripcion={isEdit ? metaEdicion : 'Define el cargo que la empresa necesita cubrir y sus condiciones.'}
      tamano={isEdit ? 'lg' : 'md'}
      altura="alta"
      pestanas={isEdit ? <PestanasDialogo pestanas={PESTANAS} activa={tab} onCambiar={cambiarPestana} etiqueta="Secciones de la vacante" className={PESTANAS_BAJO_META} /> : undefined}
      onSubmit={handleSubmit}
      textoEnviar="Crear vacante"
      textoEnviando="Creando…"
      enviando={loading}
      deshabilitado={!!errores.fecha || soloLectura}
      acciones={accionesPie}
      notaPie={notaPie}
      extra={
        isEdit ? (
          <ConfirmDialog
            open={pestanaPendiente !== null}
            onOpenChange={(o) => { if (!o) setPestanaPendiente(null); }}
            title="Hay cambios sin guardar"
            description="Si cambias de pestaña ahora, lo que editaste en esta pestaña se descartará."
            confirmLabel="Descartar cambios"
            cancelLabel="Seguir editando"
            onConfirm={() => {
              descartarCambios();
              if (pestanaPendiente) setTab(pestanaPendiente);
              setPestanaPendiente(null);
            }}
          />
        ) : undefined
      }
    >
      {dialogoRequisitos}
      {isEdit && vacanteActual ? contenidoEdicion : camposNueva}
    </FormularioDialogo>
  );
}
