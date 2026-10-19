import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CalendarDays, Send, User } from 'lucide-react';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import {
  TEXT_LIMITS,
  CELULAR_MAX_LENGTH,
  isValidCelular,
  dateInputMaxYearsFromNow,
  FECHA_HISTORICA_MIN,
} from '@/lib/validation';
import {
  OportunidadHubux,
  TIPOS_ESPACIO_HUBUX,
  EtapaOportunidadHubux,
  TipoEspacioHubux,
  ETAPA_HUBUX_COLOR,
  ETAPA_HUBUX_COLOR_FALLBACK,
  etapasDestinoValidasHubux,
} from '../data/oportunidadesHubuxData';
import {
  actualizarOportunidadHubux,
  cambiarEtapaOportunidadHubux,
  agregarNotaBitacoraHubux,
} from '../data/oportunidadesHubuxStore';

interface DetalleOportunidadHubuxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  oportunidad: OportunidadHubux | null;
}

const FECHA_EVENTO_MAX = dateInputMaxYearsFromNow(2);

/** Pestañas del diálogo. El indicador se mide al montarse la barra de pestañas, así que la barra vive en un
 * componente que se monta al abrir el diálogo. En el componente padre (siempre montado) la primera medición
 * ocurría con el diálogo cerrado: el indicador quedaba invisible y el texto blanco de la pestaña activa se
 * leía sobre el fondo gris. */
function PestanasDetalleHubux({ tab, notas }: { tab: 'info' | 'bitacora'; notas: number }) {
  const tabsListRef = useRef<HTMLDivElement>(null);
  const tabIndicator = useHorizontalSlidingIndicator(tabsListRef, tab);
  // Indicador deslizante propio (mismo patrón que el switch Kanban/Lista de esta misma área — ver
  // useHorizontalSlidingIndicator) en vez del fondo instantáneo por defecto de TabsTrigger
  // (data-[state=active]:bg-background/bg-card, sin animación y sin color): se anula ese fondo por
  // trigger y se dibuja un único span azul (bg-primary) que se desliza detrás del texto.
  return (
    <TabsList ref={tabsListRef} className="relative">
      <span
        aria-hidden="true"
        className="absolute top-1 bottom-1 rounded-sm bg-primary transition-[left,width] duration-300 ease-out"
        style={{ left: tabIndicator.style.left, width: tabIndicator.style.width, opacity: tabIndicator.style.opacity }}
      />
      <TabsTrigger
        ref={(el) => tabIndicator.registerItem('info', el)}
        value="info"
        className="relative z-10 data-[state=active]:bg-transparent data-[state=active]:text-primary-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-primary-foreground"
      >
        Información
      </TabsTrigger>
      <TabsTrigger
        ref={(el) => tabIndicator.registerItem('bitacora', el)}
        value="bitacora"
        className="relative z-10 data-[state=active]:bg-transparent data-[state=active]:text-primary-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-primary-foreground"
      >
        Bitácora ({notas})
      </TabsTrigger>
    </TabsList>
  );
}

