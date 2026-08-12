import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Cpu,
  ShieldCheck,
  Database,
  Layout,
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  Receipt,
  Wallet,
  Building2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const DocFlowDiagram: React.FC = () => {
  const [activeStep, setActiveStep] = useState<number>(0);

  const steps = [
    {
      id: 1,
      title: 'Reporte Excel Local',
      icon: FileSpreadsheet,
      badge: 'Origen',
      description: 'Archivos Excel de facturación y proyectos generados periódicamente.',
      details: "Columnas requeridas: ' Vlr Total ', 'Nombre Cliente', 'No Factura'",
      color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:text-emerald-400',
    },
    {
      id: 2,
      title: 'Bot Backend (Node.js / Scripts)',
      icon: Cpu,
      badge: 'Procesamiento',
      description: 'Script en segundo plano que detecta cambios y parsea los datos.',
      details: 'Ejecución automatizada mediante tareas programadas de Windows (.bat / .vbs)',
      color: 'bg-amber-500/10 text-amber-600 border-amber-500/30 dark:text-amber-400',
    },
    {
      id: 3,
      title: 'Autenticación API',
      icon: ShieldCheck,
      badge: 'Seguridad',
      description: 'Validación de payload mediante SYNC_SECRET_TOKEN.',
      details: 'Previene cargas no autorizadas y garantiza la integridad de los datos.',
      color: 'bg-blue-500/10 text-blue-600 border-blue-500/30 dark:text-blue-400',
    },
    {
      id: 4,
      title: 'Base de Datos Firestore',
      icon: Database,
      badge: 'Persistencia',
      description: 'Almacenamiento en tiempo real con historial de transacciones.',
      details: 'Control contra registros duplicados y caché local offline.',
      color: 'bg-purple-500/10 text-purple-600 border-purple-500/30 dark:text-purple-400',
    },
    {
      id: 5,
      title: 'Interfaz Web Frontend',
      icon: Layout,
      badge: 'Visualización',
      description: 'Dashboards, tablas y métricas actualizadas al instante.',
      details: 'Actualización automática mediante subscripciones a colecciones Firestore.',
      color: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/30 dark:text-indigo-400',
    },
  ];

  const lifecycleStages = [
    { name: '1. Creación Empresa', icon: Building2, desc: 'Registro de razón social y NIT' },
    { name: '2. Asignación Proyecto', icon: FolderKanban, desc: 'Presupuesto e hitos' },
    { name: '3. Emisión Factura', icon: Receipt, desc: 'Sincronización o ingreso manual' },
    { name: '4. Recaudo Cartera', icon: Wallet, desc: 'Registro de abonos y saldo al día' },
  ];

  return (
    <div className="space-y-6">
      {/* Diagrama 1: Sincronización Backend */}
      <div className="rounded-xl border border-border/80 bg-card p-4 md:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-border/50">
          <div>
            <h4 className="text-base font-bold text-foreground flex items-center gap-2">
              <Cpu className="h-5 w-5 text-primary" />
              <span>Diagrama de Arquitectura de Sincronización Automática</span>
            </h4>
            <p className="text-xs text-muted-foreground">
              Flujo de extremo a extremo desde el archivo Excel hasta la vista del usuario.
            </p>
          </div>
          <span className="self-start sm:self-auto text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
            Flujo de Datos Real-Time
          </span>
        </div>

        {/* Pasos Interactivos */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 relative">
          {steps.map((step, idx) => {
            const IconComponent = step.icon;
            const isSelected = activeStep === idx;
            return (
              <div key={step.id} className="relative flex flex-col">
                <button
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={cn(
                    'w-full text-left p-3.5 rounded-lg border transition-all duration-200 flex flex-col justify-between h-full group hover:shadow-md',
                    isSelected
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm'
                      : 'border-border/70 bg-background/50 hover:bg-card hover:border-border'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <div className={cn('p-2 rounded-md border', step.color)}>
                        <IconComponent className="h-4 w-4" />
                      </div>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        Pass {step.id}
                      </span>
                    </div>
                    <h5 className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                      {step.title}
                    </h5>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                    <span className="truncate">{step.badge}</span>
                    {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />}
                  </div>
                </button>

                {/* Flechas entre conectores (solo en escritorio) */}
                {idx < steps.length - 1 && (
                  <div className="hidden md:flex absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 text-muted-foreground/40">
                    <ArrowRight className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Panel de detalle del paso seleccionado */}
        <div className="mt-4 p-4 rounded-lg bg-muted/30 border border-border/60">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-foreground">Detalle de Operación:</span>
            <span className="text-xs text-primary font-semibold">{steps[activeStep].title}</span>
          </div>
          <p className="text-xs text-muted-foreground mb-1">{steps[activeStep].description}</p>
          <div className="text-[11px] text-foreground font-mono bg-card px-2.5 py-1.5 rounded border border-border/40 inline-block">
            {steps[activeStep].details}
          </div>
        </div>
      </div>

      {/* Diagrama 2: Ciclo de Vida del Negocio */}
      <div className="rounded-xl border border-border/80 bg-card p-4 md:p-6 shadow-sm">
        <h4 className="text-base font-bold text-foreground flex items-center gap-2 mb-1">
          <FolderKanban className="h-5 w-5 text-primary" />
          <span>Ciclo de Vida Integrado del Proceso Operativo</span>
        </h4>
        <p className="text-xs text-muted-foreground mb-4">
          Secuencia de trazabilidad desde la vinculación corporativa hasta la conciliación de cartera.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {lifecycleStages.map((stage, i) => {
            const StageIcon = stage.icon;
            return (
              <div
                key={i}
                className="p-3.5 rounded-lg border border-border/60 bg-background/60 flex items-start gap-3 relative overflow-hidden"
              >
                <div className="p-2 rounded-md bg-primary/10 text-primary shrink-0 mt-0.5">
                  <StageIcon className="h-4 w-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-foreground mb-0.5">{stage.name}</h5>
                  <p className="text-[11px] text-muted-foreground">{stage.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
