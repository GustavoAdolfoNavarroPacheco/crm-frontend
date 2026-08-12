import React from 'react';
import {
  Building2,
  FolderKanban,
  Receipt,
  Wallet,
  BarChart3,
  Search,
  Plus,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Send,
  Bot,
  User,
  ArrowUpRight,
  TrendingUp,
  FileSpreadsheet,
  Clock,
  Shield,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface DocMockUIProps {
  type: 'empresas' | 'proyectos' | 'facturacion' | 'cartera' | 'metricas' | 'chatbot' | 'sync';
}

export const DocMockUI: React.FC<DocMockUIProps> = ({ type }) => {
  return (
    <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-sm transition-all duration-300">
      {/* Barra superior estilo ventana de aplicación / mockup header */}
      <div className="bg-muted/60 border-b border-border/60 px-4 py-2 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/80 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80 inline-block" />
          </div>
          <span className="text-[11px] font-mono text-muted-foreground ml-2">
            vista-previa-{type}.app
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
          <Shield className="h-3 w-3 text-primary" />
          <span>Modo Demostración</span>
        </div>
      </div>

      {/* Contenido del Mockup según tipo */}
      <div className="p-4 bg-background/40">
        {type === 'empresas' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 bg-card border border-border/60 px-3 py-1.5 rounded-md text-xs w-full max-w-xs">
                <Search className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground text-[11px]">Buscar por empresa o NIT...</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1 text-xs px-2.5 py-1 rounded bg-muted border text-muted-foreground">
                  <Filter className="h-3 w-3" />
                  <span>Filtrar</span>
                </div>
                <div className="flex items-center gap-1 text-xs px-2.5 py-1 rounded bg-primary text-primary-foreground font-medium">
                  <Plus className="h-3 w-3" />
                  <span>Nueva Empresa</span>
                </div>
              </div>
            </div>

            {/* Tabla demostrativa */}
            <div className="rounded-lg border border-border/60 overflow-hidden bg-card text-xs">
              <div className="bg-primary/10 border-b border-border/60 px-3 py-2 grid grid-cols-12 font-bold text-foreground">
                <div className="col-span-3">NIT / ID</div>
                <div className="col-span-4">Razón Social</div>
                <div className="col-span-3">Nombre Comercial</div>
                <div className="col-span-2 text-right">Estado</div>
              </div>
              <div className="divide-y divide-border/40">
                <div className="px-3 py-2.5 grid grid-cols-12 items-center hover:bg-muted/30">
                  <div className="col-span-3 text-muted-foreground font-mono text-[11px]">900.123.456-1</div>
                  <div className="col-span-4 font-semibold text-foreground flex items-center gap-2">
                    <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>Empresa Alfa S.A.S.</span>
                  </div>
                  <div className="col-span-3 text-muted-foreground">Alfa Tech</div>
                  <div className="col-span-2 text-right">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      Activa
                    </span>
                  </div>
                </div>
                <div className="px-3 py-2.5 grid grid-cols-12 items-center hover:bg-muted/30">
                  <div className="col-span-3 text-muted-foreground font-mono text-[11px]">800.987.654-3</div>
                  <div className="col-span-4 font-semibold text-foreground flex items-center gap-2">
                    <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>Corporación Beta Ltda.</span>
                  </div>
                  <div className="col-span-3 text-muted-foreground">Beta Logistics</div>
                  <div className="col-span-2 text-right">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      Activa
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {type === 'proyectos' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-border/60 bg-card space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    En Ejecución
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground">PRJ-2026-01</span>
                </div>
                <h5 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <FolderKanban className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Automatización de Procesos Logísticos</span>
                </h5>
                <p className="text-[11px] text-muted-foreground">Empresa: Corporación Beta Ltda.</p>
                <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Progreso:</span>
                  <span className="font-bold text-foreground">75%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                  <div className="bg-primary h-full rounded-full w-[75%]" />
                </div>
              </div>

              <div className="p-3 rounded-lg border border-border/60 bg-card space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    Finalizado
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground">PRJ-2026-02</span>
                </div>
                <h5 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <FolderKanban className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Implementación Dashboard Ejecutivo</span>
                </h5>
                <p className="text-[11px] text-muted-foreground">Empresa: Empresa Alfa S.A.S.</p>
                <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Progreso:</span>
                  <span className="font-bold text-foreground">100%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full w-full" />
                </div>
              </div>
            </div>
          </div>
        )}

        {type === 'facturacion' && (
          <div className="space-y-3">
            <div className="rounded-lg border border-border/60 overflow-hidden bg-card text-xs">
              <div className="bg-primary/10 border-b border-border/60 px-3 py-2 grid grid-cols-12 font-bold text-foreground">
                <div className="col-span-3">No. Factura</div>
                <div className="col-span-4">Cliente</div>
                <div className="col-span-3">Valor Total</div>
                <div className="col-span-2 text-right">Estado</div>
              </div>
              <div className="divide-y divide-border/40">
                <div className="px-3 py-2 grid grid-cols-12 items-center">
                  <div className="col-span-3 font-mono font-bold text-foreground flex items-center gap-1.5">
                    <Receipt className="h-3.5 w-3.5 text-primary" />
                    <span>FAC-9841</span>
                  </div>
                  <div className="col-span-4 text-muted-foreground truncate">Empresa Alfa S.A.S.</div>
                  <div className="col-span-3 font-semibold text-foreground">$ 14,500,000</div>
                  <div className="col-span-2 text-right">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                      Pendiente
                    </span>
                  </div>
                </div>
                <div className="px-3 py-2 grid grid-cols-12 items-center">
                  <div className="col-span-3 font-mono font-bold text-foreground flex items-center gap-1.5">
                    <Receipt className="h-3.5 w-3.5 text-primary" />
                    <span>FAC-9840</span>
                  </div>
                  <div className="col-span-4 text-muted-foreground truncate">Corporación Beta Ltda.</div>
                  <div className="col-span-3 font-semibold text-foreground">$ 22,000,000</div>
                  <div className="col-span-2 text-right">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      Pagada
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {type === 'cartera' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
                <span className="text-[10px] text-muted-foreground block">Al Día</span>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">$ 45,000,000</span>
              </div>
              <div className="p-2.5 rounded-lg border border-blue-500/30 bg-blue-500/5">
                <span className="text-[10px] text-muted-foreground block">1 - 30 Días</span>
                <span className="text-sm font-bold text-blue-600 dark:text-blue-400">$ 12,300,000</span>
              </div>
              <div className="p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5">
                <span className="text-[10px] text-muted-foreground block">31 - 60 Días</span>
                <span className="text-sm font-bold text-amber-600 dark:text-amber-400">$ 5,800,000</span>
              </div>
              <div className="p-2.5 rounded-lg border border-red-500/30 bg-red-500/5">
                <span className="text-[10px] text-muted-foreground block">+ 90 Días</span>
                <span className="text-sm font-bold text-red-600 dark:text-red-400">$ 2,100,000</span>
              </div>
            </div>
          </div>
        )}

        {type === 'metricas' && (
          <div className="p-3 rounded-lg border border-border/60 bg-card space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-foreground flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-primary" />
                <span>Rendimiento Mensual de Cobros</span>
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                <span>+18.4% este mes</span>
              </span>
            </div>
            {/* Gráfico vectorial simple */}
            <div className="h-24 flex items-end gap-2 pt-4 px-2 border-b border-border/40">
              <div className="flex-1 bg-primary/20 hover:bg-primary/40 rounded-t h-[40%] transition-all relative group">
                <span className="opacity-0 group-hover:opacity-100 absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-mono bg-popover text-popover-foreground px-1 rounded border">
                  Ene
                </span>
              </div>
              <div className="flex-1 bg-primary/30 hover:bg-primary/50 rounded-t h-[60%] transition-all relative group">
                <span className="opacity-0 group-hover:opacity-100 absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-mono bg-popover text-popover-foreground px-1 rounded border">
                  Feb
                </span>
              </div>
              <div className="flex-1 bg-primary/40 hover:bg-primary/60 rounded-t h-[50%] transition-all relative group">
                <span className="opacity-0 group-hover:opacity-100 absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-mono bg-popover text-popover-foreground px-1 rounded border">
                  Mar
                </span>
              </div>
              <div className="flex-1 bg-primary hover:bg-primary/90 rounded-t h-[85%] transition-all relative group">
                <span className="opacity-0 group-hover:opacity-100 absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-mono bg-popover text-popover-foreground px-1 rounded border">
                  Abr
                </span>
              </div>
            </div>
          </div>
        )}

        {type === 'chatbot' && (
          <div className="space-y-2 text-xs">
            <div className="flex items-start gap-2 max-w-[85%]">
              <div className="p-1.5 rounded-full bg-primary/10 text-primary shrink-0">
                <User className="h-3.5 w-3.5" />
              </div>
              <div className="p-2.5 rounded-lg bg-muted text-foreground">
                ¿Cuál es la factura pendiente más antigua registrada?
              </div>
            </div>
            <div className="flex items-start gap-2 max-w-[85%] ml-auto flex-row-reverse">
              <div className="p-1.5 rounded-full bg-primary text-primary-foreground shrink-0">
                <Bot className="h-3.5 w-3.5" />
              </div>
              <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/20 text-foreground">
                La factura FAC-9811 de Empresa Alfa S.A.S. por $5,200,000 tiene 45 días de emitida.
              </div>
            </div>
          </div>
        )}

        {type === 'sync' && (
          <div className="p-3 rounded-lg border border-border/60 bg-card space-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-border/40 pb-2">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="font-bold text-foreground">Sincronizador de Excels Bot</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                En Línea
              </span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>Última extracción:</span>
              <span className="font-mono text-foreground">Hace 3 minutos</span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>Registros validados:</span>
              <span className="font-mono text-foreground">148 facturas</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
