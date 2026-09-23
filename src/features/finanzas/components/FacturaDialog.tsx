import { useState, useEffect } from 'react';
import { Receipt } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/components/ui/use-toast';
import { cn, formatCurrency } from '@/lib/utils';
import { Factura } from '@/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TEXT_LIMITS, NUMERIC_LIMITS } from '@/lib/validation';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { SelectorTercero, type Tercero } from '@/components/shared/formulario/SelectorTercero';

interface FacturaDialogProps {
  open: boolean;
  onClose: () => void;
  factura: Factura | null;
}

export function FacturaDialog({ open, onClose, factura }: FacturaDialogProps) {
  const { addFactura, updateFactura, comerciales, lineas } = useData();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    fecha: '',
    comercial: '',
    linea: '',
    nit: '',
    empresaNombre: '',
    descripcion: '',
    cantidad: 1,
    precioUnitario: 0,
    numeroFactura: '',
    empresaId: '',
    clienteId: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Errores de "obligatorio" solo tras el primer intento de guardar.
  const [intentado, setIntentado] = useState(false);

  useEffect(() => {
    if (open) setIntentado(false);
    if (factura && open) {
      setFormData({
        fecha: new Date(factura.fecha).toISOString().split('T')[0],
        comercial: factura.comercial,
        linea: factura.linea,
        nit: factura.nit,
        empresaNombre: factura.empresaNombre,
        descripcion: factura.descripcion,
        cantidad: factura.cantidad,
        precioUnitario: factura.precioUnitario,
        numeroFactura: factura.numeroFactura,
        empresaId: factura.empresaId,
        clienteId: factura.clienteId || '',
      });
    } else if (open) {
      setFormData({
        fecha: new Date().toISOString().split('T')[0],
        comercial: '',
        linea: '',
        nit: '',
        empresaNombre: '',
        descripcion: '',
        cantidad: 1,
        precioUnitario: 0,
        numeroFactura: '',
        empresaId: '',
        clienteId: '',
      });
    }
  }, [factura, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!formData.fecha) return;
    if (!formData.empresaId) {
      toast({ variant: "destructive", title: "Falta la empresa o cliente", description: "Selecciona una empresa o cliente antes de guardar la factura." });
      return;
    }
    setIsSubmitting(true);
    try {
      const data = {
        ...formData,
        fecha: new Date(formData.fecha),
        valorTotal: formData.cantidad * formData.precioUnitario,
        clienteId: formData.clienteId || undefined
      };
      if (factura) {
        await updateFactura(factura.id, data);
      } else {
        await addFactura(data);
      }
      onClose();
    } catch (error) {
      console.error('Error saving factura:', error);
      toast({ variant: "destructive", title: "Error", description: "No se pudo guardar la factura." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const valorTotal = formData.cantidad * formData.precioUnitario;

  const handleSelectTercero = (t: Tercero) => {
    setFormData(p => ({
      ...p,
      empresaId: t.empresaId,
      clienteId: t.tipo === 'cliente' ? t.id : '',
      empresaNombre: t.nombre,
      nit: t.doc
    }));
  };

  const errores = {
    fecha: intentado && !formData.fecha && 'Este campo es obligatorio.',
    tercero: intentado && !formData.empresaId && 'Selecciona la empresa o el cliente facturado.',
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      icon={Receipt}
      titulo={factura ? 'Editar factura' : 'Nueva factura'}
      descripcion={factura ? `${factura.empresaNombre} · ${formatCurrency(factura.valorTotal)}` : 'Registra una factura emitida; el total se calcula con cantidad × precio unitario.'}
      onSubmit={handleSubmit}
      textoEnviar={factura ? 'Guardar cambios' : 'Crear factura'}
      textoEnviando={factura ? 'Guardando…' : 'Creando…'}
      enviando={isSubmitting}
    >
      <SeccionFormulario titulo="Factura">
        <FilaFormulario>
          <CampoFormulario id="fac-fecha" label="Fecha" requerido error={errores.fecha}>
            <InputFecha
              id="fac-fecha"
              value={formData.fecha}
              onChange={(e) => setFormData(p => ({ ...p, fecha: e.target.value }))}
              aria-invalid={!!errores.fecha}
            />
          </CampoFormulario>
          <CampoFormulario id="fac-numero" label="Número de factura">
            <Input
              id="fac-numero"
              placeholder="Ej: FE-001"
              value={formData.numeroFactura}
              onChange={(e) => setFormData(p => ({ ...p, numeroFactura: e.target.value }))}
              maxLength={TEXT_LIMITS.identificador}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
        <CampoFormulario id="fac-tercero" label="Empresa o cliente" requerido error={errores.tercero}>
          <SelectorTercero
            id="fac-tercero"
            empresaId={formData.empresaId}
            clienteId={formData.clienteId}
            onChange={handleSelectTercero}
            invalido={!!errores.tercero}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Venta">
        <FilaFormulario>
          <CampoFormulario id="fac-comercial" label="Comercial">
            <Select value={formData.comercial} onValueChange={(v) => setFormData(p => ({ ...p, comercial: v }))}>
              <SelectTrigger id="fac-comercial" className={CONTROL_SELECT}><SelectValue placeholder="Seleccionar comercial" /></SelectTrigger>
              <SelectContent>
                {comerciales.map((c) => <SelectItem key={c.id} value={c.nombre}>{c.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="fac-linea" label="Línea">
            <Select value={formData.linea} onValueChange={(v) => setFormData(p => ({ ...p, linea: v }))}>
              <SelectTrigger id="fac-linea" className={CONTROL_SELECT}><SelectValue placeholder="Seleccionar línea" /></SelectTrigger>
              <SelectContent>
                {lineas.map((l) => <SelectItem key={l.id} value={l.nombre}>{l.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
        <CampoFormulario id="fac-descripcion" label="Descripción">
          <Input
            id="fac-descripcion"
            value={formData.descripcion}
            onChange={(e) => setFormData(p => ({ ...p, descripcion: e.target.value }))}
            maxLength={TEXT_LIMITS.comentarioCorto}
            placeholder="Qué se factura"
            className={CONTROL}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Valor">
        <FilaFormulario>
          <CampoFormulario id="fac-cantidad" label="Cantidad">
            <Input
              id="fac-cantidad"
              type="number"
              inputMode="numeric"
              min={0}
              max={NUMERIC_LIMITS.cantidadMaximo}
              value={formData.cantidad}
              onChange={(e) => setFormData(p => ({ ...p, cantidad: parseInt(e.target.value) || 0 }))}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="fac-precio" label="Precio unitario (COP)">
            <CurrencyInput
              id="fac-precio"
              value={formData.precioUnitario}
              onChange={(val) => setFormData(p => ({ ...p, precioUnitario: val }))}
              max={NUMERIC_LIMITS.montoMaximo}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3" aria-live="polite">
          <span className="text-sm text-muted-foreground">
            Total <span className="tabular-nums">({formData.cantidad} × {formatCurrency(formData.precioUnitario)})</span>
          </span>
          <span className="text-lg font-semibold tabular-nums text-foreground">{formatCurrency(valorTotal)}</span>
        </div>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
