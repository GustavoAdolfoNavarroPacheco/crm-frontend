import { useEffect, useState, type FormEvent } from 'react';
import { Upload } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CampoFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { ZonaArchivo } from '@/components/shared/formulario/ZonaArchivo';
import { toast } from '@/lib/toast';
import { TEXT_LIMITS } from '@/lib/validation';
import { subirVersionDocumento } from '../data/documentosStore';
import type { DocumentoRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { ACCEPT_DOCUMENTOS, formatearTamano, problemaConArchivo, siguienteVersion, TEXTO_FORMATOS_DOCUMENTOS } from '../reglas/documentos';

interface VersionDocumentoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documento: DocumentoRedCampus | null;
}

/** Sube una versión nueva de un documento. Las anteriores se conservan: nunca se reemplazan ni se borran. */
export function VersionDocumentoDialog({ open, onOpenChange, documento }: VersionDocumentoDialogProps) {
  const { email } = usePermisosRedCampus();
  const [archivo, setArchivo] = useState<File | null>(null);
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (open) {
      setArchivo(null);
      setComentario('');
      setError('');
    }
  }, [open]);

  const elegir = (f: File) => {
    const problema = problemaConArchivo(f);
    if (problema) {
      toast.error('Ese archivo no sirve', { description: problema });
      return;
    }
    setError('');
    setArchivo(f);
  };

  const enviar = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!documento) return;
    if (!archivo) {
      setError('Elige el archivo de la versión.');
      return;
    }
    setEnviando(true);
    try {
      const v = await subirVersionDocumento(documento, archivo, comentario, email);
      toast.success(`Versión ${v.version} subida`, { description: `«${documento.nombre}» ahora tiene ${documento.versiones.length + 1} versión(es).` });
      onOpenChange(false);
    } catch (err) {
      console.error('Error al subir la versión:', err);
      toast.error('No se pudo subir la versión', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={Upload}
      titulo="Subir una versión"
      descripcion={documento ? `${documento.nombre} · será la versión ${siguienteVersion(documento.versiones)}. Las anteriores se conservan.` : undefined}
      tamano="sm"
      onSubmit={enviar}
      textoEnviar="Subir versión"
      enviando={enviando}
    >
      <CampoFormulario id="vd-archivo" label="Archivo" requerido error={error || undefined}>
        <ZonaArchivo
          id="vd-archivo"
          archivo={archivo ? { nombre: archivo.name, detalle: `Se subirá al confirmar · ${formatearTamano(archivo.size)}` } : null}
          onSeleccionar={elegir}
          onQuitar={() => setArchivo(null)}
          accept={ACCEPT_DOCUMENTOS}
          formatos={TEXTO_FORMATOS_DOCUMENTOS}
          disabled={enviando}
          invalido={!!error}
        />
      </CampoFormulario>
      <CampoFormulario id="vd-comentario" label="Comentario">
        <Input id="vd-comentario" value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={TEXT_LIMITS.titulo} placeholder="Qué cambió en esta versión" className={CONTROL} />
      </CampoFormulario>
    </FormularioDialogo>
  );
}
