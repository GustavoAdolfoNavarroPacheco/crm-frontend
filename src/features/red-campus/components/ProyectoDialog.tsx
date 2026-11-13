import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FolderKanban } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CampoFormulario, FilaFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { toast } from '@/lib/toast';
import { TEXT_LIMITS } from '@/lib/validation';
import { actualizarProyecto, crearProyecto } from '../data/proyectosStore';
import { FUENTES_FINANCIACION, type AliadoRedCampus, type OportunidadRedCampus, type ProyectoRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { useUsuariosRedCampus } from '../hooks/useUsuariosRedCampus';
import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';
import { avanceValido, ESTADOS_INICIALES_PROYECTO, TIPOS_PROYECTO, vigenciaValida, type EstadoProyecto, type TipoProyecto } from '../reglas/proyectos';

interface ProyectoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Aliados entre los que elegir al crear (si no se fija uno). */
  aliados: AliadoRedCampus[];
  /** Aliado fijo (al crear desde su ficha). */
  aliadoInicialId?: string;
  /** Oportunidades a las que se puede ligar (se muestran las del aliado elegido). */
  oportunidades?: OportunidadRedCampus[];
  /** Con proyecto se edita; sin él se crea. */
  proyecto?: ProyectoRedCampus | null;
}

const SIN_VALOR = 'none';

