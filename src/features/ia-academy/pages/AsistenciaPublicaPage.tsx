import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Send,
  Loader2,
  GraduationCap,
  IdCard,
  CalendarDays,
  Clock,
  UserRound,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { subscribeToDoc } from '@/services/firebaseService';
import type { Sesion } from '../data/formacionesData';
import { confirmarAsistenciaPublica } from '../data/asistenciaStore';

/** Clave de localStorage para recordar, en este navegador, que ya se confirmó asistencia a
 * esta sesión — mismo patrón que EncuestaPublicaPage: evita reenvíos accidentales desde el
 * mismo enlace/dispositivo (no es una garantía dura, la real vive en firestore.rules). */
function claveAsistenciaConfirmada(sesionId?: string): string {
  return `ia_academy_asistencia_confirmada_${sesionId || 'general'}`;
}

export default function AsistenciaPublicaPage() {
  const { sesionId } = useParams<{ sesionId: string }>();

  // Página pública sin login: solo puede leer UN documento puntual (ver firestore.rules,
  // "allow get: if true" en ia_academy_sesiones), nunca listar la colección — mismo patrón
  // que EncuestaPublicaPage.
  const [sesion, setSesion] = useState<Sesion | null | undefined>(undefined);

  useEffect(() => {
    if (!sesionId) return;
    return subscribeToDoc<Sesion>('ia_academy_sesiones', sesionId, setSesion);
  }, [sesionId]);

  const [documento, setDocumento] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [yaConfirmadaAntes, setYaConfirmadaAntes] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(claveAsistenciaConfirmada(sesionId))) {
        setYaConfirmadaAntes(true);
      }
    } catch {
      // localStorage puede no estar disponible (modo privado estricto); en ese caso
      // simplemente no se recuerda la confirmación previa, sin romper el formulario.
    }
  }, [sesionId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!sesionId) return;
    if (!documento.trim()) {
      setError('Ingresa tu número de documento.');
      return;
    }

    try {
      setIsSubmitting(true);
      await confirmarAsistenciaPublica(sesionId, documento);

      try {
        localStorage.setItem(claveAsistenciaConfirmada(sesionId), '1');
      } catch {
        // No crítico.
      }

      setSubmitted(true);
      toast.success('¡Asistencia confirmada!');
    } catch (err) {
      console.error('Error al confirmar asistencia:', err);
      // Firestore Rules solo permite/deniega — no devuelve un mensaje propio, así que no
      // podemos distinguir "documento no encontrado" de "no perteneces a esta formación".
      // Un solo mensaje claro cubre ambos casos.
      setError(
        'No pudimos confirmar tu asistencia. Verifica tu número de documento o contacta a tu trainer si el problema persiste.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Sesión aún cargando (undefined) vs. no encontrada (null, enlace inválido/roto).
  if (sesion === null) {
    return (
      <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30 p-4">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
          <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-sm" />
        </div>
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xl space-y-3">
          <img src="/campuslands-logo-vertical.svg" alt="Campuslands" className="mx-auto h-10 w-auto" />
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/10 text-amber-600">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Sesión no encontrada</h2>
          <p className="text-xs text-muted-foreground">
            El enlace de asistencia no es válido o la sesión fue eliminada. Verifica el código QR con tu trainer.
          </p>
        </div>
      </div>
    );
  }

  if (submitted || yaConfirmadaAntes) {
    return (
      <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30 p-4">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
          <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-sm" />
        </div>

        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xl space-y-4 animate-in zoom-in-95">
          <img src="/campuslands-logo-vertical.svg" alt="Campuslands" className="mx-auto h-10 w-auto" />

          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
            <CheckCircle2 className="h-10 w-10" />
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-foreground">
              {submitted ? '¡Asistencia Confirmada!' : 'Ya confirmaste tu asistencia'}
            </h2>
            <p className="text-xs text-muted-foreground">
              {submitted
                ? 'Tu asistencia quedó registrada correctamente. ¡Que disfrutes la sesión!'
                : 'Ya registramos tu asistencia a esta sesión desde este dispositivo.'}
            </p>
          </div>

          <div className="rounded-xl bg-muted/40 p-4 text-xs text-muted-foreground border border-border/60">
            <p className="font-semibold text-foreground">{sesion?.nombre || 'IA Academy · Campuslands'}</p>
            {sesion?.fecha && <p className="mt-0.5">{sesion.fecha}</p>}
          </div>

          <div className="pt-2">
            <p className="text-[11px] text-muted-foreground">Puedes cerrar esta ventana de forma segura.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-background via-muted/20 to-background py-8 px-4 sm:px-6 flex items-center">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
        <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-sm" />
      </div>

      <div className="mx-auto w-full max-w-md space-y-6">
        <header className="rounded-2xl border border-border bg-card p-6 shadow-sm text-center space-y-2">
          <img src="/campuslands-logo-vertical.svg" alt="Campuslands" className="mx-auto h-12 w-auto" />

          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <GraduationCap className="h-4 w-4" />
            IA Academy · Campuslands
          </div>

          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Confirmar Asistencia</h1>

          {sesion === undefined ? (
            <p className="text-xs text-muted-foreground">Cargando información de la sesión...</p>
          ) : (
            <div className="rounded-xl bg-muted/40 p-3 text-left text-xs text-muted-foreground border border-border/60 space-y-1">
              <p className="font-semibold text-foreground text-sm">{sesion?.nombre}</p>
              {sesion?.fecha && (
                <div className="flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                  <span>{sesion.fecha}</span>
                </div>
              )}
              {sesion?.horaInicio && sesion?.horaFin && (
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{sesion.horaInicio} - {sesion.horaFin}</span>
                </div>
              )}
              {sesion?.responsable && (
                <div className="flex items-center gap-1.5">
                  <UserRound className="h-3.5 w-3.5 shrink-0" />
                  <span>{sesion.responsable}</span>
                </div>
              )}
            </div>
          )}
        </header>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="documento" className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <IdCard className="h-3.5 w-3.5 text-primary" />
              Número de documento
            </Label>
            <Input
              id="documento"
              value={documento}
              onChange={(e) => setDocumento(e.target.value)}
              placeholder="Ej: 1098765432"
              autoFocus
              className="h-11 text-sm bg-background"
            />
            {error && (
              <p className="flex items-center gap-1.5 text-xs text-destructive pt-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {error}
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={isSubmitting || sesion === undefined}
            className="w-full h-11 text-sm font-semibold shadow-md gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Confirmando...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Confirmar Asistencia
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
