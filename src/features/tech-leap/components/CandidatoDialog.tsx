import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { IdCard, Mail } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA } from '@/components/shared/formulario/estilos';
import { ZonaArchivo } from '@/components/shared/formulario/ZonaArchivo';
import { SoportesCandidatoPanel } from './SoportesCandidatoPanel';
import {
  TEXT_LIMITS,
  EMAIL_MAX_LENGTH,
  CELULAR_MAX_LENGTH,
  FILE_SIZE_LIMITS,
  formatFileSizeMB,
  isValidEmail,
  isValidCelular,
} from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { Candidato } from '../data/candidatosData';
import {
  crearCandidatoTechLeap,
  actualizarCandidatoTechLeap,
  uploadHojaVidaCandidato,
  deleteHojaVidaCandidato,
  normalizeDocumento,
} from '../data/candidatosStore';
import { HistorialTimeline } from './HistorialTimeline';
import { ActividadesTareasPanel } from './ActividadesTareasPanel';
import { EnviarCorreoDialog } from './EnviarCorreoDialog';
import { usePermisosEscrituraTechLeap, textoSoloLectura } from '../hooks/usePermisosEscrituraTechLeap';
import { AvisoSoloLectura } from '../components/AvisoSoloLectura';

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
};

export function CandidatoDialog({ open, onOpenChange, candidato }: CandidatoDialogProps) {
  const { currentUser } = useAuth();
  const responsable = currentUser?.email || 'Sistema';
  const isEdit = !!candidato;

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
      setForm({
        nombreCompleto: candidato.nombreCompleto,
        documento: candidato.documento,
        email: candidato.email ?? '',
        telefono: candidato.telefono ?? '',
        experiencia: candidato.experiencia,
        habilidadesTecnicas: candidato.habilidadesTecnicas,
        disponibilidad: candidato.disponibilidad,
        resultadosEvaluacion: candidato.resultadosEvaluacion ?? '',
        observaciones: candidato.observaciones ?? '',
      });
      setHojaVidaUrl(candidato.hojaVidaUrl);
      setHojaVidaNombre(candidato.hojaVidaNombre);
      originalHojaVidaUrlRef.current = candidato.hojaVidaUrl;
      cargadoRef.current = { email: candidato.email ?? '', telefono: candidato.telefono ?? '' };
    } else {
      setForm(EMPTY_FORM);
      setHojaVidaUrl(undefined);
      setHojaVidaNombre(undefined);
      originalHojaVidaUrlRef.current = undefined;
      cargadoRef.current = { email: '', telefono: '' };
    }
    setPendingFile(null);
    setIntentado(false);
  }, [open, candidato]);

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

  const emailInvalido = form.email.trim().length > 0 && form.email !== cargadoRef.current.email && !isValidEmail(form.email);
  const telefonoInvalido = form.telefono.trim().length > 0 && form.telefono !== cargadoRef.current.telefono && !isValidCelular(form.telefono);

  const obligatorio = (vacio: boolean) => intentado && vacio && 'Este campo es obligatorio.';
  const errores = {
    nombre: obligatorio(!form.nombreCompleto.trim()),
    documento: obligatorio(!form.documento.trim()),
    email: emailInvalido && 'Revisa el formato: nombre@dominio.com',
    telefono: telefonoInvalido && 'Teléfono inválido (7 a 20 caracteres).',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!form.nombreCompleto.trim() || !form.documento.trim()) {
      toast.error('Por favor completa el nombre y el documento del candidato.');
      return;
    }
    if (emailInvalido || telefonoInvalido) {
      toast.error('Revisa los campos marcados en rojo antes de continuar.');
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

      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error(isEdit ? 'Error al actualizar el candidato' : 'Error al crear el candidato', { description: message });
    } finally {
      setLoading(false);
    }
  };

  const campos = (
    <>
      {!permisos.candidatos && <AvisoSoloLectura texto={textoSoloLectura('candidatos', permisos.funcion)} />}
      <SeccionFormulario titulo="Datos personales">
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
              isEdit && candidato && form.email && !emailInvalido ? (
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
        <CampoFormulario id="cand-disponibilidad" label="Disponibilidad" ayuda="Cuándo podría empezar: inmediata, 15 días, 30 días…">
          <Input
            id="cand-disponibilidad"
            value={form.disponibilidad}
            onChange={(e) => setForm((f) => ({ ...f, disponibilidad: e.target.value }))}
            placeholder="Ej: Inmediata"
            maxLength={TEXT_LIMITS.cargo}
            className={CONTROL}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Perfil profesional">
        <FilaFormulario>
          <CampoFormulario id="cand-experiencia" label="Experiencia">
            <Textarea
              id="cand-experiencia"
              value={form.experiencia}
              onChange={(e) => setForm((f) => ({ ...f, experiencia: e.target.value }))}
              placeholder="Años de experiencia, roles anteriores, sectores…"
              maxLength={TEXT_LIMITS.comentarioLargo}
              className={CONTROL_AREA}
            />
          </CampoFormulario>
          <CampoFormulario id="cand-habilidades" label="Habilidades técnicas">
            <Textarea
              id="cand-habilidades"
              value={form.habilidadesTecnicas}
              onChange={(e) => setForm((f) => ({ ...f, habilidadesTecnicas: e.target.value }))}
              placeholder="Tecnologías, herramientas, certificaciones, nivel de inglés…"
              maxLength={TEXT_LIMITS.comentarioLargo}
              className={CONTROL_AREA}
            />
          </CampoFormulario>
        </FilaFormulario>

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
      </SeccionFormulario>

      <SeccionFormulario titulo="Evaluación">
        <FilaFormulario>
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
        </FilaFormulario>
        {/* Los soportes se suben a la ficha ya creada: necesitan el id del candidato. */}
        {isEdit && candidato && <SoportesCandidatoPanel candidato={candidato} />}
      </SeccionFormulario>
    </>
  );

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={IdCard}
      titulo={isEdit ? 'Editar candidato' : 'Nuevo candidato'}
      descripcion={isEdit ? candidato?.nombreCompleto : 'Agrega una persona al banco de talento para postularla a las vacantes.'}
      tamano={isEdit ? 'lg' : 'md'}
      onSubmit={handleSubmit}
      textoEnviar={isEdit ? 'Guardar cambios' : 'Agregar candidato'}
      textoEnviando={isEdit ? 'Guardando…' : 'Agregando…'}
      enviando={loading}
      deshabilitado={emailInvalido || telefonoInvalido || !permisos.candidatos}
      extra={
        isEdit && candidato ? (
          <EnviarCorreoDialog
            open={enviarCorreoOpen}
            onOpenChange={setEnviarCorreoOpen}
            entidadTipo="Candidato"
            entidadId={candidato.id}
            entidadNombre={candidato.nombreCompleto}
            destinatario={form.email}
          />
        ) : undefined
      }
    >
      {isEdit && candidato ? (
        // Mismo reparto que "Editar vacante": formulario a la izquierda, seguimiento a la derecha.
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col">{campos}</div>
          <div className="flex min-w-0 flex-col lg:border-l lg:border-border/70 lg:pl-6">
            <SeccionFormulario titulo="Actividades y tareas">
              <ActividadesTareasPanel entidadTipo="Candidato" entidadId={candidato.id} entidadNombre={candidato.nombreCompleto} />
            </SeccionFormulario>
            <SeccionFormulario titulo="Historial">
              <HistorialTimeline entidadId={candidato.id} emptyMessage="Todavía no hay eventos de auditoría para este candidato." className="flex flex-col gap-1.5 text-xs" />
            </SeccionFormulario>
          </div>
        </div>
      ) : (
        campos
      )}
    </FormularioDialogo>
  );
}