export function DetalleOportunidadHubuxDialog({ open, onOpenChange, oportunidad }: DetalleOportunidadHubuxDialogProps) {
  const { currentUser } = useAuth();
  const usuario = currentUser?.email || 'Sistema';
  const [tab, setTab] = useState<'info' | 'bitacora'>('info');
  const [nuevaNota, setNuevaNota] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [contacto, setContacto] = useState(oportunidad?.contacto || '');
  const [contactoTelefono, setContactoTelefono] = useState(oportunidad?.contactoTelefono || '');
  const [tipoEspacio, setTipoEspacio] = useState<TipoEspacioHubux>(oportunidad?.tipoEspacio || 'Salón');
  const [etapa, setEtapa] = useState<EtapaOportunidadHubux>(oportunidad?.etapa || 'Prospecto');
  const [valor, setValor] = useState(oportunidad?.valor || 0);
  const [fechaEvento, setFechaEvento] = useState(oportunidad?.fechaEvento || '');
  const [observaciones, setObservaciones] = useState(oportunidad?.observaciones || '');

  useEffect(() => {
    if (oportunidad) {
      setContacto(oportunidad.contacto || '');
      setContactoTelefono(oportunidad.contactoTelefono || '');
      setTipoEspacio(oportunidad.tipoEspacio);
      setEtapa(oportunidad.etapa);
      setValor(oportunidad.valor);
      setFechaEvento(oportunidad.fechaEvento || '');
      setObservaciones(oportunidad.observaciones || '');
      setTab('info');
    }
  }, [oportunidad]);

  if (!oportunidad) return null;

  const estiloEtapa = ETAPA_HUBUX_COLOR[oportunidad.etapa] ?? ETAPA_HUBUX_COLOR_FALLBACK;
  const telefonoInvalido = contactoTelefono.trim().length > 0 && !isValidCelular(contactoTelefono);

  const handleGuardarCambios = async () => {
    if (telefonoInvalido) {
      toast.error('Revisa el teléfono de contacto antes de continuar.');
      return;
    }
    try {
      setIsSaving(true);
      await actualizarOportunidadHubux(oportunidad.id, {
        contacto: contacto.trim() || undefined,
        contactoTelefono: contactoTelefono.trim() || undefined,
        tipoEspacio,
        valor: Number(valor) || 0,
        fechaEvento: fechaEvento || undefined,
        observaciones: observaciones.trim() || undefined,
      });
      if (etapa !== oportunidad.etapa) {
        await cambiarEtapaOportunidadHubux(oportunidad, etapa);
      }
      toast.success('Oportunidad actualizada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al actualizar oportunidad', { description: message });
      // Si el cambio de etapa fue lo que falló (p. ej. una transición inválida), el <Select>
      // se queda mostrando la selección pendiente aunque no se haya guardado — se revierte al
      // valor real de la oportunidad para no mentirle al usuario sobre el estado guardado.
      setEtapa(oportunidad.etapa);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAgregarNota = async () => {
    if (!nuevaNota.trim()) return;
    try {
      await agregarNotaBitacoraHubux(oportunidad, nuevaNota.trim(), usuario);
      setNuevaNota('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al agregar la nota', { description: message });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>{oportunidad.cliente}</DialogTitle>
            <span className={cn('inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold', estiloEtapa.badge)}>
              {oportunidad.etapa}
            </span>
          </div>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as 'info' | 'bitacora')}>
          <PestanasDetalleHubux tab={tab} notas={oportunidad.bitacora?.length || 0} />

          <TabsContent value="info" className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Contacto</label>
                <Input value={contacto} onChange={(e) => setContacto(e.target.value)} maxLength={TEXT_LIMITS.nombreCorto} />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Teléfono de contacto</label>
                <Input
                  value={contactoTelefono}
                  onChange={(e) => setContactoTelefono(e.target.value)}
                  maxLength={CELULAR_MAX_LENGTH}
                  className={telefonoInvalido ? 'border-destructive focus-visible:ring-destructive' : undefined}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Tipo de espacio</label>
                <Select value={tipoEspacio} onValueChange={(v) => setTipoEspacio(v as TipoEspacioHubux)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS_ESPACIO_HUBUX.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Etapa</label>
                {/* Solo ofrece la etapa actual + destinos válidos según transicionEtapaValidaHubux
                    (el pipeline solo avanza, salvo Facturado -> Cerrado) — evita dejar elegir un
                    retroceso que de todos modos fallaría al guardar. Se calcula sobre
                    oportunidad.etapa (el valor persistido), no sobre la selección pendiente. */}
                <Select value={etapa} onValueChange={(v) => setEtapa(v as EtapaOportunidadHubux)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[oportunidad.etapa, ...etapasDestinoValidasHubux(oportunidad.etapa)].map((et) => (
                      <SelectItem key={et} value={et}>{et}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Valor</label>
                <CurrencyInput value={valor} onChange={setValor} />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Fecha del evento</label>
                {/* Mismo arreglo de ícono ya estandarizado en el resto de la app: el indicador
                    nativo del navegador (::-webkit-calendar-picker-indicator) no siempre queda
                    pegado al borde derecho, así que se hace invisible y del tamaño completo del
                    input (sigue abriendo el selector al hacer click en cualquier parte) y se
                    dibuja un ícono propio con position:absolute — ver .date-input-icon-right en
                    index.css. */}
                <div className="relative">
                  <Input
                    type="date"
                    value={fechaEvento}
                    onChange={(e) => setFechaEvento(e.target.value)}
                    min={FECHA_HISTORICA_MIN}
                    max={FECHA_EVENTO_MAX}
                    className="date-input-icon-right pr-9"
                  />
                  <CalendarDays className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Observaciones</label>
                <Textarea
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  maxLength={TEXT_LIMITS.comentarioLargo}
                  rows={3}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" onClick={handleGuardarCambios} disabled={isSaving || telefonoInvalido}>
                {isSaving ? 'Guardando...' : 'Guardar cambios'}
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="bitacora" className="flex flex-col gap-3">
            <div className="flex gap-2">
              <Textarea
                value={nuevaNota}
                onChange={(e) => setNuevaNota(e.target.value)}
                maxLength={TEXT_LIMITS.comentarioCorto}
                rows={2}
                placeholder="Agregar una nota..."
              />
              <Button type="button" size="icon" onClick={handleAgregarNota} disabled={!nuevaNota.trim()} className="shrink-0">
                <Send className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex max-h-64 flex-col gap-2 overflow-y-auto custom-scrollbar pr-1">
              {(oportunidad.bitacora || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">Sin notas todavía.</p>
              ) : (
                oportunidad.bitacora.map((nota) => (
                  <div key={nota.id} className="rounded-md border border-border bg-muted/30 p-2.5 text-xs">
                    <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-1 font-medium text-foreground">
                        <User className="h-3 w-3" />
                        {nota.usuario}
                      </span>
                      <span>{new Date(nota.fecha).toLocaleString('es-CO')}</span>
                    </div>
                    <p className="text-foreground">{nota.comentario}</p>
                  </div>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
