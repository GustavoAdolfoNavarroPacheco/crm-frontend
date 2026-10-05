import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ExternalLink, FileText, Info, Loader2, Mail, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { CampoFormulario, ChipOpcion, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { ZonaArchivo } from '@/components/shared/formulario/ZonaArchivo';
import { PestanasDialogo, type PestanaDialogo } from '@/components/shared/formulario/PestanasDialogo';
import { SelectorMultipleCatalogo } from '@/components/shared/formulario/SelectorMultipleCatalogo';
import { SelectorCiudad } from '@/components/shared/formulario/SelectorCiudad';
import { DatosLectura, EtiquetasLectura } from '@/components/shared/formulario/DatosLectura';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { getCiudadById } from '@/data/colombiaDivipola';
import { fechaLegible } from '@/lib/fechaLegible';
import { DetalleDosColumnas } from '@/components/shared/formulario/DetalleDosColumnas';
import { MetaEncabezado, PESTANAS_BAJO_META } from '@/components/shared/formulario/MetaEncabezado';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SoportesCandidatoPanel } from './SoportesCandidatoPanel';
import {
  TEXT_LIMITS,
  EMAIL_MAX_LENGTH,
  CELULAR_MAX_LENGTH,
  FILE_SIZE_LIMITS,
  formatFileSizeMB,
} from '@/lib/validation';
import { erroresVisibles, resumenProblemas, validarFormulario } from '@/lib/validarFormulario';
import { ETIQUETAS_CANDIDATO, esquemaCandidato } from '../data/validacionFormulariosTechLeap';
import { useAuth } from '@/contexts/AuthContext';
import { Candidato } from '../data/candidatosData';
import {
  AREAS_TECNICAS, AREA_POR_ID, CATEGORIAS_TECNOLOGIA, EXPERIENCIA_NIVELES, JORNADAS, JORNADA_DESCRIPCION, MODALIDADES_DISPONIBLES, MOVILIDADES, MOVILIDAD_POR_ID, TECNOLOGIAS, TECNOLOGIA_POR_ID, nombreExperiencia,
  type Jornada, type ModalidadDisponible, type MovilidadId,
} from '../data/matchingCatalogos';
import { areasDesdeTecnologias, diasDeEspera, inferirAnios, inferirTecnologias } from '../data/matchingCandidatos';
import {
  crearCandidatoTechLeap,
  actualizarCandidatoTechLeap,
  uploadHojaVidaCandidato,
  deleteHojaVidaCandidato,
  normalizeDocumento,
  useCandidatoTechLeapPorId,
} from '../data/candidatosStore';
import { HistorialTimeline } from './HistorialTimeline';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';
import { EnviarCorreoDialog } from './EnviarCorreoDialog';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';
import { AvisoSoloLectura } from '../components/AvisoSoloLectura';

type PestanaCandidato = 'detalles' | 'soportes' | 'actividades' | 'historial';

interface CandidatoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Si se pasa, el diálogo edita este candidato en vez de crear uno nuevo. */
  candidato?: Candidato | null;
}

const EMPTY_FORM = {
  nombreCompleto: '',
  documento: '',
  email: '',
  telefono: '',
  experiencia: '',
  habilidadesTecnicas: '',
  disponibilidad: '',
  resultadosEvaluacion: '',
  observaciones: '',
  // Perfil para el matching con vacantes.
  areasTecnicas: [] as string[],
  tecnologias: [] as string[],
  experienciaAnios: '',
  modalidadesTrabajo: [] as ModalidadDisponible[],
  jornadas: [] as Jornada[],
  movilidad: '' as MovilidadId | '',
  ciudad: '',
  fechaIngresoEtapaElectiva: '',
};

type FormCandidato = typeof EMPTY_FORM;

/** Valores del formulario a partir de lo guardado. Los candidatos anteriores solo tienen texto libre: se proponen las
 * tecnologías, el área y los años que se leen de ese texto para que la persona los confirme al guardar. */
function formDeCandidato(c: Candidato): FormCandidato {
  const tecnologiasIniciales = c.tecnologias?.length ? c.tecnologias : inferirTecnologias(`${c.habilidadesTecnicas} ${c.experiencia}`);
  const aniosIniciales = c.experienciaAnios ?? inferirAnios(c.experiencia);
  return {
    nombreCompleto: c.nombreCompleto,
    documento: c.documento,
    email: c.email ?? '',
    telefono: c.telefono ?? '',
    experiencia: c.experiencia,
    habilidadesTecnicas: c.habilidadesTecnicas,
    disponibilidad: c.disponibilidad,
    resultadosEvaluacion: c.resultadosEvaluacion ?? '',
    observaciones: c.observaciones ?? '',
    tecnologias: tecnologiasIniciales,
    areasTecnicas: c.areasTecnicas?.length ? c.areasTecnicas : areasDesdeTecnologias(tecnologiasIniciales),
    experienciaAnios: aniosIniciales === undefined ? '' : String(aniosIniciales),
    modalidadesTrabajo: c.modalidadesTrabajo ?? [],
    jornadas: c.jornadas ?? [],
    movilidad: c.movilidad ?? '',
    ciudad: c.ciudad ?? '',
    fechaIngresoEtapaElectiva: c.fechaIngresoEtapaElectiva || (c.createdAt ?? '').slice(0, 10),
  };
}

