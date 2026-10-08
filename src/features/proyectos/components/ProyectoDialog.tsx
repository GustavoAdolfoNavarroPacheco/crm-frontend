import { useState, useEffect, useMemo } from 'react';
import { FolderPlus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ESTADOS_PROYECTO_ORDENADOS } from '@/features/proyectos/data/estadosProyecto';
import { useData } from '@/contexts/DataContext';
import { toast } from '@/lib/toast';
import { Proyecto, EstadoProyecto } from '@/types';
import { cn, isDuplicateValue } from '@/lib/utils';
import { TEXT_LIMITS, NUMERIC_LIMITS, clampNumber } from '@/lib/validation';
import {
  CampoFormulario,
  ChipOpcion,
  FilaFormulario,
  FormularioDialogo,
  SeccionFormulario,
} from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { SelectorTercero } from '@/components/shared/formulario/SelectorTercero';

const PROBABILIDADES_RAPIDAS = [25, 50, 75, 100];

interface ProyectoDialogProps {
  open: boolean;
  onClose: () => void;
  proyecto: Proyecto | null;
}

export function ProyectoDialog({ open, onClose, proyecto }: ProyectoDialogProps) {
  const { categorias, proyectos, addProyecto, updateProyecto } = useData();
  const [formData, setFormData] = useState({
    nombre: '',
    empresaId: '',
    clienteId: '',
    categoriaId: '',
    estado: 'activo' as EstadoProyecto,
    costo: 0,
    valorAproximado: 0,
    porcentajeCierre: 0,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  // Errores de "obligatorio" solo tras el primer intento de guardar.
  const [intentado, setIntentado] = useState(false);

  const proyectosDeEmpresa = useMemo(
    () => proyectos.filter(p => p.empresaId === formData.empresaId),
    [proyectos, formData.empresaId]
  );
  // Mientras se guarda, el proyecto nuevo ya figura en `proyectos` (Firestore lo muestra en local antes de confirmarlo) y se
  // marcaría a sí mismo como duplicado: los duplicados solo se validan fuera del envío.
  const nombreRepetido = useMemo(
    () => isDuplicateValue(proyectosDeEmpresa, p => p.nombre, formData.nombre, proyecto?.id),
    [proyectosDeEmpresa, formData.nombre, proyecto?.id]
  );
  const nombreDuplicado = !isSubmitting && nombreRepetido;

  useEffect(() => {
    setIntentado(false);
    if (proyecto) {
      setFormData({
        nombre: proyecto.nombre,
        empresaId: proyecto.empresaId,
        clienteId: proyecto.clienteId || '',
        categoriaId: proyecto.categoriaId,
        estado: proyecto.estado,
        costo: proyecto.costo,
        valorAproximado: proyecto.valorAproximado,
        porcentajeCierre: proyecto.porcentajeCierre || 0,
      });
    } else {
      setFormData({
        nombre: '',
        empresaId: '',
        clienteId: '',
        categoriaId: '',
        estado: 'activo',
        costo: 0,
        valorAproximado: 0,
        porcentajeCierre: 0,
      });
    }
  }, [proyecto, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Un segundo envío (Enter mientras se guarda) crearía el proyecto dos veces.
    if (isSubmitting) return;
    setIntentado(true);
    if (!formData.nombre.trim() || !formData.empresaId || nombreDuplicado) return;

    setIsSubmitting(true);
    try {
      if (proyecto) {
        await updateProyecto(proyecto.id, formData);
      } else {
        await addProyecto({
          ...formData,
          etapaActual: 'START',
          faseActual: 'trazabilidad',
          estadoCotizacion: 'sin_cotizar',
          valorFinal: 0,
          alcances: [],
          facturas: [],
          entrega1: [],
          entrega2: [],
          entrega3: [],
          entregasMap: {},
          proyeccion: {},
          fechasFases: {},
          metadataFases: {},
        });
      }
      onClose();
    } catch (error) {
      console.error('Error saving proyecto:', error);
      toast.error("Error", { description: "No se pudo guardar el proyecto." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const errores = {
    nombre:
      (intentado && !formData.nombre.trim() && 'Este campo es obligatorio.') ||
      (nombreDuplicado && 'Ya existe un proyecto con este nombre para esta empresa o cliente.'),
    empresa: intentado && !formData.empresaId && 'Selecciona la empresa o el cliente.',
  };

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      icon={FolderPlus}
      titulo={proyecto ? 'Editar proyecto' : 'Nuevo proyecto'}
      descripcion={proyecto ? proyecto.nombre : 'Empieza en la fase de Trazabilidad; después avanzas por el flujo START → DEVELOP.'}
      onSubmit={handleSubmit}
      textoEnviar={proyecto ? 'Guardar cambios' : 'Crear proyecto'}
      textoEnviando={proyecto ? 'Guardando…' : 'Creando…'}
      enviando={isSubmitting}
      deshabilitado={nombreDuplicado}
    >
      <SeccionFormulario titulo="Proyecto">
        <CampoFormulario id="proy-nombre" label="Nombre" requerido error={errores.nombre}>
          <Input
            id="proy-nombre"
            autoFocus={!proyecto}
            value={formData.nombre}
            onChange={(e) => setFormData((prev) => ({ ...prev, nombre: e.target.value }))}
            maxLength={TEXT_LIMITS.titulo}
            placeholder="Ej: Implementación CRM para ventas"
            aria-invalid={!!errores.nombre}
            className={CONTROL}
          />
        </CampoFormulario>
        <CampoFormulario id="proy-tercero" label="Empresa o cliente" requerido error={errores.empresa}>
          <SelectorTercero
            id="proy-tercero"
            empresaId={formData.empresaId}
            clienteId={formData.clienteId}
            invalido={!!errores.empresa}
            onChange={(t) =>
              setFormData((prev) => ({ ...prev, empresaId: t.empresaId, clienteId: t.tipo === 'cliente' ? t.id : '' }))
            }
          />
        </CampoFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Clasificación">
        <FilaFormulario>
          <CampoFormulario id="proy-categoria" label="Categoría">
            <Select value={formData.categoriaId} onValueChange={(value) => setFormData((prev) => ({ ...prev, categoriaId: value }))}>
              <SelectTrigger id="proy-categoria" className={CONTROL_SELECT}>
                <SelectValue placeholder="Seleccionar categoría" />
              </SelectTrigger>
              <SelectContent>
                {categorias.map((categoria) => (
                  <SelectItem key={categoria.id} value={categoria.id}>
                    {categoria.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="proy-estado" label="Estado">
            <Select
              value={formData.estado?.toLowerCase() || 'activo'}
              onValueChange={(value: EstadoProyecto) => setFormData((prev) => ({ ...prev, estado: value }))}
            >
              <SelectTrigger id="proy-estado" className={CONTROL_SELECT}>
                <SelectValue placeholder="Seleccionar estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Flujo de avance (1 a 5)
                  </SelectLabel>
                  {ESTADOS_PROYECTO_ORDENADOS.filter((e) => e.grupo === 'flujo').map((estado) => (
                    <SelectItem key={estado.value} value={estado.value}>
                      <div className="flex items-center gap-2">
                        <span className={cn('h-2 w-2 shrink-0 rounded-full', estado.dotColor)} />
                        <span className="font-medium">{estado.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectGroup>
                <SelectSeparator />
                <SelectGroup>
                  <SelectLabel className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Otros estados
                  </SelectLabel>
                  {ESTADOS_PROYECTO_ORDENADOS.filter((e) => e.grupo === 'especial').map((estado) => (
                    <SelectItem key={estado.value} value={estado.value}>
                      <div className="flex items-center gap-2">
                        <span className={cn('h-2 w-2 shrink-0 rounded-full', estado.dotColor)} />
                        <span>{estado.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </CampoFormulario>
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Valores">
        <FilaFormulario>
          <CampoFormulario id="proy-costo" label="Costo (COP)">
            <CurrencyInput
              id="proy-costo"
              value={formData.costo}
              onChange={(v) => setFormData((prev) => ({ ...prev, costo: clampNumber(v, 0, NUMERIC_LIMITS.montoMaximo) }))}
              max={NUMERIC_LIMITS.montoMaximo}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
          <CampoFormulario id="proy-valor" label="Valor aproximado (COP)">
            <CurrencyInput
              id="proy-valor"
              value={formData.valorAproximado}
              onChange={(v) => setFormData((prev) => ({ ...prev, valorAproximado: clampNumber(v, 0, NUMERIC_LIMITS.montoMaximo) }))}
              max={NUMERIC_LIMITS.montoMaximo}
              className={cn(CONTROL, 'font-medium tabular-nums')}
            />
          </CampoFormulario>
        </FilaFormulario>
        <CampoFormulario id="proy-probabilidad" label="Probabilidad de cierre">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-28">
              <Input
                id="proy-probabilidad"
                type="number"
                inputMode="numeric"
                min="0"
                max="100"
                value={formData.porcentajeCierre}
                onChange={(e) => setFormData((prev) => ({ ...prev, porcentajeCierre: clampNumber(parseFloat(e.target.value) || 0, 0, 100) }))}
                className={cn(CONTROL, 'pr-8 tabular-nums')}
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
            </div>
            {PROBABILIDADES_RAPIDAS.map((n) => (
              <ChipOpcion key={n} activo={formData.porcentajeCierre === n} onClick={() => setFormData((prev) => ({ ...prev, porcentajeCierre: n }))}>
                {n}&nbsp;%
              </ChipOpcion>
            ))}
          </div>
        </CampoFormulario>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
