import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Wallet, Trash2, Receipt, Paperclip, X } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS, FILE_SIZE_LIMITS, formatFileSizeMB, dateInputMaxYearsFromNow } from '@/lib/validation';
import { useAuth } from '@/contexts/AuthContext';
import { formatMonedaCop } from '../data/oportunidadesData';
import { Vinculacion } from '../data/vinculacionesData';
import { fechaSoloDiaALocal } from '../data/fechaUtils';
import { DIAS_ALERTA_FACTURA_VENCIMIENTO } from '../data/alertasTechLeapData';
import {
  ESTADOS_FACTURA_TECH_LEAP,
  ESTADO_FACTURA_TECH_LEAP_STYLES,
  EstadoFacturaTechLeap,
} from '../data/facturasTechLeapData';
import {
  useFacturaPorVinculacion,
  crearFacturaDesdeVinculacionTechLeap,
  actualizarFacturaTechLeap,
  cambiarEstadoFacturaTechLeap,
} from '../data/facturasTechLeapStore';
import { METODOS_PAGO_TECH_LEAP, MetodoPagoTechLeap } from '../data/recaudosTechLeapData';
import { useRecaudosPorFactura, registrarRecaudoTechLeap, eliminarRecaudoTechLeap, subirSoporteRecaudoTechLeap } from '../data/recaudosTechLeapStore';
import { AvisoSoloLectura } from './AvisoSoloLectura';
import { usePermisosSensiblesTechLeap } from '../hooks/usePermisosSensiblesTechLeap';

interface FacturacionVinculacionPanelProps {
  vinculacion: Vinculacion;
  /** Sin permiso de escritura en facturación (matriz por función): todo se ve, nada se edita. */
  soloLectura?: boolean;
  avisoSoloLectura?: string;
}

/** Panel de Facturación propia de Tech Leap (§6.3 de la especificación) — embebido en la pestaña
 * "Facturación" de VinculacionDetalleDialog, solo para vinculaciones Staffing. La Factura se
 * genera sola al llegar a "Vinculado" (ver vinculacionesStore.ts); este panel gestiona lo que
 * pasa DESPUÉS: cambiar su estado, completar el # de factura una vez emitida, y registrar los
 * Recaudos (pagos) que van llegando. */
