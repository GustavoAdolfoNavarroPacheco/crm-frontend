import { useEffect, useId, useState, type ReactNode } from 'react';
import { CheckCircle2, Loader2, Pencil } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AuraAsistente } from '@/features/tech-leap/components/chatbot/AuraAsistente';
import { formatearCelular, normalizarCelular, soloDigitos } from '../data/celular';
import {
  MAX_APODO_ORBIT, MAX_NOMBRE_AGENTE_ORBIT, TONOS_ORBIT, nombreAgentePorDefecto, primerNombre,
  type AreaOrbit, type PerfilOrbit, type PreferenciasOrbit, type TonoOrbit,
} from '../data/orbitData';
import { guardarPreferenciasOrbit, registrarCelularOrbit } from '../data/orbitStore';
import { CampoCelularOrbit } from './CampoCelularOrbit';
import { CLASE_CAMPO_ORBIT } from './estilosOrbit';

interface PanelOrbitProps {
  area: AreaOrbit;
  perfil: PerfilOrbit;
}

const mismas = (a: PreferenciasOrbit, b: PreferenciasOrbit) => a.apodo === b.apodo && a.tono === b.tono && a.nombreAgente === b.nombreAgente;

/** Un dato del panel en modo lectura: la etiqueta y su valor. */
function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

/**
 * Ajustes de Orbit de la persona en esta área. Por defecto es informativo (solo lectura); con «Editar» los datos pasan a campos y el
 * botón cambia a «Guardar cambios». Todo es opcional salvo el número de WhatsApp; lo que se deja vacío vuelve a su valor original.
 * El número es de la persona: solo ella lo cambia, y aquí solo puede cambiar el suyo.
 */
