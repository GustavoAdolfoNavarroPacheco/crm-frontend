import { useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Upload, Loader2, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { ClienteDialog } from '@/features/clientes/components/ClienteDialog';
import { ImportPreviewDialog, ImportPreviewRow } from '@/features/clientes/components/ImportPreviewDialog';
import { ImportErrorsDialog } from '@/components/shared/ImportErrorsDialog';
import { useData } from '@/contexts/DataContext';
import { Cliente, ColumnConfig, ROL_CLIENTE_OPTIONS } from '@/types';
import * as XLSX from 'xlsx';
import { toast } from '@/lib/toast';
import { TEXT_LIMITS, CELULAR_MAX_LENGTH, CEDULA_MAX_LENGTH, isValidCelular, isValidCedula } from '@/lib/validation';
import { StickyToolbar } from '@/components/shared/StickyToolbar';
import { EsqueletoPagina } from '@/components/shared/esqueleto/Esqueletos';

const CLIENTE_GLOBAL_EXCEL_COLUMN_MAP: Record<string, keyof Pick<Cliente, 'nombre' | 'contacto' | 'celular' | 'cargo' | 'correo' | 'rol' | 'observaciones' | 'cedula'>> = {
    'Contacto': 'nombre',
    'Nombre': 'nombre',
    'Cargo': 'cargo',
    'Celular': 'celular',
    'Correo': 'correo',
    'Email': 'correo',
    'Rol': 'rol',
    'Observaciones': 'observaciones',
    'Cédula': 'cedula',
    'Cedula': 'cedula',
};

type PendingImportRow = ImportPreviewRow & { empresaId?: string; correo?: string; rol?: string; observaciones?: string; nombreFacturacion?: string; contacto?: string };

export default function ClientesGlobalPage() {
    const navigate = useNavigate();
    const { clientes, clientesLoading, empresas, empresasLoading, addCliente, deleteCliente } = useData();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [parsingFile, setParsingFile] = useState(false);
    const [confirmingImport, setConfirmingImport] = useState(false);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewFileName, setPreviewFileName] = useState('');
    const [previewRows, setPreviewRows] = useState<PendingImportRow[]>([]);
    const [importErrors, setImportErrors] = useState<string[]>([]);
    const [importErrorsOpen, setImportErrorsOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const vista = usePreferenciasTabla('clientes:tabla:lista');

    const getEmpresaNombre = (empresaId: string) => {
        return empresas.find(e => e.id === empresaId)?.nombre || 'N/A';
    };

    const displayedClientes = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        if (!term) return clientes;
        return clientes.filter(c => c.nombre.toLowerCase().includes(term));
    }, [clientes, searchTerm]);

    const columns: ColumnConfig<Cliente>[] = [
        {
            key: 'empresaId',
            header: 'Empresa',
            headerLabel: 'Empresa',
            render: (value) => (
                <Button
                    variant="link"
                    className="p-0 h-auto font-normal text-primary hover:underline"
                    onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/empresas/${value}`);
                    }}
                >
                    {getEmpresaNombre(value)}
                </Button>
            ),
        },
        { key: 'nombre', header: 'Contacto', headerLabel: 'Contacto' },
        { key: 'cargo', header: 'Cargo', headerLabel: 'Cargo' },
        { key: 'celular', header: 'Celular', headerLabel: 'Celular' },
        { key: 'correo', header: 'Correo', headerLabel: 'Correo', render: (val) => val || '-' },
        { key: 'rol', header: 'Rol', headerLabel: 'Rol', render: (val) => ROL_CLIENTE_OPTIONS.find(o => o.value === val)?.label || val || '-' },
        { key: 'observaciones', header: 'Observaciones', headerLabel: 'Observaciones', render: (val) => val || '-' },
    ];

    const handleAddNew = () => {
        setEditingCliente(null);
        setDialogOpen(true);
    };

    const handleEdit = (cliente: Cliente) => {
        setEditingCliente(cliente);
        setDialogOpen(true);
    };

    const handleDelete = (cliente: Cliente) => {
        deleteCliente(cliente.id);
    };

    const handleCloseDialog = () => {
        setDialogOpen(false);
        setEditingCliente(null);
    };

    const handleExportExcel = () => {
        const dataToExport = clientes.map(cliente => ({
            'Empresa': getEmpresaNombre(cliente.empresaId),
            'Contacto': cliente.nombre || cliente.contacto || '',
            'Cargo': cliente.cargo || '',
            'Celular': cliente.celular || '',
            'Correo': cliente.correo || '',
            'Rol': cliente.rol || '',
            'Observaciones': cliente.observaciones || '',
        }));

        const ws = XLSX.utils.json_to_sheet(dataToExport);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Clientes");
        XLSX.writeFile(wb, `Clientes_Global_${new Date().toISOString().split('T')[0]}.xlsx`);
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

            const empresaMap = new Map(empresas.map(emp => [(emp.nombre || '').trim().toLowerCase(), emp.id]));
            // Cédulas ya existentes por empresa, para no crear clientes repetidos al importar.
            const seenCedulasByEmpresa = new Map<string, Set<string>>();
            clientes.forEach(c => {
                const cedulaKey = c.cedula?.trim().toLowerCase();
                if (!cedulaKey) return;
                const set = seenCedulasByEmpresa.get(c.empresaId) || new Set<string>();
                set.add(cedulaKey);
                seenCedulasByEmpresa.set(c.empresaId, set);
            });

            const preview: PendingImportRow[] = rows.map((row, i) => {
                const rowNum = i + 2;
                const mapped: Record<string, unknown> = {};
                for (const [excelCol, field] of Object.entries(CLIENTE_GLOBAL_EXCEL_COLUMN_MAP)) {
                    const header = Object.keys(row).find(h => h.trim() === excelCol);
                    if (header) mapped[field] = row[header];
                }

                // Mismos límites y patrones que ClienteDialog.tsx (formulario manual) — sin esto,
                // importar por Excel era una vía para colar celulares/cédulas con letras o
                // símbolos que el formulario nunca habría permitido guardar.
                const nombre = String(mapped.nombre || '').trim().slice(0, TEXT_LIMITS.nombreCorto);
                const celular = String(mapped.celular || '').trim().slice(0, CELULAR_MAX_LENGTH);
                const cargo = String(mapped.cargo || '').trim().slice(0, TEXT_LIMITS.cargo);
                const cedula = String(mapped.cedula || '').trim().slice(0, CEDULA_MAX_LENGTH);
                const nombreFacturacion = String(mapped.nombreFacturacion || '').trim().slice(0, TEXT_LIMITS.nombreLargo) || undefined;
                const contacto = String(mapped.contacto || '').trim().slice(0, TEXT_LIMITS.nombreCorto) || undefined;
                const empresaNombre = String(row['Empresa'] ?? '').trim();
                const base = { rowNum, nombre, celular, cargo, cedula, nombreFacturacion, contacto, empresaNombre };

                if (!nombre) {
                    return { ...base, status: 'invalid' as const, reason: 'Falta el Nombre' };
                }
                if (celular && !isValidCelular(celular)) {
                    return { ...base, status: 'invalid' as const, reason: 'Celular inválido: solo números, espacios, "+" o "-" (7 a 20 caracteres)' };
                }
                if (cedula && !isValidCedula(cedula)) {
                    return { ...base, status: 'invalid' as const, reason: 'Cédula inválida: solo números (5 a 15 dígitos)' };
                }

                const empresaId = empresaNombre ? empresaMap.get(empresaNombre.toLowerCase()) : undefined;
                if (!empresaId) {
                    return { ...base, status: 'invalid' as const, reason: `Empresa "${empresaNombre || '(vacía)'}" no encontrada. Créela primero en el módulo Empresas.` };
                }

                const cedulaKey = cedula.toLowerCase();
                const empresaCedulas = seenCedulasByEmpresa.get(empresaId);
                if (cedulaKey && empresaCedulas?.has(cedulaKey)) {
                    return { ...base, empresaId, status: 'duplicate' as const, reason: `Ya existe (cédula ${cedula} repetida en ${empresaNombre})` };
                }
                if (cedulaKey) {
                    const set = seenCedulasByEmpresa.get(empresaId) || new Set<string>();
                    set.add(cedulaKey);
                    seenCedulasByEmpresa.set(empresaId, set);
                }

                return { ...base, empresaId, status: 'ok' as const };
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

        try {
            for (const row of previewRows) {
                if (row.status !== 'ok' || !row.empresaId) continue;
                try {
                    await addCliente({
                        empresaId: row.empresaId,
                        nombre: row.nombre,
                        nombreFacturacion: row.nombreFacturacion,
                        contacto: row.contacto,
                        celular: row.celular,
                        cargo: row.cargo,
                        cedula: row.cedula,
                    });
                    imported++;
                } catch (err: unknown) {
                    const message = err instanceof Error ? err.message : 'Error desconocido';
                    errors.push(`Fila ${row.rowNum}: Error inesperado — ${message}`);
                }
            }

            if (imported > 0) {
                toast.success('Importación completada', { description: `${imported} clientes importados exitosamente.` });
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

    if (empresasLoading || clientesLoading) {
        return <EsqueletoPagina conKpis={false} columnas={6} />;
    }

    return (
        <div className="flex flex-col h-full gap-4 min-w-fit animate-in fade-in-0 duration-500">
            {/* Toolbar unificada en una sola fila (mismo patrón que Empresas): buscador a la
                izquierda, acciones a la derecha, todos al mismo alto (h-10, el tamaño por
                defecto de Input/Button). El título "Clientes" ya no se repite aquí: lo muestra
                la barra superior (TopNavbar). */}
            <StickyToolbar>
                <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="relative max-w-sm">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Buscar por nombre..."
                            maxLength={TEXT_LIMITS.busqueda}
                            className="pl-9 bg-card"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <MenuVistaTabla columnas={columns} preferencias={vista} />
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xlsx,.xls"
                            className="hidden"
                            onChange={handleFileSelected}
                        />
                        <Button
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={parsingFile}
                            className="bg-card"
                        >
                            {parsingFile ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                            {parsingFile ? 'Leyendo...' : 'Importar Excel'}
                        </Button>
                        <Button variant="outline" onClick={handleExportExcel} className="bg-card">
                            <Download className="h-4 w-4 mr-2" />
                            Exportar Excel
                        </Button>
                        <Button onClick={handleAddNew}>
                            <Plus className="h-4 w-4 mr-2" />
                            Nuevo Cliente
                        </Button>
                    </div>
                </div>
            </StickyToolbar>

            <div className="flex-1 min-h-0">
                <ExcelTable
                    data={displayedClientes}
                    columns={columns}
                    vista={vista}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    deleteConfirmTitle="Eliminar cliente"
                    deleteConfirmDescription={(cliente) => `¿Está seguro de eliminar al cliente "${cliente.nombre}"? Podrá deshacerlo luego desde el panel de notificaciones.`}
                    headerClassName="bg-primary text-primary-foreground hover:bg-primary/90 [&_th]:min-h-[72px]"
                    headerInverted
                />
            </div>

            <ClienteDialog
                open={dialogOpen}
                onClose={handleCloseDialog}
                cliente={editingCliente}
                empresaId={editingCliente?.empresaId}
            />

            <ImportPreviewDialog
                open={previewOpen}
                fileName={previewFileName}
                rows={previewRows}
                importing={confirmingImport}
                showEmpresaColumn
                onCancel={handleCancelImport}
                onConfirm={handleConfirmImport}
            />

            <ImportErrorsDialog
                open={importErrorsOpen}
                onOpenChange={setImportErrorsOpen}
                errors={importErrors}
                fileNameHint="clientes_global"
            />
        </div>
    );
}
