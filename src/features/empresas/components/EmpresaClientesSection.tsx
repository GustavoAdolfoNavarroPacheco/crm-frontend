import { useRef, useState } from 'react';
import { Users, Plus, Upload, Download, Loader2, Pencil, Trash2, Phone, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ClienteDialog } from '@/features/clientes/components/ClienteDialog';
import { ImportPreviewDialog, ImportPreviewRow } from '@/features/clientes/components/ImportPreviewDialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ImportErrorsDialog } from '@/components/shared/ImportErrorsDialog';
import { useData } from '@/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { useUndoableDelete } from '@/hooks/useUndoableDelete';
import { Cliente, ROL_CLIENTE_OPTIONS } from '@/types';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';

const CLIENTE_EXCEL_COLUMN_MAP: Record<string, keyof Pick<Cliente, 'nombre' | 'contacto' | 'celular' | 'cargo' | 'correo' | 'rol' | 'observaciones' | 'cedula'>> = {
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

type PendingImportRow = ImportPreviewRow & { correo?: string; rol?: string; observaciones?: string };

interface EmpresaClientesSectionProps {
  empresaId: string;
  empresaNombre: string;
}

export function EmpresaClientesSection({ empresaId, empresaNombre }: EmpresaClientesSectionProps) {
  const { getClientesByEmpresa, addCliente, deleteCliente } = useData();
  const { isMarianaOrHector } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Cliente | null>(null);
  const [parsingFile, setParsingFile] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFileName, setPreviewFileName] = useState('');
  const [previewRows, setPreviewRows] = useState<PendingImportRow[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importErrorsOpen, setImportErrorsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { pendingIds, scheduleDelete } = useUndoableDelete(deleteCliente);

  const clientes = getClientesByEmpresa(empresaId).filter(c => !pendingIds.has(c.id));

  const handleEdit = (cliente: Cliente) => {
    setEditingCliente(cliente);
    setDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deleteTarget) scheduleDelete(deleteTarget.id, deleteTarget.nombre);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingCliente(null);
  };

  const handleExportExcel = () => {
    const dataToExport = clientes.map(cliente => ({
      'Contacto': cliente.nombre || cliente.contacto || '',
      'Cargo': cliente.cargo || '',
      'Celular': cliente.celular || '',
      'Correo': cliente.correo || '',
      'Rol': cliente.rol || '',
      'Observaciones': cliente.observaciones || '',
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Clientes');
    XLSX.writeFile(wb, `Clientes_${empresaNombre}_${new Date().toISOString().split('T')[0]}.xlsx`);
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

      // Cédulas ya existentes para esta empresa, para no crear clientes repetidos al importar.
      const seenCedulas = new Set(
        clientes.map(c => c.cedula?.trim().toLowerCase()).filter(Boolean)
      );

      const preview: PendingImportRow[] = rows.map((row, i) => {
        const rowNum = i + 2;
        const mapped: Record<string, unknown> = {};
        for (const [excelCol, field] of Object.entries(CLIENTE_EXCEL_COLUMN_MAP)) {
          const header = Object.keys(row).find(h => h.trim() === excelCol);
          if (header) mapped[field] = row[header];
        }

        const nombre = String(mapped.nombre || '').trim();
        const celular = String(mapped.celular || '').trim();
        const cargo = String(mapped.cargo || '').trim();
        const cedula = String(mapped.cedula || '').trim();
        const correo = String(mapped.correo || '').trim();
        const rol = String(mapped.rol || '').trim();
        const observaciones = String(mapped.observaciones || '').trim();
        const base = { rowNum, nombre, celular, cargo, cedula, correo, rol, observaciones };

        if (!nombre) {
          return { ...base, status: 'invalid' as const, reason: 'Falta el Contacto/Nombre' };
        }

        const cedulaKey = cedula.toLowerCase();
        if (cedulaKey && seenCedulas.has(cedulaKey)) {
          return { ...base, status: 'duplicate' as const, reason: `Ya existe (cédula ${cedula} repetida en esta empresa)` };
        }
        if (cedulaKey) seenCedulas.add(cedulaKey);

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

    try {
      for (const row of previewRows) {
        if (row.status !== 'ok') continue;
        try {
          await addCliente({
            empresaId,
            nombre: row.nombre,
            contacto: row.nombre,
            celular: row.celular,
            cargo: row.cargo,
            cedula: row.cedula,
            correo: row.correo,
            rol: row.rol,
            observaciones: row.observaciones,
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

  const rolLabel = (value?: string) => ROL_CLIENTE_OPTIONS.find(o => o.value === value)?.label || value;

  return (
    <Card className="h-full flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500 delay-150 fill-mode-both">
      <CardHeader className="shrink-0 flex flex-row items-start justify-between space-y-0 gap-2 pb-3">
        <div className="min-w-0">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Clientes
          </CardTitle>
          <CardDescription>{clientes.length} cliente{clientes.length !== 1 ? 's' : ''} registrado{clientes.length !== 1 ? 's' : ''}</CardDescription>
        </div>
        <div className="flex gap-1 shrink-0">
          {!isMarianaOrHector && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFileSelected}
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                title="Importar Excel"
                onClick={() => fileInputRef.current?.click()}
                disabled={parsingFile}
              >
                {parsingFile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="h-7 w-7" title="Exportar Excel" onClick={handleExportExcel}>
            <Download className="h-3.5 w-3.5" />
          </Button>
          {!isMarianaOrHector && (
            <Button variant="outline" size="icon" className="h-7 w-7" title="Nuevo Cliente" onClick={() => setDialogOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 overflow-y-auto pt-0">
        {clientes.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">Sin clientes registrados.</p>
        ) : (
          <div className="space-y-2">
            {clientes.map(c => (
              <div key={c.id} className="flex items-start justify-between gap-2 rounded-lg border p-2.5 transition-colors hover:bg-muted/30">
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">
                    {c.nombre}
                    {c.cargo && <span className="text-muted-foreground font-normal"> — {c.cargo}</span>}
                  </p>
                  <div className="text-[11px] text-muted-foreground mt-1 flex flex-col gap-0.5">
                    {c.celular && <span className="flex items-center gap-1"><Phone className="h-3 w-3 shrink-0" />{c.celular}</span>}
                    {c.correo && <span className="flex items-center gap-1 truncate"><Mail className="h-3 w-3 shrink-0" />{c.correo}</span>}
                    {c.rol && <span>{rolLabel(c.rol)}</span>}
                  </div>
                </div>
                {!isMarianaOrHector && (
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(c)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(c)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <ClienteDialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        cliente={editingCliente}
        empresaId={empresaId}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Eliminar cliente"
        description={`¿Está seguro de eliminar al cliente "${deleteTarget?.nombre}"? Podrá deshacerlo desde la notificación durante unos segundos.`}
        confirmLabel="Eliminar"
        onConfirm={confirmDelete}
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
        fileNameHint={`clientes_${empresaNombre}`}
      />
    </Card>
  );
}
