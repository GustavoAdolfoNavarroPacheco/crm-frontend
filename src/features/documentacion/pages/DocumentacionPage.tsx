import React, { useState, useMemo } from 'react';
import { docSections, DocSection } from '../data/docData';
import { DocSectionCard } from '../components/DocSectionCard';
import {
  BookOpen,
  Search,
  Building2,
  FolderKanban,
  Receipt,
  BarChart3,
  Users,
  Cpu,
  Printer,
  Sparkles,
  CheckCircle2,
  Info,
  Shield,
  HelpCircle,
  X,
  Layers,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const DocumentacionPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<string>('todos');

  // Mapeo de iconos dinámicos según el nombre registrado en docData
  const getCategoryIcon = (iconName: string) => {
    switch (iconName) {
      case 'Building2':
        return Building2;
      case 'FolderKanban':
        return FolderKanban;
      case 'Receipt':
        return Receipt;
      case 'BarChart3':
        return BarChart3;
      case 'Users':
        return Users;
      case 'Cpu':
        return Cpu;
      default:
        return BookOpen;
    }
  };

  // Filtrado en tiempo real por búsqueda y por categoría
  const filteredSections = useMemo(() => {
    return docSections.filter((section) => {
      const matchesCategory = activeCategory === 'todos' || section.id === activeCategory;

      if (!searchTerm.trim()) return matchesCategory;

      const query = searchTerm.toLowerCase();
      const matchesTitle = section.title.toLowerCase().includes(query);
      const matchesSummary = section.summary.toLowerCase().includes(query);
      const matchesSubsections = section.subsections.some(
        (sub) =>
          sub.title.toLowerCase().includes(query) ||
          sub.description.toLowerCase().includes(query) ||
          sub.steps?.some((step) => step.title.toLowerCase().includes(query) || step.description.toLowerCase().includes(query))
      );

      return matchesCategory && (matchesTitle || matchesSummary || matchesSubsections);
    });
  }, [searchTerm, activeCategory]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner Principal estilo Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-r from-card via-card/90 to-background p-6 md:p-8 shadow-sm">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-bold text-primary">
              <BookOpen className="h-3.5 w-3.5" />
              <span>Centro de Documentación Oficial</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-foreground tracking-tight">
              Guía de Funcionamiento del Sistema
            </h1>
            <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
              Manual técnico y operativo detallado sobre el uso de la plataforma, arquitectura de automatización de datos, módulos de proyectos, facturación, cartera y analítica avanzada.
            </p>
          </div>

          {/* Acciones superiores (Imprimir / Descargar) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border bg-card text-foreground hover:bg-muted text-xs font-semibold shadow-2xs transition-colors"
              title="Imprimir o guardar como PDF"
            >
              <Printer className="h-4 w-4 text-primary" />
              <span>Imprimir / PDF</span>
            </button>
          </div>
        </div>

        {/* Buscador Dinámico */}
        <div className="mt-6 pt-6 border-t border-border/60 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-8 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por módulo, término clave (ej: facturación, bot, cartera, nit)..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-border/80 bg-background text-xs md:text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                title="Limpiar búsqueda"
                aria-label="Limpiar búsqueda"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Indicadores rápidos de cobertura */}
          <div className="md:col-span-4 flex items-center justify-around text-xs bg-muted/40 p-2 rounded-xl border border-border/40">
            <div className="text-center">
              <span className="text-[10px] text-muted-foreground block">Secciones</span>
              <span className="font-bold text-foreground">{docSections.length} Módulos</span>
            </div>
            <div className="h-6 w-px bg-border/60" />
            <div className="text-center">
              <span className="text-[10px] text-muted-foreground block">Formato</span>
              <span className="font-bold text-foreground">100% Vectorial</span>
            </div>
          </div>
        </div>
      </div>

      {/* Selector de Categorías / Filtros Rápidos */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveCategory('todos')}
          className={cn(
            'px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all duration-200 flex items-center gap-1.5 border',
            activeCategory === 'todos'
              ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
              : 'bg-card border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted'
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Todos los Módulos</span>
        </button>

        {docSections.map((sec) => {
          const IconComp = getCategoryIcon(sec.iconName);
          const isSelected = activeCategory === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveCategory(sec.id)}
              className={cn(
                'px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all duration-200 flex items-center gap-1.5 border',
                isSelected
                  ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                  : 'bg-card border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted'
              )}
            >
              <IconComp className="h-3.5 w-3.5" />
              <span>{sec.shortTitle}</span>
            </button>
          );
        })}
      </div>

      {/* Listado de Secciones de Documentación */}
      <div className="space-y-6">
        {filteredSections.length > 0 ? (
          filteredSections.map((section) => (
            <DocSectionCard key={section.id} section={section} defaultExpanded={true} />
          ))
        ) : (
          <div className="p-12 text-center rounded-xl border border-border bg-card space-y-3">
            <div className="p-3 rounded-full bg-muted w-fit mx-auto text-muted-foreground">
              <Search className="h-6 w-6" />
            </div>
            <h4 className="text-base font-bold text-foreground">No se encontraron resultados</h4>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              No hay coincidencias para el término "{searchTerm}". Intente con palabras como "factura", "empresa", "proyecto" o "cartera".
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setActiveCategory('todos');
              }}
              className="px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-semibold"
            >
              Limpiar Filtros
            </button>
          </div>
        )}
      </div>

      {/* Footer Informativo de Seguridad */}
      <div className="p-4 rounded-xl border border-border/60 bg-muted/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-primary shrink-0" />
          <span>Sistema de Automatización y Seguimiento - Documentación Interna confidencial.</span>
        </div>
        <div className="font-mono text-[11px]">Versión 1.0.0</div>
      </div>
    </div>
  );
};

export default DocumentacionPage;
