import { useState, useMemo } from 'react';
import { Proyecto, CotizacionItem, EstadoCotizacion } from '@/types';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, Trash2, Save, ChevronDown, ChevronRight, Calculator, FilePlus, FolderPlus, Clock, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FileDown, Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { TEXT_LIMITS, NUMERIC_LIMITS, clampNumber } from '@/lib/validation';
import { CONTROL_AREA } from '@/components/shared/formulario/estilos';

interface FaseCotizacionProps {
  proyecto: Proyecto;
}

const CARGA_LABORAL = 1.405; // 1 + 0.18 + 0.225
const HORAS_MENSUALES = 156.36923076923077;
const JORNADA = 8;
const HOUR_FACTOR = 1 / JORNADA;
const COSTOS_FIJOS = 520000;
const SALARIO_MINIMO = 1750905;
const AUXILIO_TRANSPORTE = 249095;
const MONTH_COLS = Array.from({ length: 12 }, (_, i) => `M${i + 1}`);

const ROLES_COTIZACION = [
  { id: 'DB', label: 'DB', fullLabel: 'DB, Lider, Arquitecto, Scrum', basico: 6480000, bono: 1080000, otros: 0 },
  { id: 'UX', label: 'UX', fullLabel: 'Diseño UI/UX', basico: 3240000, bono: 540000, otros: 0 },
  { id: 'FM', label: 'FM', fullLabel: 'FrontEnd Medium', basico: 3240000, bono: 540000, otros: 0 },
  { id: 'BS', label: 'BS', fullLabel: 'BackEnd Senior', basico: 4320000, bono: 1620000, otros: 0 },
  { id: 'BM', label: 'BM', fullLabel: 'BackEnd Semi-Senior', basico: 3780000, bono: 1080000, otros: 0 },
  { id: 'QA', label: 'QA', fullLabel: 'QA, Test', basico: 2700000, bono: 1080000, otros: 54000 },
  { id: 'IM', label: 'IM', fullLabel: 'Implementación, Capacitación', basico: 2700000, bono: 1080000, otros: 0 },
  { id: 'MS', label: 'MS', fullLabel: 'Mobile Semi-Senior', basico: 8100000, bono: 2160000, otros: 132000 },
  { id: 'MM', label: 'MM', fullLabel: 'Mobile Medium', basico: 3240000, bono: 1080000, otros: 132000 },
  { id: 'IA', label: 'IA', fullLabel: 'BackEnd IA', basico: 3240000, bono: 1080000, otros: 0 },
];

const getValorHora = (roleId: string) => {
  const role = ROLES_COTIZACION.find(r => r.id === roleId);
  if (!role) return 0;

  const aplicaAuxilio = role.basico <= (SALARIO_MINIMO * 2);
  const valorAuxilio = aplicaAuxilio ? AUXILIO_TRANSPORTE : 0;

  const costoMensual = (role.basico * CARGA_LABORAL) + role.bono + role.otros + COSTOS_FIJOS + valorAuxilio;
  return costoMensual / HORAS_MENSUALES;
};

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(value);
};

