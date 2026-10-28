import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { CampoFormulario, FilaFormulario, FormularioDialogo, SeccionFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  PARAMETROS_COTIZACION_POR_DEFECTO,
  type ParametrosCotizacion,
} from '../data/parametrosCotizacionData';
import { guardarParametrosCotizacion } from '../data/parametrosCotizacionStore';

interface ParametrosCotizacionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Valores vigentes (los guardados o, si no hay, los de respaldo). */
  parametros: ParametrosCotizacion;
  /** ¿Los vigentes ya están guardados en Firestore? Solo cambia el texto de ayuda del encabezado. */
  guardados: boolean;
}

/** Los decimales se editan como texto: así se puede teclear «1,» o «1.4» sin que el campo reescriba el valor. El AIU se muestra en porcentaje (10), no como fracción (0,1). */
type TextosDecimales = { cargaLaboral: string; horasMensuales: string; jornada: string; aiu: string };
type CampoRol = 'basico' | 'bono' | 'otros';

const aTexto = (p: ParametrosCotizacion): TextosDecimales => ({
  cargaLaboral: String(p.cargaLaboral),
  horasMensuales: String(p.horasMensuales),
  jornada: String(p.jornada),
  aiu: String(Number((p.aiu * 100).toFixed(4))),
});
const aNumero = (texto: string) => Number(texto.replace(',', '.').trim());

type Errores = Partial<Record<keyof TextosDecimales, string>>;

function validar(t: TextosDecimales): Errores {
  const errores: Errores = {};
  const carga = aNumero(t.cargaLaboral);
  const horas = aNumero(t.horasMensuales);
  const jornada = aNumero(t.jornada);
  const aiu = aNumero(t.aiu);
  if (!Number.isFinite(aiu) || aiu < 0 || aiu > 100) errores.aiu = 'Un porcentaje entre 0 y 100 (p. ej. 10).';
  if (!Number.isFinite(carga) || carga < 1 || carga > 3) errores.cargaLaboral = 'Un número entre 1 y 3 (p. ej. 1,405).';
  if (!Number.isFinite(horas) || horas <= 0 || horas > 744) errores.horasMensuales = 'Un número de horas entre 1 y 744.';
  if (!Number.isFinite(jornada) || jornada < 1 || jornada > 24) errores.jornada = 'Horas por día, entre 1 y 24.';
  return errores;
}

/**
 * Edición de los parámetros del Cotizador: salario mínimo, auxilio, cargas y salarios por perfil. Los perfiles (ids y
 * orden) son fijos —las cotizaciones guardadas los usan como clave—; aquí solo se cambian sus montos.
 */
