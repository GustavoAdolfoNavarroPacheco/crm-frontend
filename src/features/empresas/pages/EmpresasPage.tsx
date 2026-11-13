import { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Download, Upload, Loader2, Building2, Hash, MapPin, Tag, CopyX, Users, ClipboardList, Globe, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { EmpresaDialog } from '@/features/empresas/components/EmpresaDialog';
import { ImportPreviewDialog, ImportPreviewRow } from '@/features/empresas/components/ImportPreviewDialog';
import { ImportErrorsDialog } from '@/components/shared/ImportErrorsDialog';
import { useData } from '@/contexts/DataContext';
import { Empresa, ColumnConfig } from '@/types';
import { getEtapaSeguimiento, ETAPA_COLORS, ETAPA_COLOR_DESCONOCIDA, colorTextoEtapa } from '@/types/etapa';
import * as XLSX from 'xlsx';
import { toast } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { findDuplicateIds } from '@/lib/utils';
import { TEXT_LIMITS, NUMERIC_LIMITS, clampNumber } from '@/lib/validation';
import { addItem } from '@/services/firebaseService';
import { useComercialEmpresas } from '@/features/tech-leap/hooks/useComercialEmpresas';
import { BotonIconoTechLeap } from '@/features/tech-leap/components/pagina/ControlesTechLeap';
import { BuscadorFiltro, CampoFiltro, FiltrosDesplegable } from '@/components/shared/filtros/ControlesFiltro';
import {
  conMiasPrimero, esComercialDe, filtrarPorComercial, FILTRO_COMERCIAL_MIAS, FILTRO_COMERCIAL_SIN, FILTRO_COMERCIAL_TODOS,
} from '@/features/empresas/data/comercialResponsable';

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
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { EsqueletoPagina } from '@/components/shared/esqueleto/Esqueletos';

type PendingImportRow = ImportPreviewRow & { razonSocial: string };

export default function EmpresasPage() {
  const navigate = useNavigate();
  const { empresas, empresasLoading, sectores, ciudades, addEmpresa, deleteEmpresa } = useData();
  const { canModifyEmpresas: canModify } = useAuth();
  const vista = usePreferenciasTabla('empresas:tabla:lista');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEmpresa, setEditingEmpresa] = useState<Empresa | null>(null);
  const [showOnlyDuplicates, setShowOnlyDuplicates] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<'razonSocial' | 'nit'>('razonSocial');
  // Visual del área Tech Leap: comercial responsable de cada empresa. Quien no la tiene ve Empresas exactamente como antes.
  const comercial = useComercialEmpresas();
  const [comercialFiltro, setComercialFiltro] = useState(FILTRO_COMERCIAL_TODOS);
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
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      result = result.filter(e => {
        const value = searchField === 'nit' ? (e.nit || '') : (e.razonSocial || e.nombre || '');
        return value.toLowerCase().includes(term);
      });
    }
    if (!comercial.habilitado) return result;
    // Con la visual de Tech Leap: se puede filtrar por responsable y las empresas de quien mira salen primero (mientras no ordene por una columna).
    return conMiasPrimero(filtrarPorComercial(result, comercialFiltro, comercial.miCorreo), comercial.miCorreo);
  }, [empresas, showOnlyDuplicates, duplicateIds, searchTerm, searchField, comercial.habilitado, comercial.miCorreo, comercialFiltro]);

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
    ...(comercial.habilitado ? [{
      key: 'comercialResponsable',
      header: (
        <span className="flex items-center gap-2">
          <UserCheck className="h-3.5 w-3.5 opacity-70" />
          Comercial
        </span>
      ),
      headerLabel: 'Comercial responsable',
      render: (value: string | undefined, row: Empresa) => (value
        ? (
          esComercialDe(row, comercial.miCorreo)
            ? (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary" title="Eres el comercial responsable de esta empresa">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {comercial.nombreDe(value)}
              </span>
            )
            : <span className="whitespace-nowrap" title={comercial.nombreDe(value)}>{comercial.nombreDe(value)}</span>
        )
        : <span className="text-muted-foreground">Sin asignar</span>),
    } satisfies ColumnConfig<Empresa>] : []),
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
        const color = ETAPA_COLORS[etapa] || ETAPA_COLOR_DESCONOCIDA;
        return (
          <Badge variant="outline" className="text-xs font-bold whitespace-nowrap" style={{ borderColor: color, color: colorTextoEtapa(color) }}>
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
      ...(comercial.habilitado ? { 'Comercial responsable': comercial.nombreDe(empresa.comercialResponsable) } : {}),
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

        // Mismos límites que EmpresaDialog.tsx (formulario manual) — sin esto, importar por Excel
        // era una vía para colar nombres/montos que el formulario nunca habría permitido.
        const nombre = String(mapped.nombre || '').trim().slice(0, TEXT_LIMITS.nombreCorto);
        const nitRaw = mapped.nit;
        const nit = String(nitRaw ?? '').trim().slice(0, TEXT_LIMITS.identificador);
        const sectorNombre = String(mapped.sector ?? '').trim().slice(0, TEXT_LIMITS.nombreCorto);
        const ciudadNombre = String(mapped.ciudad ?? '').trim().slice(0, TEXT_LIMITS.ubicacionLibre);
        const pais = resolvePaisCode(String(mapped.pais ?? ''));
        const razonSocial = String(mapped.razonSocial || nombre).trim().slice(0, TEXT_LIMITS.nombreLargo);
        const facturacionRaw = mapped.facturacionAnual;
        const porcentajeRaw = mapped.porcentajeTecnologia;
        const cantidadEmpleadosRaw = mapped.cantidadEmpleados;
        const facturacionAnual = clampNumber(parseNumber(facturacionRaw), 0, NUMERIC_LIMITS.montoMaximo);
        const porcentajeTecnologia = clampNumber(parseNumber(porcentajeRaw), 0, 100);
        const cantidadEmpleados = clampNumber(parseNumber(cantidadEmpleadosRaw), 0, NUMERIC_LIMITS.empleadosMaximo);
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
    return <EsqueletoPagina conKpis={false} columnas={6} />;
  }

  return (
    <div className="flex flex-col h-full gap-4 min-w-fit animate-in fade-in-0 duration-500">
      {/* Toolbar unificada en una sola fila (antes: título+botones en el PageHeader arriba,
          buscador+desplegable en una fila aparte debajo) — buscador/desplegable a la izquierda,
          acciones a la derecha, todos al mismo alto (h-10, el tamaño por defecto de Input/Select/
          Button), igual que la propuesta de diseño compartida. El título "Empresas" ya no se
          repite aquí: lo muestra la barra superior (TopNavbar). */}
      <StickyToolbar>
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex min-w-0 max-w-full items-center gap-2">
            <FiltrosDesplegable
              activos={(searchTerm.trim() ? 1 : 0) + (comercialFiltro !== FILTRO_COMERCIAL_TODOS ? 1 : 0)}
              onLimpiar={() => { setSearchTerm(''); setComercialFiltro(FILTRO_COMERCIAL_TODOS); }}
            >
              <CampoFiltro etiqueta="Buscar por">
                <Select value={searchField} onValueChange={(v) => setSearchField(v as 'razonSocial' | 'nit')}>
                  <SelectTrigger aria-label="Campo de búsqueda" className="h-10 w-full bg-card text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="razonSocial">Razón Social</SelectItem>
                    <SelectItem value="nit">NIT</SelectItem>
                  </SelectContent>
                </Select>
              </CampoFiltro>
              <CampoFiltro etiqueta="Buscar">
                <BuscadorFiltro
                  valor={searchTerm}
                  onChange={setSearchTerm}
                  placeholder={searchField === 'nit' ? 'Buscar por NIT...' : 'Buscar por razón social...'}
                  ancho="completo"
                />
              </CampoFiltro>
              {comercial.habilitado && (
                <CampoFiltro etiqueta="Comercial responsable">
                  <Select value={comercialFiltro} onValueChange={setComercialFiltro}>
                    <SelectTrigger aria-label="Filtrar por responsable" className="h-10 w-full bg-card text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={FILTRO_COMERCIAL_TODOS}>Todos los responsables</SelectItem>
                      <SelectItem value={FILTRO_COMERCIAL_MIAS}>Mis empresas</SelectItem>
                      <SelectItem value={FILTRO_COMERCIAL_SIN}>Sin comercial</SelectItem>
                      {comercial.comerciales.map((c) => <SelectItem key={c.email} value={c.email}>{c.nombre}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </CampoFiltro>
              )}
            </FiltrosDesplegable>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <MenuVistaTabla columnas={columns} preferencias={vista} />
            {canModify && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={handleFileSelected}
                />
                <BotonIconoTechLeap
                  icono={Upload}
                  etiqueta="Importar Excel"
                  ayuda={parsingFile ? 'Leyendo el archivo…' : 'Importar empresas desde Excel'}
                  cargando={parsingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={parsingFile}
                />
              </>
            )}
            {duplicateIds.size > 0 && (
              <Button
                variant={showOnlyDuplicates ? 'default' : 'outline'}
                onClick={() => setShowOnlyDuplicates(v => !v)}
                className="gap-2"
              >
                <CopyX className="h-4 w-4" />
                {showOnlyDuplicates ? 'Ver Todas' : `Duplicados (${duplicateIds.size})`}
              </Button>
            )}
            <BotonIconoTechLeap icono={Download} etiqueta="Exportar Excel" ayuda="Exportar las empresas a Excel" onClick={handleExportExcel} />
            {canModify && (
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Nueva Empresa
              </Button>
            )}
          </div>
        </div>
      </StickyToolbar>

      <div className="flex-1 min-h-0">
        <ExcelTable
          data={displayedEmpresas}
          columns={columns}
          vista={vista}
          onRowClick={handleRowClick}
          onEdit={canModify ? handleEdit : undefined}
          onDelete={canModify ? handleDelete : undefined}
          deleteConfirmTitle="Eliminar empresa"
          deleteConfirmDescription={(empresa) => `¿Está seguro de eliminar la empresa "${empresa.nombre}"? Podrá deshacerlo luego desde el panel de notificaciones.`}
          getRowIndicatorColor={(row) => duplicateIds.has(row.id) ? 'bg-red-500' : comercial.habilitado && esComercialDe(row, comercial.miCorreo) ? 'bg-primary' : ''}
          headerClassName="bg-primary text-primary-foreground hover:bg-primary/90"
          headerInverted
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
