import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
  TEXT_LIMITS,
  CELULAR_MAX_LENGTH,
  isValidCelular,
  dateInputMaxYearsFromNow,
  FECHA_HISTORICA_MIN,
} from '@/lib/validation';
import {
  ETAPAS_OPORTUNIDAD_HUBUX,
  TIPOS_ESPACIO_HUBUX,
  EtapaOportunidadHubux,
  TipoEspacioHubux,
} from '../data/oportunidadesHubuxData';
import { crearOportunidadHubux } from '../data/oportunidadesHubuxStore';

interface CrearOportunidadHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FECHA_EVENTO_MAX = dateInputMaxYearsFromNow(2);

export function CrearOportunidadHubuxDialog({ open, onOpenChange }: CrearOportunidadHubuxDialogProps) {
  const [cliente, setCliente] = useState('');
  const [contacto, setContacto] = useState('');
  const [contactoTelefono, setContactoTelefono] = useState('');
  const [tipoEspacio, setTipoEspacio] = useState<TipoEspacioHubux>('Salón');
  const [etapa, setEtapa] = useState<EtapaOportunidadHubux>('Prospecto');
  const [valor, setValor] = useState(0);
  const [fechaEvento, setFechaEvento] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [loading, setLoading] = useState(false);

  const telefonoInvalido = contactoTelefono.trim().length > 0 && !isValidCelular(contactoTelefono);

  const resetForm = () => {
    setCliente('');
    setContacto('');
    setContactoTelefono('');
    setTipoEspacio('Salón');
    setEtapa('Prospecto');
    setValor(0);
    setFechaEvento('');
    setObservaciones('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente.trim()) {
      toast.error('Por favor ingresa el cliente.');
      return;
    }
    if (telefonoInvalido) {
      toast.error('Revisa el teléfono de contacto antes de continuar.');
      return;
    }

    try {
      setLoading(true);
      await crearOportunidadHubux({
        cliente: cliente.trim(),
        contacto: contacto.trim() || undefined,
        contactoTelefono: contactoTelefono.trim() || undefined,
        tipoEspacio,
        etapa,
        valor: Number(valor) || 0,
        fechaEvento: fechaEvento || undefined,
        observaciones: observaciones.trim() || undefined,
      });

      toast.success('Oportunidad creada', {
        description: `"${cliente}" fue añadida al pipeline de Hubux.`,
      });

      resetForm();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      console.error('Error al crear oportunidad Hubux:', err);
      toast.error('Error al registrar la oportunidad', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nueva Oportunidad</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Cliente *</label>
              <Input
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                maxLength={TEXT_LIMITS.nombreCorto}
                placeholder="Empresa o persona que agenda el espacio"
                autoFocus
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Contacto</label>
              <Input
                value={contacto}
                onChange={(e) => setContacto(e.target.value)}
                maxLength={TEXT_LIMITS.nombreCorto}
                placeholder="Nombre del contacto"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Teléfono de contacto</label>
              <Input
                value={contactoTelefono}
                onChange={(e) => setContactoTelefono(e.target.value)}
                maxLength={CELULAR_MAX_LENGTH}
                placeholder="300 000 0000"
                className={telefonoInvalido ? 'border-destructive focus-visible:ring-destructive' : undefined}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Tipo de espacio *</label>
              <Select value={tipoEspacio} onValueChange={(v) => setTipoEspacio(v as TipoEspacioHubux)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_ESPACIO_HUBUX.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Etapa</label>
              <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidadHubux)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ETAPAS_OPORTUNIDAD_HUBUX.map((et) => <SelectItem key={et} value={et}>{et}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Valor</label>
              <CurrencyInput value={valor} onChange={setValor} />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Fecha del evento</label>
              {/* El ícono nativo del navegador (::-webkit-calendar-picker-indicator) no siempre
                  queda pegado al borde derecho — se hace invisible y del tamaño completo del
                  input (sigue abriendo el selector al hacer click en cualquier parte) y se dibuja
                  un ícono propio, con position:absolute, que sí queda esquinado a la derecha
                  siempre (ver .date-input-icon-right en index.css). */}
              <div className="relative">
                <Input
                  type="date"
                  value={fechaEvento}
                  onChange={(e) => setFechaEvento(e.target.value)}
                  min={FECHA_HISTORICA_MIN}
                  max={FECHA_EVENTO_MAX}
                  className="date-input-icon-right pr-9"
                />
                <CalendarDays className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>

            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Observaciones</label>
              <Textarea
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                maxLength={TEXT_LIMITS.comentarioLargo}
                rows={3}
                placeholder="Notas adicionales sobre esta oportunidad"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || telefonoInvalido}>
              {loading ? 'Creando...' : 'Crear Oportunidad'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
