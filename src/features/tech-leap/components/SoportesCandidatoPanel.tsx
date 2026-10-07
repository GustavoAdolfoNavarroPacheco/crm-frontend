import { useRef, useState } from 'react';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CONTROL_SELECT } from '@/components/shared/formulario/estilos';
import { FILE_SIZE_LIMITS, formatFileSizeMB } from '@/lib/validation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { Candidato, TIPOS_SOPORTE_CANDIDATO, TipoSoporteCandidato } from '../data/candidatosData';
import { agregarSoporteCandidatoTechLeap, eliminarSoporteCandidatoTechLeap, useCandidatoTechLeapPorId } from '../data/candidatosStore';

const EXTENSIONES = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png'];
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png';

/** Archivos de un candidato: resultados de pruebas técnicas, soportes de entrevistas y documentos
 * de identificación (§7.1 del levantamiento). Se guardan al instante (no dependen del botón
 * "Guardar" del formulario) y cada alta/baja queda en el historial de la ficha. Es un div, no un
 * <form>: se embebe dentro del formulario principal del candidato. */
export function SoportesCandidatoPanel({ candidato: candidatoInicial }: { candidato: Candidato }) {
  // Copia en vivo: el objeto que llega por props puede ser viejo (lo fijó el diálogo al abrirse).
  const candidato = useCandidatoTechLeapPorId(candidatoInicial.id) ?? candidatoInicial;
  const { currentUser } = useAuth();
  const { allowedUsers } = useData();
  const responsable = currentUser?.email || 'Sistema';
  const [tipo, setTipo] = useState<TipoSoporteCandidato>('Resultado de prueba técnica');
  const [subiendo, setSubiendo] = useState(false);
  const [porEliminar, setPorEliminar] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nombreDe = (correo: string) => allowedUsers.find((u) => u.email.toLowerCase() === correo.toLowerCase())?.nombre || correo;

  const handleArchivo = async (file: File) => {
    const extension = file.name.toLowerCase().split('.').pop() ?? '';
    if (!EXTENSIONES.includes(extension)) {
      toast.error('Archivo no válido', { description: 'Formato no permitido. Solo PDF, Word, Excel o imagen (JPG/PNG).' });
      return;
    }
    if (file.size > FILE_SIZE_LIMITS.documento) {
      toast.error('Archivo no válido', { description: `Pesa ${formatFileSizeMB(file.size)}; el máximo es ${formatFileSizeMB(FILE_SIZE_LIMITS.documento)}.` });
      return;
    }
    setSubiendo(true);
    try {
      await agregarSoporteCandidatoTechLeap(candidato, file, tipo, responsable);
      toast.success('Soporte agregado');
    } catch (err) {
      toast.error('No se pudo subir el archivo', { description: err instanceof Error ? err.message : 'Error desconocido' });
    } finally {
      setSubiendo(false);
    }
  };

  const soportes = candidato.soportes ?? [];

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-foreground">Soportes del candidato</p>
          <p className="text-xs text-muted-foreground">Pruebas técnicas, entrevistas e identificación. PDF, Word, Excel o imagen · máx. {formatFileSizeMB(FILE_SIZE_LIMITS.documento)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={tipo} onValueChange={(v) => setTipo(v as TipoSoporteCandidato)} disabled={subiendo}>
            <SelectTrigger className={cn(CONTROL_SELECT, 'h-9 w-full sm:w-[260px]')} aria-label="Tipo de soporte"><SelectValue /></SelectTrigger>
            <SelectContent>{TIPOS_SOPORTE_CANDIDATO.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
          <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void handleArchivo(f); }} />
          <Button type="button" size="sm" className="h-9 gap-1.5" disabled={subiendo} onClick={() => inputRef.current?.click()}>
            {subiendo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            {subiendo ? 'Subiendo…' : 'Adjuntar'}
          </Button>
        </div>
      </div>

      {soportes.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border py-4 text-center text-xs text-muted-foreground">Todavía no hay soportes adjuntos.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {soportes.map((x) => (
            <li key={x.id} className="flex items-center gap-3 rounded-lg border border-border/70 bg-muted/30 px-3 py-2 animate-in fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <a href={x.url} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium text-primary hover:underline">{x.nombre}</a>
                <p className="text-xs text-muted-foreground">{x.tipo} · {nombreDe(x.subidoPor)} · {new Date(x.fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </div>
              <button type="button" onClick={() => setPorEliminar(x.id)} className="rounded-md p-1 text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Eliminar ${x.nombre}`} title="Eliminar soporte">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={porEliminar !== null}
        onOpenChange={(abierto) => { if (!abierto) setPorEliminar(null); }}
        title="Eliminar soporte"
        description="El archivo se borrará de la ficha del candidato. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        destructive
        onConfirm={async () => {
          if (!porEliminar) return;
          try {
            await eliminarSoporteCandidatoTechLeap(candidato, porEliminar, responsable);
            toast.success('Soporte eliminado');
          } catch (err) {
            toast.error('No se pudo eliminar', { description: err instanceof Error ? err.message : 'Error desconocido' });
          }
        }}
      />
    </div>
  );
}
