import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CampoFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL_AREA, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { toast } from '@/lib/toast';
import { cambiarEstadoDocumento } from '../data/documentosStore';
import type { DocumentoRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';
import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';
import { cambioDeEstadoExigeMotivo, estadosSiguientesDocumento, funcionAprobadora, type EstadoDocumentoRedCampus } from '../reglas/documentos';

interface EstadoDocumentoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documento: DocumentoRedCampus | null;
}

const SIN_VALOR = 'none';

/**
 * Cambia el estado de un documento: a revisión, aprobado, rechazado, pendiente de firma, firmado, o de vuelta a borrador. Solo ofrece los estados a los que
 * esta persona puede llevarlo (reglas/documentos.ts, espejo de las reglas del servidor). Rechazar y reabrir un documento ya aprobado piden motivo.
 */
export function EstadoDocumentoDialog({ open, onOpenChange, documento }: EstadoDocumentoDialogProps) {
  const { email, roles, funcion } = usePermisosRedCampus();
  const [nuevo, setNuevo] = useState<EstadoDocumentoRedCampus | ''>('');
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (open) {
      setNuevo('');
      setMotivo('');
      setIntentado(false);
    }
  }, [open]);

  const opciones = useMemo(() => (documento ? estadosSiguientesDocumento(documento, roles, funcion) : []), [documento, roles, funcion]);
  const exigeMotivo = !!documento && !!nuevo && cambioDeEstadoExigeMotivo(documento.estado, nuevo);
  const errorEstado = intentado && !nuevo ? 'Elige el nuevo estado.' : undefined;
  const errorMotivo = intentado && exigeMotivo && !motivoValido(motivo) ? `Escribe el motivo (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres).` : undefined;

  const enviar = async (ev: FormEvent) => {
    ev.preventDefault();
    setIntentado(true);
    if (!documento || !nuevo || (exigeMotivo && !motivoValido(motivo))) return;
    setEnviando(true);
    try {
      await cambiarEstadoDocumento(documento, nuevo, email, motivo.trim() || undefined);
      toast.success('Estado actualizado', { description: `«${documento.nombre}» quedó «${nuevo}».` });
      onOpenChange(false);
    } catch (err) {
      console.error('Error al cambiar el estado del documento:', err);
      toast.error('No se pudo cambiar el estado', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={ArrowRightLeft}
      titulo="Cambiar el estado"
      descripcion={documento ? `${documento.nombre} está «${documento.estado}». Lo aprueba ${funcionAprobadora(documento.tipo)}.` : undefined}
      tamano="sm"
      onSubmit={enviar}
      textoEnviar="Cambiar estado"
      enviando={enviando}
      deshabilitado={opciones.length === 0}
    >
      <CampoFormulario id="ed-estado" label="Nuevo estado" requerido error={errorEstado}>
        <Select value={nuevo || SIN_VALOR} onValueChange={(v) => setNuevo(v === SIN_VALOR ? '' : (v as EstadoDocumentoRedCampus))}>
          <SelectTrigger id="ed-estado" className={CONTROL_SELECT} aria-invalid={!!errorEstado}><SelectValue placeholder="Elige el estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={SIN_VALOR}>Elige el estado</SelectItem>
            {opciones.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
          </SelectContent>
        </Select>
      </CampoFormulario>
      <CampoFormulario
        id="ed-motivo"
        label={exigeMotivo ? 'Motivo' : 'Comentario'}
        requerido={exigeMotivo}
        error={errorMotivo}
        ayuda={exigeMotivo ? 'Queda en el historial con tu nombre y la fecha.' : 'Opcional: queda en el historial.'}
      >
        <Textarea id="ed-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={500} aria-invalid={!!errorMotivo} className={CONTROL_AREA} />
      </CampoFormulario>
    </FormularioDialogo>
  );
}
