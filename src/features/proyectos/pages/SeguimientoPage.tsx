import { useState, useMemo, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, Plus, Receipt, Box, Trash2, CheckCircle2, Loader2, RefreshCw, Building2, Calculator, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { useData } from '@/contexts/DataContext';
import { EtapaProyecto, FaseStart, FaseDevelop } from '@/types';
import { FaseIdentificacion } from '@/features/proyectos/components/fases/FaseIdentificacion';
import { FaseTrazabilidad } from '@/features/proyectos/components/fases/FaseTrazabilidad';
import { FaseAlcances } from '@/features/proyectos/components/fases/FaseAlcances';
import { FaseCotizacion } from '@/features/proyectos/components/fases/FaseCotizacion';
import { FasePropuesta } from '@/features/proyectos/components/fases/FasePropuesta';
import { FaseCierre } from '@/features/proyectos/components/fases/FaseCierre';
import { FaseKickOff } from '@/features/proyectos/components/fases/FaseKickOff';
import { FaseFactura } from '@/features/proyectos/components/fases/FaseFactura';
import { FaseEntrega } from '@/features/proyectos/components/fases/FaseEntrega';
import { FaseProyeccion } from '@/features/proyectos/components/fases/FaseProyeccion';
import { ProyectoTimeline } from '@/features/proyectos/components/ProyectoTimeline';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useHorizontalSlidingIndicator } from '@/hooks/useHorizontalSlidingIndicator';
import { cn } from '@/lib/utils';

const fasesStartDefault: { id: FaseStart; label: string }[] = [
  { id: 'proyeccion', label: 'Proyección' },
  { id: 'trazabilidad', label: 'Trazabilidad' },
  { id: 'identificacion', label: 'Identificación' },
  { id: 'alcances', label: 'Alcances' },
  { id: 'cotizacion', label: 'Cotización' },
  { id: 'propuesta', label: 'Propuesta' },
  { id: 'cierre', label: 'Cierre' },
];

const fasesDevelopDefault: { id: string; label: string; type: 'kickoff' | 'factura' | 'entrega' }[] = [
  { id: 'kickoff', label: 'Kick Off', type: 'kickoff' },
  { id: 'factura1', label: 'Factura 1', type: 'factura' },
  { id: 'entrega1', label: 'Entrega 1', type: 'entrega' },
  { id: 'factura2', label: 'Factura 2', type: 'factura' },
  { id: 'entrega2', label: 'Entrega 2', type: 'entrega' },
  { id: 'factura3', label: 'Factura 3', type: 'factura' },
  { id: 'entrega3', label: 'Entrega 3', type: 'entrega' },
];

