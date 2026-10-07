import { useState } from 'react';
import { Phone, GraduationCap, Clock, Check, X, Loader2, type LucideIcon } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EtiquetaEstado } from '@/components/shared/EtiquetaEstado';
import { SolicitudContacto, ESTADO_SOLICITUD_COLOR } from '../../data/solicitudesData';

/** Dato de la solicitud: ícono, rótulo pequeño y valor en una línea. */
function Dato({ icono: Icono, etiqueta, valor }: { icono: LucideIcon; etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icono className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {etiqueta}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-medium text-foreground" title={valor}>{valor}</dd>
    </div>
  );
}

interface SolicitudCardProps {
  solicitud: SolicitudContacto;
  onAprobar: (id: string) => Promise<void>;
  onRechazar: (id: string) => Promise<void>;
}

export function SolicitudCard({ solicitud, onAprobar, onRechazar }: SolicitudCardProps) {
  const [accionEnCurso, setAccionEnCurso] = useState<'aprobar' | 'rechazar' | null>(null);
  const procesando = accionEnCurso !== null;

  const handleAprobar = async () => {
    setAccionEnCurso('aprobar');
    try {
      await onAprobar(solicitud.id);
      toast.success('Solicitud aprobada', { description: `${solicitud.nombre} fue aprobada.` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo aprobar la solicitud', { description: message });
    } finally {
      setAccionEnCurso(null);
    }
  };

  const handleRechazar = async () => {
    setAccionEnCurso('rechazar');
    try {
      await onRechazar(solicitud.id);
      toast.success('Solicitud rechazada', { description: `${solicitud.nombre} fue rechazada.` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo rechazar la solicitud', { description: message });
    } finally {
      setAccionEnCurso(null);
    }
  };

  return (
    <Card className="flex h-full flex-col gap-4 p-4 shadow-xs transition-colors hover:border-primary/30">
      {/* Quién: nombre, fecha de la solicitud y estado. */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-medium leading-snug text-foreground" title={solicitud.nombre}>{solicitud.nombre}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{solicitud.creado}</p>
        </div>
        <EtiquetaEstado estilo={ESTADO_SOLICITUD_COLOR[solicitud.estado]} className="shrink-0">
          {solicitud.estado}
        </EtiquetaEstado>
      </div>

      {/* Qué pide: teléfono y horario, y la formación de interés en su propia fila. */}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-3 rounded-lg bg-muted/40 px-3 py-3">
        <Dato icono={Phone} etiqueta="Teléfono" valor={solicitud.telefono} />
        <Dato icono={Clock} etiqueta="Horario" valor={solicitud.horario} />
        <div className="col-span-2">
          <Dato icono={GraduationCap} etiqueta="Formación de interés" valor={solicitud.formacionInteres} />
        </div>
      </dl>

      {solicitud.estado === 'Pendiente' && (
        <div className="mt-auto grid grid-cols-2 gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            className="bg-card text-destructive shadow-xs hover:border-destructive/30 hover:bg-destructive/5 hover:text-destructive"
            onClick={handleRechazar}
            disabled={procesando}
          >
            {accionEnCurso === 'rechazar' ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
            Rechazar
          </Button>
          <Button type="button" onClick={handleAprobar} disabled={procesando}>
            {accionEnCurso === 'aprobar' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Aprobar
          </Button>
        </div>
      )}
    </Card>
  );
}
