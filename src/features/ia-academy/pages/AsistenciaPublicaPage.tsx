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
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { subscribeToDoc } from '@/services/firebaseService';
import type { Formacion, Sesion } from '../data/formacionesData';
import { confirmarAsistenciaPublica } from '../data/asistenciaStore';
import { enviarRespuestaEncuesta } from '../data/encuestasStore';
import { EncuestaFormFields } from '../components/encuestas/EncuestaFormFields';

/** Clave de localStorage para recordar, en este navegador, que ya se confirmó asistencia a
 * esta sesión — mismo patrón que EncuestaPublicaPage: evita reenvíos accidentales desde el
 * mismo enlace/dispositivo (no es una garantía dura, la real vive en firestore.rules). */
function claveAsistenciaConfirmada(sesionId?: string): string {
  return `ia_academy_asistencia_confirmada_${sesionId || 'general'}`;
}

/** Misma función de Apex replicada aquí: la asistencia solo queda marcada como presente si
 * el estudiante completa la encuesta de satisfacción — por eso este flujo tiene dos pasos
 * (identificarse, luego encuesta) en vez del envío directo por cédula que tenía antes. */
export default function AsistenciaPublicaPage() {
  const { sesionId } = useParams<{ sesionId: string }>();

  // Página pública sin login: solo puede leer UN documento puntual (ver firestore.rules,
  // "allow get: if true" en ia_academy_sesiones/ia_academy_formaciones), nunca listar la
  // colección — mismo patrón que EncuestaPublicaPage.
  const [sesion, setSesion] = useState<Sesion | null | undefined>(undefined);
  const [formacion, setFormacion] = useState<Formacion | null>(null);

  useEffect(() => {
    if (!sesionId) return;
    return subscribeToDoc<Sesion>('ia_academy_sesiones', sesionId, setSesion);
  }, [sesionId]);

  useEffect(() => {
    if (!sesion?.formacionId) return;
    return subscribeToDoc<Formacion>('ia_academy_formaciones', sesion.formacionId, setFormacion);
  }, [sesion?.formacionId]);

  const [step, setStep] = useState<'documento' | 'encuesta'>('documento');
  const [documento, setDocumento] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Estados de la encuesta (misma estructura que EncuestaPublicaPage)
  const [q1, setQ1] = useState<number>(0);
  const [q2, setQ2] = useState<number>(0);
  const [q3, setQ3] = useState<number>(0);
  const [q4, setQ4] = useState<number>(0);
  const [q5, setQ5] = useState<number>(0);
  const [comentarios, setComentarios] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [yaConfirmadaAntes, setYaConfirmadaAntes] = useState(false);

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

  const answeredCount = [q1, q2, q3, q4, q5].filter((v) => v > 0).length;
  const progressPct = (answeredCount / 5) * 100;

  const handleContinuar = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!documento.trim()) {
      setError('Ingresa tu número de documento.');
      return;
    }

    setStep('encuesta');
  };

  const handleSubmitEncuesta = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!sesionId) return;
    if (q1 === 0 || q2 === 0 || q3 === 0 || q4 === 0 || q5 === 0) {
      toast.error('Por favor califica todas las preguntas antes de enviar.');
      return;
    }

    try {
      setIsSubmitting(true);

      // La asistencia se confirma PRIMERO: firestore.rules valida ahí que el documento
      // pertenezca a un estudiante inscrito en esta formación. Solo si eso tiene éxito se
      // guarda la encuesta — así nunca queda una respuesta huérfana de alguien no inscrito.
      await confirmarAsistenciaPublica(sesionId, documento);

      const npsTo5 = (q5 / 10) * 5;
      const promedio = (q1 + q2 + q3 + q4 + npsTo5) / 5;

      await enviarRespuestaEncuesta({
        formacionId: sesion?.formacionId || 'general',
        formacionNombre: formacion?.nombre || 'Formación IA Academy',
        sesionId,
        sesionNombre: sesion?.nombre,
        estudianteDocumento: documento.trim(),
        q1SatisfaccionGeneral: q1,
        q2RelevanciaContenido: q2,
        q3EnfoquePedagogico: q3,
        q4AplicabilidadPractica: q4,
        q5RecomendacionNps: q5,
        comentarios: comentarios.trim() || undefined,
        puntuacionPromedio: Number(promedio.toFixed(2)),
      });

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
      <div className="relative min-h-screen flex items-center justify-center bg-linear-to-b from-background to-muted/30 p-4">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
          <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-xs text-foreground" />
        </div>
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xl space-y-3">
          <img src="/campuslands-logo-vertical.svg" alt="Campuslands" className="logo-marca mx-auto h-10 w-auto" />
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
      <div className="relative min-h-screen flex items-center justify-center bg-linear-to-b from-background to-muted/30 p-4">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
          <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-xs text-foreground" />
        </div>

        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xl space-y-4 animate-in zoom-in-95">
          <img src="/campuslands-logo-vertical.svg" alt="Campuslands" className="logo-marca mx-auto h-10 w-auto" />

          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
            <CheckCircle2 className="h-10 w-10" />
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-foreground">
              {submitted ? '¡Asistencia Confirmada!' : 'Ya confirmaste tu asistencia'}
            </h2>
            <p className="text-xs text-muted-foreground">
              {submitted
                ? 'Tu asistencia y tu encuesta quedaron registradas correctamente. ¡Que disfrutes la sesión!'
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

  // Paso 2: encuesta de satisfacción obligatoria — completarla es lo que marca la asistencia.
  if (step === 'encuesta') {
    return (
      <div className="relative min-h-screen bg-linear-to-b from-background via-muted/20 to-background py-8 px-4 sm:px-6">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
          <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-xs text-foreground" />
        </div>

        <div className="mx-auto max-w-2xl space-y-6">
          <header className="rounded-2xl border border-border bg-card p-6 shadow-xs text-center space-y-2">
            <img src="/campuslands-logo-vertical.svg" alt="Campuslands" className="logo-marca mx-auto h-12 w-auto" />

            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <GraduationCap className="h-4 w-4" />
              IA Academy · Campuslands
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Encuesta para confirmar asistencia
            </h1>

            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {formacion?.nombre || 'Formación en Inteligencia Artificial'}
              {sesion?.nombre ? ` · ${sesion.nombre}` : ''}
            </p>

            <div className="pt-3 space-y-1">
              <div className="flex justify-between text-[11px] font-medium text-muted-foreground">
                <span>Progreso de evaluación</span>
                <span>{answeredCount} de 5 preguntas</span>
              </div>
              <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-primary h-full rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </header>

          <form onSubmit={handleSubmitEncuesta} className="space-y-4">
            <EncuestaFormFields
              q1={q1}
              q2={q2}
              q3={q3}
              q4={q4}
              q5={q5}
              onChangeQ1={setQ1}
              onChangeQ2={setQ2}
              onChangeQ3={setQ3}
              onChangeQ4={setQ4}
              onChangeQ5={setQ5}
              comentarios={comentarios}
              onChangeComentarios={setComentarios}
            />

            {error && (
              <p className="flex items-center gap-1.5 text-xs text-destructive">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {error}
              </p>
            )}

            <div className="flex items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError(null);
                  setStep('documento');
                }}
                disabled={isSubmitting}
                className="h-11 gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Cambiar documento
              </Button>

              <Button
                type="submit"
                disabled={isSubmitting || answeredCount < 5}
                className="flex-1 h-11 text-sm font-semibold shadow-md gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Confirmando...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Enviar y Confirmar Asistencia
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Paso 1: identificación por documento (sin escritura en Firestore todavía).
  return (
    <div className="relative min-h-screen bg-linear-to-b from-background via-muted/20 to-background py-8 px-4 sm:px-6 flex items-center">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
        <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-xs text-foreground" />
      </div>

      <div className="mx-auto w-full max-w-md space-y-6">
        <header className="rounded-2xl border border-border bg-card p-6 shadow-xs text-center space-y-2">
          <img src="/campuslands-logo-vertical.svg" alt="Campuslands" className="logo-marca mx-auto h-12 w-auto" />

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

        <form onSubmit={handleContinuar} className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-4">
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
            <p className="text-[11px] text-muted-foreground pt-0.5">
              Para confirmar tu asistencia también deberás completar una breve encuesta de satisfacción.
            </p>
            {error && (
              <p className="flex items-center gap-1.5 text-xs text-destructive pt-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {error}
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={sesion === undefined}
            className="w-full h-11 text-sm font-semibold shadow-md gap-2"
          >
            <ArrowRight className="h-4 w-4" />
            Continuar a la encuesta
          </Button>
        </form>
      </div>
    </div>
  );
}