export function FaseCotizacion({ proyecto }: FaseCotizacionProps) {
  const { updateProyecto, empresas } = useData();
  const { isCotizador, canModify } = useAuth();
  const { toast } = useToast();

  const canEditRolesAndPhases = canModify || isCotizador;
  const [items, setItems] = useState<CotizacionItem[]>(() => {
    if (proyecto.cotizacion && proyecto.cotizacion.length > 0) return proyecto.cotizacion;
    return [
      { id: Math.random().toString(36).substr(2, 9), nombre: 'Estructura del proyecto', fase: '1', isOpen: true, dias: {}, children: [] },
      { id: Math.random().toString(36).substr(2, 9), nombre: 'UX y esquema del proyecto', fase: '2', isOpen: true, dias: {}, children: [] },
      { id: Math.random().toString(36).substr(2, 9), nombre: 'Implementación y entrega del sistema', fase: '3', isOpen: true, dias: {}, children: [] },
      { id: Math.random().toString(36).substr(2, 9), nombre: 'Estructura del agente IA', fase: '4', isOpen: true, dias: {}, children: [] },
      { id: Math.random().toString(36).substr(2, 9), nombre: 'QA General', fase: '5', isOpen: true, dias: {}, children: [] },
    ];
  });
  const [margen, setMargen] = useState<number>(proyecto.margenCotizacion || 40);
  // Texto del campo Margen mientras se escribe: puede quedar vacío (antes el 0 no se podía borrar
  // porque el campo convertía "" en 0 al instante). Al salir vacío, vuelve al margen vigente.
  const [margenTexto, setMargenTexto] = useState(String(proyecto.margenCotizacion || 40));
  const [observaciones, setObservaciones] = useState(proyecto.observacionesCotizacion || '');

  // PDF Export States
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportUnit, setExportUnit] = useState<'dias' | 'horas'>('dias');
  const [selectedExportItems, setSelectedExportItems] = useState<string[]>([]);
  const [viewUnit, setViewUnit] = useState<'dias' | 'horas'>('dias');
  const [estadoCotizacion, setEstadoCotizacion] = useState<EstadoCotizacion>(proyecto.estadoCotizacion || 'sin_cotizar');
  const [isSaving, setIsSaving] = useState(false);

  const HOUR_FACTOR = 0.175;

  const rolesValorHora = useMemo(() => {
    const map: Record<string, number> = {};
    ROLES_COTIZACION.forEach(r => {
      map[r.id] = getValorHora(r.id);
    });
    return map;
  }, []);

  const handleAddItem = (parentId: string | null = null) => {
    const newItem: CotizacionItem = {
      id: Math.random().toString(36).substr(2, 9),
      nombre: 'Nuevo Elemento',
      fase: '',
      dias: {},
      children: [],
      isOpen: true,
    };

    if (!parentId) {
      setItems([...items, newItem]);
      return;
    }

    const addChildDeep = (nodes: CotizacionItem[]): CotizacionItem[] => {
      return nodes.map(node => {
        if (node.id === parentId) {
          return {
            ...node,
            isOpen: true,
            children: [...(node.children || []), newItem]
          };
        }
        if (node.children) {
          return { ...node, children: addChildDeep(node.children) };
        }
        return node;
      });
    };

    setItems(addChildDeep(items));
  };

  const handleRemoveItem = (idToRemove: string) => {
    const removeDeep = (nodes: CotizacionItem[]): CotizacionItem[] => {
      return nodes.filter(node => node.id !== idToRemove).map(node => {
        if (node.children) {
          return { ...node, children: removeDeep(node.children) };
        }
        return node;
      });
    };
    setItems(removeDeep(items));
  };

  const handleUpdateItem = (id: string, field: string, value: string | number | boolean) => {
    const updateDeep = (nodes: CotizacionItem[]): CotizacionItem[] => {
      return nodes.map(node => {
        if (node.id === id) {
          if (ROLES_COTIZACION.some(r => r.id === field)) {
            let numValue = typeof value === 'string' ? parseFloat(value) || 0 : typeof value === 'number' ? value : 0;

            // Si la unidad de vista es horas, convertimos a días antes de guardar
            if (viewUnit === 'horas') {
              numValue = numValue * HOUR_FACTOR;
            }
            // Tope de seguridad: sin esto se podía teclear cualquier cantidad de días/horas por
            // rol (p. ej. un cero de más por error), inflando el costo calculado sin ningún
            // aviso.
            numValue = clampNumber(numValue, 0, NUMERIC_LIMITS.cantidadMaximo);

            return {
              ...node,
              dias: {
                ...node.dias,
                [field]: numValue
              }
            };
          }
          return { ...node, [field]: value };
        }
        if (node.children) {
          return { ...node, children: updateDeep(node.children) };
        }
        return node;
      });
    };
    setItems(updateDeep(items));
  };

  const handleUpdateMonth = (id: string, month: string) => {
    if (!canEditRolesAndPhases) return;
    const updateDeep = (nodes: CotizacionItem[]): CotizacionItem[] => {
      return nodes.map(node => {
        if (node.id === id) {
          const newMeses = { ...(node.meses || {}) };
          newMeses[month] = !newMeses[month];
          return { ...node, meses: newMeses };
        }
        if (node.children) {
          return { ...node, children: updateDeep(node.children) };
        }
        return node;
      });
    };
    setItems(updateDeep(items));
  };

  const calcNodeStats = (node: CotizacionItem): { costo: number, totalesRoles: Record<string, number>, totalDias: number } => {
    let costoPropio = 0;
    let totalDiasPropio = 0;
    const totalesRoles: Record<string, number> = {};
    
    ROLES_COTIZACION.forEach(rol => {
      const d = node.dias?.[rol.id] || 0;
      totalesRoles[rol.id] = d;
      totalDiasPropio += d;
      if (d > 0) costoPropio += d * JORNADA * rolesValorHora[rol.id];
    });

    let costoAcumulado = costoPropio;
    let totalDiasAcumulado = totalDiasPropio;

    // Children cost
    if (node.children) {
      node.children.forEach(child => {
        const childStats = calcNodeStats(child);
        costoAcumulado += childStats.costo;
        totalDiasAcumulado += childStats.totalDias;
        ROLES_COTIZACION.forEach(rol => {
          totalesRoles[rol.id] += childStats.totalesRoles[rol.id];
        });
      });
    }

    return { costo: costoAcumulado, totalesRoles, totalDias: totalDiasAcumulado };
  };

  const totales = useMemo(() => {
    let totalCosto = 0;
    const totalesRoles: Record<string, number> = {};

    ROLES_COTIZACION.forEach(rol => totalesRoles[rol.id] = 0);

    items.forEach(item => {
      const stats = calcNodeStats(item);
      totalCosto += stats.costo;
      ROLES_COTIZACION.forEach(rol => {
        totalesRoles[rol.id] += stats.totalesRoles[rol.id];
      });
    });

    // Precio estimado = Coste Total / (1 - Margen / 100)
    const factorMargen = 1 - (margen / 100);
    const precioEstimado = factorMargen > 0 ? totalCosto / factorMargen : 0;

    return {
      totalCosto,
      precioEstimado,
      totalesRoles
    };
  }, [items, rolesValorHora, margen]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateProyecto(proyecto.id, {
        cotizacion: items,
        margenCotizacion: margen,
        observacionesCotizacion: observaciones,
        estadoCotizacion
      });
      toast({
        title: 'Cotización guardada',
        description: 'Se han actualizado los datos correctamente.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo guardar la cotización.',
        variant: 'destructive'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const getFlattenedRows = (nodes: CotizacionItem[], level = 0): (CotizacionItem & { level: number })[] => {
    let result: any[] = [];
    nodes.forEach(node => {
      result.push({ ...node, level });
      if (node.isOpen !== false && node.children && node.children.length > 0) {
        result = result.concat(getFlattenedRows(node.children, level + 1));
      }
    });
    return result;
  };

  const flattenedRows = getFlattenedRows(items);

  const openExportModal = () => {
    setExportUnit(viewUnit); // Sync with current view unit by default
    // Select all top-level items by default
    setSelectedExportItems(items.map(i => i.id));
    setIsExportModalOpen(true);
  };

  const generatePDF = async (filteredItemIds?: string[], unit: 'dias' | 'horas' = 'dias') => {
    const doc = new jsPDF();
    const factorMargen = 1 - (margen / 100);

    // Filter items if requested
    let rowsToExport = flattenedRows;
    if (filteredItemIds && filteredItemIds.length > 0) {
      // Find the items and their descendants
      const selectedTopLevel = items.filter(i => filteredItemIds.includes(i.id));
      rowsToExport = getFlattenedRows(selectedTopLevel);
    }
    
    // Recalculate totals for the PDF based only on selected items
    let filteredTotalCosto = 0;
    const calculateFilteredCosto = (nodes: CotizacionItem[]) => {
      let total = 0;
      nodes.forEach(node => {
        if (filteredItemIds ? filteredItemIds.includes(node.id) : true) {
          const stats = calcNodeStats(node);
          total += stats.costo;
        }
      });
      return total;
    };
    const exportTotalCosto = filteredItemIds 
      ? calculateFilteredCosto(items.filter(i => filteredItemIds.includes(i.id)))
      : totales.totalCosto;
      
    const exportPrecioVenta = exportTotalCosto / factorMargen;

    // Colors
    const DARK_BLUE = [30, 58, 138]; // #1e3a8a
    const TEXT_GRAY = [60, 60, 60];
    const LIGHT_GRAY = [245, 247, 250];
    const ACCENT_BLUE = [59, 130, 246];

    // --- HEADER: BRANDING ---
    // Dark Blue Accent Bar at the top
    doc.setFillColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
    doc.rect(0, 0, 210, 15, 'F');

    // Logo
    const logoUrl = '/logo.png';
    const img = new Image();
    img.src = logoUrl;
    await new Promise((resolve) => {
      img.onload = resolve;
      img.onerror = resolve;
    });

    const logoMaxWidth = 40;
    const logoMaxHeight = 20;
    let logoWidth = logoMaxWidth;
    let logoHeight = img.height > 0 ? (img.height * logoWidth) / img.width : 15;
    if (logoHeight > logoMaxHeight) {
      logoHeight = logoMaxHeight;
      logoWidth = (img.width * logoHeight) / img.height;
    }

    doc.addImage(img, 'PNG', 15, 20, logoWidth, logoHeight);

    // Company Info (Right Aligned in Header Area)
    doc.setTextColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('CAMPUSLANDS S.A.S BIC', 195, 28, { align: 'right' });
    
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('NIT: 901.393.686', 195, 33, { align: 'right' });
    doc.text('Zona Franca Santander, Edificio Zenith, piso 6', 195, 37, { align: 'right' });
    doc.text('Floridablanca, Santander, Colombia', 195, 41, { align: 'right' });

    // Document Title
    doc.setTextColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.text('COTIZACIÓN COMERCIAL', 15, 55);
    
    doc.setDrawColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
    doc.setLineWidth(1.5);
    doc.line(15, 58, 80, 58);

    // --- CLIENT & PROJECT INFO SECTION ---
    const sectionY = 65;
    doc.setFillColor(LIGHT_GRAY[0], LIGHT_GRAY[1], LIGHT_GRAY[2]);
    doc.roundedRect(15, sectionY, 180, 30, 2, 2, 'F');

    // Labels
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
    doc.text('INFORMACIÓN DEL CLIENTE', 25, sectionY + 8);
    doc.text('DETALLES DEL PROYECTO', 110, sectionY + 8);

    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.2);
    doc.line(105, sectionY + 5, 105, sectionY + 25);

    // Values
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(TEXT_GRAY[0], TEXT_GRAY[1], TEXT_GRAY[2]);
    const empresaCliente = empresas.find(e => e.id === proyecto.empresaId);
    doc.text(`Nombre: ${empresaCliente?.nombre || proyecto.empresaNombre || 'N/A'}`, 25, sectionY + 15);
    doc.text(`Fecha: ${new Date().toLocaleDateString('es-CO')}`, 25, sectionY + 20);
    
    doc.text(`Proyecto: ${proyecto.nombre}`, 110, sectionY + 15);
    doc.text(`Moneda: COP`, 110, sectionY + 20);

    // --- TABLE SECTION ---
    const tableStartY = 105;

    // Table Data
    const tableRows = rowsToExport.map(item => {
      const stats = calcNodeStats(item);
      const saleValue = stats.costo / factorMargen;
      const indentation = '  '.repeat(item.level);

      const timeVal = unit === 'horas' ? (stats.totalDias / HOUR_FACTOR) : stats.totalDias;
      const timeLabel = `${timeVal.toFixed(1)} ${unit === 'horas' ? 'h' : 'd'}`;

      const row = [
        `${indentation}${item.nombre}`, 
        item.fase || '-',
        timeLabel
      ];

      // Only show value for top-level modules (level 0)
      row.push(item.level === 0 ? formatCurrency(saleValue) : '-');

      return row;
    });

    const columns = [
      { header: 'Módulo / Tarea', dataKey: 'nombre' },
      { header: 'Fase', dataKey: 'fase' },
      { header: `Tiempo (${unit === 'horas' ? 'H' : 'D'})`, dataKey: 'tiempo' },
      { header: 'Valor', dataKey: 'valor' },
    ];

    // Footer/Totals Data
    const totalCols = columns.length;
    const tableFoot = [
      [
        {
          content: 'TOTAL INVERSIÓN COP',
          colSpan: 3,
          styles: { halign: 'right', fontStyle: 'bold' }
        },
        {
          content: formatCurrency(exportPrecioVenta),
          colSpan: totalCols - 3,
          styles: { halign: 'right', fontStyle: 'bold' }
        }
      ]
    ];

    autoTable(doc, {
      startY: tableStartY,
      head: [columns.map(c => c.header)],
      body: tableRows,
      foot: tableFoot,
      theme: 'grid',
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
        fontSize: 9
      },
      footStyles: {
        fillColor: [240, 245, 255],
        textColor: [30, 58, 138],
        fontSize: 10,
        lineWidth: 0.2
      },
      styles: {
        fontSize: 8,
        cellPadding: 2.5,
        font: 'helvetica',
        lineColor: [200, 200, 200],
        lineWidth: 0.1
      },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { halign: 'center', cellWidth: 12 },
        2: { halign: 'center', cellWidth: 22 },
        3: { halign: 'right', cellWidth: 33 },
      },
      alternateRowStyles: { fillColor: [252, 252, 252] }
    });

    // Final Y position after table
    const finalY = (doc as any).lastAutoTable.finalY + 15;
    let currentY = finalY;

    // Observations Section
    if (observaciones) {
      const obsY = currentY;
      if (obsY < 270) { // Check if it fits on page
        doc.setTextColor(30, 58, 138);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text('OBSERVACIONES Y NOTAS:', 15, obsY);

        doc.setDrawColor(DARK_BLUE[0], DARK_BLUE[1], DARK_BLUE[2]);
        doc.setLineWidth(0.5);
        doc.line(15, obsY + 2, 40, obsY + 2);

        doc.setTextColor(TEXT_GRAY[0], TEXT_GRAY[1], TEXT_GRAY[2]);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        const splitObs = doc.splitTextToSize(observaciones, 180);
        doc.text(splitObs, 15, obsY + 8);
      }
    }

    // Footer Page Number and Note
    doc.setDrawColor(230, 230, 230);
    doc.setLineWidth(0.2);
    doc.line(15, 280, 195, 280);

    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.setFont('helvetica', 'normal');
    doc.text('CAMPUSLANDS S.A.S BIC - Este documento es una cotización formal generada automáticamente.', 15, 285);
    doc.text('Página 1 de 1', 195, 285, { align: 'right' });

    doc.save(`Cotizacion_${proyecto.nombre.replace(/\s+/g, '_')}.pdf`);
  };

  // Estado de la cotización: punto de color + texto (antes emojis).
  const ESTADOS_COTIZACION: { valor: EstadoCotizacion; etiqueta: string; punto: string }[] = [
    { valor: 'sin_cotizar', etiqueta: 'Sin cotizar', punto: 'bg-rose-500' },
    { valor: 'solo_estructura', etiqueta: 'Solo estructura', punto: 'bg-amber-400' },
    { valor: 'en_proceso', etiqueta: 'En proceso', punto: 'bg-orange-500' },
    { valor: 'cotizado', etiqueta: 'Cotizado', punto: 'bg-emerald-500' },
  ];
  // Las opciones "En proceso" y "Cotizado" siguen restringidas a quien tiene acceso total, salvo
  // que el estado actual ya sea uno de ellos (mismo criterio de antes).
  const estadosVisibles = ESTADOS_COTIZACION.filter(
    (e) => (e.valor !== 'en_proceso' && e.valor !== 'cotizado') || canModify || estadoCotizacion === e.valor,
  );

  // Tabla de tiempos: meses con algún módulo asignado y duración (del primer al último mes).
  const indicesMeses = MONTH_COLS.map((m, i) => (flattenedRows.some((r) => r.meses?.[m]) ? i : -1)).filter((i) => i >= 0);
  const duracionMeses = indicesMeses.length > 0 ? indicesMeses[indicesMeses.length - 1] - indicesMeses[0] + 1 : 0;

  return (
    <div className="flex flex-col gap-4">
      {/* ── Cotizador: encabezado, controles y tabla de costos ── */}
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
              <Calculator className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold leading-tight text-foreground">Cotizador</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">Calcula el costo por especialidad y el precio final según el margen.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="h-10 gap-2 bg-card" onClick={() => openExportModal()}>
              <FileDown className="h-4 w-4" />
              Exportar PDF
            </Button>
            <Button variant="outline" onClick={() => handleAddItem(null)} className="h-10 gap-2 bg-card">
              <Plus className="h-4 w-4" />
              Módulo principal
            </Button>
            <Button onClick={handleSave} disabled={isSaving} className="h-10 min-w-[120px] gap-2 shadow-sm">
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isSaving ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </header>

        {/* Controles de la cotización + resumen de precio, en una franja. */}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-border bg-muted/20 px-6 py-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Estado</span>
              <Select value={estadoCotizacion} onValueChange={(val: EstadoCotizacion) => setEstadoCotizacion(val)}>
                <SelectTrigger className="h-10 w-48 bg-card font-medium" aria-label="Estado de la cotización">
                  <SelectValue placeholder="Estado…" />
                </SelectTrigger>
                <SelectContent>
                  {estadosVisibles.map((e) => (
                    <SelectItem key={e.valor} value={e.valor}>
                      <span className="flex items-center gap-2">
                        <span className={cn('h-2 w-2 shrink-0 rounded-full', e.punto)} aria-hidden="true" />
                        {e.etiqueta}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Unidad</span>
              {/* Días / Horas: el fondo se desliza a la opción elegida. */}
              <div role="radiogroup" aria-label="Unidad de tiempo" className="relative grid h-10 w-40 grid-cols-2 rounded-lg border border-border bg-card p-1">
                <span
                  aria-hidden="true"
                  className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-primary/10 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
                  style={{ transform: viewUnit === 'horas' ? 'translateX(100%)' : 'none' }}
                />
                {(['dias', 'horas'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    role="radio"
                    aria-checked={viewUnit === u}
                    onClick={() => setViewUnit(u)}
                    className={cn(
                      'relative z-10 rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      viewUnit === u ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {u === 'dias' ? 'Días' : 'Horas'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cotizacion-margen" className="text-xs font-medium text-muted-foreground">Margen</label>
              <div className="relative w-28">
                <Input
                  id="cotizacion-margen"
                  // Texto con teclado numérico en vez de type="number": se puede borrar por completo
                  // y la rueda del mouse no cambia el valor al desplazar la página.
                  type="text"
                  inputMode="numeric"
                  value={margenTexto}
                  onChange={(e) => {
                    const limpio = e.target.value.replace(/[^\d]/g, '').slice(0, 2);
                    setMargenTexto(limpio);
                    if (limpio !== '') setMargen(clampNumber(parseInt(limpio, 10), 0, 99));
                  }}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={() => setMargenTexto(String(margen))}
                  className="h-10 bg-card pr-8 text-right font-semibold tabular-nums"
                  disabled={!canEditRolesAndPhases}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
            </div>
          </div>

          {/* Resumen: lo mismo que el pie de la tabla, siempre a la vista. */}
          <dl className="flex items-end gap-6">
            <div className="text-right">
              <dt className="text-xs text-muted-foreground">Costo interno</dt>
              <dd className="text-lg font-semibold tabular-nums text-foreground">{formatCurrency(totales.totalCosto)}</dd>
            </div>
            <div className="text-right">
              <dt className="text-xs text-muted-foreground">Precio sugerido</dt>
              <dd className="text-lg font-semibold tabular-nums text-primary">{formatCurrency(totales.precioEstimado)}</dd>
            </div>
          </dl>
        </div>

        {/* Tabla de costos: misma estructura; solo ajustes visuales. */}
        <div className="p-4">
      <div className="flex-1 overflow-auto rounded-lg border border-border relative">
        <Table>
          <TableHeader className="bg-muted/60 sticky top-0 z-10">
            <TableRow>
              <TableHead className="w-[350px] align-middle border-r text-xs font-semibold text-muted-foreground">Nombre de tarea / módulo</TableHead>
              {ROLES_COTIZACION.map(rol => (
                <TableHead
                  key={rol.id}
                  className="bg-primary text-primary-foreground text-center w-14 px-1 text-xs font-semibold border-r border-primary-foreground/15"
                  title={rol.fullLabel}
                >
                  {rol.label}
                </TableHead>
              ))}
              <TableHead className="w-24 text-center align-middle border-l text-xs font-semibold text-muted-foreground">Fase</TableHead>
              <TableHead className="w-32 text-right align-middle border-l text-xs font-semibold text-muted-foreground">Costo COP</TableHead>
              <TableHead className="w-24 text-center align-middle border-l text-xs font-semibold text-muted-foreground">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {flattenedRows.map((item) => {
              const hasChildren = item.children && item.children.length > 0;
              const stats = calcNodeStats(item);
              const paddingLeft = item.level * 24 + 10;

              return (
                <TableRow key={item.id} className={cn('group transition-colors hover:bg-muted/30', hasChildren && 'bg-muted/20')}>
                  <TableCell className="p-2" style={{ paddingLeft: `${paddingLeft}px` }}>
                    <div className="flex items-center gap-2">
                      {hasChildren ? (
                        <button
                          onClick={() => handleUpdateItem(item.id, 'isOpen', !item.isOpen)}
                          className="h-5 w-5 rounded hover:bg-muted flex items-center justify-center shrink-0"
                          aria-label={item.isOpen ? 'Contraer' : 'Expandir'}
                        >
                          {item.isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </button>
                      ) : (
                        <div className="h-5 w-5 shrink-0" />
                      )}
                      <Input
                        value={item.nombre}
                        onChange={(e) => handleUpdateItem(item.id, 'nombre', e.target.value)}
                        maxLength={TEXT_LIMITS.titulo}
                        className={`h-8 w-full border-0 focus-visible:ring-1 focus-visible:ring-primary/40 bg-transparent px-1 ${hasChildren ? 'font-semibold' : 'font-medium'}`}
                        placeholder="Nombre..."
                      />
                    </div>
                  </TableCell>

                  {ROLES_COTIZACION.map(rol => {
                    const storedVal = item.dias?.[rol.id] || 0;
                    const displayVal = viewUnit === 'horas' ? (storedVal / HOUR_FACTOR) : storedVal;

                    return (
                      <TableCell key={rol.id} className="p-2 text-center px-1">
                        <Input
                          type="number"
                          step="0.1"
                          min="0"
                          max={NUMERIC_LIMITS.cantidadMaximo}
                          disabled={!canEditRolesAndPhases}
                          value={displayVal > 0 ? parseFloat(displayVal.toFixed(2)) : ''}
                          onChange={(e) => handleUpdateItem(item.id, rol.id, e.target.value)}
                          aria-label={`${rol.fullLabel} · ${item.nombre || 'sin nombre'}`}
                          className={`h-8 w-12 text-center mx-auto tabular-nums transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus-visible:ring-1 focus-visible:ring-primary/50 ${storedVal > 0 ? 'bg-primary/10 border-primary/30 font-semibold text-primary' : 'bg-card border-dashed border-border hover:border-primary/40'}`}
                        />
                      </TableCell>
                    );
                  })}

                  <TableCell className="p-2">
                    <Input
                      value={item.fase || ''}
                      onChange={(e) => handleUpdateItem(item.id, 'fase', e.target.value)}
                      maxLength={TEXT_LIMITS.identificador}
                      className="h-8 text-center bg-card tabular-nums"
                      placeholder="Fase"
                      disabled={!canEditRolesAndPhases}
                    />
                  </TableCell>

                  <TableCell className="p-2 text-right font-semibold tabular-nums bg-muted/20">
                    {stats.costo > 0 ? formatCurrency(stats.costo) : <span className="text-muted-foreground/60">—</span>}
                  </TableCell>

                  <TableCell className="p-2">
                    <div className="flex gap-1 justify-center">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-primary hover:bg-primary/10 hover:text-primary" onClick={() => handleAddItem(item.id)} title="Agregar Sub-tarea" aria-label="Agregar Sub-tarea">
                        <FolderPlus className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => handleRemoveItem(item.id)} title="Eliminar" aria-label="Eliminar">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={ROLES_COTIZACION.length + 4} className="h-32 text-center text-muted-foreground">
                  No hay módulos ni tareas. Haz clic en "Módulo principal" para comenzar a cotizar.
                </TableCell>
              </TableRow>
            )}

            {/* Totales Row */}
            {items.length > 0 && (
              <>
                <TableRow className="bg-muted/60 hover:bg-muted/60 font-semibold text-[13px]">
                  <TableCell className="text-right p-3">Total {viewUnit === 'horas' ? 'horas' : 'días'} estimados</TableCell>
                  {ROLES_COTIZACION.map(rol => {
                    const totalStored = totales.totalesRoles[rol.id] || 0;
                    const totalDisplay = viewUnit === 'horas' ? (totalStored / HOUR_FACTOR) : totalStored;

                    return (
                      <TableCell key={`total-${rol.id}`} className="p-3 text-center tabular-nums text-primary">
                        {totalDisplay > 0 ? parseFloat(totalDisplay.toFixed(2)) : <span className="text-muted-foreground/50">—</span>}
                      </TableCell>
                    );
                  })}
                  <TableCell className="p-3 text-right text-muted-foreground">Costo interno</TableCell>
                  <TableCell className="p-3 text-right text-primary font-bold bg-primary/10 text-sm tabular-nums">
                    {formatCurrency(totales.totalCosto)}
                  </TableCell>
                  <TableCell className="p-3"></TableCell>
                </TableRow>

                <TableRow className="bg-primary text-primary-foreground font-bold hover:bg-primary">
                  <TableCell colSpan={ROLES_COTIZACION.length + 2} className="bg-primary text-right p-4 uppercase tracking-wider text-sm">
                    Precio sugerido de venta ({margen}% margen)
                  </TableCell>
                  <TableCell className="bg-primary p-4 text-right text-base tabular-nums border-l border-primary-foreground/20">
                    <div className="flex flex-col items-end">
                      <span>{formatCurrency(totales.precioEstimado)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="p-4 bg-primary"></TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </div>
        </div>
      </section>

      {/* ── Observaciones ── */}
      <section className="rounded-xl border border-border bg-card px-6 py-5 shadow-sm animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FilePlus className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <label htmlFor="cotizacion-observaciones" className="text-sm font-semibold text-foreground">Observaciones y notas</label>
              <p className="text-xs text-muted-foreground">Notas internas, supuestos y consideraciones especiales de la cotización.</p>
            </div>
          </div>
          <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
            {observaciones.length.toLocaleString('es-CO')} / {TEXT_LIMITS.comentarioLargo.toLocaleString('es-CO')}
          </span>
        </div>
        <Textarea
          id="cotizacion-observaciones"
          placeholder="Escribe aquí notas internas, consideraciones especiales o detalles del alcance…"
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          maxLength={TEXT_LIMITS.comentarioLargo}
          className={cn(CONTROL_AREA, 'min-h-[110px]')}
          disabled={!canEditRolesAndPhases}
        />
      </section>

      {/* ── Tabla de tiempos ── */}
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold leading-tight text-foreground">Tabla de tiempos</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Distribuye los módulos en los meses del proyecto{canEditRolesAndPhases ? ': haz clic en una celda para marcarla o desmarcarla.' : '.'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Duración estimada</p>
            <p className="text-lg font-semibold tabular-nums text-foreground">
              {duracionMeses > 0 ? `${duracionMeses} ${duracionMeses === 1 ? 'mes' : 'meses'}` : '—'}
            </p>
          </div>
        </header>
        <div className="p-4">
          <div className="overflow-auto rounded-lg border border-border">
            <Table>
              <TableHeader className="bg-muted/60 sticky top-0 z-10">
                <TableRow>
                  <TableHead className="w-[350px] align-middle border-r text-xs font-semibold text-muted-foreground">Módulo / tarea</TableHead>
                  {MONTH_COLS.map((m, i) => (
                    <TableHead
                      key={m}
                      className={cn(
                        'w-10 text-center px-1 border-r border-border/60 text-xs font-semibold',
                        indicesMeses.includes(i) ? 'text-primary' : 'text-muted-foreground',
                      )}
                    >
                      {m}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {flattenedRows.map((item) => {
                  const paddingLeft = item.level * 24 + 10;
                  const esPadre = !!(item.children && item.children.length > 0);
                  return (
                    <TableRow key={`timeline-${item.id}`} className={cn('transition-colors hover:bg-muted/20', esPadre && 'bg-muted/20')}>
                      <TableCell
                        className={cn('p-2 border-r border-border/60 text-sm', esPadre ? 'font-semibold' : 'font-medium')}
                        style={{ paddingLeft: `${paddingLeft}px` }}
                      >
                        {item.nombre || <span className="text-muted-foreground">Sin nombre</span>}
                      </TableCell>
                      {MONTH_COLS.map((m, i) => {
                        const isAssigned = item.meses?.[m];
                        // Meses seguidos se ven como una sola barra (estilo Gantt): se redondean
                        // solo los extremos de cada tramo.
                        const prev = i > 0 && item.meses?.[MONTH_COLS[i - 1]];
                        const next = i < MONTH_COLS.length - 1 && item.meses?.[MONTH_COLS[i + 1]];
                        return (
                          <TableCell
                            key={m}
                            className={cn(
                              'p-0 border-r border-border/40 text-center',
                              canEditRolesAndPhases ? 'cursor-pointer' : 'cursor-default',
                              !isAssigned && canEditRolesAndPhases && 'hover:bg-primary/5',
                            )}
                            onClick={() => handleUpdateMonth(item.id, m)}
                            title={`${item.nombre || 'Sin nombre'} · ${m}${isAssigned ? ' (asignado)' : ''}`}
                          >
                            <div className={cn('flex h-9 w-full items-center', canEditRolesAndPhases ? '' : 'pointer-events-none')}>
                              {isAssigned && (
                                <div
                                  className={cn(
                                    'h-5 w-full animate-in fade-in-0 zoom-in-95 duration-200 motion-reduce:animate-none',
                                    esPadre ? 'bg-primary' : 'bg-primary/70',
                                    !prev && 'ml-1 rounded-l-full',
                                    !next && 'mr-1 rounded-r-full',
                                  )}
                                />
                              )}
                            </div>
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
                {items.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={MONTH_COLS.length + 1} className="h-32 text-center text-muted-foreground">
                      No hay módulos. Agrega elementos a la cotización primero.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </section>

      {/* Export Module Selection Modal */}
      <Dialog open={isExportModalOpen} onOpenChange={setIsExportModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileDown className="h-5 w-5 text-primary" />
              Seleccionar Módulos para PDF
            </DialogTitle>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            <p className="text-sm text-muted-foreground italic border-l-2 border-primary/30 pl-3">
              Selecciona qué módulos principales deseas incluir y la unidad de tiempo.
            </p>

            <div className="flex items-center gap-4 bg-muted/30 p-3 rounded-md border">
              <label className="text-sm font-bold flex items-center gap-2">
                <Clock className="h-4 w-4" /> Unidad de Tiempo:
              </label>
              <div className="flex bg-background border rounded-md p-1">
                <button
                  className={cn(
                    "px-3 py-1 text-xs font-semibold rounded-sm transition-all",
                    exportUnit === 'dias' ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-muted"
                  )}
                  onClick={() => setExportUnit('dias')}
                >
                  Días
                </button>
                <button
                  className={cn(
                    "px-3 py-1 text-xs font-semibold rounded-sm transition-all",
                    exportUnit === 'horas' ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-muted"
                  )}
                  onClick={() => setExportUnit('horas')}
                >
                  Horas
                </button>
              </div>
            </div>
            
            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              {items.map((item) => (
                <div 
                  key={item.id} 
                  className={cn(
                    "flex items-center space-x-3 p-3 rounded-md border transition-colors cursor-pointer hover:bg-muted/50",
                    selectedExportItems.includes(item.id) ? "border-primary bg-primary/5" : "border-muted"
                  )}
                  onClick={() => {
                    if (selectedExportItems.includes(item.id)) {
                      setSelectedExportItems(prev => prev.filter(id => id !== item.id));
                    } else {
                      setSelectedExportItems(prev => [...prev, item.id]);
                    }
                  }}
                >
                  <Checkbox 
                    id={`export-${item.id}`} 
                    checked={selectedExportItems.includes(item.id)}
                    onCheckedChange={() => {}} // Handled by div onClick
                  />
                  <div className="flex flex-col">
                    <label htmlFor={`export-${item.id}`} className="text-sm font-bold leading-none cursor-pointer">
                      {item.nombre}
                    </label>
                    <span className="text-[10px] text-muted-foreground mt-1">
                      {item.children?.length || 0} sub-tareas incluidas
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsExportModalOpen(false)}>Cancelar</Button>
            <Button 
              className="gap-2"
              disabled={selectedExportItems.length === 0}
              onClick={() => {
                generatePDF(selectedExportItems, exportUnit);
                setIsExportModalOpen(false);
              }}
            >
              <Check className="h-4 w-4" />
              Generar Cotización PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
