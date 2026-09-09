import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Check, ChevronsUpDown, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  TEXT_LIMITS,
  NUMERIC_LIMITS,
  EMAIL_MAX_LENGTH,
  CELULAR_MAX_LENGTH,
  FECHA_TEXTO_MAX_LENGTH,
  clampNumber,
  isValidEmail,
  isValidCelular,
  isValidFechaDDMMYYYY,
} from '@/lib/validation';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import {
  ETAPAS_OPORTUNIDAD_TECH_LEAP,
  MODALIDADES_VINCULACION,
  CANALES_PROSPECCION_TECH_LEAP,
  EtapaOportunidadTechLeap,
  ModalidadVinculacion,
  CanalProspeccionTechLeap,
} from '../data/oportunidadesData';
import { crearOportunidadTechLeap } from '../data/oportunidadesStore';

interface CrearOportunidadTechLeapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CrearOportunidadTechLeapDialog({ open, onOpenChange }: CrearOportunidadTechLeapDialogProps) {
  const { empresas, allowedUsers } = useData();
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState('');
  const [empresaId, setEmpresaId] = useState('');
  const [empresaPickerOpen, setEmpresaPickerOpen] = useState(false);
  const [contactoNombre, setContactoNombre] = useState('');
  const [contactoEmail, setContactoEmail] = useState('');
  const [contactoTelefono, setContactoTelefono] = useState('');
  const [responsable, setResponsable] = useState(currentUser?.email || '');
  const [canalProspeccion, setCanalProspeccion] = useState<CanalProspeccionTechLeap | ''>('');
  const [modalidad, setModalidad] = useState<ModalidadVinculacion>('Staffing');
  const [valorEstimado, setValorEstimado] = useState<number>(0);
  const [cantidadPerfilesEstimada, setCantidadPerfilesEstimada] = useState<number>(1);
  const [etapa, setEtapa] = useState<EtapaOportunidadTechLeap>('Identificada');
  const [fechaEstimadaCierre, setFechaEstimadaCierre] = useState('');
  const [observaciones, setObservaciones] = useState('');

  // Mismo criterio que TareaDialog.tsx: solo se puede asignar a quien realmente tiene acceso
  // al módulo (canAccessModule() en permissions.ts para los módulos propios de Tech Leap).
  const asignables = useMemo(
    () => allowedUsers.filter((u) => u.roles.includes('tech-leap') || u.roles.some((r) => ['dev', 'ceo', 'coordinador-operaciones'].includes(r))),
    [allowedUsers],
  );

  const empresaSeleccionada = empresas.find((e) => e.id === empresaId);
  const emailInvalido = contactoEmail.trim().length > 0 && !isValidEmail(contactoEmail);
  const telefonoInvalido = contactoTelefono.trim().length > 0 && !isValidCelular(contactoTelefono);
  const fechaInvalida = fechaEstimadaCierre.trim().length > 0 && !isValidFechaDDMMYYYY(fechaEstimadaCierre);

