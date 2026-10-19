import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useData } from '@/contexts/DataContext';
import { cn } from '@/lib/utils';
import type { AreaUsuariosId } from '@/lib/permissions';
import { EMAIL_DOMAIN, correoPropuesto } from '../data/formatoUsuarios';
import { definicionDeArea } from '../data/lideres';

interface DialogoAgregarUsuarioAreaProps {
  area: AreaUsuariosId;
  abierto: boolean;
  onCerrar: () => void;
}

/** Agrega a una persona al área: nombre y apellido, y su correo se arma solo. El rol es el del área y nada más (las reglas de Firestore lo exigen igual). */
export function DialogoAgregarUsuarioArea({ area, abierto, onCerrar }: DialogoAgregarUsuarioAreaProps) {
  const { allowedUsers, addAreaUser } = useData();
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);
  const { nombre: nombreArea } = definicionDeArea(area);

  const correo = correoPropuesto(nombre);
  // Mientras se guarda, el alta en curso ya figura en la lista (Firestore la muestra antes de confirmarla): no cuenta como repetida.
  const repetido = !guardando && !!correo && allowedUsers.some((u) => (u.email || u.id).toLowerCase() === correo);
  const puedeGuardar = !!nombre.trim() && !!correo && !repetido && !guardando;

  const cerrar = () => {
    if (guardando) return;
    setNombre('');
    onCerrar();
  };

  const guardar = async () => {
    if (!puedeGuardar) return;
    setGuardando(true);
    try {
      await addAreaUser(area, correo, nombre);
      toast.success('Acceso concedido', { description: `${correo} ya puede ingresar con su cuenta de Google o Microsoft de Campuslands.` });
      setNombre('');
      onCerrar();
    } catch (error) {
      console.error(error);
      toast.error('No se pudo agregar a la persona', { description: error instanceof Error && error.message ? error.message : 'Inténtalo de nuevo.' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={(abrir) => { if (!abrir) cerrar(); }}>
      <DialogContent className="min-w-0 sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Agregar usuario a {nombreArea}</DialogTitle>
          <DialogDescription>La persona entra con el rol de {nombreArea} y nada más. Otros permisos los asigna DEV, CEO o Coordinador de Operaciones.</DialogDescription>
        </DialogHeader>
        <form
          className="grid min-w-0 gap-4 py-2"
          onSubmit={(e) => { e.preventDefault(); void guardar(); }}
        >
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="usuario-area-nombre" className="text-xs">Nombre y apellido</Label>
            <Input
              id="usuario-area-nombre"
              placeholder="Nombre y apellido"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="h-9 bg-background"
              autoComplete="off"
              maxLength={120}
              disabled={guardando}
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label className="text-xs">Correo</Label>
            <p className={cn('flex h-9 w-full min-w-0 items-center truncate rounded-md border bg-muted/40 px-3 text-sm', repetido ? 'border-destructive/50 text-destructive' : 'text-muted-foreground')}>
              {correo || `nombre.apellido${EMAIL_DOMAIN}`}
            </p>
            {repetido && (
              <p className="text-xs text-destructive">Esta persona ya tiene acceso al CRM. Si necesita otro rol, pídeselo a DEV, CEO o Coordinador de Operaciones.</p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={cerrar} disabled={guardando}>Cancelar</Button>
            <Button type="submit" disabled={!puedeGuardar}>
              {guardando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="mr-2 h-4 w-4" aria-hidden="true" />}
              Agregar usuario
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
