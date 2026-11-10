import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { CampoFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL_AREA } from '@/components/shared/formulario/estilos';
import { toast } from '@/lib/toast';
import { MOTIVO_MINIMO_CARACTERES, motivoValido } from '../reglas/etapas';

interface MotivoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titulo: string;
  descripcion?: ReactNode;
  textoConfirmar: string;
  etiquetaMotivo?: string;
  /** Contenido extra sobre el motivo (por ejemplo, los requisitos que faltan). */
  children?: ReactNode;
  /** Hace lo que se confirmó. Si lanza, el diálogo se queda abierto y se avisa. */
  onConfirmar: (motivo: string) => Promise<void>;
  /** Evita confirmar aunque el motivo sea válido (por ejemplo, faltan requisitos y no se pueden omitir). */
  bloqueado?: boolean;
}

/**
 * Pide el motivo de un cambio (mover de etapa, pausar, rechazar, cancelar, reabrir, reasignar o eliminar). El motivo es obligatorio y lo exigen
 * también las tiendas; aquí solo se anticipa para avisar sin ir al servidor.
 */
export function MotivoDialog({ open, onOpenChange, titulo, descripcion, textoConfirmar, etiquetaMotivo = 'Motivo', children, onConfirmar, bloqueado = false }: MotivoDialogProps) {
  const [motivo, setMotivo] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (open) {
      setMotivo('');
      setIntentado(false);
    }
  }, [open]);

  const error = intentado && !motivoValido(motivo) ? `Escribe el motivo (mínimo ${MOTIVO_MINIMO_CARACTERES} caracteres).` : undefined;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!motivoValido(motivo) || bloqueado) return;
    setEnviando(true);
    try {
      await onConfirmar(motivo.trim());
      onOpenChange(false);
    } catch (err) {
      toast.error('No se pudo completar el cambio', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      minimo
      titulo={titulo}
      descripcion={descripcion}
      tamano="sm"
      onSubmit={enviar}
      textoEnviar={textoConfirmar}
      enviando={enviando}
      deshabilitado={bloqueado}
    >
      {children}
      <CampoFormulario id="rc-motivo" label={etiquetaMotivo} requerido error={error} ayuda="Queda en el historial con tu nombre y la fecha.">
        <Textarea id="rc-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={500} aria-invalid={!!error} className={CONTROL_AREA} />
      </CampoFormulario>
    </FormularioDialogo>
  );
}