const OPCIONES_TECNOLOGIA = TECNOLOGIAS.map((t) => ({ id: t.id, nombre: t.nombre, grupo: t.categoria }));
const OPCIONES_AREA = AREAS_TECNICAS.map((a) => ({ id: a.id, nombre: a.nombre }));

function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Alterna un valor dentro de una lista (chips de selección múltiple). */
const alternarEn = <T,>(lista: T[], valor: T): T[] => (lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor]);

export function CandidatoDialog({ open, onOpenChange, candidato }: CandidatoDialogProps) {
  const { currentUser } = useAuth();
  const responsable = currentUser?.email || 'Sistema';
  const isEdit = !!candidato;
  // Al guardar, el diálogo sigue abierto: se lee el candidato en vivo para mostrar lo recién guardado.
  const candidatoVivo = useCandidatoTechLeapPorId(open && candidato ? candidato.id : undefined);
  const candidatoActual = candidato ? (candidatoVivo?.id === candidato.id ? candidatoVivo : candidato) : null;

  const [form, setForm] = useState(EMPTY_FORM);
  // hojaVidaUrl/hojaVidaNombre reflejan la hoja de vida ya persistida (o su ausencia); un
  // archivo recién seleccionado vive en `pendingFile` y no toca Storage hasta guardar — así,
  // si el usuario cancela el diálogo, nunca se sube ni se borra nada de Storage (ver auditoría
  // del módulo: antes, adjuntar/quitar escribía en Storage al instante y "Cancelar" dejaba
  // archivos huérfanos o el documento apuntando a un archivo ya borrado).
  const [hojaVidaUrl, setHojaVidaUrl] = useState<string | undefined>();
  const [hojaVidaNombre, setHojaVidaNombre] = useState<string | undefined>();
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const permisos = usePermisosEscrituraTechLeap();
  const [loading, setLoading] = useState(false);
  const [enviarCorreoOpen, setEnviarCorreoOpen] = useState(false);
  // Errores de "obligatorio" solo tras el primer intento de guardar (ver CrearOportunidadTechLeapDialog).
  const [intentado, setIntentado] = useState(false);
  // Modo edición: pestaña visible, si «Detalles» se está editando y, si se intenta salir con cambios, a cuál iba.
  const [tab, setTab] = useState<PestanaCandidato>('detalles');
  const [editando, setEditando] = useState(false);
  const [pestanaPendiente, setPestanaPendiente] = useState<PestanaCandidato | null>(null);
  const contenidoRef = useRef<HTMLDivElement>(null);
  // Hoja de vida que tenía el candidato al abrir el diálogo — se usa para saber, después de
  // guardar con éxito, si hay que borrar el archivo anterior de Storage (fue quitado o
  // reemplazado). No es estado porque no debe cambiar mientras el diálogo está abierto.
  const originalHojaVidaUrlRef = useRef<string | undefined>(undefined);
  // Email/teléfono tal como venían guardados al abrir el diálogo — algunos candidatos ya
  // existentes tienen esos campos en formatos que la validación no aceptaría si se tecleasen
  // hoy. Solo se valida el formato cuando el usuario CAMBIA el valor, nunca contra el que ya
  // traía el registro — evita bloquear "Guardar Cambios" por un dato antiguo sin tocar (mismo
  // problema real encontrado en VacanteDialog.tsx).
  const cargadoRef = useRef({ email: '', telefono: '' });

  useEffect(() => {
    if (!open) return;
    if (candidato) {
      setForm(formDeCandidato(candidato));
      setHojaVidaUrl(candidato.hojaVidaUrl);
      setHojaVidaNombre(candidato.hojaVidaNombre);
      originalHojaVidaUrlRef.current = candidato.hojaVidaUrl;
      cargadoRef.current = { email: candidato.email ?? '', telefono: candidato.telefono ?? '' };
    } else {
      setForm({ ...EMPTY_FORM, fechaIngresoEtapaElectiva: hoyISO() });
      setHojaVidaUrl(undefined);
      setHojaVidaNombre(undefined);
      originalHojaVidaUrlRef.current = undefined;
      cargadoRef.current = { email: '', telefono: '' };
    }
    setPendingFile(null);
    setIntentado(false);
    setTab('detalles');
    setEditando(false);
    setPestanaPendiente(null);
  }, [open, candidato]);

  // Al pasar a editar, el primer campo recibe el foco.
  useEffect(() => {
    if (!editando) return;
    const id = requestAnimationFrame(() => {
      contenidoRef.current?.querySelector<HTMLElement>('input:not([disabled]):not([type=hidden]), textarea:not([disabled]), button[role=combobox]:not([disabled])')?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [editando, tab]);

  // Misma validación para lo elegido en el selector y lo que se suelta sobre la zona.
  const procesarHojaVida = (file: File) => {
    // El atributo `accept` del input es solo una sugerencia del selector de archivos del
    // sistema operativo — no bloquea nada (un archivo renombrado o arrastrado lo evade sin
    // problema). La extensión sí se revalida aquí; el tamaño nunca se validaba.
    const extension = file.name.toLowerCase().split('.').pop() ?? '';
    if (!['pdf', 'doc', 'docx'].includes(extension)) {
      toast.error('Formato no permitido', { description: 'Solo se aceptan archivos PDF, DOC o DOCX.' });
      return;
    }
    if (file.size > FILE_SIZE_LIMITS.documento) {
      toast.error('Archivo demasiado grande', {
        description: `El archivo pesa ${formatFileSizeMB(file.size)}; el máximo permitido es ${formatFileSizeMB(FILE_SIZE_LIMITS.documento)}.`,
      });
      return;
    }
    setPendingFile(file);
  };

  const handleQuitarHojaVida = () => {
    if (pendingFile) {
      // Nunca se llegó a subir a Storage — no hay nada que borrar.
      setPendingFile(null);
      return;
    }
    setHojaVidaUrl(undefined);
    setHojaVidaNombre(undefined);
  };

  // Una sola fuente de reglas (data/validacionFormulariosTechLeap.ts): pinta los errores y decide si se guarda.
  const validacion = validarFormulario(
    esquemaCandidato({ cargado: cargadoRef.current }),
    { nombre: form.nombreCompleto, documento: form.documento, email: form.email, telefono: form.telefono },
  );
  const errores = erroresVisibles(validacion, intentado);

  /** Deja el formulario como está guardado y sale del modo edición. */
  const descartarCambios = () => {
    if (candidatoActual) {
      setForm(formDeCandidato(candidatoActual));
      setHojaVidaUrl(candidatoActual.hojaVidaUrl);
      setHojaVidaNombre(candidatoActual.hojaVidaNombre);
      originalHojaVidaUrlRef.current = candidatoActual.hojaVidaUrl;
      cargadoRef.current = { email: candidatoActual.email ?? '', telefono: candidatoActual.telefono ?? '' };
    }
    setPendingFile(null);
    setIntentado(false);
    setEditando(false);
  };

  const iniciarEdicion = () => {
    descartarCambios();
    setEditando(true);
  };

  const hayCambiosSinGuardar = (() => {
    if (!editando || !candidatoActual) return false;
    const guardado = formDeCandidato(candidatoActual);
    return (Object.keys(guardado) as (keyof FormCandidato)[]).some((k) => JSON.stringify(form[k]) !== JSON.stringify(guardado[k]))
      || !!pendingFile || hojaVidaUrl !== candidatoActual.hojaVidaUrl;
  })();

  const cambiarPestana = (nueva: PestanaCandidato) => {
    if (nueva === tab) return;
    if (hayCambiosSinGuardar) {
      setPestanaPendiente(nueva);
      return;
    }
    descartarCambios();
    setTab(nueva);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEdit && !editando) return;
    setIntentado(true);
    if (!validacion.valido) {
      // Los campos obligatorios y de formato viven en «Detalles»: se vuelve a esa pestaña para mostrarlos.
      setTab('detalles');
      toast.error(resumenProblemas(validacion, ETIQUETAS_CANDIDATO));
      return;
    }

    setLoading(true);
    try {
      let finalHojaVidaUrl = hojaVidaUrl;
      let finalHojaVidaNombre = hojaVidaNombre;

      if (pendingFile) {
        const docId = candidato?.id || normalizeDocumento(form.documento.trim());
        const subida = await uploadHojaVidaCandidato(pendingFile, docId);
        finalHojaVidaUrl = subida.url;
        finalHojaVidaNombre = subida.nombre;
      }

      const payload = {
        nombreCompleto: form.nombreCompleto.trim(),
        email: form.email.trim() || undefined,
        telefono: form.telefono.trim() || undefined,
        experiencia: form.experiencia.trim(),
        habilidadesTecnicas: form.habilidadesTecnicas.trim(),
        disponibilidad: form.disponibilidad.trim(),
        hojaVidaUrl: finalHojaVidaUrl,
        hojaVidaNombre: finalHojaVidaNombre,
        resultadosEvaluacion: form.resultadosEvaluacion.trim() || undefined,
        observaciones: form.observaciones.trim() || undefined,
        areasTecnicas: form.areasTecnicas,
        tecnologias: form.tecnologias,
        // null (no undefined) para poder borrar un dato ya guardado: Firestore descarta los undefined al actualizar.
        experienciaAnios: form.experienciaAnios === '' ? null : Number(form.experienciaAnios),
        modalidadesTrabajo: form.modalidadesTrabajo,
        jornadas: form.jornadas,
        movilidad: form.movilidad || null,
        ciudad: form.ciudad,
        fechaIngresoEtapaElectiva: form.fechaIngresoEtapaElectiva,
      };

      if (isEdit && candidato) {
        await actualizarCandidatoTechLeap(candidato.id, payload, responsable);
        toast.success('Candidato actualizado');
      } else {
        await crearCandidatoTechLeap({ ...payload, documento: form.documento.trim() }, responsable);
        toast.success('Candidato agregado al banco de talento');
      }

      // Solo después de confirmar el guardado borramos la hoja de vida anterior (si se quitó
      // o se reemplazó) — así nunca queda el documento apuntando a un archivo ya eliminado.
      const originalUrl = originalHojaVidaUrlRef.current;
      if (originalUrl && originalUrl !== finalHojaVidaUrl) {
        await deleteHojaVidaCandidato(originalUrl);
      }

      if (isEdit) {
        // Se queda abierto, ya en lectura; lo guardado pasa a ser la nueva referencia de la hoja de vida.
        originalHojaVidaUrlRef.current = finalHojaVidaUrl;
        setHojaVidaUrl(finalHojaVidaUrl);
        setHojaVidaNombre(finalHojaVidaNombre);
        setPendingFile(null);
        setIntentado(false);
        setEditando(false);
      } else {
        onOpenChange(false);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error(isEdit ? 'Error al actualizar el candidato' : 'Error al crear el candidato', { description: message });
    } finally {
      setLoading(false);
    }
  };

  // Los campos son los mismos en «Nuevo candidato» (una página con secciones) y en «Detalles» al editar (dos
  // columnas): solo cambia cómo se reparten.
  const datosIdentidad = (
    <>
        <FilaFormulario>
          <CampoFormulario id="cand-nombre" label="Nombre completo" requerido error={errores.nombre}>
            <Input
              id="cand-nombre"
              autoFocus={!isEdit}
              value={form.nombreCompleto}
              onChange={(e) => setForm((f) => ({ ...f, nombreCompleto: e.target.value }))}
              placeholder="Ej: Juana Pérez Gómez"
              maxLength={TEXT_LIMITS.nombreCorto}
              aria-invalid={!!errores.nombre}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario
            id="cand-documento"
            label="Documento"
            requerido
            error={errores.documento}
            ayuda={isEdit ? 'El documento identifica al candidato y no se puede cambiar.' : undefined}
          >
            <Input
              id="cand-documento"
              disabled={isEdit}
              value={form.documento}
              onChange={(e) => setForm((f) => ({ ...f, documento: e.target.value }))}
              placeholder="Cédula o documento de identidad"
              maxLength={TEXT_LIMITS.identificador}
              aria-invalid={!!errores.documento}
              className={cn(CONTROL, 'tabular-nums disabled:bg-muted/40 disabled:opacity-100 disabled:text-muted-foreground')}
            />
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario>
          <CampoFormulario
            id="cand-email"
            label="Correo"
            error={errores.email}
            accionLabel={
              isEdit && candidatoActual && form.email && !errores.email ? (
                <button
                  type="button"
                  onClick={() => setEnviarCorreoOpen(true)}
                  className="flex items-center gap-1 rounded px-1 text-xs font-medium text-primary outline-none transition-colors hover:text-primary/80 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Enviar correo
                </button>
              ) : undefined
            }
          >
            <Input
              id="cand-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="correo@ejemplo.com"
              maxLength={EMAIL_MAX_LENGTH}
              aria-invalid={!!errores.email}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="cand-telefono" label="Teléfono" error={errores.telefono}>
            <Input
              id="cand-telefono"
              type="tel"
              value={form.telefono}
              onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
              placeholder="Ej: 300 123 4567"
              maxLength={CELULAR_MAX_LENGTH}
              aria-invalid={!!errores.telefono}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
    </>
  );

  // Textos largos: en dos columnas en «Nuevo candidato»; apilados al editar, donde la columna principal es más angosta.
  const textosLargos = (campos: ReactNode) => (isEdit ? campos : <FilaFormulario>{campos}</FilaFormulario>);

  const fCiudad = (
    <CampoFormulario id="cand-ciudad" label="Ciudad de residencia">
      <SelectorCiudad id="cand-ciudad" valor={form.ciudad} onChange={(ciudad) => setForm((f) => ({ ...f, ciudad }))} />
    </CampoFormulario>
  );

  const fDisponibilidadInicio = (
    <CampoFormulario id="cand-disponibilidad" label="Disponibilidad para iniciar" ayuda="Cuándo podría empezar: inmediata, 15 días, 30 días…">
      <Input
        id="cand-disponibilidad"
        value={form.disponibilidad}
        onChange={(e) => setForm((f) => ({ ...f, disponibilidad: e.target.value }))}
        placeholder="Ej: Inmediata"
        maxLength={TEXT_LIMITS.cargo}
        className={CONTROL}
      />
    </CampoFormulario>
  );

  const perfilCampos = (
    <>
        <CampoFormulario id="cand-areas" label="Habilidades técnicas (áreas)">
          <SelectorMultipleCatalogo
            id="cand-areas"
            opciones={OPCIONES_AREA}
            valor={form.areasTecnicas}
            onChange={(areasTecnicas) => setForm((f) => ({ ...f, areasTecnicas }))}
            placeholder="Selecciona las áreas"
            buscarPlaceholder="Buscar área…"
          />
        </CampoFormulario>
        <CampoFormulario id="cand-tecnologias" label="Tecnologías">
          <SelectorMultipleCatalogo
            id="cand-tecnologias"
            opciones={OPCIONES_TECNOLOGIA}
            valor={form.tecnologias}
            onChange={(tecnologias) => setForm((f) => ({ ...f, tecnologias }))}
            placeholder="Selecciona las tecnologías"
            buscarPlaceholder="Buscar tecnología…"
          />
        </CampoFormulario>
        <CampoFormulario id="cand-anios" label="Años de experiencia">
          <Select value={form.experienciaAnios} onValueChange={(experienciaAnios) => setForm((f) => ({ ...f, experienciaAnios }))}>
            <SelectTrigger id="cand-anios" className={CONTROL_SELECT}><SelectValue placeholder="Selecciona" /></SelectTrigger>
            <SelectContent>
              {EXPERIENCIA_NIVELES.map((n) => <SelectItem key={n.anios} value={String(n.anios)}>{n.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
        {textosLargos(<>
          <CampoFormulario id="cand-experiencia" label="Detalle de la experiencia">
            <Textarea
              id="cand-experiencia"
              value={form.experiencia}
              onChange={(e) => setForm((f) => ({ ...f, experiencia: e.target.value }))}
              placeholder="Años de experiencia, roles anteriores, sectores…"
              maxLength={TEXT_LIMITS.comentarioLargo}
              className={CONTROL_AREA}
            />
          </CampoFormulario>
          <CampoFormulario id="cand-habilidades" label="Otras habilidades y certificaciones">
            <Textarea
              id="cand-habilidades"
              value={form.habilidadesTecnicas}
              onChange={(e) => setForm((f) => ({ ...f, habilidadesTecnicas: e.target.value }))}
              placeholder="Tecnologías, herramientas, certificaciones, nivel de inglés…"
              maxLength={TEXT_LIMITS.comentarioLargo}
              className={CONTROL_AREA}
            />
          </CampoFormulario>
        </>)}
    </>
  );

  const fHojaVida = (
        <CampoFormulario id="cand-hoja-vida" label="Hoja de vida">
          <ZonaArchivo
            id="cand-hoja-vida"
            archivo={
              pendingFile
                ? { nombre: pendingFile.name, detalle: `Se subirá al guardar · ${formatFileSizeMB(pendingFile.size)}` }
                : hojaVidaUrl
                  ? { nombre: hojaVidaNombre || 'Hoja de vida', detalle: 'Guardada · clic para abrir', url: hojaVidaUrl }
                  : null
            }
            onSeleccionar={procesarHojaVida}
            onQuitar={handleQuitarHojaVida}
            accept=".pdf,.doc,.docx"
            formatos={`PDF, DOC o DOCX · máximo ${formatFileSizeMB(FILE_SIZE_LIMITS.documento)}`}
          />
        </CampoFormulario>
  );

  const diasEnEspera = form.fechaIngresoEtapaElectiva
    ? diasDeEspera({ fechaIngresoEtapaElectiva: form.fechaIngresoEtapaElectiva, createdAt: candidato?.createdAt ?? '' }, new Date())
    : null;

  const disponibilidadCampos = (
    <>
      <CampoFormulario id="cand-modalidades" label="Modalidad de trabajo">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Modalidades de trabajo">
          {MODALIDADES_DISPONIBLES.map((m) => (
            <ChipOpcion key={m} activo={form.modalidadesTrabajo.includes(m)} onClick={() => setForm((f) => ({ ...f, modalidadesTrabajo: alternarEn(f.modalidadesTrabajo, m) }))}>{m}</ChipOpcion>
          ))}
        </div>
      </CampoFormulario>
      <CampoFormulario id="cand-jornadas" label="Jornada">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Jornadas">
          {JORNADAS.map((j) => (
            <span key={j} title={JORNADA_DESCRIPCION[j]}>
              <ChipOpcion activo={form.jornadas.includes(j)} onClick={() => setForm((f) => ({ ...f, jornadas: alternarEn(f.jornadas, j) }))}>{j}</ChipOpcion>
            </span>
          ))}
        </div>
      </CampoFormulario>
      <CampoFormulario id="cand-movilidad" label="Movilidad">
        <Select value={form.movilidad} onValueChange={(movilidad) => setForm((f) => ({ ...f, movilidad: movilidad as MovilidadId }))}>
          <SelectTrigger id="cand-movilidad" className={CONTROL_SELECT}>
            <SelectValue placeholder="Selecciona">{form.movilidad ? MOVILIDAD_POR_ID.get(form.movilidad)?.nombre : undefined}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {MOVILIDADES.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                <span className="flex flex-col">
                  <span>{m.nombre}</span>
                  <span className="text-xs text-muted-foreground">{m.descripcion}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CampoFormulario>
      <CampoFormulario
        id="cand-electiva"
        label="Ingreso a la etapa electiva"
        ayuda={diasEnEspera !== null ? `Lleva ${diasEnEspera} ${diasEnEspera === 1 ? 'día' : 'días'} esperando` : undefined}
      >
        <InputFecha id="cand-electiva" value={form.fechaIngresoEtapaElectiva} onChange={(e) => setForm((f) => ({ ...f, fechaIngresoEtapaElectiva: e.target.value }))} max={hoyISO()} />
      </CampoFormulario>
    </>
  );

  const evaluacion = (
    <>
        {textosLargos(<>
          <CampoFormulario id="cand-resultados" label="Resultados de entrevistas y pruebas">
            <Textarea
              id="cand-resultados"
              value={form.resultadosEvaluacion}
              onChange={(e) => setForm((f) => ({ ...f, resultadosEvaluacion: e.target.value }))}
              placeholder="Notas generales de evaluación del candidato…"
              maxLength={TEXT_LIMITS.comentarioLargo}
              className={CONTROL_AREA}
            />
          </CampoFormulario>
          <CampoFormulario id="cand-observaciones" label="Observaciones">
            <Textarea
              id="cand-observaciones"
              value={form.observaciones}
              onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
              placeholder="Notas adicionales para el equipo de Talento…"
              maxLength={TEXT_LIMITS.comentarioCorto}
              className={CONTROL_AREA}
            />
          </CampoFormulario>
        </>)}
    </>
  );

  const avisoSoloLectura = !permisos.candidatos ? <AvisoSoloLectura texto={textoSoloLectura('candidatos', permisos.funcion)} /> : null;

  const camposNuevo = (
    <>
      {avisoSoloLectura}
      <SeccionFormulario titulo="Datos personales">
        {datosIdentidad}
        <FilaFormulario>{fCiudad}{fDisponibilidadInicio}</FilaFormulario>
      </SeccionFormulario>
      <SeccionFormulario titulo="Perfil profesional">{perfilCampos}{fHojaVida}</SeccionFormulario>
      <SeccionFormulario titulo="Disponibilidad laboral">{disponibilidadCampos}</SeccionFormulario>
      <SeccionFormulario titulo="Evaluación">{evaluacion}</SeccionFormulario>
    </>
  );

  const pestanasEdicion: PestanaDialogo<PestanaCandidato>[] = [
    { clave: 'detalles', etiqueta: 'Detalles' },
    { clave: 'soportes', etiqueta: 'Soportes', contador: candidatoActual?.soportes?.length || undefined },
    { clave: 'actividades', etiqueta: 'Actividades' },
    { clave: 'historial', etiqueta: 'Historial' },
  ];

  // «Detalles» al editar: datos personales y perfil (con la hoja de vida) a la izquierda; disponibilidad, ubicación y evaluación en la ficha lateral.
  const columnaPrincipal = (
    <>
      <SeccionFormulario titulo="Datos personales">{datosIdentidad}</SeccionFormulario>
      <SeccionFormulario titulo="Perfil profesional">{perfilCampos}{fHojaVida}</SeccionFormulario>
    </>
  );
  const columnaLateral = (
    <>
      <SeccionFormulario titulo="Disponibilidad y ubicación">
        {fCiudad}
        {fDisponibilidadInicio}
        {disponibilidadCampos}
      </SeccionFormulario>
      <SeccionFormulario titulo="Evaluación">{evaluacion}</SeccionFormulario>
    </>
  );

  // «Detalles» en lectura: los mismos datos, con la misma distribución, sin campos.
  const guardado = candidatoActual ? formDeCandidato(candidatoActual) : EMPTY_FORM;
  const requisitosInterpretados = !!candidatoActual && !candidatoActual.tecnologias?.length && guardado.tecnologias.length > 0;
  const ciudadGuardada = guardado.ciudad ? getCiudadById(guardado.ciudad) : undefined;
  const diasGuardado = guardado.fechaIngresoEtapaElectiva
    ? diasDeEspera({ fechaIngresoEtapaElectiva: guardado.fechaIngresoEtapaElectiva, createdAt: candidatoActual?.createdAt ?? '' }, new Date())
    : null;
  const chips = (items: string[]) => (items.length > 0 ? <EtiquetasLectura items={items} /> : null);

  const lecturaPrincipal = candidatoActual && (
    <>
      <SeccionFormulario titulo="Datos personales">
        <DatosLectura
          apilado
          columnas={2}
          datos={[
            { etiqueta: 'Nombre completo', valor: candidatoActual.nombreCompleto },
            { etiqueta: 'Documento', valor: <span className="tabular-nums">{candidatoActual.documento}</span> },
            {
              etiqueta: 'Correo',
              valor: candidatoActual.email ? (
                <button
                  type="button"
                  onClick={() => setEnviarCorreoOpen(true)}
                  title={`Enviar correo a ${candidatoActual.email} por Gmail`}
                  className="group inline-flex max-w-full items-center gap-1.5 text-left font-medium transition-colors hover:text-primary"
                >
                  <span className="min-w-0 truncate">{candidatoActual.email}</span>
                  <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
                </button>
              ) : null,
            },
            { etiqueta: 'Teléfono', valor: candidatoActual.telefono ? <span className="tabular-nums">{candidatoActual.telefono}</span> : null },
          ]}
        />
      </SeccionFormulario>
      <SeccionFormulario titulo="Perfil profesional">
        <DatosLectura
          apilado
          columnas={2}
          datos={[
            { etiqueta: 'Habilidades técnicas (áreas)', valor: chips(guardado.areasTecnicas.map((id) => AREA_POR_ID.get(id)?.nombre ?? id)), completo: true },
            { etiqueta: 'Tecnologías', valor: chips(guardado.tecnologias.map((id) => TECNOLOGIA_POR_ID.get(id)?.nombre ?? id)), completo: true },
            { etiqueta: 'Años de experiencia', valor: guardado.experienciaAnios === '' ? null : nombreExperiencia(Number(guardado.experienciaAnios)), completo: true },
            { etiqueta: 'Detalle de la experiencia', valor: guardado.experiencia, completo: true },
            { etiqueta: 'Otras habilidades y certificaciones', valor: guardado.habilidadesTecnicas, completo: true },
            {
              etiqueta: 'Hoja de vida',
              valor: candidatoActual.hojaVidaUrl ? (
                <a
                  href={candidatoActual.hojaVidaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 truncate">{candidatoActual.hojaVidaNombre || 'Hoja de vida'}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              ) : null,
              completo: true,
            },
          ]}
        />
        {requisitosInterpretados && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Estos datos se interpretaron del texto del perfil. Pulsa «Editar» y «Guardar» para confirmarlos.
          </p>
        )}
      </SeccionFormulario>
    </>
  );
  const lecturaLateral = candidatoActual && (
    <>
      <SeccionFormulario titulo="Disponibilidad y ubicación">
        <DatosLectura
          apilado
          datos={[
            { etiqueta: 'Ciudad de residencia', valor: ciudadGuardada ? `${ciudadGuardada.nombre} · ${ciudadGuardada.departamentoNombre}` : null },
            { etiqueta: 'Disponibilidad para iniciar', valor: guardado.disponibilidad },
            { etiqueta: 'Modalidad de trabajo', valor: chips(guardado.modalidadesTrabajo) },
            { etiqueta: 'Jornada', valor: chips(guardado.jornadas) },
            { etiqueta: 'Movilidad', valor: guardado.movilidad ? MOVILIDAD_POR_ID.get(guardado.movilidad)?.nombre : null },
            {
              etiqueta: 'Ingreso a la etapa electiva',
              valor: guardado.fechaIngresoEtapaElectiva
                ? `${fechaLegible(guardado.fechaIngresoEtapaElectiva)}${diasGuardado !== null ? ` · ${diasGuardado} ${diasGuardado === 1 ? 'día' : 'días'} esperando` : ''}`
                : null,
            },
          ]}
        />
      </SeccionFormulario>
      <SeccionFormulario titulo="Evaluación">
        <DatosLectura
          apilado
          datos={[
            { etiqueta: 'Resultados de entrevistas y pruebas', valor: guardado.resultadosEvaluacion },
            { etiqueta: 'Observaciones', valor: guardado.observaciones },
          ]}
        />
      </SeccionFormulario>
    </>
  );

  const contenidoEdicion = candidatoActual ? (
    <div ref={contenidoRef} key={`${tab}-${editando}`} className="flex flex-col gap-4 animate-in fade-in-0 duration-200 motion-reduce:animate-none">
      {tab === 'detalles' && (
        <>
          {avisoSoloLectura}
          <DetalleDosColumnas
            principal={editando ? columnaPrincipal : lecturaPrincipal}
            lateral={editando ? columnaLateral : lecturaLateral}
            etiquetaLateral="Disponibilidad, ubicación y evaluación"
          />
        </>
      )}
      {tab === 'soportes' && <SoportesCandidatoPanel candidato={candidatoActual} />}
      {tab === 'actividades' && <ActividadesTareasPanel entidadTipo="Candidato" entidadId={candidatoActual.id} entidadNombre={candidatoActual.nombreCompleto} />}
      {tab === 'historial' && <HistorialTimeline entidadId={candidatoActual.id} emptyMessage="Todavía no hay eventos de auditoría para este candidato." />}
    </div>
  ) : null;

  // Encabezado al editar: la persona como título y, debajo, documento, experiencia y disponibilidad (lo guardado).
  const aniosGuardados = candidatoActual ? (candidatoActual.experienciaAnios ?? inferirAnios(candidatoActual.experiencia)) : undefined;
  const metaEdicion = candidatoActual && (
    <MetaEncabezado>
      <span className="tabular-nums">Doc. {candidatoActual.documento}</span>
      {aniosGuardados !== undefined && aniosGuardados !== null && <span>{nombreExperiencia(aniosGuardados)}</span>}
      {candidatoActual.disponibilidad && <span>Disponible: {candidatoActual.disponibilidad}</span>}
    </MetaEncabezado>
  );

  const botonCerrar = <Button key="cerrar" type="button" variant="ghost" onClick={() => onOpenChange(false)} className="h-10 px-4">Cerrar</Button>;
  // Los `key` distintos hacen que «Editar» (type=button) y «Guardar» (type=submit) sean botones distintos:
  // si React reutilizara el mismo, el clic en «Editar» enviaría el formulario al cambiar su tipo.
  const accionesPie = !isEdit || !candidatoActual
    ? undefined
    : tab !== 'detalles'
      ? <>{botonCerrar}</>
      : editando
        ? (
          <>
            <Button key="cancelar" type="button" variant="ghost" onClick={descartarCambios} disabled={loading} className="h-10 px-4">Cancelar</Button>
            <Button key="guardar" type="submit" disabled={loading || !permisos.candidatos || !!errores.email || !!errores.telefono} className="h-10 min-w-[140px] gap-2 px-5 shadow-sm">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </>
        )
        : (
          <>
            {botonCerrar}
            {permisos.candidatos && (
              <Button key="editar" type="button" variant="outline" onClick={iniciarEdicion} className="h-10 gap-2 px-4">
                <Pencil className="h-4 w-4" aria-hidden="true" /> Editar
              </Button>
            )}
          </>
        );
  const notaPie = !isEdit
    ? undefined
    : tab === 'soportes' || tab === 'actividades'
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
      sobretitulo={isEdit && candidatoActual ? 'Editar candidato' : undefined}
      titulo={isEdit && candidatoActual ? candidatoActual.nombreCompleto : isEdit ? 'Editar candidato' : 'Nuevo candidato'}
      descripcion={isEdit ? metaEdicion : 'Agrega una persona al banco de talento para postularla a las vacantes.'}
      tamano={isEdit ? 'lg' : 'md'}
      altura="alta"
      pestanas={isEdit ? <PestanasDialogo pestanas={pestanasEdicion} activa={tab} onCambiar={cambiarPestana} etiqueta="Secciones del candidato" className={PESTANAS_BAJO_META} /> : undefined}
      onSubmit={handleSubmit}
      textoEnviar="Agregar candidato"
      textoEnviando="Agregando…"
      enviando={loading}
      deshabilitado={!!errores.email || !!errores.telefono || !permisos.candidatos}
      acciones={accionesPie}
      notaPie={notaPie}
      extra={
        isEdit && candidatoActual ? (
          <>
            <EnviarCorreoDialog
              open={enviarCorreoOpen}
              onOpenChange={setEnviarCorreoOpen}
              entidadTipo="Candidato"
              entidadId={candidatoActual.id}
              entidadNombre={candidatoActual.nombreCompleto}
              destinatario={editando ? form.email : candidatoActual.email ?? ''}
            />
            <ConfirmDialog
              open={pestanaPendiente !== null}
              onOpenChange={(o) => { if (!o) setPestanaPendiente(null); }}
              title="Hay cambios sin guardar"
              description="Si cambias de pestaña ahora, lo que editaste se descartará."
              confirmLabel="Descartar cambios"
              cancelLabel="Seguir editando"
              onConfirm={() => {
                descartarCambios();
                if (pestanaPendiente) setTab(pestanaPendiente);
                setPestanaPendiente(null);
              }}
            />
          </>
        ) : undefined
      }
    >
      {isEdit && candidatoActual ? contenidoEdicion : camposNuevo}
    </FormularioDialogo>
  );
}