export function PanelOrbit({ area, perfil }: PanelOrbitProps) {
  const id = useId();
  const guardadas = perfil.preferencias;
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState<PreferenciasOrbit>(guardadas);
  const [numero, setNumero] = useState('');
  const [errorNumero, setErrorNumero] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Fuera de la edición, el formulario sigue a lo guardado (por ejemplo, si otra pestaña lo cambia).
  useEffect(() => { if (!editando) setBorrador(guardadas); }, [guardadas, editando]);

  const nombreOriginal = nombreAgentePorDefecto(area);
  const nombreRegistrado = primerNombre(perfil.nombre);
  const tonoGuardado = TONOS_ORBIT.find((t) => t.id === guardadas.tono);

  const numeroCambio = soloDigitos(numero) !== soloDigitos(formatearCelular(perfil.celular));
  const hayCambios = !mismas(borrador, guardadas) || numeroCambio;

  const empezar = () => {
    setBorrador(guardadas);
    setNumero(formatearCelular(perfil.celular));
    setErrorNumero(null);
    setEditando(true);
  };

  const cancelar = () => {
    setEditando(false);
    setErrorNumero(null);
  };

  const guardar = async () => {
    if (!hayCambios || guardando) return;
    // El número se revisa primero: si no sirve, no se guarda nada y se queda editando.
    if (numeroCambio || perfil.tieneCelular) {
      const revisado = normalizarCelular(numero);
      if (revisado.error !== undefined) {
        setErrorNumero(revisado.error);
        return;
      }
    }
    setErrorNumero(null);
    setGuardando(true);
    try {
      if (numeroCambio) {
        try {
          await registrarCelularOrbit(numero);
        } catch (err) {
          setErrorNumero(err instanceof Error ? err.message : 'No se pudo guardar el número.');
          return;
        }
      }
      if (!mismas(borrador, guardadas)) {
        try {
          await guardarPreferenciasOrbit(area, borrador);
        } catch (err) {
          toast.error('No se pudieron guardar los cambios', { description: err instanceof Error ? err.message : 'Error desconocido' });
          return;
        }
      }
      toast.success('Cambios guardados');
      setEditando(false);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section aria-label={`Ajustes de ${guardadas.nombreAgente || nombreOriginal}`} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-primary/10">
      {/* Misma cabecera que la de la conversación (relleno, ícono y dos líneas de texto), para que su línea quede a la misma altura y llegue de borde a borde. */}
      <header className="shrink-0 border-b border-border px-5 py-4">
        <div className="flex items-center gap-3.5">
          <AuraAsistente activa={false} />
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold leading-tight text-foreground">{guardadas.nombreAgente || nombreOriginal}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Ajustes</p>
          </div>
        </div>
      </header>

      {editando ? (
        <form
          className="space-y-4 p-5"
          noValidate
          onSubmit={(e) => { e.preventDefault(); void guardar(); }}
        >
          <CampoCelularOrbit valor={numero} onCambio={(v) => { setNumero(v); if (errorNumero) setErrorNumero(null); }} error={errorNumero} disabled={guardando} conAyuda={false} />

          <div className="space-y-1.5">
            <Label htmlFor={`${id}-apodo`} className="text-xs font-medium text-foreground">¿Cómo quieres que te llame?</Label>
            <Input
              id={`${id}-apodo`}
              value={borrador.apodo}
              onChange={(e) => setBorrador((b) => ({ ...b, apodo: e.target.value }))}
              placeholder={nombreRegistrado || 'Tu nombre'}
              maxLength={MAX_APODO_ORBIT}
              disabled={guardando}
              className={CLASE_CAMPO_ORBIT}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${id}-tono`} className="text-xs font-medium text-foreground">Tono de comunicación</Label>
            <Select value={borrador.tono} onValueChange={(v) => setBorrador((b) => ({ ...b, tono: v as TonoOrbit }))} disabled={guardando}>
              <SelectTrigger id={`${id}-tono`} className={CLASE_CAMPO_ORBIT}><SelectValue placeholder="Estándar" /></SelectTrigger>
              <SelectContent>
                {TONOS_ORBIT.map((t) => <SelectItem key={t.id} value={t.id}>{t.etiqueta}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${id}-agente`} className="text-xs font-medium text-foreground">Nombre del agente</Label>
            <Input
              id={`${id}-agente`}
              value={borrador.nombreAgente}
              onChange={(e) => setBorrador((b) => ({ ...b, nombreAgente: e.target.value }))}
              placeholder={nombreOriginal}
              maxLength={MAX_NOMBRE_AGENTE_ORBIT}
              disabled={guardando}
              className={CLASE_CAMPO_ORBIT}
            />
          </div>

          <div className="flex gap-2 pt-1">
            <Button type="submit" className="flex-1" disabled={!hayCambios || guardando}>
              {guardando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {guardando ? 'Guardando…' : 'Guardar cambios'}
            </Button>
            <Button type="button" variant="ghost" onClick={cancelar} disabled={guardando}>Cancelar</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 p-5">
          <dl className="space-y-3.5">
            <Dato etiqueta="Número de WhatsApp">
              {perfil.tieneCelular ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="tabular-nums">{formatearCelular(perfil.celular)}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Registrado
                  </span>
                </span>
              ) : (
                <span className="font-normal text-muted-foreground">{perfil.cargando ? 'Cargando…' : 'Sin registrar'}</span>
              )}
            </Dato>
            <Dato etiqueta="Te llama">
              {guardadas.apodo || <span>{nombreRegistrado || '—'} <span className="font-normal text-muted-foreground">(tu nombre)</span></span>}
            </Dato>
            <Dato etiqueta="Tono">{tonoGuardado ? tonoGuardado.etiqueta : <span className="font-normal text-muted-foreground">Estándar</span>}</Dato>
            <Dato etiqueta="Nombre del agente">{guardadas.nombreAgente || nombreOriginal}</Dato>
          </dl>
          <Button type="button" className="w-full" onClick={empezar} disabled={perfil.cargando}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Editar
          </Button>
        </div>
      )}
    </section>
  );
}
