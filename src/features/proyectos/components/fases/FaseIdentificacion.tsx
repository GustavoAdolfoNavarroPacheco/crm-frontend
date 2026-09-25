import { useState, useEffect } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { useData } from '@/contexts/DataContext';
import { Proyecto } from '@/types';
import { ScanSearch } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { TEXT_LIMITS, FECHA_HISTORICA_MIN, dateInputMaxYearsFromNow } from '@/lib/validation';
import { cn } from '@/lib/utils';
import { CampoFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL_AREA } from '@/components/shared/formulario/estilos';
import { PieFase, TarjetaFase } from './TarjetaFase';

interface FaseIdentificacionProps {
  proyecto: Proyecto;
}

export function FaseIdentificacion({ proyecto }: FaseIdentificacionProps) {
  const { updateProyecto } = useData();
  const { toast } = useToast();
  const [identificacion, setIdentificacion] = useState(proyecto.identificacion || '');
  const [isSaving, setIsSaving] = useState(false);

  const initialDate = proyecto.fechasFases?.['identificacion']
    ? new Date(proyecto.fechasFases['identificacion']).toISOString().split('T')[0]
    : '';
  const [phaseDate, setPhaseDate] = useState(initialDate);

  // Sync state with props when proyecto changes
  useEffect(() => {
    setIdentificacion(proyecto.identificacion || '');
    const newDate = proyecto.fechasFases?.['identificacion']
      ? new Date(proyecto.fechasFases['identificacion']).toISOString().split('T')[0]
      : '';
    setPhaseDate(newDate);
  }, [proyecto.id, proyecto.identificacion, proyecto.fechasFases]);

  const handleSave = async () => {
    const now = new Date();
    const dateToSave = phaseDate ? (() => {
      const [y, m, d] = phaseDate.split('-').map(Number);
      return new Date(y, m - 1, d);
    })() : undefined;

    setIsSaving(true);
    try {
      await updateProyecto(proyecto.id, {
        identificacion,
        fechasFases: {
          ...proyecto.fechasFases,
          identificacion: dateToSave as Date
        },
        metadataFases: {
          ...(proyecto.metadataFases || {}),
          identificacion: {
            ...proyecto.metadataFases?.['identificacion'],
            lastUpdated: now
          }
        },
        faseActual: 'identificacion',
        etapaActual: 'START',
        faseGuardada: 'identificacion',
        etapaGuardada: 'START'
      });

      toast({
        title: "Fase actualizada",
        description: phaseDate
          ? "La identificación del proyecto ha sido guardada."
          : "La fecha de identificación ha sido eliminada."
      });
    } catch (error) {
      console.error('Error saving identification:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo guardar la identificación."
      });
    } finally {
      setIsSaving(false);
    }
  };

  const caracteres = identificacion.length;
  const limite = TEXT_LIMITS.comentarioLargo;

  return (
    <TarjetaFase
      icon={ScanSearch}
      titulo="Identificación del proyecto"
      descripcion="Describe qué necesita el cliente: objetivos, alcance general y contexto."
      pie={
        <PieFase
          idFecha="fecha-identificacion"
          fecha={phaseDate}
          onFecha={setPhaseDate}
          fechaMin={FECHA_HISTORICA_MIN}
          fechaMax={dateInputMaxYearsFromNow(2)}
          ultimoGuardado={proyecto.metadataFases?.['identificacion']?.lastUpdated}
          onGuardar={handleSave}
          guardando={isSaving}
        />
      }
    >
      <CampoFormulario
        id="identificacion"
        label="Descripción del proyecto"
        accionLabel={
          <span className={cn('text-[11px] tabular-nums', caracteres > limite * 0.9 ? 'text-destructive' : 'text-muted-foreground')}>
            {caracteres.toLocaleString('es-CO')} / {limite.toLocaleString('es-CO')}
          </span>
        }
        ayuda="Tip: separa en párrafos el objetivo, el alcance general y el contexto del cliente para que el equipo lo lea rápido."
      >
        <Textarea
          id="identificacion"
          placeholder="Describa el proyecto, sus objetivos y alcance general…"
          value={identificacion}
          onChange={(e) => setIdentificacion(e.target.value)}
          maxLength={limite}
          rows={8}
          className={cn(CONTROL_AREA, 'min-h-[180px]')}
        />
      </CampoFormulario>
    </TarjetaFase>
  );
}
