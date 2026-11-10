import { useMemo, useState } from 'react';
import { toast } from '@/lib/toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { FUNCIONES_RED_CAMPUS, puedeAdministrarUsuariosDeArea, type FuncionRedCampus } from '@/lib/permissions';
import type { ColumnaTablaUsuarios } from '@/features/usuarios/components/TablaUsuarios';
import { UsuariosAreaPage } from '@/features/usuarios/pages/UsuariosAreaPage';

/**
 * «Usuarios» de Red Campus: la misma tabla que las demás áreas, con la columna FUNCIÓN. La función es un permiso real (decide qué ve y qué
 * escribe cada persona, ver reglas/permisos.ts): la cambia el líder del área o DEV/CEO/Coordinador de Operaciones, y las reglas de Firestore
 * solo dejan tocar ese campo en personas que ya son de Red Campus. Quien no lidera ve la función, no la cambia.
 */
export default function UsuariosRedCampusPage() {
  const { setFuncionRedCampus } = useData();
  const { roles, admins } = useAuth();
  const [guardandoId, setGuardandoId] = useState<string | null>(null);
  const puedeCambiarFuncion = puedeAdministrarUsuariosDeArea(roles, admins, 'red-campus');

  const columnasPropias = useMemo<ColumnaTablaUsuarios[]>(() => {
    const cambiarFuncion = async (id: string, funcion: FuncionRedCampus | 'none') => {
      setGuardandoId(id);
      try {
        await setFuncionRedCampus(id, funcion === 'none' ? null : funcion);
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
        header: 'Función en Red Campus',
        ancho: 230,
        render: (u) => puedeCambiarFuncion ? (
          <Select value={u.funcionRedCampus ?? 'none'} onValueChange={(v) => void cambiarFuncion(u.id, v as FuncionRedCampus | 'none')} disabled={guardandoId === u.id}>
            <SelectTrigger className="h-9 bg-card text-sm" aria-label={`Función de ${u.nombre || u.email}`}><SelectValue placeholder="Sin asignar" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sin asignar</SelectItem>
              {FUNCIONES_RED_CAMPUS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : (
          <span className={u.funcionRedCampus ? 'block truncate text-sm text-foreground' : 'block truncate text-sm text-muted-foreground'}>{u.funcionRedCampus ?? 'Sin asignar'}</span>
        ),
      },
    ];
  }, [puedeCambiarFuncion, guardandoId, setFuncionRedCampus]);

  return (
    <UsuariosAreaPage
      area="red-campus"
      columnasPropias={columnasPropias}
      nota="La función determina qué ve y qué puede hacer cada persona: el Líder gestiona todo el área; el Gestor de proyectos ve y registra lo de los aliados donde es responsable o integra el equipo; Dirección Financiera, Dirección Académica y Junta Directiva entrarán con presupuestos y tableros ejecutivos. Sin función, solo se ve la guía."
    />
  );
}
