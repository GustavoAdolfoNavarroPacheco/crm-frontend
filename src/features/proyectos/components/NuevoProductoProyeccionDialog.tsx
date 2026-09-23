import { useEffect, useState } from 'react';
import { PackagePlus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS, NUMERIC_LIMITS, clampNumber } from '@/lib/validation';
import { CampoFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';

interface ProductoNuevo {
  nombre: string;
  ticketPromedio: number;
}

interface NuevoProductoProyeccionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  producto: ProductoNuevo;
  onChange: (producto: ProductoNuevo) => void;
  onGuardar: () => Promise<void>;
}

/** Alta de un producto para la matriz de Proyección (nombre + ticket promedio). */
export function NuevoProductoProyeccionDialog({ open, onOpenChange, producto, onChange, onGuardar }: NuevoProductoProyeccionDialogProps) {
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (open) setIntentado(false);
  }, [open]);

  const errorNombre = intentado && !producto.nombre.trim() && 'Este campo es obligatorio.';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!producto.nombre.trim()) return;
    setGuardando(true);
    try {
      await onGuardar();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={PackagePlus}
      titulo="Nuevo producto"
      descripcion="Agrégalo a la matriz de proyección para estimar sus ventas mes a mes."
      tamano="sm"
      onSubmit={handleSubmit}
      textoEnviar="Guardar producto"
      enviando={guardando}
    >
      <SeccionFormulario titulo="Producto">
        <CampoFormulario id="prod-nombre" label="Nombre" requerido error={errorNombre}>
          <Input
            id="prod-nombre"
            autoFocus
            value={producto.nombre}
            onChange={(e) => onChange({ ...producto, nombre: e.target.value })}
            maxLength={TEXT_LIMITS.nombreLargo}
            placeholder="Ej: Licencias Cloud"
            aria-invalid={!!errorNombre}
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="prod-ticket" label="Ticket promedio (COP)" ayuda="Valor típico de una venta de este producto.">
          <CurrencyInput
            id="prod-ticket"
            value={producto.ticketPromedio}
            onChange={(v) => onChange({ ...producto, ticketPromedio: clampNumber(v, 0, NUMERIC_LIMITS.montoMaximo) })}
            max={NUMERIC_LIMITS.montoMaximo}
            className={cn(CONTROL, 'font-medium tabular-nums')}
          />
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
