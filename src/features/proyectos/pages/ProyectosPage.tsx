import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Download, Briefcase, Building2, Activity, DollarSign, Layers, Tag, Archive, Eye, EyeOff, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { ProyectoDialog } from '@/features/proyectos/components/ProyectoDialog';
import { useData } from '@/contexts/DataContext';
import { Proyecto, ColumnConfig, EstadoProyecto } from '@/types';
import { getEstadoProyectoConfig } from '@/features/proyectos/data/estadosProyecto';
import * as XLSX from 'xlsx';
import { cn } from '@/lib/utils';
import { useProyectoStats } from '@/features/proyectos/hooks/useProyectStats';
import { useAuth } from '@/contexts/AuthContext';
import { TEXT_LIMITS } from '@/lib/validation';
import { StickyToolbar } from '@/components/shared/StickyToolbar';

// Colores diferenciados por estado: "cerrado" (ganado) usa azul para distinguirlo
// claramente de "perdido" (rojo/rosa) y "cancelado" (gris) — antes los tres se veían
// idénticos (el mismo gris neutro), imposibles de distinguir de un vistazo en la tabla.
const estadoColors: Record<EstadoProyecto, string> = {
  activo: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  pausado: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  cerrado: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  perdido: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  perdida: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  cancelado: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  cancelada: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  archivado: 'bg-muted text-muted-foreground border-border',
  archivada: 'bg-muted text-muted-foreground border-border',
};

const estadoIndicatorColors: Record<EstadoProyecto, string> = {
  activo: 'bg-emerald-500',
  pausado: 'bg-amber-500',
  cerrado: 'bg-blue-500',
  perdido: 'bg-rose-500',
  perdida: 'bg-rose-500',
  cancelado: 'bg-slate-500',
  cancelada: 'bg-slate-500',
  archivado: 'bg-muted-foreground/50',
  archivada: 'bg-muted-foreground/50',
};

const faseLabels: Record<string, string> = {
  trazabilidad: 'Trazabilidad',
  identificacion: 'Identificación',
  alcances: 'Alcances',
  propuesta: 'Propuesta',
  cierre: 'Cierre',
  kickoff: 'Kick Off',
  factura1: 'Factura 1',
  entrega1: 'Entrega 1',
  factura2: 'Factura 2',
  entrega2: 'Entrega 2',
  factura3: 'Factura 3',
  entrega3: 'Entrega 3',
};

