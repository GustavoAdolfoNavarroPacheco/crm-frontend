import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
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

  React.useEffect(() => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !correo.trim() || !empresa.trim()) {
      toast.error('Por favor completa el nombre, correo y empresa.');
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
    } catch (err: any) {
      console.error('Error al guardar contacto:', err);
      toast.error('Error al guardar contacto comercial');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-foreground">
            {contactoParaEditar ? 'Editar Contacto Comercial' : 'Nuevo Contacto Comercial'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 mt-2 text-xs">
          <div>
            <label className="font-semibold text-foreground">Nombre Completo *</label>
            <Input
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Laura Pérez"
              className="mt-1 h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold text-foreground">Correo *</label>
              <Input
                required
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="laura@empresa.com"
                className="mt-1 h-8 text-xs"
              />
            </div>
            <div>
              <label className="font-semibold text-foreground">Teléfono</label>
              <Input
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="+57 300..."
                className="mt-1 h-8 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold text-foreground">Empresa *</label>
              <Input
                required
                value={empresa}
                onChange={(e) => setEmpresa(e.target.value)}
                placeholder="Ej: Bancolombia"
                className="mt-1 h-8 text-xs"
              />
            </div>
            <div>
              <label className="font-semibold text-foreground">Cargo</label>
              <Input
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                placeholder="Ej: Directora de Innovación"
                className="mt-1 h-8 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-foreground">Nivel / Rol de Decisión</label>
            <Select value={rolDecision} onValueChange={(v) => setRolDecision(v as RolDecisionContacto)}>
              <SelectTrigger className="mt-1 h-8 text-xs">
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
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Checkbox
              id="tomadorDecision"
              checked={esTomadorDecision}
              onCheckedChange={(c) => setEsTomadorDecision(Boolean(c))}
            />
            <label htmlFor="tomadorDecision" className="text-xs text-foreground cursor-pointer">
              Es tomador de decisión final sobre presupuesto y contratos
            </label>
          </div>

          <DialogFooter className="mt-3 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading} size="sm">
              {loading ? 'Guardando...' : contactoParaEditar ? 'Actualizar' : 'Guardar Contacto'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
