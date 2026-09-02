import { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Download, Upload, Loader2, Building2, Hash, User, MapPin, Tag, CopyX, Search, Users, ClipboardList, Globe, Briefcase } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmpresaDialog } from '@/features/empresas/components/EmpresaDialog';
import { ImportPreviewDialog, ImportPreviewRow } from '@/features/empresas/components/ImportPreviewDialog';
import { ImportErrorsDialog } from '@/components/shared/ImportErrorsDialog';
import { useData } from '@/contexts/DataContext';
import { Empresa, ColumnConfig } from '@/types';
import { getEtapaSeguimiento, ETAPA_COLORS } from '@/types/etapa';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { hasFullAccess } from '@/lib/permissions';
import { findDuplicateIds } from '@/lib/utils';
import { addItem } from '@/services/firebaseService';
import { useOportunidadesTechLeap } from '@/features/tech-leap/data/oportunidadesStore';

type EmpresaImportField = 'nombre' | 'razonSocial' | 'nit' | 'sector' | 'ciudad' | 'pais' | 'facturacionAnual' | 'porcentajeTecnologia' | 'cantidadEmpleados';

// Quita tildes, signos y mayúsculas para poder comparar encabezados de Excel sin importar cómo estén escritos.
const normalizeHeader = (h: string) =>
  h
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// Cada campo admite varios nombres de columna posibles (distintas formas en que el Excel puede traerlos).
// "porcentajeTecnologia" ahora se muestra como "Utilidad Neta" en la app, pero se sigue guardando bajo
// este mismo nombre de campo para no perder los valores ya importados como "% Tecnología".
const EMPRESA_FIELD_ALIASES: Record<EmpresaImportField, string[]> = {
  nombre: ['nombre comercial', 'nombre'],
  razonSocial: ['razon social', 'razon social facturacion'],
  nit: ['nit'],
  sector: ['sector'],
  ciudad: ['ciudad'],
  pais: ['pais', 'país'],
  facturacionAnual: ['facturacion anual aprox', 'facturacion anual', 'fact anual aprox', 'fact anual', 'fact an'],
  porcentajeTecnologia: ['tecnologia', 'u neta', 'utilidad neta'],
  cantidadEmpleados: ['cant empleados', 'cantidad empleados', 'cantidad de empleados', 'q empl'],
};

const matchEmpresaField = (header: string): EmpresaImportField | undefined => {
  const normalized = normalizeHeader(header);
  return (Object.entries(EMPRESA_FIELD_ALIASES) as [EmpresaImportField, string[]][])
    .find(([, aliases]) => aliases.includes(normalized))?.[0];
};

import { getLocationDisplayName } from '@/data/colombiaDivipola';
import { loadWorldCountries, WorldCountriesApi } from '@/data/worldCountries';

type PendingImportRow = ImportPreviewRow & { razonSocial: string };

