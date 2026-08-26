import { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useData } from '@/contexts/DataContext';
import { Cliente, ROL_CLIENTE_OPTIONS } from '@/types';
import { Loader2, AlertTriangle, Building2, Check, ChevronsUpDown } from 'lucide-react';
import { isDuplicateValue, cn } from '@/lib/utils';
import { toast } from 'sonner';

const CELULAR_REGEX = /^[0-9+\-\s()]{7,20}$/;
const CEDULA_REGEX = /^[0-9]{5,15}$/;

interface ClienteDialogProps {
  open: boolean;
  onClose: () => void;
  cliente: Cliente | null;
  /** Si se omite (uso desde el listado global de Clientes), el diálogo pide elegir la empresa. */
  empresaId?: string;
}

export function ClienteDialog({ open, onClose, cliente, empresaId }: ClienteDialogProps) {
  const { clientes, empresas, addCliente, updateCliente, uploadFile } = useData();
  const [selectedEmpresaId, setSelectedEmpresaId] = useState('');
  const [openEmpresa, setOpenEmpresa] = useState(false);
  const effectiveEmpresaId = empresaId || selectedEmpresaId;  const [formData, setFormData] = useState({
    nombre: '',
    cargo: '',
    celular: '',
    correo: '',
    rol: '',
    observaciones: '',
    cedula: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clientesDeEmpresa = useMemo(() => clientes.filter(c => c.empresaId === effectiveEmpresaId), [clientes, effectiveEmpresaId]);
  const cedulaDuplicada = useMemo(
    () => isDuplicateValue(clientesDeEmpresa, c => c.cedula || '', formData.cedula, cliente?.id),
    [clientesDeEmpresa, formData.cedula, cliente?.id]
  );
  const celularInvalido = formData.celular.trim().length > 0 && !CELULAR_REGEX.test(formData.celular.trim());
  const cedulaInvalida = formData.cedula.trim().length > 0 && !CEDULA_REGEX.test(formData.cedula.trim());

  useEffect(() => {
    if (cliente) {
      setFormData({
        nombre: cliente.nombre || cliente.contacto || '',
        cargo: cliente.cargo || '',
        celular: cliente.celular || '',
        correo: cliente.correo || '',
        rol: cliente.rol || '',
        observaciones: cliente.observaciones || '',
        cedula: cliente.cedula || '',
      });
      setSelectedEmpresaId(cliente.empresaId);
    } else {
      setFormData({
        nombre: '',
        cargo: '',
        celular: '',
        correo: '',
        rol: '',
        observaciones: '',
        cedula: '',
      });
      setSelectedEmpresaId(empresaId || '');
    }
  }, [cliente, open, empresaId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nombre.trim()) return;
    if (!effectiveEmpresaId) return;
    if (cedulaDuplicada || celularInvalido || cedulaInvalida) return;

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        contacto: formData.nombre,
      };

      if (cliente) {
        await updateCliente(cliente.id, payload);
      } else {
        await addCliente({ ...payload, empresaId: effectiveEmpresaId });
      }
      onClose();
    } catch (error) {
      console.error('Error saving cliente:', error);
      toast.error('Error al guardar el cliente', { description: 'Por favor intente de nuevo.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {cliente ? 'Editar Cliente' : 'Nuevo Cliente'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            {!empresaId && (
              <div className="grid gap-2">
                <Label htmlFor="empresaSelect">Empresa *</Label>
                {cliente ? (
                  <Input value={empresas.find(e => e.id === cliente.empresaId)?.nombre || ''} disabled />
                ) : (
                  <Popover open={openEmpresa} onOpenChange={setOpenEmpresa}>
                    <PopoverTrigger asChild>
                      <Button
                        id="empresaSelect"
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={openEmpresa}
                        className="w-full min-w-0 justify-between font-normal"
                      >
                        <span className="truncate">
                          {selectedEmpresaId
                            ? empresas.find(e => e.id === selectedEmpresaId)?.nombre
                            : "Seleccionar empresa..."}
                        </span>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Buscar por nombre o NIT..." />
                        <CommandList>
                          <CommandEmpty>No se encontró.</CommandEmpty>
                          <CommandGroup heading="Empresas">
                            {[...empresas].sort((a, b) => a.nombre.localeCompare(b.nombre)).map(e => (
                              <CommandItem
                                key={e.id}
                                value={`${e.nombre} ${e.nit}`}
                                onSelect={() => {
                                  setSelectedEmpresaId(e.id);
                                  setOpenEmpresa(false);
                                }}
                              >
                                <div className="flex items-center w-full min-w-0">
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4 shrink-0",
                                      selectedEmpresaId === e.id ? "opacity-100" : "opacity-0"
                                    )}
                                  />
                                  <span className="mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                                    <Building2 className="h-4 w-4" />
                                  </span>
                                  <div className="flex flex-col min-w-0">
                                    <span className="font-medium truncate">{e.nombre}</span>
                                    <span className="text-xs text-muted-foreground truncate">NIT: {e.nit}</span>
                                  </div>
                                </div>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="nombre">Contacto *</Label>
                <Input
                  id="nombre"
                  value={formData.nombre}
                  onChange={(e) => setFormData(prev => ({ ...prev, nombre: e.target.value }))}
                  placeholder="Nombre de contacto"
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="cargo">Cargo</Label>
                <Input
                  id="cargo"
                  value={formData.cargo}
                  onChange={(e) => setFormData(prev => ({ ...prev, cargo: e.target.value }))}
                  placeholder="Ej: Director de Tecnología"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="celular">Celular</Label>
                <Input
                  id="celular"
                  value={formData.celular}
                  onChange={(e) => setFormData(prev => ({ ...prev, celular: e.target.value }))}
                  placeholder="Ej: +57 300 1234567"
                  className={celularInvalido ? 'border-destructive focus-visible:ring-destructive' : undefined}
                />
                {celularInvalido && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Solo números, espacios, "+" o "-" (7 a 20 caracteres).
                  </p>
                )}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="correo">Correo</Label>
                <Input
                  id="correo"
                  type="email"
                  value={formData.correo}
                  onChange={(e) => setFormData(prev => ({ ...prev, correo: e.target.value }))}
                  placeholder="ejemplo@empresa.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="rol">Rol</Label>
                <Select value={formData.rol} onValueChange={(val) => setFormData(prev => ({ ...prev, rol: val }))}>
                  <SelectTrigger id="rol">
                    <SelectValue placeholder="Seleccionar rol" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROL_CLIENTE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="cedula">Cédula</Label>
                <Input
                  id="cedula"
                  value={formData.cedula}
                  onChange={(e) => setFormData(prev => ({ ...prev, cedula: e.target.value }))}
                  className={(cedulaDuplicada || cedulaInvalida) ? 'border-destructive focus-visible:ring-destructive' : undefined}
                />
                {cedulaDuplicada && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Ya existe un cliente con esta cédula registrado en esta empresa.
                  </p>
                )}
                {!cedulaDuplicada && cedulaInvalida && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Solo números (5 a 15 dígitos).
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="observaciones">Observaciones</Label>
              <Input
                id="observaciones"
                value={formData.observaciones}
                onChange={(e) => setFormData(prev => ({ ...prev, observaciones: e.target.value }))}
                placeholder="Notas adicionales o comentarios"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting || !effectiveEmpresaId || cedulaDuplicada || celularInvalido || cedulaInvalida}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {cliente ? 'Guardar' : 'Crear'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
