import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { PercentageInput } from '@/components/ui/PercentageInput';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LocationSelector } from '@/components/shared/LocationSelector';
import { useData } from '@/contexts/DataContext';
import { Empresa } from '@/types';
import { Loader2, AlertTriangle } from 'lucide-react';
import { isDuplicateValue } from '@/lib/utils';
import { TEXT_LIMITS, NUMERIC_LIMITS, clampNumber } from '@/lib/validation';
import { toast } from 'sonner';

interface EmpresaDialogProps {
  open: boolean;
  onClose: () => void;
  empresa: Empresa | null;
}

export function EmpresaDialog({ open, onClose, empresa }: EmpresaDialogProps) {
  const { empresas, sectores, addEmpresa, updateEmpresa } = useData();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    nombre: '',
    razonSocial: '',
    nit: '',
    sector: '',
    departamento: '',
    ciudad: '',
    pais: '',
    facturacionAnual: 0,
    porcentajeTecnologia: 0,
    cantidadEmpleados: 0,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nitDuplicado = useMemo(
    () => isDuplicateValue(empresas, e => e.nit || '', formData.nit, empresa?.id),
    [empresas, formData.nit, empresa?.id]
  );
  const nombreExistente = useMemo(() => {
    const normalized = formData.nombre.trim().toLowerCase();
    if (!normalized) return undefined;
    return empresas.find(e => e.id !== empresa?.id && (e.nombre || '').trim().toLowerCase() === normalized);
  }, [empresas, formData.nombre, empresa?.id]);

  useEffect(() => {
    if (empresa) {
      setFormData({
        nombre: empresa.nombre,
        razonSocial: empresa.razonSocial || empresa.nombre,
        nit: empresa.nit || '',
        sector: empresa.sector,
        departamento: empresa.departamento || '',
        ciudad: empresa.ciudad,
        pais: empresa.pais || '',
        facturacionAnual: empresa.facturacionAnual || 0,
        porcentajeTecnologia: empresa.porcentajeTecnologia || 0,
        cantidadEmpleados: empresa.cantidadEmpleados || 0,
      });
    } else {
      setFormData({
        nombre: '',
        razonSocial: '',
        nit: '',
        sector: '',
        departamento: '',
        ciudad: '',
        pais: '',
        facturacionAnual: 0,
        porcentajeTecnologia: 0,
        cantidadEmpleados: 0,
      });
    }
  }, [empresa, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nombre.trim() || !formData.razonSocial.trim()) return;
    if (nitDuplicado) return;

    setIsSubmitting(true);
    try {
      // Sin trim, un espacio inicial/final se quedaba guardado tal cual (el check de arriba solo
      // valida que el campo no sea puro espacio en blanco, no lo limpia).
      const updatedData = { ...formData, nombre: formData.nombre.trim(), razonSocial: formData.razonSocial.trim() };

      if (empresa) {
        await updateEmpresa(empresa.id, updatedData);
      } else {
        await addEmpresa(updatedData);
      }
      onClose();
    } catch (error) {
      console.error('Error saving empresa:', error);
      toast.error('Error al guardar la empresa', { description: 'Por favor intente de nuevo.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle>
            {empresa ? 'Editar Empresa' : 'Nueva Empresa'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="nombre">Nombre Comercial *</Label>
              <Input
                id="nombre"
                value={formData.nombre}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData(prev => {
                    const shouldAutoFill = !prev.razonSocial || prev.razonSocial === prev.nombre;
                    return {
                      ...prev,
                      nombre: val,
                      razonSocial: shouldAutoFill ? val : prev.razonSocial
                    };
                  });
                }}
                maxLength={TEXT_LIMITS.nombreCorto}
                required
              />
              {nombreExistente && (
                <p className="text-xs text-blue-400 flex items-center gap-1 flex-wrap">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  Ya existe una empresa con un nombre igual o muy similar.
                  <button
                    type="button"
                    className="underline font-medium hover:text-blue-300"
                    onClick={() => { onClose(); navigate(`/empresas/${nombreExistente.id}`); }}
                  >
                    Ver empresa existente
                  </button>
                </p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="razonSocial">Razón Social (Facturación) *</Label>
              <Input
                id="razonSocial"
                value={formData.razonSocial}
                onChange={(e) => setFormData(prev => ({ ...prev, razonSocial: e.target.value }))}
                maxLength={TEXT_LIMITS.nombreLargo}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="nit">NIT</Label>
                <Input
                  id="nit"
                  value={formData.nit}
                  onChange={(e) => setFormData(prev => ({ ...prev, nit: e.target.value }))}
                  maxLength={TEXT_LIMITS.identificador}
                  className={nitDuplicado ? 'border-destructive focus-visible:ring-destructive' : undefined}
                />
                {nitDuplicado && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Ya existe una empresa con este NIT.
                  </p>
                )}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="sector">Sector</Label>
                <Select
                  value={formData.sector}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, sector: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar sector" />
                  </SelectTrigger>
                  <SelectContent>
                    {sectores.map(sector => (
                      <SelectItem key={sector.id} value={sector.id}>
                        {sector.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Selector de País, Departamento/Estado y Ciudad */}
            <LocationSelector
              paisValue={formData.pais}
              departamentoValue={formData.departamento}
              ciudadValue={formData.ciudad}
              onLocationChange={({ pais, ciudadId, departamentoId }) => {
                setFormData(prev => ({
                  ...prev,
                  pais,
                  ciudad: ciudadId,
                  departamento: departamentoId,
                }));
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="facturacionAnual">Facturación Anual Aprox.</Label>
                <CurrencyInput
                  id="facturacionAnual"
                  value={formData.facturacionAnual}
                  onChange={(val) => setFormData(prev => ({ ...prev, facturacionAnual: val }))}
                  currency="COP"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="porcentajeTecnologia">Utilidad Neta</Label>
                <PercentageInput
                  id="porcentajeTecnologia"
                  value={formData.porcentajeTecnologia}
                  onChange={(val) => setFormData(prev => ({ ...prev, porcentajeTecnologia: val }))}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="cantidadEmpleados">Cant. Empleados</Label>
              <Input
                id="cantidadEmpleados"
                type="number"
                min={0}
                max={NUMERIC_LIMITS.empleadosMaximo}
                value={formData.cantidadEmpleados || ''}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  cantidadEmpleados: clampNumber(parseInt(e.target.value, 10) || 0, 0, NUMERIC_LIMITS.empleadosMaximo),
                }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting || nitDuplicado}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {empresa ? 'Guardar' : 'Crear'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
