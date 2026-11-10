import { useEffect, useState, type FormEvent } from 'react';
import { UserRound } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { CampoFormulario, FilaFormulario, FormularioDialogo } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { toast } from '@/lib/toast';
import { CELULAR_MAX_LENGTH, isValidCelular, TEXT_LIMITS } from '@/lib/validation';
import { actualizarContacto, crearContacto } from '../data/contactosStore';
import type { AliadoRedCampus, ContactoRedCampus } from '../data/redCampusData';
import { usePermisosRedCampus } from '../hooks/usePermisosRedCampus';

interface ContactoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  aliado: Pick<AliadoRedCampus, 'id' | 'nombre' | 'visiblePara'>;
  contacto?: ContactoRedCampus | null;
}

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactoDialog({ open, onOpenChange, aliado, contacto }: ContactoDialogProps) {
  const { email } = usePermisosRedCampus();
  const [nombre, setNombre] = useState('');
  const [cargo, setCargo] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [esDecisor, setEsDecisor] = useState(false);
  const [principal, setPrincipal] = useState(false);
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNombre(contacto?.nombre ?? '');
    setCargo(contacto?.cargo ?? '');
    setCorreo(contacto?.correo ?? '');
    setTelefono(contacto?.telefono ?? '');
    setEsDecisor(contacto?.esDecisor ?? false);
    setPrincipal(contacto?.principal ?? false);
    setIntentado(false);
  }, [open, contacto]);

  const errores = {
    nombre: intentado && !nombre.trim() && 'Este campo es obligatorio.',
    correo: correo.trim().length > 0 && !CORREO_VALIDO.test(correo.trim()) && 'Escribe un correo válido.',
    telefono: telefono.trim().length > 0 && !isValidCelular(telefono) && 'Solo números, espacios, «+» o «-» (7 a 20 caracteres).',
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!nombre.trim() || errores.correo || errores.telefono) {
      toast.error('Revisa los campos marcados.');
      return;
    }
    const datos = {
      nombre: nombre.trim(), cargo: cargo.trim() || undefined, correo: correo.trim() || undefined, telefono: telefono.trim() || undefined, esDecisor, principal,
    };
    setEnviando(true);
    try {
      if (contacto) await actualizarContacto(contacto, datos, email);
      else await crearContacto(aliado, datos, email);
      toast.success(contacto ? 'Contacto actualizado' : 'Contacto agregado');
      onOpenChange(false);
    } catch (err) {
      console.error('Error al guardar el contacto:', err);
      toast.error('No se pudo guardar el contacto', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={UserRound}
      titulo={contacto ? 'Editar contacto' : 'Nuevo contacto'}
      descripcion={`Persona de ${aliado.nombre}.`}
      onSubmit={enviar}
      textoEnviar={contacto ? 'Guardar cambios' : 'Agregar contacto'}
      enviando={enviando}
    >
      <FilaFormulario>
        <CampoFormulario id="co-nombre" label="Nombre" requerido error={errores.nombre || undefined}>
          <Input id="co-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={TEXT_LIMITS.titulo} aria-invalid={!!errores.nombre} className={CONTROL} />
        </CampoFormulario>
        <CampoFormulario id="co-cargo" label="Cargo">
          <Input id="co-cargo" value={cargo} onChange={(e) => setCargo(e.target.value)} maxLength={TEXT_LIMITS.titulo} className={CONTROL} />
        </CampoFormulario>
      </FilaFormulario>
      <FilaFormulario>
        <CampoFormulario id="co-correo" label="Correo" error={errores.correo || undefined}>
          <Input id="co-correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} maxLength={TEXT_LIMITS.titulo} aria-invalid={!!errores.correo} className={CONTROL} />
        </CampoFormulario>
        <CampoFormulario id="co-telefono" label="Teléfono" error={errores.telefono || undefined}>
          <Input id="co-telefono" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={CELULAR_MAX_LENGTH} aria-invalid={!!errores.telefono} className={CONTROL} />
        </CampoFormulario>
      </FilaFormulario>
      <div className="flex flex-col gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <Checkbox checked={esDecisor} onCheckedChange={(m) => setEsDecisor(m === true)} />
          Toma decisiones en la organización
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <Checkbox checked={principal} onCheckedChange={(m) => setPrincipal(m === true)} />
          Contacto principal
        </label>
      </div>
    </FormularioDialogo>
  );
}
