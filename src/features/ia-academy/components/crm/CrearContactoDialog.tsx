import React, { useState } from 'react';
import { Contact } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from '@/lib/toast';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { TEXT_LIMITS, EMAIL_MAX_LENGTH, CELULAR_MAX_LENGTH, isValidEmail, isValidCelular } from '@/lib/validation';
import {
  ROLES_DECISION_CONTACTO,
  RolDecisionContacto,
  ContactoCrm,
} from '../../data/crmOportunidadesData';
import { crearContacto, actualizarContacto } from '../../data/crmOportunidadesStore';

interface CrearContactoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contactoParaEditar?: ContactoCrm | null;
}

export function CrearContactoDialog({
  open,
  onOpenChange,
  contactoParaEditar,
}: CrearContactoDialogProps) {
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [cargo, setCargo] = useState('');
  const [rolDecision, setRolDecision] = useState<RolDecisionContacto>('Tomador de Decisión');
  const [esTomadorDecision, setEsTomadorDecision] = useState(true);
  // Errores de "obligatorio" solo tras el primer intento de guardar.
  const [intentado, setIntentado] = useState(false);

  React.useEffect(() => {
    setIntentado(false);
    if (contactoParaEditar) {
      setNombre(contactoParaEditar.nombre);
      setCorreo(contactoParaEditar.correo);
      setTelefono(contactoParaEditar.telefono || '');
      setEmpresa(contactoParaEditar.empresa);
      setCargo(contactoParaEditar.cargo || '');
      setRolDecision(contactoParaEditar.rolDecision || 'Tomador de Decisión');
      setEsTomadorDecision(contactoParaEditar.esTomadorDecision ?? true);
    } else {
      setNombre('');
      setCorreo('');
      setTelefono('');
      setEmpresa('');
      setCargo('');
      setRolDecision('Tomador de Decisión');
      setEsTomadorDecision(true);
    }
  }, [contactoParaEditar, open]);

  // El formato solo se exige a lo que el usuario cambia: contactos antiguos pueden traer datos
  // guardados antes de esta validación y no deben bloquear "Guardar cambios".
  const correoInvalido = correo.trim().length > 0 && correo !== (contactoParaEditar?.correo ?? '') && !isValidEmail(correo);
  const telefonoInvalido = telefono.trim().length > 0 && telefono !== (contactoParaEditar?.telefono ?? '') && !isValidCelular(telefono);

  const obligatorio = (vacio: boolean) => intentado && vacio && 'Este campo es obligatorio.';
  const errores = {
    nombre: obligatorio(!nombre.trim()),
    correo: obligatorio(!correo.trim()) || (correoInvalido && 'Revisa el formato: nombre@empresa.com'),
    telefono: telefonoInvalido && 'Solo números, espacios, "+" o "-" (7 a 20 caracteres).',
    empresa: obligatorio(!empresa.trim()),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!nombre.trim() || !correo.trim() || !empresa.trim()) {
      toast.error('Por favor completa el nombre, correo y empresa.');
      return;
    }
    if (correoInvalido || telefonoInvalido) {
      toast.error('Revisa los campos marcados en rojo antes de continuar.');
      return;
    }

    try {
      setLoading(true);
      if (contactoParaEditar) {
        await actualizarContacto(contactoParaEditar.id, {
          nombre: nombre.trim(),
          correo: correo.trim(),
          telefono: telefono.trim(),
          empresa: empresa.trim(),
          cargo: cargo.trim(),
          rolDecision,
          esTomadorDecision,
        });
        toast.success('Contacto comercial actualizado');
      } else {
        await crearContacto({
          nombre: nombre.trim(),
          correo: correo.trim(),
          telefono: telefono.trim(),
          empresa: empresa.trim(),
          cargo: cargo.trim(),
          rolDecision,
          esTomadorDecision,
          activo: true,
        });
        toast.success('Contacto comercial registrado');
      }

      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar contacto:', err);
      toast.error('Error al guardar contacto comercial');
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={Contact}
      titulo={contactoParaEditar ? 'Editar contacto comercial' : 'Nuevo contacto comercial'}
      descripcion={contactoParaEditar ? contactoParaEditar.empresa : 'Guarda a la persona con la que conversas en la empresa cliente.'}
      tamano="sm"
      onSubmit={handleSubmit}
      textoEnviar={contactoParaEditar ? 'Guardar cambios' : 'Guardar contacto'}
      enviando={loading}
      deshabilitado={correoInvalido || telefonoInvalido}
    >
      <SeccionFormulario titulo="Datos del contacto">
        <CampoFormulario id="cto-nombre" label="Nombre completo" requerido error={errores.nombre}>
          <Input
            id="cto-nombre"
            autoFocus={!contactoParaEditar}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: Laura Pérez"
            maxLength={TEXT_LIMITS.nombreCorto}
            aria-invalid={!!errores.nombre}
            className={CONTROL}
          />
        </CampoFormulario>
        <FilaFormulario>
          <CampoFormulario id="cto-correo" label="Correo" requerido error={errores.correo}>
            <Input
              id="cto-correo"
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="laura@empresa.com"
              maxLength={EMAIL_MAX_LENGTH}
              aria-invalid={!!errores.correo}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="cto-telefono" label="Teléfono" error={errores.telefono}>
            <Input
              id="cto-telefono"
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="+57 300 123 4567"
              maxLength={CELULAR_MAX_LENGTH}
              aria-invalid={!!errores.telefono}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="En la empresa">
        <FilaFormulario>
          <CampoFormulario id="cto-empresa" label="Empresa" requerido error={errores.empresa}>
            <Input
              id="cto-empresa"
              value={empresa}
              onChange={(e) => setEmpresa(e.target.value)}
              placeholder="Ej: Bancolombia"
              maxLength={TEXT_LIMITS.nombreCorto}
              aria-invalid={!!errores.empresa}
              className={CONTROL}
            />
          </CampoFormulario>
          <CampoFormulario id="cto-cargo" label="Cargo">
            <Input
              id="cto-cargo"
              value={cargo}
              onChange={(e) => setCargo(e.target.value)}
              placeholder="Ej: Directora de Innovación"
              maxLength={TEXT_LIMITS.cargo}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
        <CampoFormulario id="cto-rol" label="Rol en la decisión">
          <Select value={rolDecision} onValueChange={(v) => setRolDecision(v as RolDecisionContacto)}>
            <SelectTrigger id="cto-rol" className={CONTROL_SELECT}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROLES_DECISION_CONTACTO.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CampoFormulario>
        <label
          htmlFor="cto-tomador"
          className="flex cursor-pointer items-start gap-3 rounded-lg border border-border px-3.5 py-3 transition-colors hover:border-primary/40 hover:bg-muted/30 has-[[data-state=checked]]:border-primary/40 has-[[data-state=checked]]:bg-primary/5"
        >
          <Checkbox
            id="cto-tomador"
            checked={esTomadorDecision}
            onCheckedChange={(c) => setEsTomadorDecision(Boolean(c))}
            className="mt-0.5"
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">Tomador de decisión final</span>
            <span className="text-xs text-muted-foreground">Aprueba presupuesto y firma contratos.</span>
          </span>
        </label>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
