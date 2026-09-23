import { useState, useEffect } from 'react';
import { Wallet } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/components/ui/use-toast';
import { Recaudo } from '@/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn, formatCurrency } from '@/lib/utils';
import { TEXT_LIMITS, NUMERIC_LIMITS } from '@/lib/validation';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { SelectorEmpresa } from '@/components/shared/formulario/SelectorEmpresa';

interface RecaudoDialogProps {
  open: boolean;
  onClose: () => void;
  recaudo: Recaudo | null;
}

export function RecaudoDialog({ open, onClose, recaudo }: RecaudoDialogProps) {
  const { addRecaudo, updateRecaudo, comerciales, lineas, empresas } = useData();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  // Errores de "obligatorio" solo tras el primer intento de guardar.
  const [intentado, setIntentado] = useState(false);
  const [formData, setFormData] = useState<Omit<Recaudo, 'id' | 'createdAt'>>({
    fecha: new Date(),
    comercial: '',
    linea: '',
    empresaNombre: '',
    nit: '',
    numeroFactura: '',
    numeroRecaudo: '',
    valor: 0,
    metodoPago: 'Transferencia',
    comentario: ''
  });

  useEffect(() => {
    setIntentado(false);
    if (recaudo) {
      setFormData({
        fecha: new Date(recaudo.fecha),
        comercial: recaudo.comercial || '',
        linea: recaudo.linea || '',
        empresaNombre: recaudo.empresaNombre || '',
        nit: recaudo.nit || '',
        numeroFactura: recaudo.numeroFactura || '',
        numeroRecaudo: recaudo.numeroRecaudo || '',
        valor: recaudo.valor || 0,
        metodoPago: recaudo.metodoPago || 'Transferencia',
        comentario: recaudo.comentario || ''
      });
    } else {
      setFormData({
        fecha: new Date(),
        comercial: '',
        linea: '',
        empresaNombre: '',
        nit: '',
        numeroFactura: '',
        numeroRecaudo: '',
        valor: 0,
        metodoPago: 'Transferencia',
        comentario: ''
      });
    }
  }, [recaudo, open]);

  const fechaTexto = formData.fecha instanceof Date && !Number.isNaN(formData.fecha.getTime()) ? formData.fecha.toISOString().split('T')[0] : '';
  const obligatorio = (vacio: boolean) => intentado && vacio && 'Este campo es obligatorio.';
  const errores = {
    fecha: obligatorio(!fechaTexto),
    numeroFactura: obligatorio(!formData.numeroFactura.trim()),
    numeroRecaudo: obligatorio(!formData.numeroRecaudo.trim()),
    valor: intentado && !(formData.valor > 0) && 'Ingresa el valor recaudado.',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!fechaTexto || !formData.numeroFactura.trim() || !formData.numeroRecaudo.trim() || !(formData.valor > 0)) return;
    setIsSaving(true);
    try {
      if (recaudo) {
        await updateRecaudo(recaudo.id, formData);
      } else {
        await addRecaudo(formData);
      }
      onClose();
    } catch (error) {
      console.error('Error saving recaudo:', error);
      toast({ variant: "destructive", title: "Error", description: "No se pudo guardar el recaudo." });
    } finally {
      setIsSaving(false);
    }
  };

  const empresaSeleccionadaId = empresas.find(e => e.nombre === formData.empresaNombre)?.id ?? '';

  const handleEmpresaChange = (empresaId: string) => {
    const empresa = empresas.find(e => e.id === empresaId);
    if (!empresa) return;
    setFormData(prev => ({
      ...prev,
      empresaNombre: empresa.nombre,
      nit: empresa.nit || prev.nit
    }));
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      icon={Wallet}
      titulo={recaudo ? 'Editar recaudo' : 'Nuevo recaudo'}
      descripcion={recaudo ? `${recaudo.empresaNombre} · ${formatCurrency(recaudo.valor)}` : 'Registra un pago recibido y la factura a la que corresponde.'}
      onSubmit={handleSubmit}
      textoEnviar={recaudo ? 'Guardar cambios' : 'Crear recaudo'}
      textoEnviando={recaudo ? 'Guardando…' : 'Creando…'}
      enviando={isSaving}
    >
      <SeccionFormulario titulo="Recaudo">
        <FilaFormulario>
          <CampoFormulario id="rec-fecha" label="Fecha de recaudo" requerido error={errores.fecha}>
            <InputFecha
              id="rec-fecha"
              value={fechaTexto}
              onChange={(e) => setFormData({ ...formData, fecha: new Date(e.target.value) })}
              aria-invalid={!!errores.fecha}
            />
          </CampoFormulario>
          <CampoFormulario id="rec-valor" label="Valor recaudado (COP)" requerido error={errores.valor}>
            <CurrencyInput
              id="rec-valor"
              value={formData.valor}
              onChange={(v) => setFormData({ ...formData, valor: v })}
              max={NUMERIC_LIMITS.montoMaximo}
              aria-invalid={!!errores.valor}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
        <FilaFormulario>
          <CampoFormulario id="rec-numero" label="Número de recaudo" requerido error={errores.numeroRecaudo}>
            <Input
              id="rec-numero"
              placeholder="Ej: R-001"
              value={formData.numeroRecaudo}
              onChange={(e) => setFormData({ ...formData, numeroRecaudo: e.target.value })}
              maxLength={TEXT_LIMITS.identificador}
              aria-invalid={!!errores.numeroRecaudo}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="rec-factura" label="Factura que paga" requerido error={errores.numeroFactura}>
            <Input
              id="rec-factura"
              placeholder="Ej: FE-001"
              value={formData.numeroFactura}
              onChange={(e) => setFormData({ ...formData, numeroFactura: e.target.value })}
              maxLength={TEXT_LIMITS.identificador}
              aria-invalid={!!errores.numeroFactura}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Cliente y venta">
        <CampoFormulario id="rec-empresa" label="Empresa" ayuda={formData.nit ? `NIT ${formData.nit}` : undefined}>
          <SelectorEmpresa
            id="rec-empresa"
            valor={empresaSeleccionadaId}
            onChange={handleEmpresaChange}
            nombreRespaldo={formData.empresaNombre || undefined}
          />
        </CampoFormulario>
        <FilaFormulario>
          <CampoFormulario id="rec-comercial" label="Comercial">
            <Select value={formData.comercial} onValueChange={(val) => setFormData({ ...formData, comercial: val })}>
              <SelectTrigger id="rec-comercial" className={CONTROL_SELECT}>
                <SelectValue placeholder="Seleccionar comercial" />
              </SelectTrigger>
              <SelectContent>
                {comerciales.map(c => (
                  <SelectItem key={c.id} value={c.nombre}>{c.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="rec-linea" label="Línea">
            <Select value={formData.linea} onValueChange={(val) => setFormData({ ...formData, linea: val })}>
              <SelectTrigger id="rec-linea" className={CONTROL_SELECT}>
                <SelectValue placeholder="Seleccionar línea" />
              </SelectTrigger>
              <SelectContent>
                {lineas.map(l => (
                  <SelectItem key={l.id} value={l.nombre}>{l.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