  const resetForm = () => {
    setNombre('');
    setEmpresaId('');
    setContactoNombre('');
    setContactoEmail('');
    setContactoTelefono('');
    setResponsable(currentUser?.email || '');
    setCanalProspeccion('');
    setModalidad('Staffing');
    setValorEstimado(0);
    setCantidadPerfilesEstimada(1);
    setEtapa('Identificada');
    setFechaEstimadaCierre('');
    setObservaciones('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !empresaId || !contactoNombre.trim() || !contactoEmail.trim() || !responsable) {
      toast.error('Por favor completa los campos obligatorios (incluidos empresa y responsable).');
      return;
    }
    if (emailInvalido || telefonoInvalido || fechaInvalida) {
      toast.error('Revisa los campos marcados en rojo antes de continuar.');
      return;
    }

    try {
      setLoading(true);
      await crearOportunidadTechLeap({
        nombre: nombre.trim(),
        empresaId,
        empresaNombre: empresaSeleccionada?.nombre || '',
        contactoNombre: contactoNombre.trim(),
        contactoEmail: contactoEmail.trim(),
        contactoTelefono: contactoTelefono.trim() || undefined,
        responsable,
        canalProspeccion: canalProspeccion || undefined,
        modalidad,
        valorEstimado: Number(valorEstimado) || 0,
        cantidadPerfilesEstimada: cantidadPerfilesEstimada ? Number(cantidadPerfilesEstimada) : undefined,
        etapa,
        fechaEstimadaCierre: fechaEstimadaCierre.trim() || '',
        observaciones: observaciones.trim() || undefined,
      }, currentUser?.email || 'Sistema');

      toast.success('Oportunidad creada exitosamente', {
        description: `"${nombre}" fue añadida al pipeline de Tech Leap.`,
      });

      resetForm();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      console.error('Error al crear oportunidad Tech Leap:', err);
      toast.error('Error al registrar la oportunidad', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">Nueva Oportunidad de Vinculación</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          {/* Nombre + Empresa lado a lado (antes apilados) — junto con el resto de estos
              ajustes, evita el scroll vertical del diálogo en la mayoría de pantallas. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Nombre de la Oportunidad *</label>
              <Input
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: 3 Desarrolladores Backend Java"
                maxLength={TEXT_LIMITS.titulo}
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Empresa *</label>
              <Popover open={empresaPickerOpen} onOpenChange={setEmpresaPickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={empresaPickerOpen}
                    className="mt-1 w-full min-w-0 justify-between font-normal h-9 text-xs"
                  >
                    <span className="truncate">{empresaSeleccionada ? empresaSeleccionada.nombre : 'Seleccionar empresa...'}</span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Buscar por nombre o NIT..." maxLength={TEXT_LIMITS.busqueda} className="text-xs" />
                    <CommandList>
                      <CommandEmpty className="text-xs">No se encontraron empresas.</CommandEmpty>
                      <CommandGroup heading="Empresas">
                        {[...empresas].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((emp) => (
                          <CommandItem
                            key={emp.id}
                            value={`${emp.nombre} ${emp.nit}`}
                            className="text-xs"
                            onSelect={() => {
                              setEmpresaId(emp.id);
                              setEmpresaPickerOpen(false);
                            }}
                          >
                            <div className="flex items-center w-full min-w-0">
                              <Check className={cn('mr-2 h-4 w-4 shrink-0', empresaId === emp.id ? 'opacity-100' : 'opacity-0')} />
                              <span className="mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                <Building2 className="h-4 w-4" />
                              </span>
                              <div className="flex flex-col min-w-0">
                                <span className="font-medium truncate">{emp.nombre}</span>
                                <span className="text-xs text-muted-foreground truncate">NIT: {emp.nit}</span>
                              </div>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Nombre Contacto *</label>
              <Input required value={contactoNombre} onChange={(e) => setContactoNombre(e.target.value)} placeholder="Ej: Carlos Gómez" maxLength={TEXT_LIMITS.nombreCorto} className="mt-1 h-9 text-xs md:text-xs" />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Correo *</label>
              <Input
                required
                type="email"
                value={contactoEmail}
                onChange={(e) => setContactoEmail(e.target.value)}
                placeholder="carlos@empresa.com"
                maxLength={EMAIL_MAX_LENGTH}
                className={cn('mt-1 h-9 text-xs md:text-xs', emailInvalido && 'border-destructive focus-visible:ring-destructive')}
              />
              {emailInvalido && <p className="mt-1 text-[11px] text-destructive">Correo inválido.</p>}
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Teléfono</label>
              <Input
                value={contactoTelefono}
                onChange={(e) => setContactoTelefono(e.target.value)}
                placeholder="+57 300..."
                maxLength={CELULAR_MAX_LENGTH}
                className={cn('mt-1 h-9 text-xs md:text-xs', telefonoInvalido && 'border-destructive focus-visible:ring-destructive')}
              />
              {telefonoInvalido && <p className="mt-1 text-[11px] text-destructive">Solo números, espacios, "+" o "-" (7 a 20 caracteres).</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Responsable *</label>
              <Select value={responsable} onValueChange={setResponsable}>
                <SelectTrigger className="mt-1 h-9 text-xs"><SelectValue placeholder="Selecciona responsable" /></SelectTrigger>
                <SelectContent>
                  {asignables.map((u) => <SelectItem key={u.id} value={u.email} className="text-xs">{u.nombre || u.email}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Canal de prospección</label>
              <Select value={canalProspeccion} onValueChange={(v) => setCanalProspeccion(v as CanalProspeccionTechLeap)}>
                <SelectTrigger className="mt-1 h-9 text-xs"><SelectValue placeholder="¿Cómo llegó el contacto?" /></SelectTrigger>
                <SelectContent>
                  {CANALES_PROSPECCION_TECH_LEAP.map((c) => <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Modalidad</label>
              <Select value={modalidad} onValueChange={(v) => setModalidad(v as ModalidadVinculacion)}>
                <SelectTrigger className="mt-1 h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MODALIDADES_VINCULACION.map((m) => <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Etapa Inicial</label>
              <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidadTechLeap)}>
                <SelectTrigger className="mt-1 h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ETAPAS_OPORTUNIDAD_TECH_LEAP.map((et) => <SelectItem key={et} value={et} className="text-xs">{et}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Perfiles estimados</label>
              <Input
                type="number"
                min={1}
                max={NUMERIC_LIMITS.cantidadMaximo}
                value={cantidadPerfilesEstimada}
                onChange={(e) => setCantidadPerfilesEstimada(clampNumber(parseInt(e.target.value, 10) || 0, 1, NUMERIC_LIMITS.cantidadMaximo))}
                className="mt-1 h-9 text-xs md:text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground">Valor Estimado (COP)</label>
              <Input
                type="number"
                min={0}
                max={NUMERIC_LIMITS.montoMaximo}
                step={100000}
                value={valorEstimado}
                onChange={(e) => setValorEstimado(clampNumber(Number(e.target.value), 0, NUMERIC_LIMITS.montoMaximo))}
                className="mt-1 h-9 text-xs md:text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Cierre Estimado</label>
              <Input
                value={fechaEstimadaCierre}
                onChange={(e) => setFechaEstimadaCierre(e.target.value)}
                placeholder="DD/MM/YYYY"
                maxLength={FECHA_TEXTO_MAX_LENGTH}
                className={cn('mt-1 h-9 text-xs md:text-xs', fechaInvalida && 'border-destructive focus-visible:ring-destructive')}
              />
              {fechaInvalida && <p className="mt-1 text-[11px] text-destructive">Formato inválido — usa DD/MM/AAAA.</p>}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground">Observaciones / Alcance</label>
            <Textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Detalles del requerimiento, condiciones o plazos..."
              maxLength={TEXT_LIMITS.comentarioLargo}
              className="mt-1 text-xs min-h-[70px]"
            />
          </div>

          <DialogFooter className="mt-4 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading || emailInvalido || telefonoInvalido || fechaInvalida} size="sm">{loading ? 'Creando...' : 'Crear Oportunidad'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