export function ParametrosCotizacionDialog({ open, onOpenChange, parametros, guardados }: ParametrosCotizacionDialogProps) {
  const { currentUser } = useAuth();
  const [montos, setMontos] = useState<ParametrosCotizacion>(parametros);
  const [textos, setTextos] = useState<TextosDecimales>(aTexto(parametros));
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // Al abrir, el formulario parte de lo vigente (descarta lo que se hubiera dejado a medias).
  useEffect(() => {
    if (!open) return;
    setMontos(parametros);
    setTextos(aTexto(parametros));
    setIntentado(false);
  }, [open, parametros]);

  const errores = intentado ? validar(textos) : {};

  const restablecer = () => {
    setMontos(PARAMETROS_COTIZACION_POR_DEFECTO);
    setTextos(aTexto(PARAMETROS_COTIZACION_POR_DEFECTO));
    setIntentado(false);
  };

  const cambiarRol = (id: string, campo: CampoRol, valor: number) =>
    setMontos((m) => ({ ...m, roles: m.roles.map((r) => (r.id === id ? { ...r, [campo]: valor } : r)) }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (Object.keys(validar(textos)).length > 0) {
      toast.error('Revisa los campos marcados.');
      return;
    }
    setGuardando(true);
    try {
      await guardarParametrosCotizacion(
        { ...montos, cargaLaboral: aNumero(textos.cargaLaboral), horasMensuales: aNumero(textos.horasMensuales), jornada: aNumero(textos.jornada), aiu: aNumero(textos.aiu) / 100 },
        currentUser?.email || 'Sistema',
      );
      toast.success('Parámetros de cotización guardados', { description: 'Las cotizaciones se recalculan con estos valores al abrirlas.' });
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudieron guardar los parámetros', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const decimal = (campo: keyof TextosDecimales, etiqueta: string, ayuda?: string) => (
    <CampoFormulario id={`cot-${campo}`} label={etiqueta} requerido ayuda={ayuda} error={errores[campo]}>
      <Input
        id={`cot-${campo}`}
        inputMode="decimal"
        value={textos[campo]}
        onChange={(e) => setTextos((t) => ({ ...t, [campo]: e.target.value }))}
        aria-invalid={!!errores[campo]}
        className={cn(CONTROL, 'tabular-nums')}
      />
    </CampoFormulario>
  );

  const monto = (campo: 'costosFijos' | 'salarioMinimo' | 'auxilioTransporte', etiqueta: string, ayuda?: string) => (
    <CampoFormulario id={`cot-${campo}`} label={etiqueta} ayuda={ayuda}>
      <CurrencyInput id={`cot-${campo}`} value={montos[campo]} onChange={(v) => setMontos((m) => ({ ...m, [campo]: v }))} className={cn(CONTROL, 'tabular-nums')} />
    </CampoFormulario>
  );

  return (
    <FormularioDialogo
      open={open}
      onOpenChange={onOpenChange}
      minimo
      titulo="Parámetros de cotización"
      descripcion={guardados ? 'Valores guardados en el CRM.' : 'Aún no hay valores guardados: se muestran los de por defecto.'}
      tamano="lg"
      onSubmit={handleSubmit}
      textoEnviar="Guardar parámetros"
      textoEnviando="Guardando…"
      enviando={guardando}
      acciones={
        <>
          <Button type="button" variant="ghost" onClick={restablecer} disabled={guardando} className="mr-2 h-10 gap-2 px-3 text-muted-foreground">
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Valores por defecto
          </Button>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={guardando} className="h-10 px-4">Cancelar</Button>
          <Button type="submit" disabled={guardando} className="h-10 min-w-[150px] px-5 shadow-xs">{guardando ? 'Guardando…' : 'Guardar parámetros'}</Button>
        </>
      }
    >
      <SeccionFormulario titulo="Cargas y costos" descripcion="Con estos valores se calcula el costo por hora de cada perfil.">
        <FilaFormulario columnas={3}>
          {decimal('cargaLaboral', 'Carga laboral', 'Multiplicador del básico (1 + prestaciones y aportes).')}
          {decimal('horasMensuales', 'Horas al mes', 'Divisor del costo mensual.')}
          {decimal('jornada', 'Horas por jornada', 'Para pasar días a horas.')}
        </FilaFormulario>
        <FilaFormulario columnas={3}>
          {monto('costosFijos', 'Costos fijos mensuales', 'Por persona.')}
          {monto('salarioMinimo', 'Salario mínimo', 'Cambia cada año.')}
          {monto('auxilioTransporte', 'Auxilio de transporte', 'Quien gana hasta 2 salarios mínimos.')}
        </FilaFormulario>
        <FilaFormulario columnas={3}>
          {decimal('aiu', 'AIU (%)', 'Administración, imprevistos y utilidad sobre el valor hora.')}
        </FilaFormulario>
      </SeccionFormulario>

      <SeccionFormulario titulo="Salarios por perfil" descripcion="Montos mensuales en pesos. Los perfiles no se pueden agregar ni quitar: las cotizaciones guardadas dependen de ellos.">
        <div role="table" aria-label="Salarios por perfil" className="flex flex-col gap-2">
          <div role="row" className="hidden grid-cols-[minmax(0,1fr)_repeat(3,9.5rem)] gap-3 px-1 text-xs font-medium text-muted-foreground sm:grid">
            <span role="columnheader">Perfil</span>
            <span role="columnheader">Básico</span>
            <span role="columnheader">Bono</span>
            <span role="columnheader">Otros</span>
          </div>
          {montos.roles.map((rol) => (
            <div key={rol.id} role="row" className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_repeat(3,9.5rem)] sm:gap-3">
              <span role="rowheader" className="min-w-0 truncate px-1 text-sm text-foreground" title={rol.fullLabel}>
                <span className="font-medium">{rol.label}</span> <span className="text-muted-foreground">· {rol.fullLabel}</span>
              </span>
              {(['basico', 'bono', 'otros'] as const).map((campo) => (
                <CurrencyInput
                  key={campo}
                  value={rol[campo]}
                  onChange={(v) => cambiarRol(rol.id, campo, v)}
                  aria-label={`${campo === 'basico' ? 'Básico' : campo === 'bono' ? 'Bono' : 'Otros'} de ${rol.fullLabel}`}
                  className={cn(CONTROL, 'tabular-nums')}
                />
              ))}
            </div>
          ))}
        </div>
      </SeccionFormulario>
    </FormularioDialogo>
  );
}