export function ProyectoDialog({ open, onOpenChange, aliados, aliadoInicialId, oportunidades = [], proyecto }: ProyectoDialogProps) {
  const { email, puedeReasignar } = usePermisosRedCampus();
  const personas = useUsuariosRedCampus();
  const editando = !!proyecto;

  const [aliadoId, setAliadoId] = useState('');
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoProyecto>('Proyecto');
  const [estadoInicial, setEstadoInicial] = useState<EstadoProyecto>('En revisión');
  const [descripcion, setDescripcion] = useState('');
  const [vigenciaInicio, setVigenciaInicio] = useState('');
  const [vigenciaFin, setVigenciaFin] = useState('');
  const [avance, setAvance] = useState('0');
  const [pais, setPais] = useState('');
  const [region, setRegion] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [fuente, setFuente] = useState(SIN_VALOR);
  const [oportunidadId, setOportunidadId] = useState(SIN_VALOR);
  const [responsable, setResponsable] = useState('');
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAliadoId(proyecto?.aliadoId ?? aliadoInicialId ?? '');
    setNombre(proyecto?.nombre ?? '');
    setTipo(proyecto?.tipo ?? 'Proyecto');
    setEstadoInicial('En revisión');
    setDescripcion(proyecto?.descripcion ?? '');
    setVigenciaInicio(proyecto?.vigenciaInicio ?? '');
    setVigenciaFin(proyecto?.vigenciaFin ?? '');
    setAvance(String(proyecto?.avance ?? 0));
    setPais(proyecto?.pais ?? '');
    setRegion(proyecto?.region ?? '');
    setCiudad(proyecto?.ciudad ?? '');
    setFuente(proyecto?.fuenteFinanciacion ?? SIN_VALOR);
    setOportunidadId(proyecto?.oportunidadId ?? SIN_VALOR);
    setResponsable(proyecto?.responsable ?? '');
    setMotivo('');
    setIntentado(false);
  }, [open, proyecto, aliadoInicialId]);

  const aliado = aliados.find((a) => a.id === aliadoId);
  const oportunidadesDelAliado = useMemo(() => oportunidades.filter((o) => o.aliadoId === aliadoId), [oportunidades, aliadoId]);
  const opcionesResponsable = useMemo(() => {
    const lista = [...personas];
    for (const correo of [proyecto?.responsable ?? '', aliado?.responsable ?? '']) {
      if (correo && !lista.some((p) => p.email === correo)) lista.push({ email: correo, nombre: correo });
    }
    return lista;
  }, [personas, proyecto, aliado]);

  const avanceNumero = Number(avance);
  const reasigna = editando && !!proyecto && !!responsable && responsable !== proyecto.responsable;
  const cambiaVigencia = editando && !!proyecto && ((!!vigenciaInicio && vigenciaInicio !== (proyecto.vigenciaInicio ?? '')) || (!!vigenciaFin && vigenciaFin !== (proyecto.vigenciaFin ?? '')));
  const pideMotivo = reasigna || cambiaVigencia;
  const errores = {
    aliado: intentado && !editando && !aliado && 'Elige el aliado.',
    nombre: intentado && !nombre.trim() && 'Este campo es obligatorio.',
    avance: intentado && !avanceValido(avanceNumero) && 'Un número entero de 0 a 100.',
    vigencia: intentado && !vigenciaValida(vigenciaInicio || undefined, vigenciaFin || undefined) && 'El fin de la vigencia no puede ser anterior al inicio.',
    motivo: intentado && pideMotivo && !motivoValido(motivo)
      && `Escribe el motivo (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres): ${reasigna ? 'la reasignación' : 'el cambio de vigencia'} queda en el historial.`,
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if ((!editando && !aliado) || !nombre.trim() || !avanceValido(avanceNumero) || !vigenciaValida(vigenciaInicio || undefined, vigenciaFin || undefined) || (pideMotivo && !motivoValido(motivo))) {
      toast.error('Revisa los campos marcados.');
      return;
    }
    const comunes = {
      nombre, descripcion: descripcion.trim() || undefined, avance: avanceNumero, pais, region, ciudad,
      fuenteFinanciacion: fuente === SIN_VALOR ? undefined : fuente, oportunidadId: oportunidadId === SIN_VALOR ? undefined : oportunidadId,
    };
    setEnviando(true);
    try {
      if (proyecto) {
        await actualizarProyecto(
          proyecto,
          {
            ...comunes,
            // Una vigencia puesta solo se cambia por otra fecha: el store ignora el vacío.
            vigenciaInicio, vigenciaFin,
            // Solo quien puede reasignar manda el responsable: el Gestor no lo cambia (reglas).
            ...(puedeReasignar && responsable ? { responsable } : {}),
          },
          email,
          pideMotivo ? motivo : undefined,
        );
        toast.success('Proyecto actualizado');
      } else if (aliado) {
        await crearProyecto(
          aliado,
          { ...comunes, tipo, estado: estadoInicial, vigenciaInicio: vigenciaInicio || undefined, vigenciaFin: vigenciaFin || undefined, responsable: responsable || undefined },
          email,
        );
        toast.success(tipo === 'Convenio' ? 'Convenio registrado' : 'Proyecto registrado', { description: `«${nombre.trim()}» quedó ${estadoInicial.toLowerCase()}.` });
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar el proyecto:', err);
      toast.error('No se pudo guardar el proyecto', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={FolderKanban}
      titulo={editando ? 'Editar proyecto o convenio' : 'Nuevo proyecto o convenio'}
      descripcion={editando ? proyecto?.aliadoNombre : 'Lo que nace de una alianza formalizada: su vigencia, su avance y su territorio.'}
      onSubmit={enviar}
      textoEnviar={editando ? 'Guardar cambios' : 'Registrar'}
      enviando={enviando}
    >
      {!editando && (
        <CampoFormulario id="pr-aliado" label="Aliado" requerido error={errores.aliado || undefined}>
          <Select value={aliadoId || SIN_VALOR} onValueChange={(v) => { setAliadoId(v === SIN_VALOR ? '' : v); setOportunidadId(SIN_VALOR); }} disabled={!!aliadoInicialId}>
            <SelectTrigger id="pr-aliado" className={CONTROL_SELECT} aria-invalid={!!errores.aliado}><SelectValue placeholder="Elige un aliado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Elige un aliado</SelectItem>
              {aliados.map((a) => <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      <CampoFormulario id="pr-nombre" label="Nombre" requerido error={errores.nombre || undefined}>
        <Input id="pr-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={TEXT_LIMITS.titulo} aria-invalid={!!errores.nombre} className={CONTROL} />
      </CampoFormulario>
      {!editando && (
        <FilaFormulario>
          <CampoFormulario id="pr-tipo" label="Tipo">
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoProyecto)}>
              <SelectTrigger id="pr-tipo" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>{TIPOS_PROYECTO.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="pr-estado" label="Estado inicial" ayuda="Después solo el Líder cambia el estado.">
            <Select value={estadoInicial} onValueChange={(v) => setEstadoInicial(v as EstadoProyecto)}>
              <SelectTrigger id="pr-estado" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
              <SelectContent>{ESTADOS_INICIALES_PROYECTO.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
      )}
      <FilaFormulario>
        <CampoFormulario id="pr-inicio" label="Inicio de la vigencia">
          <InputFecha id="pr-inicio" value={vigenciaInicio} onChange={(e) => setVigenciaInicio(e.target.value)} />
        </CampoFormulario>
        <CampoFormulario id="pr-fin" label="Fin de la vigencia" error={errores.vigencia || undefined} ayuda="Avisa en el Dashboard cuando se acerca o vence.">
          <InputFecha id="pr-fin" value={vigenciaFin} onChange={(e) => setVigenciaFin(e.target.value)} aria-invalid={!!errores.vigencia} />
        </CampoFormulario>
      </FilaFormulario>
      <FilaFormulario>
        <CampoFormulario id="pr-avance" label="Avance (%)" error={errores.avance || undefined}>
          <Input id="pr-avance" type="number" inputMode="numeric" min={0} max={100} step={1} value={avance} onChange={(e) => setAvance(e.target.value)} aria-invalid={!!errores.avance} className={CONTROL} />
        </CampoFormulario>
        <CampoFormulario id="pr-fuente" label="Fuente de financiación">
          <Select value={fuente} onValueChange={setFuente}>
            <SelectTrigger id="pr-fuente" className={CONTROL_SELECT}><SelectValue placeholder="Sin definir" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Sin definir</SelectItem>
              {FUENTES_FINANCIACION.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      </FilaFormulario>
      <FilaFormulario>
        <CampoFormulario id="pr-pais" label="País"><Input id="pr-pais" value={pais} onChange={(e) => setPais(e.target.value)} maxLength={TEXT_LIMITS.titulo} className={CONTROL} /></CampoFormulario>
        <CampoFormulario id="pr-region" label="Región"><Input id="pr-region" value={region} onChange={(e) => setRegion(e.target.value)} maxLength={TEXT_LIMITS.titulo} className={CONTROL} /></CampoFormulario>
        <CampoFormulario id="pr-ciudad" label="Ciudad"><Input id="pr-ciudad" value={ciudad} onChange={(e) => setCiudad(e.target.value)} maxLength={TEXT_LIMITS.titulo} className={CONTROL} /></CampoFormulario>
      </FilaFormulario>
      {(!editando || puedeReasignar) && (
        <CampoFormulario id="pr-responsable" label="Responsable" ayuda={!editando ? 'Si no eliges, el del aliado.' : undefined}>
          <Select value={responsable || SIN_VALOR} onValueChange={(v) => setResponsable(v === SIN_VALOR ? '' : v)}>
            <SelectTrigger id="pr-responsable" className={CONTROL_SELECT}><SelectValue placeholder="Responsable del aliado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>{editando ? 'Sin cambio' : 'El del aliado'}</SelectItem>
              {opcionesResponsable.map((p) => <SelectItem key={p.email} value={p.email}>{p.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      {oportunidadesDelAliado.length > 0 && (
        <CampoFormulario id="pr-oportunidad" label="Oportunidad de origen" ayuda="Opcional: deja el rastro de la oportunidad de la que nació.">
          <Select value={oportunidadId} onValueChange={setOportunidadId}>
            <SelectTrigger id="pr-oportunidad" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Ninguna</SelectItem>
              {oportunidadesDelAliado.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      <CampoFormulario id="pr-descripcion" label="Descripción">
        <Textarea id="pr-descripcion" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} maxLength={TEXT_LIMITS.comentarioLargo} className={CONTROL_AREA} />
      </CampoFormulario>
      {pideMotivo && (
        <CampoFormulario id="pr-motivo" label={reasigna ? 'Motivo de la reasignación' : 'Motivo del cambio de vigencia'} requerido error={errores.motivo || undefined} ayuda="Queda en el historial con tu nombre y la fecha.">
          <Textarea id="pr-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500} aria-invalid={!!errores.motivo} className={CONTROL_AREA} />
        </CampoFormulario>
      )}
    </FormularioDialogo>
  );
}