export default function EmpresasPage() {
  const navigate = useNavigate();
  const { empresas, empresasLoading, sectores, ciudades, addEmpresa, deleteEmpresa } = useData();
  const { canModifyEmpresas: canModify, roles } = useAuth();
  // Filtro "Con oportunidad Tech Leap activa" (§5.2 de la especificación funcional del módulo
  // Tech Leap) — NO es una vista ni una colección aparte, solo un filtro sobre el mismo
  // listado de Empresas. Gateado igual que el resto de Tech Leap: solo ese rol o acceso total.
  const canSeeTechLeap = roles.includes('tech-leap') || hasFullAccess(roles);
  const oportunidadesTechLeap = useOportunidadesTechLeap(canSeeTechLeap);
  const empresasConOportunidadActivaIds = useMemo(
    () => new Set(oportunidadesTechLeap.filter((o) => o.etapa !== 'Ganada' && o.etapa !== 'Perdida').map((o) => o.empresaId)),
    [oportunidadesTechLeap],
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEmpresa, setEditingEmpresa] = useState<Empresa | null>(null);
  const [showOnlyDuplicates, setShowOnlyDuplicates] = useState(false);
  const [soloConOportunidadTechLeap, setSoloConOportunidadTechLeap] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<'razonSocial' | 'nit'>('razonSocial');
  const [parsingFile, setParsingFile] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFileName, setPreviewFileName] = useState('');
  const [previewRows, setPreviewRows] = useState<PendingImportRow[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importErrorsOpen, setImportErrorsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const getSectorNombre = (sectorId: string) => {
    return sectores.find(s => s.id === sectorId)?.nombre || '-';
  };

  const getCiudadNombre = (ciudadId: string, departamentoId?: string, paisCode?: string) => {
    return getLocationDisplayName(ciudadId, departamentoId, ciudades, paisCode);
  };

  // Catálogo de países (cargado bajo demanda) para resolver el código ISO guardado en `pais` a su nombre completo.
  const [worldCountries, setWorldCountries] = useState<WorldCountriesApi | null>(null);
  useEffect(() => {
    loadWorldCountries().then(setWorldCountries);
  }, []);

  const getPaisNombre = (isoCodeOrName?: string) => {
    if (!isoCodeOrName) return 'Colombia';
    const trimmed = isoCodeOrName.trim();
    if (!trimmed || trimmed.toUpperCase() === 'CO' || trimmed.toLowerCase() === 'colombia') {
      return 'Colombia';
    }
    const byCode = worldCountries?.getCountryByCode(trimmed.toUpperCase());
    if (byCode) return byCode.name;
    const byName = worldCountries?.getAllCountries().find(
      c => c.name.toLowerCase() === trimmed.toLowerCase() || c.isoCode.toLowerCase() === trimmed.toLowerCase()
    );
    return byName?.name || trimmed;
  };

  // Detecta empresas repetidas (mismo NIT, o misma razón social si el NIT está vacío) para facilitar su limpieza.
  const duplicateIds = useMemo(
    () => findDuplicateIds(empresas, e => e.nit?.trim() || e.razonSocial?.trim() || e.nombre),
    [empresas]
  );
  const displayedEmpresas = useMemo(() => {
    let result = showOnlyDuplicates ? empresas.filter(e => duplicateIds.has(e.id)) : empresas;
    if (soloConOportunidadTechLeap) result = result.filter(e => empresasConOportunidadActivaIds.has(e.id));
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      result = result.filter(e => {
        const value = searchField === 'nit' ? (e.nit || '') : (e.razonSocial || e.nombre || '');
        return value.toLowerCase().includes(term);
      });
    }
    return result;
  }, [empresas, showOnlyDuplicates, duplicateIds, soloConOportunidadTechLeap, empresasConOportunidadActivaIds, searchTerm, searchField]);

  const columns: ColumnConfig<Empresa>[] = [
    {
      key: 'nit',
      header: (
        <span className="flex items-center gap-2">
          <Hash className="h-3.5 w-3.5 opacity-70" />
          NIT
        </span>
      ),
      headerLabel: 'NIT',
    },
    {
      key: 'razonSocial',
      header: (
        <span className="flex items-center gap-2">
          <Building2 className="h-3.5 w-3.5 opacity-70" />
          Razón Social
        </span>
      ),
      headerLabel: 'Razón Social',
      render: (value, row) => value || row.nombre
    },
    {
      key: 'nombre',
      header: (
        <span className="flex items-center gap-2">
          <Building2 className="h-3.5 w-3.5 opacity-70" />
          Nombre Comercial
        </span>
      ),
      headerLabel: 'Nombre Comercial',
    },
    {
      key: 'sector',
      header: (
        <span className="flex items-center gap-2">
          <Tag className="h-3.5 w-3.5 opacity-70" />
          Sector
        </span>
      ),
      headerLabel: 'Sector',
      render: (value) => getSectorNombre(value),
    },
    {
      key: 'ciudad',
      header: (
        <span className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 opacity-70" />
          Ciudad
        </span>
      ),
      headerLabel: 'Ciudad',
      render: (value, row) => getCiudadNombre(value, row.departamento, row.pais),
    },
    {
      key: 'pais',
      header: (
        <span className="flex items-center gap-2">
          <Globe className="h-3.5 w-3.5 opacity-70" />
          País
        </span>
      ),
      headerLabel: 'País',
      render: (value) => getPaisNombre(value) || '-',
    },
    {
      key: 'etapa',
      header: (
        <span className="flex items-center gap-2">
          <ClipboardList className="h-3.5 w-3.5 opacity-70" />
          Etapa
        </span>
      ),
      headerLabel: 'Etapa',
      render: (_value, row) => {
        const etapa = getEtapaSeguimiento(row);
        const color = ETAPA_COLORS[etapa] || '#94a3b8';
        return (
          <Badge variant="outline" className="text-xs font-bold whitespace-nowrap" style={{ borderColor: color, color }}>
            {etapa}
          </Badge>
        );
      },
    },
    {
      key: 'facturacionAnual',
      header: 'Fact. Anual Aprox.',
      render: (value) => value ? `$ ${Number(value).toLocaleString('es-CO')}` : '-',
      type: 'number'
    },
    {
      key: 'porcentajeTecnologia',
      header: 'U. Neta',
      headerLabel: 'Utilidad Neta',
      render: (value) => value !== undefined ? `${value}%` : '-',
      type: 'number'
    },
    {
      key: 'cantidadEmpleados',
      header: (
        <span className="flex items-center gap-2">
          <Users className="h-3.5 w-3.5 opacity-70" />
          # Empl.
        </span>
      ),
      headerLabel: 'Cant. Empleados',
      render: (value) => value ? Number(value).toLocaleString('es-CO') : '-',
      type: 'number'
    },
  ];

  const handleRowClick = (empresa: Empresa) => {
    navigate(`/empresas/${empresa.id}`);
  };

  const handleEdit = (empresa: Empresa) => {
    setEditingEmpresa(empresa);
    setDialogOpen(true);
  };

  const handleDelete = (empresa: Empresa) => {
    deleteEmpresa(empresa.id);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingEmpresa(null);
  };

  const handleExportExcel = () => {
    const dataToExport = empresas.map(empresa => ({
      'NIT': empresa.nit,
      'Razón Social': empresa.razonSocial || empresa.nombre,
      'Nombre Comercial': empresa.nombre,
      'Sector': getSectorNombre(empresa.sector),
      'Ciudad': getCiudadNombre(empresa.ciudad, empresa.departamento, empresa.pais),
      'País': getPaisNombre(empresa.pais),
      'Facturacion Anual Aprox.': empresa.facturacionAnual || 0,
      'Utilidad Neta': empresa.porcentajeTecnologia || 0,
      'Cant. Empleados': empresa.cantidadEmpleados || 0,
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Empresas");
    XLSX.writeFile(wb, `Empresas_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Fase 1: lee y analiza el Excel, arma la vista previa. No escribe nada todavía.
  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsingFile(true);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        toast.error('El archivo Excel no contiene hojas.');
        return;
      }

      const sheet = workbook.Sheets[sheetName];
      const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      if (rows.length === 0) {
        toast.info('La hoja de cálculo está vacía.');
        return;
      }

      const parseNumber = (raw: unknown) =>
        typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(/[^0-9.-]/g, '')) || 0;

      // Resuelve lo que venga en la columna País (código ISO o nombre completo, en cualquier mayúscula/minúscula) a su código ISO.
      const worldApi = await loadWorldCountries();
      const resolvePaisCode = (raw: string): string => {
        const trimmed = raw.trim();
        if (!trimmed) return '';
        const byCode = worldApi.getCountryByCode(trimmed.toUpperCase());
        if (byCode) return byCode.isoCode;
        const normalized = trimmed.toLowerCase();
        const byName = worldApi.getAllCountries().find(c => c.name.toLowerCase() === normalized);
        return byName ? byName.isoCode : trimmed;
      };

      // Claves ya existentes (NIT, o razón social si el NIT está vacío) para no crear empresas repetidas al importar.
      // Se guarda también el origen (BBDD vs. otra fila del propio archivo) para poder explicar el motivo exacto del duplicado.
      const seenKeys = new Map<string, { source: 'db' | 'file'; label: string }>();
      empresas.forEach(emp => {
        const key = (emp.nit?.trim() || emp.razonSocial?.trim() || emp.nombre || '').trim().toLowerCase();
        if (key && !seenKeys.has(key)) {
          seenKeys.set(key, { source: 'db', label: emp.razonSocial || emp.nombre || emp.nit || 'un registro existente' });
        }
      });

      const preview: PendingImportRow[] = rows.map((row, i) => {
        const rowNum = i + 2;
        const mapped: Record<string, unknown> = {};
        for (const header of Object.keys(row)) {
          const field = matchEmpresaField(header);
          if (field) mapped[field] = row[header];
        }

        const nombre = String(mapped.nombre || '').trim();
        const nitRaw = mapped.nit;
        const nit = String(nitRaw ?? '').trim();
        const sectorNombre = String(mapped.sector ?? '').trim();
        const ciudadNombre = String(mapped.ciudad ?? '').trim();
        const pais = resolvePaisCode(String(mapped.pais ?? ''));
        const razonSocial = String(mapped.razonSocial || nombre).trim();
        const facturacionRaw = mapped.facturacionAnual;
        const porcentajeRaw = mapped.porcentajeTecnologia;
        const cantidadEmpleadosRaw = mapped.cantidadEmpleados;
        const facturacionAnual = parseNumber(facturacionRaw);
        const porcentajeTecnologia = parseNumber(porcentajeRaw);
        const cantidadEmpleados = parseNumber(cantidadEmpleadosRaw);
        const base = { rowNum, nombre, nit, sectorNombre, ciudadNombre, pais, facturacionAnual, porcentajeTecnologia, cantidadEmpleados, razonSocial };

        // Campos de solo números: si traen letras se marca error. Los campos vacíos sí se permiten y no bloquean la importación.
        const hasLetters = (raw: unknown) => /[a-zA-Z]/.test(String(raw ?? ''));
        if (hasLetters(nitRaw)) {
          return { ...base, status: 'invalid' as const, reason: 'El NIT contiene letras; debe ser solo numérico' };
        }
        if (hasLetters(facturacionRaw)) {
          return { ...base, status: 'invalid' as const, reason: 'Facturación Anual contiene letras; debe ser un valor numérico' };
        }
        if (hasLetters(porcentajeRaw)) {
          return { ...base, status: 'invalid' as const, reason: 'Utilidad Neta contiene letras; debe ser un valor numérico' };
        }
        if (hasLetters(cantidadEmpleadosRaw)) {
          return { ...base, status: 'invalid' as const, reason: 'Cant. Empleados contiene letras; debe ser un valor numérico' };
        }

        // Duplicados: mismo NIT (o misma razón social si no hay NIT) ya existente en la BBDD o repetido dentro del propio archivo.
        const dedupeKey = (nit || razonSocial).toLowerCase();
        if (dedupeKey && seenKeys.has(dedupeKey)) {
          const match = seenKeys.get(dedupeKey)!;
          const matchField = nit ? `NIT ${nit}` : 'la misma razón social';
          const reason = match.source === 'db'
            ? `Ya existe en la base de datos: ${matchField}, coincide con "${match.label}"`
            : `Repetido dentro del archivo: ${matchField}, igual a la fila ${match.label}`;
          return { ...base, status: 'duplicate' as const, reason };
        }
        if (dedupeKey) seenKeys.set(dedupeKey, { source: 'file', label: String(rowNum) });

        return { ...base, status: 'ok' as const };
      });

      setPreviewFileName(file.name);
      setPreviewRows(preview);
      setPreviewOpen(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al leer el archivo', { description: message });
    } finally {
      setParsingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Fase 2: el usuario confirmó en la vista previa; recién aquí se crean los registros.
  const handleConfirmImport = async () => {
    setConfirmingImport(true);
    const errors: string[] = [];
    let imported = 0;

    // Caches locales de nombre -> id para no crear duplicados de catálogo dentro del mismo import
    const sectorMap = new Map(sectores.map(s => [s.nombre.trim().toLowerCase(), s.id]));
    const ciudadMap = new Map(ciudades.map(c => [c.nombre.trim().toLowerCase(), c.id]));

    const resolveCatalogId = async (collectionSuffix: 'sectores' | 'ciudades', map: Map<string, string>, nombre: string) => {
      const key = nombre.trim().toLowerCase();
      if (!key) return '';
      const existing = map.get(key);
      if (existing) return existing;
      const ref = await addItem(collectionSuffix, { nombre: nombre.trim() });
      map.set(key, ref.id);
      return ref.id;
    };

    try {
      for (const row of previewRows) {
        if (row.status !== 'ok') continue;
        try {
          const sectorId = row.sectorNombre ? await resolveCatalogId('sectores', sectorMap, row.sectorNombre) : '';
          const ciudadId = row.ciudadNombre ? await resolveCatalogId('ciudades', ciudadMap, row.ciudadNombre) : '';

          await addEmpresa({
            nombre: row.nombre,
            razonSocial: row.razonSocial,
            nit: row.nit,
            sector: sectorId,
            ciudad: ciudadId,
            pais: row.pais,
            facturacionAnual: row.facturacionAnual,
            porcentajeTecnologia: row.porcentajeTecnologia,
            cantidadEmpleados: row.cantidadEmpleados,
          });
          imported++;
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Error desconocido';
          errors.push(`Fila ${row.rowNum}: Error inesperado — ${message}`);
        }
      }

      if (imported > 0) {
        toast.success('Importación completada', { description: `${imported} empresas importadas exitosamente.` });
      }
      if (errors.length > 0) {
        setImportErrors(errors);
        toast.warning(`${errors.length} fila${errors.length !== 1 ? 's' : ''} con advertencias`, {
          description: errors[0] + (errors.length > 1 ? ` (y ${errors.length - 1} más)` : ''),
          action: { label: 'Ver todos', onClick: () => setImportErrorsOpen(true) },
        });
      }
    } finally {
      setConfirmingImport(false);
      setPreviewOpen(false);
      setPreviewRows([]);
    }
  };

  const handleCancelImport = () => {
    setPreviewOpen(false);
    setPreviewRows([]);
  };

  if (empresasLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground font-medium">Cargando empresas...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-4">
      <PageHeader
        icon={Building2}
        title="Empresas"
        description="Gestione las empresas y haga clic en una fila para ver su Info Empresa"
        actions={
          <>
            {canModify && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={handleFileSelected}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={parsingFile}
                >
                  {parsingFile ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                  {parsingFile ? 'Leyendo...' : 'Importar Excel'}
                </Button>
              </>
            )}
            {duplicateIds.size > 0 && (
              <Button
                variant={showOnlyDuplicates ? 'default' : 'outline'}
                size="sm"
                onClick={() => setShowOnlyDuplicates(v => !v)}
                className="gap-2"
              >
                <CopyX className="h-4 w-4" />
                {showOnlyDuplicates ? 'Ver Todas' : `Duplicados (${duplicateIds.size})`}
              </Button>
            )}
            {canSeeTechLeap && (
              <Button
                variant={soloConOportunidadTechLeap ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSoloConOportunidadTechLeap(v => !v)}
                className="gap-2"
              >
                <Briefcase className="h-4 w-4" />
                {soloConOportunidadTechLeap ? 'Ver Todas' : `Con oportunidad Tech Leap activa (${empresasConOportunidadActivaIds.size})`}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleExportExcel}>
              <Download className="h-4 w-4 mr-2" />
              Exportar Excel
            </Button>
            {canModify && (
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Nueva Empresa
              </Button>
            )}
          </>
        }
      />

      <div className="flex items-center gap-2 shrink-0">
        <Select value={searchField} onValueChange={(v) => setSearchField(v as 'razonSocial' | 'nit')}>
          <SelectTrigger className="w-[150px] shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="razonSocial">Razón Social</SelectItem>
            <SelectItem value="nit">NIT</SelectItem>
          </SelectContent>
        </Select>
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={searchField === 'nit' ? 'Buscar por NIT...' : 'Buscar por razón social...'}
            className="pl-9"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <ExcelTable
          data={displayedEmpresas}
          columns={columns}
          onRowClick={handleRowClick}
          onEdit={canModify ? handleEdit : undefined}
          onDelete={canModify ? handleDelete : undefined}
          deleteConfirmTitle="Eliminar empresa"
          deleteConfirmDescription={(empresa) => `¿Está seguro de eliminar la empresa "${empresa.nombre}"? Podrá deshacerlo luego desde el panel de notificaciones.`}
          getRowIndicatorColor={(row) => duplicateIds.has(row.id) ? 'bg-red-500' : ''}
        />
      </div>

      <EmpresaDialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        empresa={editingEmpresa}
      />

      <ImportPreviewDialog
        open={previewOpen}
        fileName={previewFileName}
        rows={previewRows}
        importing={confirmingImport}
        onCancel={handleCancelImport}
        onConfirm={handleConfirmImport}
      />

      <ImportErrorsDialog
        open={importErrorsOpen}
        onOpenChange={setImportErrorsOpen}
        errors={importErrors}
        fileNameHint="empresas"
      />
    </div>
  );
}
