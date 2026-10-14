import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { normalizarCelular } from '../data/celular';
import { registrarCelularOrbit } from '../data/orbitStore';
import { CampoCelularOrbit } from './CampoCelularOrbit';

interface FormularioCelularOrbitProps {
  textoBoton: string;
  autoFocus?: boolean;
}

/** Formulario para registrar el número de WhatsApp por primera vez (el aviso que sustituye al cuadro de mensaje). Avisa al instante si el
 * formato no sirve y, al guardar, el servidor decide (por ejemplo, si el número ya es de otra persona). Solo escribe el número de quien
 * está en sesión: no recibe ningún correo. Para cambiar un número ya registrado se usa el panel de ajustes. */
export function FormularioCelularOrbit({ textoBoton, autoFocus = false }: FormularioCelularOrbitProps) {
  const [valor, setValor] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    const revisado = normalizarCelular(valor);
    if (revisado.error !== undefined) {
      setError(revisado.error);
      return;
    }
    setError(null);
    setGuardando(true);
    try {
      await registrarCelularOrbit(valor);
      toast.success('Número guardado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el número.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5" noValidate>
      <CampoCelularOrbit valor={valor} onCambio={(v) => { setValor(v); if (error) setError(null); }} error={error} disabled={guardando} autoFocus={autoFocus} />
      <Button type="submit" size="sm" disabled={guardando || !valor.trim()}>
        {guardando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {guardando ? 'Guardando…' : textoBoton}
      </Button>
    </form>
  );
}
