import { useMemo, useState } from 'react';
import { toast } from '@/lib/toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { puedeAdministrarUsuariosDeArea } from '@/lib/permissions';
import type { ColumnaTablaUsuarios } from '@/features/usuarios/components/TablaUsuarios';
import { UsuariosAreaPage } from '@/features/usuarios/pages/UsuariosAreaPage';
import { ROLES_USUARIO_IA_ACADEMY, type RolUsuarioIaAcademy } from '../data/usuariosIaAcademyData';
import { addUsuario, removeUsuario, updateUsuario, useUsuariosIaAcademy } from '../data/usuariosIaAcademyStore';

/**
 * «Usuarios» de IA Academy: la misma tabla que las demás áreas (las personas con acceso real, de `allowed_users`) y una columna propia, la
 * FUNCIÓN dentro del área. La función (Admin o Trainer) vive en el registro del área (`ia_academy_usuarios`) y decide qué ve cada quien:
 * un Admin ve todas las formaciones; un Trainer, solo las suyas (ver trainerScope.ts). La cambia el líder del área o DEV/CEO/Coordinador de
 * Operaciones; quien no lidera la ve, no la cambia. Quitar la función borra su registro del área y la persona vuelve al alcance por defecto.
 */
export default function UsuariosIaAcademyPage() {
  const registro = useUsuariosIaAcademy();
  const { roles, admins } = useAuth();
  const [guardandoId, setGuardandoId] = useState<string | null>(null);
  const puedeCambiarFuncion = puedeAdministrarUsuariosDeArea(roles, admins, 'ia-academy');

  const columnasPropias = useMemo<ColumnaTablaUsuarios[]>(() => {
    const registroDe = (correo: string) => registro.find((r) => r.correo.toLowerCase().trim() === correo.toLowerCase().trim());

    const cambiarFuncion = async (id: string, nombre: string, funcion: RolUsuarioIaAcademy | 'none') => {
      setGuardandoId(id);
      try {
        const existente = registroDe(id);
        if (funcion === 'none') {
          if (existente) await removeUsuario(existente.id);
        } else if (existente) {
          await updateUsuario(existente.id, { nombre: existente.nombre, correo: existente.correo, rol: funcion });
        } else {
          await addUsuario({ nombre, correo: id.toLowerCase().trim(), rol: funcion });
        }
        toast.success('Función actualizada');
      } catch (error) {
        console.error(error);
        toast.error('No se pudo actualizar la función', { description: error instanceof Error ? error.message : 'Error desconocido' });
      } finally {
        setGuardandoId(null);
      }
    };

    return [
      {
        key: 'funcion',
        header: 'Función en IA Academy',
        ancho: 210,
        render: (u) => {
          const funcion = registroDe(u.email || u.id)?.rol;
          return puedeCambiarFuncion ? (
            <Select value={funcion ?? 'none'} onValueChange={(v) => void cambiarFuncion(u.email || u.id, u.nombre || u.email, v as RolUsuarioIaAcademy | 'none')} disabled={guardandoId === (u.email || u.id)}>
              <SelectTrigger className="h-9 bg-card text-sm" aria-label={`Función de ${u.nombre || u.email}`}><SelectValue placeholder="Sin asignar" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin asignar</SelectItem>
                {ROLES_USUARIO_IA_ACADEMY.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <span className={funcion ? 'block truncate text-sm text-foreground' : 'block truncate text-sm text-muted-foreground'}>{funcion ?? 'Sin asignar'}</span>
          );
        },
      },
    ];
  }, [registro, puedeCambiarFuncion, guardandoId]);

  return (
    <UsuariosAreaPage
      area="ia-academy"
      columnasPropias={columnasPropias}
      nota="La función define el alcance dentro del área: un Admin ve todas las formaciones; un Trainer, solo las suyas."
    />
  );
}