export default function SeguimientoPage() {
  const { proyectoId } = useParams<{ proyectoId: string }>();
  const navigate = useNavigate();
  const { proyectos, empresas, updateProyecto } = useData();
  const { isCotizador } = useAuth();
  const { toast } = useToast();
  const proyecto = proyectos.find(p => p.id === proyectoId);
  const [activeFase, setActiveFase] = useState<string>(isCotizador ? 'cotizacion' : (proyecto?.faseActual || 'proyeccion'));
  const [activeEtapa, setActiveEtapa] = useState<EtapaProyecto>(isCotizador ? 'START' : (proyecto?.etapaActual || 'START'));
  const [timelineOpen, setTimelineOpen] = useState(false);

  // Detección de cambios sin guardar en la fase activa: cambiar de fase/etapa
  // desmonta el componente actual (ver key más abajo) y descarta cualquier campo
  // sin guardar. Escuchamos input/change dentro del contenido de la fase para
  // advertir antes de que eso pase. No captura selects/checkboxes que se editan
  // sin tocar ningún campo de texto — es una salvaguarda parcial, no exhaustiva.
  const [isDirty, setIsDirty] = useState(false);
  const [pendingFase, setPendingFase] = useState<string | null>(null);
  const [pendingEtapa, setPendingEtapa] = useState<EtapaProyecto | null>(null);
  const [deleteFaseTarget, setDeleteFaseTarget] = useState<{ id: string; label: string } | null>(null);
  // Indicador que se desliza entre las pestañas de fases (en vez del fondo que salta de golpe).
  const pestanasRef = useRef<HTMLDivElement>(null);
  const indicadorFase = useHorizontalSlidingIndicator(pestanasRef, `${activeEtapa}-${activeFase}`);

  useEffect(() => {
    setIsDirty(false);
  }, [activeFase]);

  const handleFaseContentInteraction = (e: React.SyntheticEvent) => {
    const button = (e.target as HTMLElement).closest('button');
    if (button && /guardar/i.test(button.textContent || '')) {
      // Un clic en "Guardar Fase" deja la fase sin cambios pendientes.
      setIsDirty(false);
      return;
    }
    setIsDirty(true);
  };

  const fasesStart = isCotizador 
    ? [{ id: 'cotizacion' as FaseStart, label: 'Cotización' }]
    : fasesStartDefault;

  // Determine active phases for DEVELOP stage
  const fasesDevelop = useMemo(() => {
    if (!proyecto) return [];
    let maxPhaseWithData = 0;
    (proyecto.facturas || []).forEach(f => {
      // Identificar si la factura pertenece a la fase 1 (f1), fase 2 (f2), etc.
      if (f && f.id) {
        const match = f.id.match(/^(?:f|factura)(\d+)/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxPhaseWithData) maxPhaseWithData = num;
        }
      }
    });

    // Si una pestaña está vacía (no hay facturas), no la generamos, SALVO la siguiente disponible.
    // Por default debe quedar mínimo una (Factura 1), y siempre un máximo de "la actual + 1" vacía para poder agregar.
    const maxFacturas = Math.max(1, maxPhaseWithData + 1);

    // Bases fijas
    const dynamicFases: typeof fasesDevelopDefault = [
      { id: 'kickoff', label: 'Kick Off', type: 'kickoff' },
    ];

    // Generar slots de Factura/Entrega correlativos de forma dinámica
    for (let i = 1; i <= maxFacturas; i++) {
      dynamicFases.push({ id: `factura${i}`, label: `Factura ${i}`, type: 'factura' });
      dynamicFases.push({ id: `entrega${i}`, label: `Entrega ${i}`, type: 'entrega' });
    }

    // Preservar fases especiales que el usuario haya añadido manualmente (no estándar)
    if (Array.isArray(proyecto.fasesOrden) && proyecto.fasesOrden.length > 0) {
      const specialFases = proyecto.fasesOrden.filter(fo => !fo.id.startsWith('factura') && !fo.id.startsWith('entrega') && fo.id !== 'recaudos' && fo.id !== 'kickoff' && fo.id !== 'proyeccion');
      return [...dynamicFases, ...specialFases] as typeof fasesDevelopDefault;
    }

    return dynamicFases;
  }, [proyecto?.fasesOrden, proyecto?.facturas]);

  // Totales financieros para el resumen
  const finanzas = useMemo(() => {
    if (!proyecto) return null;
    const year = new Date().getFullYear().toString();
    const proyeccionAnual = Object.values(proyecto.proyeccion?.[year] || {}).reduce((acc: number, val) => acc + (val as number), 0);
    const facturadoAnual = (proyecto.facturas || []).reduce((acc, f) => acc + f.valor, 0);

    return {
      year,
      proyeccionAnual,
      facturadoAnual,
      pendiente: Math.max(0, proyeccionAnual - facturadoAnual)
    };
  }, [proyecto?.proyeccion, proyecto?.facturas]);

  // If no project, return not found view
  if (!proyecto) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Proyecto no encontrado</p>
        <Button variant="link" onClick={() => navigate('/fullservice/proyectos')}>
          Volver a proyectos
        </Button>
      </div>
    );
  }

  const proceedEtapaChange = (etapa: EtapaProyecto) => {
    const primeraFase = etapa === 'START' ? 'proyeccion' : 'kickoff';
    setActiveEtapa(etapa);
    setActiveFase(primeraFase);
  };

  const handleEtapaChange = (etapa: EtapaProyecto) => {
    if (etapa === activeEtapa) return;
    if (isDirty) {
      setPendingEtapa(etapa);
    } else {
      proceedEtapaChange(etapa);
    }
  };

  const handleFaseChange = (fase: string) => {
    if (fase === activeFase) return;
    if (isDirty) {
      setPendingFase(fase);
    } else {
      setActiveFase(fase);
    }
  };


  const kickoffExists = (proyecto.fasesOrden || fasesDevelopDefault).some(f => f.id === 'kickoff');

  const listaFases: { id: string; label: string }[] = activeEtapa === 'START' ? fasesStart : fasesDevelop;
  // Hasta qué fase de esta etapa llega el avance guardado (faseGuardada/etapaGuardada): esas
  // fases se marcan con ✓. Si lo guardado ya está en DEVELOP, START está completa.
  const indiceGuardado = (() => {
    if (!proyecto.faseGuardada) return -1;
    const etapaGuardada = proyecto.etapaGuardada ?? proyecto.etapaActual;
    if (activeEtapa === 'START' && etapaGuardada === 'DEVELOP') return listaFases.length - 1;
    if (etapaGuardada !== activeEtapa) return -1;
    return listaFases.findIndex((f) => f.id === proyecto.faseGuardada);
  })();

  const handleRestoreKickOff = async () => {
    const currentFases = proyecto.fasesOrden || [...fasesDevelopDefault];
    if (currentFases.some(f => f.id === 'kickoff')) return;
    try {
      await updateProyecto(proyecto.id, {
        fasesOrden: [{ id: 'kickoff', label: 'Kick Off', type: 'kickoff' }, ...currentFases],
        faseActual: 'kickoff' as FaseDevelop,
        faseGuardada: 'kickoff' as FaseDevelop,
      });
      setActiveFase('kickoff');
    } catch (error) {
      console.error('Error restoring kickoff fase:', error);
      toast({ variant: 'destructive', title: 'Error', description: 'No se pudo recrear la fase Kick Off.' });
    }
  };

  const handleAddFase = async (tipo: 'factura' | 'entrega') => {
    const currentFases = proyecto.fasesOrden || [...fasesDevelopDefault];

    // Calculate new index for labeling
    const count = currentFases.filter(f => f.type === tipo).length + 1;
    const label = tipo === 'factura' ? `Factura ${count}` : `Entrega ${count}`;
    const id = `${tipo}${Math.random().toString(36).substr(2, 5)}`; // Random ID to allow duplicates/reordering in future

    const newFase = {
      id,
      label,
      type: tipo
    };

    const now = new Date();
    try {
      await updateProyecto(proyecto.id, {
        fasesOrden: [...currentFases, newFase],
        faseActual: id as any,
        faseGuardada: id as any,
        fechasFases: {
          ...proyecto.fechasFases,
          [id]: now
        }
      });
    } catch (error) {
      console.error('Error adding fase:', error);
    }
  };

  const handleDeleteFase = (faseId: string, faseLabel: string) => {
    setDeleteFaseTarget({ id: faseId, label: faseLabel });
  };

  const confirmDeleteFase = async () => {
    if (!deleteFaseTarget) return;
    const faseId = deleteFaseTarget.id;
    const currentFases = proyecto.fasesOrden || [...fasesDevelopDefault];

    if (currentFases.length <= 1) {
      setDeleteFaseTarget(null);
      return;
    }

    const newFases = currentFases.filter(f => f.id !== faseId);

    let newActiveFase = proyecto.faseActual;
    if (proyecto.faseActual === faseId) {
      const index = currentFases.findIndex(f => f.id === faseId);
      const newIndex = index > 0 ? index - 1 : 0;
      newActiveFase = newFases[newIndex]?.id as any;
    }

    try {
      await updateProyecto(proyecto.id, {
        fasesOrden: newFases,
        faseActual: newActiveFase
      });
      if (activeFase === faseId && newActiveFase) {
        setActiveFase(newActiveFase);
      }
    } catch (error) {
      console.error('Error deleting fase:', error);
      toast({ variant: 'destructive', title: 'Error', description: 'No se pudo eliminar la fase.' });
    } finally {
      setDeleteFaseTarget(null);
    }
  };

  const renderFaseContent = () => {
    if (activeEtapa === 'START') {
      switch (activeFase) {
        case 'proyeccion':
          return <FaseProyeccion proyecto={proyecto} />;
        case 'trazabilidad':
          return <FaseTrazabilidad proyecto={proyecto} />;
        case 'identificacion':
          return <FaseIdentificacion proyecto={proyecto} />;
        case 'alcances':
          return <FaseAlcances proyecto={proyecto} />;
        case 'cotizacion':
          return <FaseCotizacion proyecto={proyecto} />;
        case 'propuesta':
          return <FasePropuesta proyecto={proyecto} />;
        case 'cierre':
          return <FaseCierre proyecto={proyecto} />;
        default:
          return null;
      }
    } else {
      // Find the current active phase object
      const activeFaseObj = fasesDevelop.find(f => f.id === activeFase);

      // Legacy fallback logic
      if (!activeFaseObj) {
        // If for some reason we are in a phase that's not in the list, try to guess
        if (activeFase === 'kickoff') return <FaseKickOff proyecto={proyecto} />;
        if (['factura1', 'factura2', 'factura3'].includes(activeFase as string)) return <FaseFactura proyecto={proyecto} faseId={activeFase as string} />;
        if (['entrega1', 'entrega2', 'entrega3'].includes(activeFase as string)) return <FaseEntrega proyecto={proyecto} faseId={activeFase as string} />;
        return null;
      }

      if (activeFaseObj.type === 'kickoff' || activeFaseObj.id === 'kickoff') {
        return <FaseKickOff proyecto={proyecto} />;
      }


      // Check type or ID pattern for legacy compatibility
      const isFactura = activeFaseObj.type === 'factura' || activeFaseObj.id.includes('factura');
      const isEntrega = activeFaseObj.type === 'entrega' || activeFaseObj.id.includes('entrega');

      if (isFactura) {
        return <FaseFactura proyecto={proyecto} faseId={activeFaseObj.id} />;
      }

      if (isEntrega) {
        return <FaseEntrega proyecto={proyecto} faseId={activeFaseObj.id} />;
      }

      return <div>Fase desconocida</div>;
    }
  };

  return (
    <div className="flex flex-col h-full gap-4 overflow-hidden">
      <div className="shrink-0 space-y-3">
        {/* Encabezado del seguimiento: volver + ruta + nombre del proyecto y su empresa a la
            izquierda; Línea del Tiempo y la etapa (START / DEVELOP) a la derecha. */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3.5 shadow-sm animate-in fade-in-0 slide-in-from-top-1 duration-300 motion-reduce:animate-none sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/fullservice/proyectos')}
              title="Volver a proyectos"
              aria-label="Volver a proyectos"
              className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground outline-none transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5 motion-reduce:transition-none" />
            </button>
            <div className="min-w-0">
              <Breadcrumb>
                <BreadcrumbList className="gap-1 text-xs sm:gap-1.5">
                  <BreadcrumbItem>
                    <BreadcrumbLink href="/fullservice/proyectos" onClick={(e) => { e.preventDefault(); navigate('/fullservice/proyectos'); }}>
                      Proyectos
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage className="font-normal text-muted-foreground">Seguimiento</BreadcrumbPage>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="max-w-[260px] truncate text-lg font-semibold leading-tight tracking-tight text-foreground sm:max-w-[480px] sm:text-xl" title={proyecto.nombre}>
                  {proyecto.nombre}
                </h2>
                <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs text-muted-foreground">
                  <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-[220px] truncate font-medium text-foreground">
                    {proyecto.empresaNombre || empresas.find(e => e.id === proyecto.empresaId)?.nombre || 'Empresa'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setTimelineOpen(true)} className="h-10 gap-2 bg-card">
              <Clock className="h-4 w-4" />
              Línea del tiempo
            </Button>
            {!isCotizador ? (
              // Etapa: el fondo azul se desliza entre START y DEVELOP.
              <div role="radiogroup" aria-label="Etapa del proyecto" className="relative grid h-10 w-[232px] grid-cols-2 rounded-lg border border-border bg-muted/40 p-1">
                <span
                  aria-hidden="true"
                  className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-primary shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
                  style={{ transform: activeEtapa === 'DEVELOP' ? 'translateX(100%)' : 'none' }}
                />
                {([
                  { etapa: 'START', detalle: 'Etapa comercial' },
                  { etapa: 'DEVELOP', detalle: 'Etapa de ejecución' },
                ] as const).map(({ etapa, detalle }) => (
                  <button
                    key={etapa}
                    type="button"
                    role="radio"
                    aria-checked={activeEtapa === etapa}
                    title={detalle}
                    onClick={() => handleEtapaChange(etapa)}
                    className={`relative z-10 rounded-md text-xs font-bold tracking-wide transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeEtapa === etapa ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    {etapa}
                  </button>
                ))}
              </div>
            ) : (
              <Badge variant="outline" className="h-10 gap-2 rounded-lg border-primary/30 bg-primary/10 px-4 text-xs font-semibold text-primary">
                <Calculator className="h-4 w-4" aria-hidden="true" />
                Modo de estimación
              </Badge>
            )}
          </div>
        </header>

        {/* Fases de la etapa, en orden: nombre y un ✓ discreto si el avance guardado ya pasó por
            ella (sin números: saturaban la barra). El fondo azul claro con su línea inferior se desliza a la fase activa. Clic
            derecho sobre una fase de DEVELOP para eliminarla, igual que antes. */}
        <Tabs value={activeFase} onValueChange={handleFaseChange} className="w-full">
          <div className="overflow-x-auto scrollbar-hide rounded-xl border border-border bg-card shadow-sm">
            <TabsList
              ref={pestanasRef}
              className="relative h-auto min-w-full justify-start gap-1 rounded-none bg-transparent p-1.5"
            >
              <span
                aria-hidden="true"
                className="absolute bottom-1.5 top-1.5 overflow-hidden rounded-lg bg-primary/[0.08] transition-[left,width,opacity] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
                style={{ left: indicadorFase.style.left, width: indicadorFase.style.width, opacity: indicadorFase.style.opacity }}
              >
                <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" />
              </span>
              {listaFases.map((fase, indice) => {
                const activa = fase.id === activeFase;
                const guardada = indice <= indiceGuardado;
                return (
                  <ContextMenu key={fase.id}>
                    <ContextMenuTrigger className="relative z-10 flex">
                      <TabsTrigger
                        value={fase.id}
                        ref={(el) => indicadorFase.registerItem(`${activeEtapa}-${fase.id}`, el)}
                        title={guardada ? 'Avance guardado hasta esta fase' : undefined}
                        className={cn(
                          'group relative z-10 h-10 gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors duration-200',
                          'data-[state=active]:bg-transparent data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent',
                          'focus-visible:ring-offset-0',
                          activa ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {guardada && !activa && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2.5} aria-hidden="true" />
                        )}
                        {fase.label}
                      </TabsTrigger>
                    </ContextMenuTrigger>
                    {activeEtapa === 'DEVELOP' && (
                      <ContextMenuContent>
                        <ContextMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => handleDeleteFase(fase.id, fase.label)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Eliminar
                        </ContextMenuItem>
                      </ContextMenuContent>
                    )}
                  </ContextMenu>
                );
              })}

              {activeEtapa === 'DEVELOP' && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="relative z-10 ml-1 h-10 gap-1.5 rounded-lg border border-dashed border-border px-3 text-muted-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
                      title="Agregar fase"
                    >
                      <Plus className="h-4 w-4" />
                      <span className="text-xs font-medium">Fase</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {!kickoffExists && (
                      <DropdownMenuItem onClick={handleRestoreKickOff}>
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Kick Off
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => handleAddFase('factura')}>
                      <Receipt className="h-4 w-4 mr-2" />
                      Factura
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleAddFase('entrega')}>
                      <Box className="h-4 w-4 mr-2" />
                      Entrega
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </TabsList>
          </div>
        </Tabs>
      </div>

      <div className="flex-1 min-h-0 overflow-auto pt-2 pr-2">
        <div
          key={`${proyecto.id}-${activeFase}`}
          className="h-full"
          onInputCapture={handleFaseContentInteraction}
          onChangeCapture={handleFaseContentInteraction}
        >
          {renderFaseContent()}
        </div>
      </div>
      <Dialog open={timelineOpen} onOpenChange={setTimelineOpen}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Línea del Tiempo - {proyecto.nombre}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[80vh] overflow-y-auto pr-2">
            <ProyectoTimeline proyecto={proyecto} />
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!pendingFase || !!pendingEtapa}
        onOpenChange={(open) => { if (!open) { setPendingFase(null); setPendingEtapa(null); } }}
        title="Cambios sin guardar"
        description="Esta fase tiene cambios que no se han guardado. Si continúas, se perderán."
        confirmLabel="Descartar y continuar"
        onConfirm={() => {
          if (pendingEtapa) proceedEtapaChange(pendingEtapa);
          else if (pendingFase) setActiveFase(pendingFase);
          setPendingFase(null);
          setPendingEtapa(null);
        }}
      />

      <ConfirmDialog
        open={!!deleteFaseTarget}
        onOpenChange={(open) => { if (!open) setDeleteFaseTarget(null); }}
        title="Eliminar fase"
        description={`¿Está seguro de eliminar la fase "${deleteFaseTarget?.label}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={confirmDeleteFase}
      />
    </div>
  );
}