export function FacturacionVinculacionPanel({ vinculacion, soloLectura = false, avisoSoloLectura }: FacturacionVinculacionPanelProps) {
  const { currentUser } = useAuth();
  const responsable = currentUser?.email || 'Sistema';
  // Facturas y recaudos solo se leen con permiso sobre valores de vinculación: sin él, no se suscribe.
  const habilitada = usePermisosSensiblesTechLeap().valoresVinculacion;
  const factura = useFacturaPorVinculacion(vinculacion.id, habilitada);
  const recaudos = useRecaudosPorFactura(factura?.id, habilitada);

  const [numeroFactura, setNumeroFactura] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [generando, setGenerando] = useState(false);

  const [recaudoValor, setRecaudoValor] = useState(0);
  const [recaudoFecha, setRecaudoFecha] = useState('');
  const [recaudoMetodo, setRecaudoMetodo] = useState<MetodoPagoTechLeap>('Transferencia');
  const [recaudoComentario, setRecaudoComentario] = useState('');
  const [registrandoRecaudo, setRegistrandoRecaudo] = useState(false);
  const [recaudoSoporte, setRecaudoSoporte] = useState<File | null>(null);

  useEffect(() => {
    setNumeroFactura(factura?.numeroFactura || '');
    setObservaciones(factura?.observaciones || '');
    setFechaVencimiento(factura?.fechaVencimiento || '');
  }, [factura]);

  const totalRecaudado = recaudos.reduce((acc, r) => acc + r.valor, 0);

  const handleGenerarFactura = async () => {
    setGenerando(true);
    try {
      await crearFacturaDesdeVinculacionTechLeap(vinculacion, responsable);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al generar la facturación', { description: message });
    } finally {
      setGenerando(false);
    }
  };

  const handleCambiarEstado = async (nuevoEstado: EstadoFacturaTechLeap) => {
    if (!factura) return;
    try {
      await cambiarEstadoFacturaTechLeap(factura.id, nuevoEstado);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al cambiar el estado', { description: message });
    }
  };

  const handleGuardar = async () => {
    if (!factura) return;
    setGuardando(true);
    try {
      await actualizarFacturaTechLeap(factura.id, {
        numeroFactura: numeroFactura.trim() || undefined,
        fechaVencimiento: fechaVencimiento || undefined,
        observaciones: observaciones.trim() || undefined,
      });
      toast.success('Facturación actualizada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al guardar', { description: message });
    } finally {
      setGuardando(false);
    }
  };

  const handleRegistrarRecaudo = async () => {
    if (!factura || !recaudoFecha || recaudoValor <= 0) return;
    setRegistrandoRecaudo(true);
    try {
      const soporte = recaudoSoporte ? await subirSoporteRecaudoTechLeap(recaudoSoporte, factura.id) : undefined;
      await registrarRecaudoTechLeap({
        facturaId: factura.id,
        empresaNombre: factura.empresaNombre,
        valor: recaudoValor,
        fecha: recaudoFecha,
        metodoPago: recaudoMetodo,
        comentario: recaudoComentario.trim() || undefined,
        soporteUrl: soporte?.url,
        soporteNombre: soporte?.nombre,
        responsable,
      });
      // Recaudo total cubre el valor de la factura: se marca Pagado sola — mismo criterio que ya
      // usa la Cartera de FullService (comparar recaudado contra el total, ver useCartera.ts) —
      // salvo que ya esté marcada "Con novedad" (un problema reportado no debería taparse solo
      // porque el dinero terminó llegando).
      if (factura.estado !== 'Con novedad' && factura.estado !== 'Pagado' && totalRecaudado + recaudoValor >= factura.valor) {
        await cambiarEstadoFacturaTechLeap(factura.id, 'Pagado');
      }
      toast.success('Recaudo registrado');
      setRecaudoValor(0);
      setRecaudoFecha('');
      setRecaudoComentario('');
      setRecaudoSoporte(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al registrar el recaudo', { description: message });
    } finally {
      setRegistrandoRecaudo(false);
    }
  };

  const handleEliminarRecaudo = async (id: string, soporteUrl?: string) => {
    try {
      await eliminarRecaudoTechLeap(id, soporteUrl);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al eliminar el recaudo', { description: message });
    }
  };

  if (!factura) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        <Wallet className="h-6 w-6 text-muted-foreground" />
        {vinculacion.estado === 'Vinculado' ? (
          <>
            <p>Todavía no hay un registro de facturación para esta vinculación.</p>
            <Button type="button" size="sm" disabled={generando} onClick={handleGenerarFactura}>
              {generando ? 'Generando...' : 'Generar registro de facturación'}
            </Button>
          </>
        ) : (
          <p>Se genera automáticamente cuando esta vinculación pase a &quot;Vinculado&quot;.</p>
        )}
      </div>
    );
  }

  const estilo = ESTADO_FACTURA_TECH_LEAP_STYLES[factura.estado];

  return (
    <fieldset disabled={soloLectura} className="flex min-w-0 flex-col gap-3 border-0 p-0 text-xs">
      {soloLectura && avisoSoloLectura && <AvisoSoloLectura texto={avisoSoloLectura} />}
      <div className="rounded-lg border border-border bg-card p-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold', estilo.badge)}>
            {factura.estado}
          </span>
          <span className="font-bold text-foreground">{formatMonedaCop(factura.valor)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-muted-foreground mb-3">
          <span>Fecha de inicio: <span className="text-foreground">{fechaSoloDiaALocal(factura.fechaInicio).toLocaleDateString('es-CO')}</span></span>
          <span>Periodicidad: <span className="text-foreground">{factura.periodicidad}</span></span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="font-semibold text-foreground">Estado</Label>
            <Select value={factura.estado} onValueChange={(v) => handleCambiarEstado(v as EstadoFacturaTechLeap)}>
              <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ESTADOS_FACTURA_TECH_LEAP.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="font-semibold text-foreground"># Factura</Label>
            <Input
              value={numeroFactura}
              onChange={(e) => setNumeroFactura(e.target.value)}
              placeholder="Se completa al emitirla"
              maxLength={TEXT_LIMITS.identificador}
              className="mt-1 h-8 text-xs"
            />
          </div>
        </div>

        <div className="mt-3">
          <Label className="font-semibold text-foreground">Fecha de vencimiento</Label>
          <Input type="date" value={fechaVencimiento} onChange={(e) => setFechaVencimiento(e.target.value)} className="mt-1 h-8 text-xs sm:max-w-[200px]" />
          <p className="mt-1 text-xs text-muted-foreground">Avisa a Financiera y al responsable Comercial {DIAS_ALERTA_FACTURA_VENCIMIENTO} días antes y cuando venza sin pagarse.</p>
        </div>

        <div className="mt-3">
          <Label className="font-semibold text-foreground">Observaciones</Label>
          <Textarea
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Novedades de facturación o cobro..."
            maxLength={TEXT_LIMITS.comentarioCorto}
            className="mt-1 text-xs min-h-[50px]"
          />
        </div>

        <Button type="button" size="sm" className="mt-2 h-7 text-xs" disabled={guardando} onClick={handleGuardar}>
          {guardando ? 'Guardando...' : 'Guardar'}
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-card p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="font-semibold text-foreground flex items-center gap-1.5">
            <Receipt className="h-3.5 w-3.5 text-primary" /> Recaudos
          </p>
          <span className="text-muted-foreground">
            {formatMonedaCop(totalRecaudado)} de {formatMonedaCop(factura.valor)}
          </span>
        </div>

        <div className="flex flex-col gap-2 rounded-md border border-border/60 p-2">
          <div className="grid grid-cols-2 gap-2">
            <CurrencyInput
              placeholder="Valor (COP)"
              value={recaudoValor}
              onChange={setRecaudoValor}
              className="h-8 text-xs"
            />
            <Input
              type="date"
              value={recaudoFecha}
              onChange={(e) => setRecaudoFecha(e.target.value)}
              max={dateInputMaxYearsFromNow(0)}
              className="h-8 text-xs"
            />
          </div>
          <Select value={recaudoMetodo} onValueChange={(v) => setRecaudoMetodo(v as MetodoPagoTechLeap)}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {METODOS_PAGO_TECH_LEAP.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input
            value={recaudoComentario}
            onChange={(e) => setRecaudoComentario(e.target.value)}
            placeholder="Comentario (opcional)"
            maxLength={TEXT_LIMITS.comentarioCorto}
            className="h-8 text-xs"
          />
          {/* Soporte de pago (comprobante) — opcional. */}
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-2 py-1.5 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
            <Paperclip className="h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{recaudoSoporte ? recaudoSoporte.name : `Adjuntar comprobante (opcional) · PDF o imagen · máx. ${formatFileSizeMB(FILE_SIZE_LIMITS.documento)}`}</span>
            {recaudoSoporte && (
              <button type="button" aria-label="Quitar comprobante" className="shrink-0 hover:text-destructive" onClick={(e) => { e.preventDefault(); setRecaudoSoporte(null); }}>
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                if (f.size > FILE_SIZE_LIMITS.documento) { toast.error('Archivo no válido', { description: `Pesa ${formatFileSizeMB(f.size)}; el máximo es ${formatFileSizeMB(FILE_SIZE_LIMITS.documento)}.` }); return; }
                setRecaudoSoporte(f);
              }}
            />
          </label>
          <Button
            type="button"
            size="sm"
            className="h-7 self-end text-xs"
            disabled={registrandoRecaudo || !recaudoFecha || recaudoValor <= 0}
            onClick={handleRegistrarRecaudo}
          >
            {registrandoRecaudo ? 'Registrando...' : 'Registrar recaudo'}
          </Button>
        </div>

        <div className="flex flex-col gap-2 mt-2 max-h-[180px] overflow-y-auto pr-1">
          {recaudos.length === 0 ? (
            <p className="py-3 text-center text-muted-foreground">Todavía no hay recaudos registrados.</p>
          ) : (
            recaudos.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-2.5 py-1.5">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{formatMonedaCop(r.valor)} <span className="font-normal text-muted-foreground">· {r.metodoPago}</span></p>
                  <p className="text-xs text-muted-foreground truncate">
                    {fechaSoloDiaALocal(r.fecha).toLocaleDateString('es-CO')}{r.comentario ? ` — ${r.comentario}` : ''}
                  </p>
                  {r.soporteUrl && (
                    <a href={r.soporteUrl} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex max-w-full items-center gap-1 text-xs text-primary hover:underline">
                      <Paperclip className="h-2.5 w-2.5 shrink-0" /><span className="truncate">{r.soporteNombre || 'Comprobante'}</span>
                    </a>
                  )}
                </div>
                <button type="button" onClick={() => handleEliminarRecaudo(r.id, r.soporteUrl)} className="shrink-0 text-muted-foreground hover:text-destructive transition-colors" title="Eliminar recaudo">
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </fieldset>
  );
}
