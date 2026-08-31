import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { FileSpreadsheet, Loader2, CheckCircle2, CopyX, CircleAlert, Ban } from 'lucide-react';

export type RegistroPreviewStatus = 'ok' | 'duplicate' | 'invalid' | 'sin-cupo';

export interface RegistroPreviewRow {
  rowNum: number;
  nombre: string;
  cedula: string;
  telefono: string;
  correo: string;
  subCompania: string;
  status: RegistroPreviewStatus;
  reason?: string;
}

interface RegistroMasivoPreviewDialogProps {
  open: boolean;
  fileName: string;
  rows: RegistroPreviewRow[];
  importing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const STATUS_BADGE: Record<RegistroPreviewStatus, { label: string; className: string; icon: typeof CheckCircle2 }> = {
  ok: { label: 'Se registrará', className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30', icon: CheckCircle2 },
  duplicate: { label: 'Duplicado en el archivo', className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30', icon: CopyX },
  invalid: { label: 'Inválido', className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30', icon: CircleAlert },
  'sin-cupo': { label: 'Sin cupo', className: 'bg-muted text-muted-foreground border-border', icon: Ban },
};

export function RegistroMasivoPreviewDialog({ open, fileName, rows, importing, onCancel, onConfirm }: RegistroMasivoPreviewDialogProps) {
  const okCount = rows.filter((r) => r.status === 'ok').length;
  const duplicateCount = rows.filter((r) => r.status === 'duplicate').length;
  const invalidCount = rows.filter((r) => r.status === 'invalid').length;
  const sinCupoCount = rows.filter((r) => r.status === 'sin-cupo').length;

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onCancel(); }}>
      <DialogContent className="sm:max-w-[820px] max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Confirmar registro masivo
          </DialogTitle>
          <DialogDescription>
            {fileName} · {rows.length} fila{rows.length !== 1 ? 's' : ''} encontrada{rows.length !== 1 ? 's' : ''}. Revisa la
            previsualización y confirma para registrar a los estudiantes.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2 shrink-0">
          <Badge variant="outline" className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {okCount} para registrar
          </Badge>
          {duplicateCount > 0 && (
            <Badge variant="outline" className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1.5">
              <CopyX className="h-3.5 w-3.5" />
              {duplicateCount} duplicado{duplicateCount !== 1 ? 's' : ''} en el archivo (se omiten)
            </Badge>
          )}
          {invalidCount > 0 && (
            <Badge variant="outline" className="bg-muted text-muted-foreground border-border gap-1.5">
              <CircleAlert className="h-3.5 w-3.5" />
              {invalidCount} inválida{invalidCount !== 1 ? 's' : ''} (se omiten)
            </Badge>
          )}
          {sinCupoCount > 0 && (
            <Badge variant="outline" className="bg-muted text-muted-foreground border-border gap-1.5">
              <Ban className="h-3.5 w-3.5" />
              {sinCupoCount} sin cupo disponible (se omiten)
            </Badge>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-auto rounded-md border">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow>
                <TableHead className="w-12">Fila</TableHead>
                <TableHead>Nombre completo</TableHead>
                <TableHead>Documento</TableHead>
                <TableHead>Teléfono</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Sub-compañía</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const badge = STATUS_BADGE[row.status];
                const Icon = badge.icon;
                return (
                  <TableRow key={row.rowNum} className={row.status !== 'ok' ? 'opacity-70' : undefined}>
                    <TableCell className="text-muted-foreground tabular-nums">{row.rowNum}</TableCell>
                    <TableCell className="font-medium">{row.nombre || '—'}</TableCell>
                    <TableCell className="tabular-nums">{row.cedula || '—'}</TableCell>
                    <TableCell className="tabular-nums">{row.telefono || '—'}</TableCell>
                    <TableCell>{row.correo || '—'}</TableCell>
                    <TableCell>{row.subCompania || '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`gap-1 text-[11px] font-semibold ${badge.className}`} title={row.reason}>
                        <Icon className="h-3 w-3" />
                        {badge.label}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        <DialogFooter className="shrink-0">
          <Button type="button" variant="outline" onClick={onCancel} disabled={importing}>
            Cancelar
          </Button>
          <Button type="button" onClick={onConfirm} disabled={importing || okCount === 0}>
            {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {importing ? 'Registrando...' : `Registrar ${okCount} estudiante${okCount !== 1 ? 's' : ''}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