export default function ProyectosPage() {
  const navigate = useNavigate();
  const { proyectos, empresas, categorias, updateProyecto, deleteProyecto } = useData();
  const { isCotizador, canModify } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProyecto, setEditingProyecto] = useState<Proyecto | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const { stats } = useProyectoStats();

  const filteredProyectos = useMemo(() => {
    let result = proyectos.filter(p => {
      const estado = p.estado?.toLowerCase() || '';
      const isArchived = estado.includes('archivado') ||
                         estado.includes('archivada') ||
                         estado.includes('perdido') ||
                         estado.includes('perdida') ||
                         estado.includes('cancelado') ||
                         estado.includes('cancelada');

      return showArchived ? isArchived : !isArchived;
    });
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      result = result.filter(p => p.nombre.toLowerCase().includes(term));
    }
    return result;
  }, [proyectos, showArchived, searchTerm]);

  // Archivar automáticamente proyectos perdidos o cancelados en la base de datos
  useEffect(() => {
    const aArchivar = proyectos.filter(p => {
      const estado = p.estado?.toLowerCase() || '';
      return estado.includes('perdido') || 
             estado.includes('perdida') || 
             estado.includes('cancelado') || 
             estado.includes('cancelada');
    });
    
    if (aArchivar.length > 0) {
      aArchivar.forEach(p => {
        updateProyecto(p.id, { estado: 'archivado' });
      });
    }
  }, [proyectos, updateProyecto]);

  const getEmpresaNombre = (empresaId: string) => {
    return empresas.find(e => e.id === empresaId)?.nombre || '-';
  };

  const getCategoriaNombre = (categoriaId: string) => {
    return categorias.find(c => c.id === categoriaId)?.nombre || '-';
  };

  const calcularMargen = (proyecto: Proyecto) => {
    const year = new Date().getFullYear().toString();
    const sumProyeccion = Object.values(proyecto.proyeccion?.[year] || {}).reduce((sum: number, val) => sum + (val as number), 0);
    const valorTotal = proyecto.valorFinal || proyecto.valorAproximado || sumProyeccion;
    if (!valorTotal || !proyecto.costo) return 0;
    return Math.round(((valorTotal - proyecto.costo) / valorTotal) * 100);
  };

  const getCotizacionStatus = (proyecto: Proyecto) => {
    switch (proyecto.estadoCotizacion) {
      case 'cotizado':
        return { label: 'Cotizado', color: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30', dot: 'bg-emerald-500' };
      case 'en_proceso':
        return { label: 'En Proceso', color: 'bg-primary/15 text-primary border-primary/30', dot: 'bg-primary' };
      case 'solo_estructura':
        return { label: 'Solo Estructura', color: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30', dot: 'bg-violet-500' };
      case 'sin_cotizar':
      default:
        return { label: 'Sin Cotizar', color: 'bg-muted text-muted-foreground border-border', dot: 'bg-muted-foreground' };
    }
  };

  let columns: ColumnConfig<Proyecto>[] = [
    {
      key: 'empresaId',
      header: (
        <span className="flex items-center gap-2">
          <Building2 className="h-3.5 w-3.5 opacity-70" />
          Empresa
        </span>
      ),
      headerLabel: 'Empresa',
      render: (value) => getEmpresaNombre(value),
    },
    {
      key: 'nombre',
      header: (
        <span className="flex items-center gap-2">
          <Briefcase className="h-3.5 w-3.5 opacity-70" />
          Nombre
        </span>
      ),
      headerLabel: 'Nombre',
      editable: canModify
    },
    {
      key: 'categoriaId',
      header: (
        <span className="flex items-center gap-2">
          <Tag className="h-3.5 w-3.5 opacity-70" />
          Categoría
        </span>
      ),
      headerLabel: 'Categoría',
      render: (value) => getCategoriaNombre(value),
    },
    {
      key: 'estado',
      header: (
        <span className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 opacity-70" />
          Estado
        </span>
      ),
      headerLabel: 'Estado',
      // Ancho fijo para la etiqueta más larga ("1. Identificación"): la columna mide lo mismo sea
      // cual sea el estado y ninguna etiqueta se parte en dos líneas.
      width: '170px',
      render: (value: EstadoProyecto) => {
        const config = getEstadoProyectoConfig(value);
        return (
          <Badge
            className={cn(config.badgeColor, "px-2 py-0.5 rounded-full font-semibold flex items-center gap-1.5 w-fit whitespace-nowrap")}
            variant="outline"
          >
            <div className={cn("h-1.5 w-1.5 rounded-full", config.dotColor)} />
            {config.label}
          </Badge>
        );
      },
    },
    {
      key: 'cotizacion', // Dummy key for semaforo
      header: 'Est. Cotización',
      render: (_, row: Proyecto) => {
        const status = getCotizacionStatus(row);
        return (
          <Badge className={cn("px-2 font-bold", status.color)} variant="outline">
            <div className={cn("h-2 w-2 rounded-full mr-1.5", status.dot)} />
            {status.label}
          </Badge>
        );
      }
    },
    {
      key: 'valorTotal',
      header: (
        <span className="flex items-center gap-2">
          <DollarSign className="h-3.5 w-3.5 opacity-70" />
          Valor Total
        </span>
      ),
      headerLabel: 'Valor Total',
      render: (_, row) => {
        const year = new Date().getFullYear().toString();
        const sumProyeccion = Object.values(row.proyeccion?.[year] || {}).reduce((sum: number, val) => sum + (val as number), 0);
        const valorBase = row.valorFinal > 0 ? row.valorFinal : (row.valorAproximado || 0);
        const valor = valorBase > 0 ? valorBase : sumProyeccion;
        return <span className="font-semibold text-foreground">${(valor || 0).toLocaleString('es-CO')}</span>;
      },
    },
    {
      key: 'porcentajeCierre',
      header: '% Cierre',
      editable: canModify,
      type: 'percentage',
      format: (value) => value ? `${value}%` : '-',
    },
    {
      key: 'costo',
      header: 'Costo',
      format: (value) => `$${(value || 0).toLocaleString('es-CO')}`,
      editable: canModify,
      type: 'number',
    },
    {
      key: 'margen',
      header: '% Margen',
      render: (_, row) => {
        const margen = calcularMargen(row);
        return (
          <span className={cn(
            "font-bold",
            margen > 30 ? "text-blue-500" : margen > 15 ? "text-blue-400" : "text-muted-foreground"
          )}>
            {margen}%
          </span>
        );
      },
    },
    {
      key: 'etapaActual',
      header: (
        <span className="flex items-center gap-2">
          <Layers className="h-3.5 w-3.5 opacity-70" />
          Etapa
        </span>
      ),
      headerLabel: 'Etapa',
      render: (_, row) => row.etapaGuardada || row.etapaActual
    },
    {
      key: 'faseActual',
      header: 'Fase',
      render: (_, row) => {
        const fase = row.faseGuardada || row.faseActual;
        return <span className="text-muted-foreground italic">{faseLabels[fase] || fase}</span>;
      },
    },
  ];

  if (isCotizador) {
    // Hide financial columns for Cotizador (they only care about making the cost structure, or they care but the user requested ONLY seeing projects)
    // Actually let's just make sure the Semaforo is visible, it's injected above.
  }

  const handleRowClick = (proyecto: Proyecto) => {
    navigate(`/fullservice/proyectos/${proyecto.id}/seguimiento`);
  };

  const handleEdit = (proyecto: Proyecto) => {
    setEditingProyecto(proyecto);
    setDialogOpen(true);
  };

  const handleDelete = (proyecto: Proyecto) => {
    deleteProyecto(proyecto.id);
  };

  const handleCellEdit = (rowId: string, key: string, value: any) => {
    updateProyecto(rowId, { [key]: value });
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingProyecto(null);
  };

  const handleExportExcel = () => {
    const dataToExport = proyectos.map(proyecto => ({
      'Nombre': proyecto.nombre,
      'Empresa': getEmpresaNombre(proyecto.empresaId),
      'Categoría': getCategoriaNombre(proyecto.categoriaId),
      'Estado': proyecto.estado,
      'Valor Total': proyecto.valorFinal || proyecto.valorAproximado,
      '% Cierre': `${proyecto.porcentajeCierre || 0}%`,
      'Costo': proyecto.costo,
      'Margen': `${calcularMargen(proyecto)}%`,
      'Etapa': proyecto.etapaActual,
      'Fase': faseLabels[proyecto.faseActual] || proyecto.faseActual,
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Proyectos");
    XLSX.writeFile(wb, `Proyectos_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="flex flex-col h-full gap-4 min-w-fit">
      {/* El título "Proyectos" ya no se repite aquí: lo muestra la barra superior (TopNavbar).
          Toolbar unificada en una sola fila, mismo patrón que Empresas: buscador a la
          izquierda (blanco, alto por defecto h-10), acciones a la derecha. */}
      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="relative w-80 max-w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre de proyecto..."
              maxLength={TEXT_LIMITS.busqueda}
              className="pl-9 bg-card"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={showArchived ? "secondary" : "outline"}
              onClick={() => setShowArchived(!showArchived)}
              className={cn(showArchived ? "bg-accent text-accent-foreground border-border" : "bg-card")}
            >
              {showArchived ? <Activity className="h-4 w-4 mr-2" /> : <Archive className="h-4 w-4 mr-2" />}
              {showArchived ? 'Ver Proyectos Activos' : 'Ver Proyectos Archivados'}
            </Button>
            <Button variant="outline" className="bg-card" onClick={handleExportExcel}>
              <Download className="h-4 w-4 mr-2" />
              Exportar Excel
            </Button>
            {canModify && (
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Nuevo Proyecto
              </Button>
            )}
          </div>
        </div>
      </StickyToolbar>

      <div className="flex-1 min-h-0">
        <ExcelTable
          data={filteredProyectos}
          columns={columns}
          onRowClick={handleRowClick}
          onEdit={canModify ? handleEdit : undefined}
          onDelete={canModify ? handleDelete : undefined}
          deleteConfirmTitle="Eliminar proyecto"
          deleteConfirmDescription={(proyecto) => `¿Está seguro de eliminar el proyecto "${proyecto.nombre}"?`}
          onCellEdit={canModify ? handleCellEdit : undefined}
          getRowIndicatorColor={(row) => estadoIndicatorColors[row.estado] || 'bg-muted-foreground'}
          headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
          headerInverted
        />
      </div>

      <ProyectoDialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        proyecto={editingProyecto}
      />
    </div>
  );
}
