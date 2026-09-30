import { useEffect, useState } from 'react';
import { DoorOpen } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  CampoFormulario,
  FilaFormulario,
  FormularioDialogo,
  SeccionFormulario,
  SelectorSegmentado,
} from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_AREA } from '@/components/shared/formulario/estilos';
import { TEXT_LIMITS, NUMERIC_LIMITS, clampNumber } from '@/lib/validation';
import { EspacioHubux } from '../data/espaciosHubuxData';
import { TIPOS_ESPACIO_HUBUX, TipoEspacioHubux } from '../data/oportunidadesHubuxData';
import { crearEspacioHubux, actualizarEspacioHubux } from '../data/espaciosHubuxStore';

interface EspacioHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null crea un espacio nuevo; con un espacio, edita. */
  espacio: EspacioHubux | null;
}

export function EspacioHubuxDialog({ open, onOpenChange, espacio }: EspacioHubuxDialogProps) {
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoEspacioHubux>('Salón');
  const [capacidad, setCapacidad] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [activo, setActivo] = useState(true);
  const [loading, setLoading] = useState(false);
  // Errores de "obligatorio" solo tras el primer intento de guardar.
  const [intentado, setIntentado] = useState(false);

  useEffect(() => {
    if (open) {
      setNombre(espacio?.nombre || '');
      setTipo(espacio?.tipo || 'Salón');
      setCapacidad(espacio ? String(espacio.capacidad) : '');
      setUbicacion(espacio?.ubicacion || '');
      setObservaciones(espacio?.observaciones || '');
      setActivo(espacio?.activo ?? true);
      setIntentado(false);
    }
  }, [open, espacio]);

  const errores = {
    nombre: intentado && !nombre.trim() && 'Este campo es obligatorio.',
    ubicacion: intentado && !ubicacion.trim() && 'Este campo es obligatorio.',
    capacidad:
      intentado && (!capacidad.trim() ? 'Este campo es obligatorio.' : !(Number(capacidad) >= 1) && 'Ingresa un número mayor a 0.'),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (!nombre.trim() || !ubicacion.trim() || !(Number(capacidad) >= 1)) {
      toast.error('Por favor completa nombre, capacidad y ubicación.');
      return;
    }

    const capacidadNum = clampNumber(Number(capacidad), 1, NUMERIC_LIMITS.cantidadMaximo);

    try {
      setLoading(true);
      const data = {
        nombre: nombre.trim(),
        tipo,
        capacidad: capacidadNum,
        ubicacion: ubicacion.trim(),
        observaciones: observaciones.trim() || undefined,
        activo,
      };
      if (espacio) {
        await actualizarEspacioHubux(espacio.id, data);
        toast.success('Espacio actualizado');
      } else {
        await crearEspacioHubux(data);
        toast.success('Espacio creado');
      }
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
      toast.error('Error al guardar el espacio', { description: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      icon={DoorOpen}
      titulo={espacio ? 'Editar espacio' : 'Nuevo espacio'}
      descripcion={espacio ? espacio.nombre : 'Agrega un espacio que se pueda reservar en la grilla de Agendamiento.'}
      tamano="sm"
      onSubmit={handleSubmit}
      textoEnviar={espacio ? 'Guardar cambios' : 'Crear espacio'}
      enviando={loading}
    >
      <SeccionFormulario titulo="El espacio">
        <CampoFormulario id="esp-nombre" label="Nombre" requerido error={errores.nombre}>
          <Input
            id="esp-nombre"
            autoFocus={!espacio}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={TEXT_LIMITS.nombreCorto}
            placeholder="Ej: Auditorio principal"
            aria-invalid={!!errores.nombre}
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="esp-tipo" label="Tipo">
          <SelectorSegmentado<TipoEspacioHubux> id="esp-tipo" etiqueta="Tipo" opciones={TIPOS_ESPACIO_HUBUX} valor={tipo} onChange={setTipo} />
        </CampoFormulario>
        <FilaFormulario>
          <CampoFormulario id="esp-capacidad" label="Capacidad" requerido error={errores.capacidad} ayuda="Número máximo de personas.">
            <Input
              id="esp-capacidad"
              type="number"
              inputMode="numeric"
              min={1}
              value={capacidad}
              onChange={(e) => setCapacidad(e.target.value)}
              placeholder="Ej: 40"
              aria-invalid={!!errores.capacidad}
              className={cn(CONTROL, 'tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="esp-ubicacion" label="Ubicación" requerido error={errores.ubicacion}>
            <Input
              id="esp-ubicacion"
              value={ubicacion}
              onChange={(e) => setUbicacion(e.target.value)}
              maxLength={TEXT_LIMITS.ubicacionLibre}
              placeholder="Ej: Zona franca, piso 2"
              aria-invalid={!!errores.ubicacion}
              className={CONTROL}
            />
          </CampoFormulario>
        </FilaFormulario>
        <CampoFormulario id="esp-observaciones" label="Observaciones">
          <Textarea
            id="esp-observaciones"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            maxLength={TEXT_LIMITS.comentarioCorto}
            placeholder="Ej: Agendamiento solo los fines de semana"
            className={cn(CONTROL_AREA, 'min-h-[72px]')}
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Disponibilidad">
        <label
          htmlFor="esp-activo"
          className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-border px-3.5 py-3 transition-colors hover:border-primary/40 hover:bg-muted/30"
        >
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">{activo ? 'Espacio activo' : 'Espacio inactivo'}</span>
            <span className="text-xs text-muted-foreground">Solo los espacios activos aparecen en la grilla de Agendamiento.</span>
          </span>
          <Switch id="esp-activo" checked={activo} onCheckedChange={setActivo} />
        </label>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
