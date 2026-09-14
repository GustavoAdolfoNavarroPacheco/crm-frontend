import { useState } from 'react';
import { Award, Search, User } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Estudiante } from '../../data/estudiantesData';

interface SeleccionarEstudianteCertificadoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  estudiantes: Estudiante[];
  onSelect: (estudiante: Estudiante) => void;
}

/** Paso previo a CertificatePreviewDialog cuando "Generar Certificado" se dispara desde la
 * barra de herramientas (sin una fila de origen): deja elegir a qué estudiante corresponde
 * el certificado antes de abrir la previsualización. */
export function SeleccionarEstudianteCertificadoDialog({
  open,
  onOpenChange,
  estudiantes,
  onSelect,
}: SeleccionarEstudianteCertificadoDialogProps) {
  const [busqueda, setBusqueda] = useState('');

  const q = busqueda.trim().toLowerCase();
  const resultados = q
    ? estudiantes.filter(
        (est) =>
          est.nombre.toLowerCase().includes(q) ||
          est.cedula.includes(q) ||
          est.correo.toLowerCase().includes(q) ||
          est.empresa.toLowerCase().includes(q),
      )
    : estudiantes;

  const handleSelect = (estudiante: Estudiante) => {
    onSelect(estudiante);
    setBusqueda('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { onOpenChange(next); if (!next) setBusqueda(''); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">Generar Certificado</DialogTitle>
              <DialogDescription className="text-xs">
                Selecciona el estudiante para el que deseas generar el certificado.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            placeholder="Buscar estudiante por nombre, cédula o correo..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="max-h-72 overflow-y-auto rounded-md border border-border">
          {resultados.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No se encontraron estudiantes.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {resultados.map((est) => (
                <button
                  key={est.id}
                  type="button"
                  onClick={() => handleSelect(est)}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-accent/60"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <User className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{est.nombre}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {est.cedula} · {est.empresa}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
