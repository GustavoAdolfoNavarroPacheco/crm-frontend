import { useMemo, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { FUNCIONES_TECH_LEAP, puedeAdministrarUsuariosDeArea, type FuncionTechLeap } from '@/lib/permissions';
import { formatearCelular, tieneCelularRegistrado } from '@/features/orbit/data/celular';
import type { ColumnaTablaUsuarios } from '@/features/usuarios/components/TablaUsuarios';
import { UsuariosAreaPage } from '@/features/usuarios/pages/UsuariosAreaPage';

/**
 * «Usuarios» de Tech Leap: la misma tabla que las demás áreas, con dos columnas propias. La FUNCIÓN dentro del área es un permiso real
 * (decide qué documentos de formalización puede aprobar cada quien, ver documentosFormalizacionData.ts): la cambia el líder del área o
 * DEV/CEO/Coordinador de Operaciones, y las reglas de Firestore solo dejan tocar ese campo en personas que ya son de Tech Leap
 * (`esCambioSoloFuncionTechLeap`). Quien no lidera ve la función, no la cambia. El celular (WhatsApp) se ve pero NO se edita: lo registra
 * cada persona en su Orbit y nadie cambia el de otra (ver orbitRegistrarCelular en functions/asistenteAreas/).
 */
export default function TechLeapUsuariosPage() {
  const { setFuncionTechLeap } = useData();
  const { roles, admins } = useAuth();
  const [guardandoId, setGuardandoId] = useState<string | null>(null);
  const puedeCambiarFuncion = puedeAdministrarUsuariosDeArea(roles, admins, 'tech-leap');

  const columnasPropias = useMemo<ColumnaTablaUsuarios[]>(() => {
    const cambiarFuncion = async (id: string, funcion: FuncionTechLeap | 'none') => {
      setGuardandoId(id);
      try {
        await setFuncionTechLeap(id, funcion === 'none' ? null : funcion);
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
        header: 'Función en Tech Leap',
        ancho: 220,
        render: (u) => puedeCambiarFuncion ? (
          <Select value={u.funcionTechLeap ?? 'none'} onValueChange={(v) => void cambiarFuncion(u.id, v as FuncionTechLeap | 'none')} disabled={guardandoId === u.id}>
            <SelectTrigger className="h-9 bg-card text-sm" aria-label={`Función de ${u.nombre || u.email}`}><SelectValue placeholder="Sin asignar" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sin asignar</SelectItem>
              {FUNCIONES_TECH_LEAP.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : (
          <span className={u.funcionTechLeap ? 'block truncate text-sm text-foreground' : 'block truncate text-sm text-muted-foreground'}>{u.funcionTechLeap ?? 'Sin asignar'}</span>
        ),
      },
      {
        key: 'celular',
        header: 'Celular (WhatsApp)',
        ancho: 190,
        // Solo lectura: el número es personal y lo registra cada quien en su Orbit.
        render: (u) => tieneCelularRegistrado(u.celular)
          ? <span className="flex items-center gap-1.5 text-sm tabular-nums text-foreground"><MessageCircle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{formatearCelular(u.celular)}</span></span>
          : <span className="block truncate text-sm text-muted-foreground">Sin registrar</span>,
      },
    ];
  }, [puedeCambiarFuncion, guardandoId, setFuncionTechLeap]);

  return (
    <UsuariosAreaPage
      area="tech-leap"
      columnasPropias={columnasPropias}
      nota="La función determina qué documentos de formalización (cotizaciones, contratos, acuerdos) puede aprobar o rechazar cada persona dentro del área. El celular lo registra cada persona en su propio Orbit; aquí solo se ve."
    />
  );
}
