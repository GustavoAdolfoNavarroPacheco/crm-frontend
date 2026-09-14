import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
  ETAPAS_OPORTUNIDAD,
  PROBABILIDADES_OPORTUNIDAD,
  EtapaOportunidad,
  ProbabilidadOportunidad,
  ContactoCrm,
} from '../../data/crmOportunidadesData';
import { crearOportunidad } from '../../data/crmOportunidadesStore';

interface CrearOportunidadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contactosExistentes?: ContactoCrm[];
}

export function CrearOportunidadDialog({
  open,
  onOpenChange,
  contactosExistentes = [],
}: CrearOportunidadDialogProps) {
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [contactoNombre, setContactoNombre] = useState('');
  const [contactoEmail, setContactoEmail] = useState('');
  const [contactoTelefono, setContactoTelefono] = useState('');
  const [valorEstimado, setValorEstimado] = useState<number>(10000000);
  const [etapa, setEtapa] = useState<EtapaOportunidad>('Identificación');
  const [probabilidad, setProbabilidad] = useState<ProbabilidadOportunidad>('Media');
  const [plan, setPlan] = useState('In-Company');
  const [horasEstimadas, setHorasEstimadas] = useState<number>(20);
  const [personasCount, setPersonasCount] = useState<number>(15);
  const [fechaEstimadaCierre, setFechaEstimadaCierre] = useState('');
  const [observaciones, setObservaciones] = useState('');

  const handleSeleccionarContactoExistente = (contactoId: string) => {
    const c = contactosExistentes.find((item) => item.id === contactoId);
    if (c) {
      setContactoNombre(c.nombre);
      setContactoEmail(c.correo);
      setContactoTelefono(c.telefono || '');
      if (!empresa) setEmpresa(c.empresa);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !empresa.trim() || !contactoNombre.trim() || !contactoEmail.trim()) {
      toast.error('Por favor completa los campos obligatorios.');
      return;
    }

    try {
      setLoading(true);
      await crearOportunidad({
        nombre: nombre.trim(),
        empresa: empresa.trim(),
        contactoNombre: contactoNombre.trim(),
        contactoEmail: contactoEmail.trim(),
        contactoTelefono: contactoTelefono.trim() || undefined,
        valorEstimado: Number(valorEstimado) || 0,
        etapa,
        probabilidad,
        plan: plan.trim() || 'In-Company',
        horasEstimadas: Number(horasEstimadas) || 20,
        personasCount: Number(personasCount) || 10,
        fechaEstimadaCierre: fechaEstimadaCierre.trim() || '',
        observaciones: observaciones.trim() || undefined,
      });

      toast.success('Oportunidad creada exitosamente', {
        description: `"${nombre}" fue añadida al pipeline comercial.`,
      });

      // Reset
      setNombre('');
      setEmpresa('');
      setContactoNombre('');
      setContactoEmail('');
      setContactoTelefono('');
      setValorEstimado(10000000);
      setEtapa('Identificación');
      setProbabilidad('Media');
      setObservaciones('');
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      console.error('Error al crear oportunidad:', err);
      toast.error('Error al registrar la oportunidad', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">
            Nueva Oportunidad Comercial
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          {/* Título & Empresa */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Nombre de la Oportunidad *</label>
              <Input
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Taller IA Generativa para Líderes"
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Empresa Cliente *</label>
              <Input
                required
                value={empresa}
                onChange={(e) => setEmpresa(e.target.value)}
                placeholder="Ej: Ecopetrol / Cajasan"
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
          </div>

          {/* Contacto selector existente si aplica */}
          {contactosExistentes.length > 0 && (
            <div>
              <label className="text-xs font-medium text-muted-foreground">O seleccionar de contactos existentes</label>
              <Select onValueChange={handleSeleccionarContactoExistente}>
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue placeholder="Buscar en directorio de contactos..." />
                </SelectTrigger>
                <SelectContent>
                  {contactosExistentes.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      {c.nombre} ({c.empresa})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Contacto Datos */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Nombre Contacto *</label>
              <Input
                required
                value={contactoNombre}
                onChange={(e) => setContactoNombre(e.target.value)}
                placeholder="Ej: Carlos Gómez"
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Correo *</label>
              <Input
                required
                type="email"
                value={contactoEmail}
                onChange={(e) => setContactoEmail(e.target.value)}
                placeholder="carlos@empresa.com"
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Teléfono</label>
              <Input
                value={contactoTelefono}
                onChange={(e) => setContactoTelefono(e.target.value)}
                placeholder="+57 300..."
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
          </div>

          {/* Valor, Etapa, Probabilidad */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Valor Estimado (COP) *</label>
              <CurrencyInput
                required
                value={valorEstimado}
                onChange={setValorEstimado}
                placeholder="$ 300.000.000"
                className="mt-1 h-9 text-xs md:text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Etapa Inicial</label>
              <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidad)}>
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ETAPAS_OPORTUNIDAD.map((et) => (
                    <SelectItem key={et} value={et} className="text-xs">
                      {et}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Probabilidad</label>
              <Select value={probabilidad} onValueChange={(v) => setProbabilidad(v as ProbabilidadOportunidad)}>
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROBABILIDADES_OPORTUNIDAD.map((p) => (
                    <SelectItem key={p} value={p} className="text-xs">
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Plan, Horas, Personas, Fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Plan / Formato</label>
              <Input
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                placeholder="In-Company"
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Horas</label>
              <Input
                type="number"
                min={1}
                value={horasEstimadas}
                onChange={(e) => setHorasEstimadas(Number(e.target.value))}
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Participantes</label>
              <Input
                type="number"
                min={1}
                value={personasCount}
                onChange={(e) => setPersonasCount(Number(e.target.value))}
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Cierre Estimado</label>
              <Input
                value={fechaEstimadaCierre}
                onChange={(e) => setFechaEstimadaCierre(e.target.value)}
                placeholder="DD/MM/YYYY"
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
          </div>

          {/* Observaciones */}
          <div>
            <label className="text-xs font-medium text-muted-foreground">Observaciones / Alcance</label>
            <Textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Detalles sobre las necesidades del cliente, requerimientos técnicos o plazos..."
              className="mt-1 text-xs min-h-[70px]"
            />
          </div>

          <DialogFooter className="mt-4 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={loading} size="sm">
              {loading ? 'Creando...' : 'Crear Oportunidad'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
