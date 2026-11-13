import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FileText } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CampoFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { ZonaArchivo } from '@/components/shared/formulario/ZonaArchivo';
import { toast } from '@/lib/toast';
import { TEXT_LIMITS } from '@/lib/validation';
import { actualizarDocumento, crearDocumento, crearDocumentoConArchivo } from '../data/documentosStore';
import type { AliadoRedCampus, DocumentoRedCampus, ProyectoRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import {
  ACCEPT_DOCUMENTOS, formatearTamano, LARGO_MAXIMO_NOMBRE_DOCUMENTO, problemaConArchivo, TEXTO_FORMATOS_DOCUMENTOS, TIPOS_DOCUMENTO_RED_CAMPUS, type TipoDocumentoRedCampus,
} from '../reglas/documentos';

interface DocumentoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Aliados entre los que elegir al crear. Dirección Financiera no lee aliados: elige entre los proyectos (que traen su aliado). */
  aliados: AliadoRedCampus[];
  proyectos: ProyectoRedCampus[];
  /** Aliado fijo (al crear desde su ficha). */
  aliadoInicialId?: string;
  /** Con documento se edita; sin él se crea. */
  documento?: DocumentoRedCampus | null;
}

const SIN_VALOR = 'none';
/** Crea un documento (con su primer archivo, si ya lo tienes) o edita su nombre, su descripción y el proyecto al que pertenece. El tipo no se cambia: de él depende quién lo aprueba. */
export function DocumentoDialog({ open, onOpenChange, aliados, proyectos, aliadoInicialId, documento }: DocumentoDialogProps) {
  const { email, puedeReasignar, documentos: permisosDocumentos } = usePermisosRedCampus();
  const editando = !!documento;

  const [aliadoId, setAliadoId] = useState('');
  const [proyectoId, setProyectoId] = useState(SIN_VALOR);
  const [tipo, setTipo] = useState<TipoDocumentoRedCampus | ''>('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [comentario, setComentario] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const tiposDisponibles = permisosDocumentos.tiposQueCrea;
  // Sin aliados que leer (Dirección Financiera) el destino es un proyecto; con aliados, el aliado y, si se quiere, uno de sus proyectos.
  const eligeProyectoDirecto = !editando && aliados.length === 0;
  const aliadoElegido = aliados.find((a) => a.id === aliadoId);
  const proyectosDelAliado = useMemo(() => proyectos.filter((p) => p.aliadoId === (aliadoId || documento?.aliadoId)), [proyectos, aliadoId, documento]);

  useEffect(() => {
    if (!open) return;
    setErrores({});
    setArchivo(null);
    setComentario('');
    if (documento) {
      setAliadoId(documento.aliadoId);
      setProyectoId(documento.proyectoId ?? SIN_VALOR);
      setTipo(documento.tipo);
      setNombre(documento.nombre);
      setDescripcion(documento.descripcion ?? '');
    } else {
      setAliadoId(aliadoInicialId ?? '');
      setProyectoId(SIN_VALOR);
      setTipo(tiposDisponibles.length === 1 ? tiposDisponibles[0] : '');
      setNombre('');
      setDescripcion('');
    }
    // Los tipos disponibles dependen de la función, que no cambia mientras el diálogo está abierto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, documento, aliadoInicialId]);

  const elegirArchivo = (f: File) => {
    const problema = problemaConArchivo(f);
    if (problema) {
      toast.error('Ese archivo no sirve', { description: problema });
      return;
    }
    setArchivo(f);
    if (!nombre.trim()) setNombre(f.name.replace(/\.[^.]+$/, '').slice(0, LARGO_MAXIMO_NOMBRE_DOCUMENTO));
  };

  const validar = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!editando) {
      if (eligeProyectoDirecto) {
        if (proyectoId === SIN_VALOR) e.destino = 'Elige el proyecto o convenio al que pertenece.';
      } else if (!aliadoId) e.destino = 'Elige el aliado.';
      if (!tipo) e.tipo = 'Elige el tipo de documento.';
    }
    if (!nombre.trim()) e.nombre = 'Escribe el nombre del documento.';
    else if (nombre.trim().length > LARGO_MAXIMO_NOMBRE_DOCUMENTO) e.nombre = `El nombre admite hasta ${LARGO_MAXIMO_NOMBRE_DOCUMENTO} caracteres.`;
    return e;
  };

  const enviar = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length > 0) return;
    setEnviando(true);
    try {
      if (documento) {
        const aliado = aliados.find((a) => a.id === documento.aliadoId) ?? { responsable: '', equipo: [] as string[] };
        const cambioProyecto = puedeReasignar && documento.tipo !== 'Presupuesto' && (documento.proyectoId ?? SIN_VALOR) !== proyectoId;
        await actualizarDocumento(
          documento,
          {
            nombre,
            descripcion,
            ...(cambioProyecto ? { proyecto: proyectoId === SIN_VALOR ? null : proyectos.find((p) => p.id === proyectoId) ?? null } : {}),
          },
          aliado,
          email,
        );
        toast.success('Documento actualizado');
      } else if (tipo) {
        const proyecto = proyectos.find((p) => p.id === proyectoId);
        const aliado = eligeProyectoDirecto
          ? proyecto && { id: proyecto.aliadoId, nombre: proyecto.aliadoNombre, responsable: proyecto.responsable, equipo: proyecto.equipo }
          : aliadoElegido;
        if (!aliado) throw new Error('No se encontró el aliado de este documento.');
        const contexto = { aliado, ...(proyecto ? { proyecto } : {}) };
        const datos = { tipo, nombre, descripcion };
        if (archivo) {
          const r = await crearDocumentoConArchivo(contexto, datos, archivo, comentario, email);
          if (r.conArchivo) toast.success('Documento registrado', { description: `«${nombre.trim()}» quedó en borrador, con su primera versión.` });
          else toast.warning('El documento se creó, pero el archivo no se subió', { description: `${r.errorArchivo?.message ?? 'Error desconocido'} Súbelo desde la fila del documento.` });
        } else {
          await crearDocumento(contexto, datos, email);
          toast.success('Documento registrado', { description: `«${nombre.trim()}» quedó en borrador, sin archivo todavía.` });
        }
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar el documento:', err);
      toast.error('No se pudo guardar el documento', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={FileText}
      titulo={editando ? 'Editar documento' : 'Nuevo documento'}
      descripcion={editando ? `${documento?.tipo} · ${documento?.aliadoNombre}` : 'Se crea en borrador. Lo revisa y lo aprueba quien corresponde según su tipo.'}
      onSubmit={enviar}
      textoEnviar={editando ? 'Guardar cambios' : 'Registrar'}
      enviando={enviando}
    >
      {!editando && eligeProyectoDirecto && (
        <CampoFormulario id="dc-proyecto-directo" label="Proyecto o convenio" requerido error={errores.destino || undefined}>
          <Select value={proyectoId} onValueChange={setProyectoId}>
            <SelectTrigger id="dc-proyecto-directo" className={CONTROL_SELECT} aria-invalid={!!errores.destino}><SelectValue placeholder="Elige un proyecto o convenio" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Elige un proyecto o convenio</SelectItem>
              {proyectos.map((p) => <SelectItem key={p.id} value={p.id}>{p.nombre} · {p.aliadoNombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      {!editando && !eligeProyectoDirecto && (
        <CampoFormulario id="dc-aliado" label="Aliado" requerido error={errores.destino || undefined}>
          <Select value={aliadoId || SIN_VALOR} onValueChange={(v) => { setAliadoId(v === SIN_VALOR ? '' : v); setProyectoId(SIN_VALOR); }} disabled={!!aliadoInicialId}>
            <SelectTrigger id="dc-aliado" className={CONTROL_SELECT} aria-invalid={!!errores.destino}><SelectValue placeholder="Elige un aliado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Elige un aliado</SelectItem>
              {aliados.map((a) => <SelectItem key={a.id} value={a.id}>{a.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      {!editando && (
        <CampoFormulario id="dc-tipo" label="Tipo de documento" requerido error={errores.tipo || undefined}>
          <Select value={tipo || SIN_VALOR} onValueChange={(v) => setTipo(v === SIN_VALOR ? '' : (v as TipoDocumentoRedCampus))}>
            <SelectTrigger id="dc-tipo" className={CONTROL_SELECT} aria-invalid={!!errores.tipo}><SelectValue placeholder="Elige el tipo" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Elige el tipo</SelectItem>
              {TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => tiposDisponibles.includes(t)).map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      <CampoFormulario id="dc-nombre" label="Nombre" requerido error={errores.nombre || undefined}>
        <Input id="dc-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={LARGO_MAXIMO_NOMBRE_DOCUMENTO} aria-invalid={!!errores.nombre} className={CONTROL} />
      </CampoFormulario>
      {!eligeProyectoDirecto && proyectosDelAliado.length > 0 && (!editando || (puedeReasignar && documento?.tipo !== 'Presupuesto')) && (
        <CampoFormulario id="dc-proyecto" label="Proyecto o convenio" ayuda="Opcional. Un documento de un proyecto lo ve el equipo del proyecto; si no, el del aliado.">
          <Select value={proyectoId} onValueChange={setProyectoId}>
            <SelectTrigger id="dc-proyecto" className={CONTROL_SELECT}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_VALOR}>Ninguno: es del aliado</SelectItem>
              {proyectosDelAliado.map((p) => <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
        </CampoFormulario>
      )}
      <CampoFormulario id="dc-descripcion" label="Descripción">
        <Textarea id="dc-descripcion" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} maxLength={TEXT_LIMITS.comentarioLargo} className={CONTROL_AREA} />
      </CampoFormulario>
      {!editando && (
        <>
          <CampoFormulario id="dc-archivo" label="Archivo" ayuda="Opcional: puedes crear el documento ahora y subir el archivo después.">
            <ZonaArchivo
              id="dc-archivo"
              archivo={archivo ? { nombre: archivo.name, detalle: `Se subirá al registrar · ${formatearTamano(archivo.size)}` } : null}
              onSeleccionar={elegirArchivo}
              onQuitar={() => setArchivo(null)}
              accept={ACCEPT_DOCUMENTOS}
              formatos={TEXTO_FORMATOS_DOCUMENTOS}
              disabled={enviando}
            />
          </CampoFormulario>
          {archivo && (
            <CampoFormulario id="dc-comentario" label="Comentario de la versión">
              <Input id="dc-comentario" value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={TEXT_LIMITS.titulo} placeholder="Qué trae esta versión" className={CONTROL} />
            </CampoFormulario>
          )}
        </>
      )}
    </FormularioDialogo>
  );
}
