import { useState, useEffect, useMemo } from 'react';
import { useComercialEmpresas } from '@/features/tech-leap/hooks/useComercialEmpresas';
import { useNavigate } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { PercentageInput } from '@/components/ui/PercentageInput';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LocationSelector } from '@/components/shared/LocationSelector';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { useData } from '@/contexts/DataContext';
import { Empresa } from '@/types';
import { AlertTriangle, Building2 } from 'lucide-react';
import { cn, isDuplicateValue } from '@/lib/utils';
import { TEXT_LIMITS, NUMERIC_LIMITS, clampNumber } from '@/lib/validation';
import { toast } from '@/lib/toast';

interface EmpresaDialogProps {
  open: boolean;
  onClose: () => void;
  empresa: Empresa | null;
}

/** Valor del selector para «sin comercial» (un Select no admite cadena vacía como valor). */
const SIN_COMERCIAL = 'sin-comercial';

export function EmpresaDialog({ open, onClose, empresa }: EmpresaDialogProps) {
  const { empresas, sectores, addEmpresa, updateEmpresa } = useData();
  const navigate = useNavigate();
  // Visual del área Tech Leap: quien no la tiene ni ve este campo ni lo modifica (el valor que ya tenga la empresa se conserva intacto).
  const comercial = useComercialEmpresas();
  const [comercialResponsable, setComercialResponsable] = useState('');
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
  // Errores de "obligatorio" solo tras el primer intento de guardar.
  const [intentado, setIntentado] = useState(false);

  // Mientras se guarda, la empresa que se está creando ya aparece en `empresas` (Firestore la muestra en local antes de
  // que el servidor la confirme) y se marcaría a sí misma como duplicada. Por eso los duplicados solo se validan fuera del envío.
  const nitRepetido = useMemo(
    () => isDuplicateValue(empresas, e => e.nit || '', formData.nit, empresa?.id),
    [empresas, formData.nit, empresa?.id]
  );
  const nitDuplicado = !isSubmitting && nitRepetido;
  const nombreRepetido = useMemo(() => {
    const normalized = formData.nombre.trim().toLowerCase();
    if (!normalized) return undefined;
    return empresas.find(e => e.id !== empresa?.id && (e.nombre || '').trim().toLowerCase() === normalized);
  }, [empresas, formData.nombre, empresa?.id]);
  const nombreExistente = isSubmitting ? undefined : nombreRepetido;

  useEffect(() => {
    if (open) setIntentado(false);
    setComercialResponsable(empresa?.comercialResponsable || '');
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

  const errores = {
    nombre: intentado && !formData.nombre.trim() && 'Este campo es obligatorio.',
    razonSocial: intentado && !formData.razonSocial.trim() && 'Este campo es obligatorio.',
    nit: nitDuplicado && 'Ya existe una empresa con este NIT.',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Un segundo envío (Enter mientras se guarda) crearía la empresa dos veces.
    if (isSubmitting) return;
    setIntentado(true);
    if (!formData.nombre.trim() || !formData.razonSocial.trim()) return;
    if (nitDuplicado) return;

    setIsSubmitting(true);
    try {
      // Sin trim, un espacio inicial/final se quedaba guardado tal cual (el check de arriba solo
      // valida que el campo no sea puro espacio en blanco, no lo limpia).
      const updatedData = {
        ...formData,
        nombre: formData.nombre.trim(),
        razonSocial: formData.razonSocial.trim(),
        // Solo quien tiene la visual de Tech Leap manda este campo: para el resto no viaja y el valor guardado no se toca.
        ...(comercial.habilitado ? { comercialResponsable } : {}),
      };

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
    <FormularioDialogo
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      icon={Building2}
      titulo={empresa ? 'Editar empresa' : 'Nueva empresa'}
      descripcion={empresa ? empresa.nombre : 'Registra una empresa del directorio general; sus contactos se agregan después como clientes.'}
      onSubmit={handleSubmit}
      textoEnviar={empresa ? 'Guardar cambios' : 'Crear empresa'}
      textoEnviando={empresa ? 'Guardando…' : 'Creando…'}
      enviando={isSubmitting}
      deshabilitado={nitDuplicado}
    >
      <SeccionFormulario titulo="Identificación">
        <CampoFormulario id="emp-nombre" label="Nombre comercial" requerido error={errores.nombre}>
          <Input
            id="emp-nombre"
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
            placeholder="Como se conoce la empresa"
            aria-invalid={!!errores.nombre}
            className={CONTROL}
          />
          {nombreExistente && (
            <p className="flex flex-wrap items-center gap-1 text-xs leading-snug text-primary">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Ya existe una empresa con un nombre igual o muy similar.
              <button
                type="button"
                className="font-medium underline underline-offset-2 hover:no-underline"
                onClick={() => { onClose(); navigate(`/empresas/${nombreExistente.id}`); }}
              >
                Ver empresa existente
              </button>
            </p>
          )}
        </CampoFormulario>

        <CampoFormulario
          id="emp-razon-social"
          label="Razón social"
          requerido
          ayuda="Nombre con el que se factura. Se llena con el nombre comercial hasta que lo cambies."
          error={errores.razonSocial}
        >
          <Input
            id="emp-razon-social"
            value={formData.razonSocial}
            onChange={(e) => setFormData(prev => ({ ...prev, razonSocial: e.target.value }))}
            maxLength={TEXT_LIMITS.nombreLargo}
            aria-invalid={!!errores.razonSocial}
            className={CONTROL}
          />
        </CampoFormulario>

        <FilaFormulario>
          <CampoFormulario id="emp-nit" label="NIT" error={errores.nit}>
            <Input
              id="emp-nit"
              value={formData.nit}
              onChange={(e) => setFormData(prev => ({ ...prev, nit: e.target.value }))}
              maxLength={TEXT_LIMITS.identificador}
              placeholder="Ej: 900123456-7"
              aria-invalid={!!errores.nit}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="emp-sector" label="Sector">
            <Select
              value={formData.sector}
              onValueChange={(value) => setFormData(prev => ({ ...prev, sector: value }))}
            >
              <SelectTrigger id="emp-sector" className={CONTROL_SELECT}>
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
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Ubicación">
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
      </SeccionFormulario>

      <SeccionFormulario titulo="Perfil de la empresa">
        <FilaFormulario columnas={3}>
          <CampoFormulario id="emp-facturacion" label="Facturación anual aprox.">
            <CurrencyInput
              id="emp-facturacion"
              value={formData.facturacionAnual}
              onChange={(val) => setFormData(prev => ({ ...prev, facturacionAnual: val }))}
              currency="COP"
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="emp-utilidad" label="Utilidad neta">
            <PercentageInput
              id="emp-utilidad"
              value={formData.porcentajeTecnologia}
              onChange={(val) => setFormData(prev => ({ ...prev, porcentajeTecnologia: val }))}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="emp-empleados" label="Cant. empleados">
            <Input
              id="emp-empleados"
              type="number"
              inputMode="numeric"
              min={0}
              max={NUMERIC_LIMITS.empleadosMaximo}
              value={formData.cantidadEmpleados || ''}
              onChange={(e) => setFormData(prev => ({
                ...prev,
                cantidadEmpleados: clampNumber(parseInt(e.target.value, 10) || 0, 0, NUMERIC_LIMITS.empleadosMaximo),
              }))}
              placeholder="0"
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      {comercial.habilitado && (
        <SeccionFormulario titulo="Comercial">
          <CampoFormulario id="emp-comercial" label="Comercial responsable">
            <Select
              value={comercialResponsable || SIN_COMERCIAL}
              onValueChange={(value) => setComercialResponsable(value === SIN_COMERCIAL ? '' : value)}
            >
              <SelectTrigger id="emp-comercial" className={CONTROL_SELECT}>
                <SelectValue placeholder="Sin comercial asignado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SIN_COMERCIAL}>Sin comercial asignado</SelectItem>
                {/* Si la persona asignada ya no es del área, se sigue mostrando para no perder el dato al guardar. */}
                {comercialResponsable && !comercial.comerciales.some((c) => c.email === comercialResponsable.toLowerCase()) && (
                  <SelectItem value={comercialResponsable}>{comercialResponsable}</SelectItem>
                )}
                {comercial.comerciales.map((c) => (
                  <SelectItem key={c.email} value={c.email}>{c.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </SeccionFormulario>
      )}
    </FormularioDialogo>
  );
}
