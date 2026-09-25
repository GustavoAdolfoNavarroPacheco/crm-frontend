import { useState } from 'react';
import { Plus, Trash2, Loader2, ChevronsUpDown, Check, Receipt, Target, TrendingUp } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { useData } from '@/contexts/DataContext';
import { Proyecto, FacturaProyecto, RecaudoProyecto } from '@/types';
import { cn, formatCurrency } from '@/lib/utils';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { TEXT_LIMITS, FECHA_HISTORICA_MIN, dateInputMaxYearsFromNow } from '@/lib/validation';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { KpiCard } from '@/components/shared/metricas/KpiCard';
import { KpiGrid } from '@/components/shared/metricas/KpiGrid';
import { fmtCOP, fmtPct } from '@/components/shared/metricas/formatos';
import { CampoFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { InputFecha } from '@/components/shared/formulario/InputFecha';
import { PieFase, TarjetaFase } from './TarjetaFase';

interface FaseFacturaProps {
  proyecto: Proyecto;
  faseId: string;
}

export function FaseFactura({ proyecto, faseId }: FaseFacturaProps) {
  const { facturas, updateProyecto } = useData();
  const { toast } = useToast();
  const facturasDelProyecto = proyecto.facturas || [];

  // Filtrar facturas globales por la empresa de este proyecto
  const facturasDisponibles = facturas.filter(f => f.empresaId === proyecto.empresaId);

  const [newFactura, setNewFactura] = useState({ fecha: '', valor: 0, numeroFactura: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [openFacturaSearch, setOpenFacturaSearch] = useState(false);
  const [eliminar, setEliminar] = useState<FacturaProyecto | null>(null);

  const initialDate = proyecto.fechasFases?.[faseId]
    ? new Date(proyecto.fechasFases[faseId]).toISOString().split('T')[0]
    : '';
  const [phaseDate, setPhaseDate] = useState(initialDate);

  const handleSavePhase = async () => {
    const dateToSave = phaseDate ? (() => {
      const [y, m, d] = phaseDate.split('-').map(Number);
      return new Date(y, m - 1, d);
    })() : undefined;

    const now = new Date();
    setIsSaving(true);
    try {
      await updateProyecto(proyecto.id, {
        fechasFases: {
          ...proyecto.fechasFases,
          [faseId]: dateToSave as Date
        },
        metadataFases: {
          ...(proyecto.metadataFases || {}),
          [faseId]: {
            ...proyecto.metadataFases?.[faseId],
            lastUpdated: now
          }
        },
        // Sincronizar progreso oficial al guardar la fase
        faseActual: faseId as any,
        etapaActual: 'DEVELOP',
        faseGuardada: faseId as any,
        etapaGuardada: 'DEVELOP'
      });

      toast({
        title: "Fase actualizada",
        description: phaseDate
          ? "La fecha de la fase ha sido guardada correctamente."
          : "La fecha de la fase ha sido eliminada."
      });
    } catch (error) {
      console.error('Error saving phase:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo guardar la fase."
      });
    } finally {
      setIsSaving(false);
    }
  };

  const getPrefix = (id: string) => {
    if (id === 'factura1') return 'f1';
    if (id === 'factura2') return 'f2';
    if (id === 'factura3') return 'f3';
    return id;
  };

  const phasePrefix = getPrefix(faseId);

  const handleAddFactura = async () => {
    if (!newFactura.fecha || !newFactura.numeroFactura) {
      toast({
        variant: "destructive",
        title: "Campos incompletos",
        description: "Por favor complete la fecha y el número de factura."
      });
      return;
    }

    const [y, m, d] = newFactura.fecha.split('-').map(Number);
    const dateToSave = new Date(y, m - 1, d);

    const factura: FacturaProyecto = {
      id: `${phasePrefix}-${Math.random().toString(36).substr(2, 9)}`,
      fecha: dateToSave,
      valor: newFactura.valor,
      numeroFactura: newFactura.numeroFactura,
    };

    setIsSaving(true);
    try {
      await updateProyecto(proyecto.id, { facturas: [...(proyecto.facturas || []), factura] });
      setNewFactura({ fecha: '', valor: 0, numeroFactura: '' });
      toast({
        title: "Factura agregada",
        description: `La factura ${factura.numeroFactura} ha sido registrada.`
      });
    } catch (error) {
      console.error('Error adding factura:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo agregar la factura."
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteFactura = async (id: string) => {
    setIsSaving(true);
    try {
      await updateProyecto(proyecto.id, {
        facturas: (proyecto.facturas || []).filter(f => f.id !== id),
      });
      toast({
        title: "Factura eliminada",
        description: "La factura y sus recaudos asociados han sido eliminados."
      });
    } catch (error) {
      console.error('Error deleting factura:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo eliminar la factura."
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Filter based on the ID prefix containing the phase identifier
  const filteredFacturas = (proyecto.facturas || []).filter(f => f?.id && (f.id.startsWith(`${phasePrefix}-`) || f.id.includes(phasePrefix))); // Loose check for backward compat

  // Determine title based on faseId
  const getTitle = () => {
    const ordenItem = proyecto.fasesOrden?.find(f => f.id === faseId);
    if (ordenItem) return ordenItem.label;

    // Fallback for defaults
    if (faseId === 'factura1') return 'Factura 1';
    if (faseId === 'factura2') return 'Factura 2';
    if (faseId === 'factura3') return 'Factura 3';
    return 'Factura';
  }

  // Números ya vinculados a cualquier fase de este proyecto: no se pueden repetir.
  const numerosVinculados = new Set(facturasDelProyecto.map(f => String(f.numeroFactura)));
  const numeroRepetido = !!newFactura.numeroFactura && numerosVinculados.has(String(newFactura.numeroFactura));
  const opcionesFactura = [...facturasDisponibles].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

  // Lo esperado para esta factura según el Cierre (precio final × % de la entrega N).
  const numeroFase = Number(faseId.match(/^factura(\d+)$/)?.[1] ?? NaN);
  const porcentajeEsperado = Number.isFinite(numeroFase) ? proyecto.cierre?.porcentajesDistribucion?.[numeroFase - 1] : undefined;
  const precioFinal = proyecto.cierre?.precioFinal || proyecto.valorFinal || 0;
  const esperado = porcentajeEsperado !== undefined && precioFinal > 0 ? (precioFinal * porcentajeEsperado) / 100 : null;
  const totalFacturado = filteredFacturas.reduce((acc, f) => acc + (f.valor || 0), 0);
  const avance = esperado ? Math.round((totalFacturado / esperado) * 100) : null;

  return (
    <div className="flex w-full flex-col gap-4">
      {/* Estadísticas de la fase, fuera de la tarjeta (bajo las pestañas), igual que Proyección. */}
      <KpiGrid>
        <KpiCard
          indice={0}
          icon={Receipt}
          label="Facturado en esta fase"
          value={totalFacturado}
          formato={fmtCOP}
          contexto={`${filteredFacturas.length === 1 ? '1 factura' : `${filteredFacturas.length} facturas`} · ${formatCurrency(totalFacturado)}`}
        />
        <KpiCard
          indice={1}
          icon={Target}
          label="Esperado según el cierre"
          value={esperado ?? '—'}
          formato={fmtCOP}
          contexto={esperado !== null ? `${porcentajeEsperado} % del precio final` : 'Sin distribución definida en Cierre'}
        />
        <KpiCard
          indice={2}
          icon={TrendingUp}
          label="Avance"
          value={avance ?? '—'}
          formato={fmtPct}
          progreso={avance !== null ? { porcentaje: Math.min(avance, 100), etiqueta: avance > 100 ? 'Supera lo esperado' : avance >= 100 ? 'Completa' : `Faltan ${formatCurrency(Math.max((esperado ?? 0) - totalFacturado, 0))}` } : undefined}
          contexto={avance === null ? 'Se calcula con la distribución del Cierre' : undefined}
        />
      </KpiGrid>

      <TarjetaFase
        icon={Receipt}
        titulo={getTitle()}
        descripcion="Vincula las facturas emitidas para esta entrega. Al elegir el número se llenan la fecha y el valor."
        pie={
          <PieFase
            idFecha={`fecha-${faseId}`}
            fecha={phaseDate}
            onFecha={setPhaseDate}
            fechaMin={FECHA_HISTORICA_MIN}
            fechaMax={dateInputMaxYearsFromNow(2)}
            ultimoGuardado={proyecto.metadataFases?.[faseId]?.lastUpdated}
            onGuardar={handleSavePhase}
            guardando={isSaving}
          />
        }
      >
        <div className="flex flex-col gap-5">
          {/* Vincular factura */}
          <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">Vincular factura</p>
            <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <CampoFormulario
                id={`${faseId}-numero`}
                label="# Factura"
                requerido
                error={numeroRepetido && 'Esta factura ya está vinculada al proyecto.'}
              >
                <Popover open={openFacturaSearch} onOpenChange={setOpenFacturaSearch}>
                  <PopoverTrigger asChild>
                    <Button
                      id={`${faseId}-numero`}
                      variant="outline"
                      role="combobox"
                      aria-expanded={openFacturaSearch}
                      aria-invalid={numeroRepetido}
                      className={cn(CONTROL, 'w-full justify-between px-3 font-normal hover:bg-card', !newFactura.numeroFactura && 'text-muted-foreground')}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Receipt className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{newFactura.numeroFactura ? `N° ${newFactura.numeroFactura}` : 'Buscar factura…'}</span>
                      </span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[300px] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Buscar por número…" maxLength={TEXT_LIMITS.busqueda} />
                      <CommandList>
                        <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No se encontró.</CommandEmpty>
                        <CommandGroup heading={`Facturas de ${proyecto.empresaNombre || 'la empresa'}`}>
                          {opcionesFactura.length === 0 ? (
                            <div className="py-6 text-center text-sm text-muted-foreground">No hay facturas para esta empresa</div>
                          ) : (
                            opcionesFactura.map(f => {
                              const vinculada = numerosVinculados.has(String(f.numeroFactura));
                              return (
                                <CommandItem
                                  key={f.id}
                                  value={`${f.numeroFactura}`}
                                  disabled={vinculada}
                                  onSelect={() => {
                                    const fechaStr = new Date(f.fecha).toISOString().split('T')[0];
                                    setNewFactura(prev => ({
                                      ...prev,
                                      numeroFactura: f.numeroFactura,
                                      valor: f.valorTotal,
                                      fecha: fechaStr
                                    }));
                                    setOpenFacturaSearch(false);
                                  }}
                                >
                                  <Check className={cn("mr-2 h-4 w-4 shrink-0", newFactura.numeroFactura === f.numeroFactura ? "opacity-100" : "opacity-0")} />
                                  <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                                    <div className="flex min-w-0 flex-col">
                                      <span className="font-medium">N° {f.numeroFactura}</span>
                                      <span className="text-xs text-muted-foreground">
                                        {new Date(f.fecha).toLocaleDateString('es-CO')} · {formatCurrency(f.valorTotal || 0)}
                                      </span>
                                    </div>
                                    {vinculada && <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">Ya vinculada</span>}
                                  </div>
                                </CommandItem>
                              );
                            })
                          )}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </CampoFormulario>
              <CampoFormulario id={`${faseId}-fecha`} label="Fecha" requerido>
                <InputFecha
                  id={`${faseId}-fecha`}
                  value={newFactura.fecha || ''}
                  onChange={(e) => setNewFactura(prev => ({ ...prev, fecha: e.target.value }))}
                />
              </CampoFormulario>
              <CampoFormulario id={`${faseId}-valor`} label="Valor">
                <CurrencyInput
                  id={`${faseId}-valor`}
                  value={newFactura.valor || 0}
                  onChange={(val) => setNewFactura(prev => ({ ...prev, valor: val }))}
                  className={cn(CONTROL, 'tabular-nums')}
                />
              </CampoFormulario>
              <div className="flex flex-col gap-1.5">
                <span className="hidden min-h-5 md:block" aria-hidden="true" />
                <Button onClick={handleAddFactura} className="h-10 gap-2" disabled={isSaving || numeroRepetido}>
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Vincular
                </Button>
              </div>
            </div>
          </div>

          {/* Facturas vinculadas */}
          <div className="overflow-hidden rounded-xl border border-border">
            {filteredFacturas.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                <Receipt className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
                <p className="text-sm font-medium text-foreground">Aún no hay facturas en esta fase</p>
                <p className="text-xs text-muted-foreground">Busca el número de la factura emitida y vincúlala.</p>
              </div>
            ) : (
              <>
                <div className="hidden grid-cols-[minmax(0,1fr)_10rem_10rem_2.5rem] gap-3 border-b border-border bg-muted/30 px-4 py-2.5 text-xs font-medium text-muted-foreground sm:grid">
                  <span># Factura</span>
                  <span>Fecha</span>
                  <span className="text-right">Valor</span>
                  <span className="sr-only">Acciones</span>
                </div>
                <ul className="divide-y divide-border/70">
                  {filteredFacturas.map((factura, indice) => (
                    <li
                      key={factura.id}
                      className="group grid grid-cols-[minmax(0,1fr)_auto_2.5rem] items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/30 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-backwards motion-reduce:animate-none sm:grid-cols-[minmax(0,1fr)_10rem_10rem_2.5rem]"
                      style={{ animationDelay: `${Math.min(indice, 10) * 30}ms`, animationDuration: '300ms' }}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                          <Receipt className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-foreground">N° {factura.numeroFactura}</span>
                          <span className="block text-xs text-muted-foreground sm:hidden">{new Date(factura.fecha).toLocaleDateString('es-CO')}</span>
                        </span>
                      </span>
                      <span className="hidden text-sm tabular-nums text-muted-foreground sm:block">
                        {new Date(factura.fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                      <span className="text-right text-sm font-medium tabular-nums text-foreground">{formatCurrency(factura.valor || 0)}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground opacity-100 transition-opacity hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                        onClick={() => setEliminar(factura)}
                        disabled={isSaving}
                        title="Desvincular factura"
                        aria-label={`Desvincular factura ${factura.numeroFactura}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>

        <ConfirmDialog
          open={!!eliminar}
          onOpenChange={(open) => { if (!open) setEliminar(null); }}
          title="Desvincular factura"
          description={eliminar ? `¿Quitar la factura N° ${eliminar.numeroFactura} (${formatCurrency(eliminar.valor || 0)}) de esta fase? Se eliminan también sus recaudos asociados en el proyecto.` : ''}
          confirmLabel="Desvincular"
          onConfirm={() => { if (eliminar) handleDeleteFactura(eliminar.id); }}
        />
      </TarjetaFase>
    </div>
  );
}
