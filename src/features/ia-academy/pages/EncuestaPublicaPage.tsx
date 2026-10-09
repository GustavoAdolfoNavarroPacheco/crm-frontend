import { useEffect, useId, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Send, Loader2, GraduationCap } from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { subscribeToDoc } from '@/services/firebaseService';
import type { Formacion, Sesion } from '../data/formacionesData';
import { enviarRespuestaEncuesta } from '../data/encuestasStore';
import { EncuestaFormFields } from '../components/encuestas/EncuestaFormFields';

/** Clave de localStorage usada para recordar, en este navegador, que ya se envió la encuesta
 * de una formación/sesión — evita envíos repetidos desde el mismo enlace/dispositivo. No es
 * una garantía dura (se puede borrar el storage o usar otro navegador), pero cubre el caso
 * normal de "recargó o volvió a abrir el mismo enlace por error". */
function claveEncuestaEnviada(formacionId?: string, sesionId?: string): string {
  return `ia_academy_encuesta_enviada_${formacionId || 'general'}_${sesionId || 'general'}`;
}

export default function EncuestaPublicaPage() {
  const { formacionId, sesionId } = useParams<{ formacionId: string; sesionId?: string }>();

  // Página pública sin login: no puede suscribirse a las colecciones completas de
  // formaciones/sesiones (exigen autenticación, ver firestore.rules), así que lee cada
  // documento puntual por su id — mismo patrón que RegistroAsistentePage.
  const [formacion, setFormacion] = useState<Formacion | null>(null);
  const [sesion, setSesion] = useState<Sesion | null>(null);

  useEffect(() => {
    if (!formacionId) return;
    return subscribeToDoc<Formacion>('ia_academy_formaciones', formacionId, setFormacion);
  }, [formacionId]);

  useEffect(() => {
    if (!sesionId) {
      setSesion(null);
      return;
    }
    return subscribeToDoc<Sesion>('ia_academy_sesiones', sesionId, setSesion);
  }, [sesionId]);

  // Estados del formulario
  const [q1, setQ1] = useState<number>(0);
  const [q2, setQ2] = useState<number>(0);
  const [q3, setQ3] = useState<number>(0);
  const [q4, setQ4] = useState<number>(0);
  const [q5, setQ5] = useState<number>(0);
  const [comentarios, setComentarios] = useState('');

  // Identificación opcional
  const idNombre = useId();
  const idDocumento = useId();
  const idCorreo = useId();
  const [nombre, setNombre] = useState('');
  const [documento, setDocumento] = useState('');
  const [correo, setCorreo] = useState('');

  // Estado de envío y completitud
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [yaEnviadaAntes, setYaEnviadaAntes] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(claveEncuestaEnviada(formacionId, sesionId))) {
        setYaEnviadaAntes(true);
      }
    } catch {
      // localStorage puede no estar disponible (modo privado estricto); en ese caso
      // simplemente no se recuerda el envío previo, sin romper el formulario.
    }
  }, [formacionId, sesionId]);

  // Cálculo de progreso
  const answeredCount = [q1, q2, q3, q4, q5].filter((v) => v > 0).length;
  const progressPct = (answeredCount / 5) * 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (q1 === 0 || q2 === 0 || q3 === 0 || q4 === 0 || q5 === 0) {
      toast.error('Por favor califica todas las preguntas antes de enviar.');
      return;
    }

    try {
      setIsSubmitting(true);
      // Promedio de las 5 preguntas normalizado a 1-5
      const npsTo5 = (q5 / 10) * 5;
      const promedio = (q1 + q2 + q3 + q4 + npsTo5) / 5;

      await enviarRespuestaEncuesta({
        formacionId: formacionId || 'general',
        formacionNombre: formacion?.nombre || 'Formación IA Academy',
        sesionId,
        sesionNombre: sesion?.nombre,
        estudianteNombre: nombre.trim() || undefined,
        estudianteDocumento: documento.trim() || undefined,
        estudianteCorreo: correo.trim() || undefined,
        q1SatisfaccionGeneral: q1,
        q2RelevanciaContenido: q2,
        q3EnfoquePedagogico: q3,
        q4AplicabilidadPractica: q4,
        q5RecomendacionNps: q5,
        comentarios: comentarios.trim() || undefined,
        puntuacionPromedio: Number(promedio.toFixed(2)),
      });

      try {
        localStorage.setItem(claveEncuestaEnviada(formacionId, sesionId), '1');
      } catch {
        // No crítico: en el peor caso, este mismo navegador podría volver a mostrar el
        // formulario más adelante.
      }

      setSubmitted(true);
      toast.success('¡Muchas gracias por tu retroalimentación!');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al enviar la encuesta. Inténtalo de nuevo.', { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Vista de Agradecimiento (recién enviada esta sesión, o ya enviada antes desde este mismo
  // navegador — evita que el mismo enlace se pueda re-enviar varias veces desde el mismo lugar)
  if (submitted || yaEnviadaAntes) {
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
              {submitted ? '¡Encuesta Registrada!' : 'Ya enviaste esta encuesta'}
            </h2>
            <p className="text-xs text-muted-foreground">
              {submitted
                ? 'Tus respuestas nos ayudan a seguir mejorando la calidad de nuestros programas formativos.'
                : 'Ya registramos tu respuesta para esta formación desde este dispositivo. ¡Gracias por tu tiempo!'}
            </p>
          </div>

          <div className="rounded-xl bg-muted/40 p-4 text-xs text-muted-foreground border border-border/60">
            <p className="font-semibold text-foreground">{formacion?.nombre || 'IA Academy · Campuslands'}</p>
            {sesion?.nombre && <p className="mt-0.5">{sesion.nombre}</p>}
          </div>

          <div className="pt-2">
            <p className="text-[11px] text-muted-foreground">
              Puedes cerrar esta ventana de forma segura.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-linear-to-b from-background via-muted/20 to-background py-8 px-4 sm:px-6">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-50">
        <ThemeToggle className="bg-card/80 backdrop-blur-xs border-border/80 hover:bg-card shadow-xs text-foreground" />
      </div>

      <div className="mx-auto max-w-2xl space-y-6">
        {/* Cabecera Institucional */}
        <header className="rounded-2xl border border-border bg-card p-6 shadow-xs text-center space-y-2">
          <img src="/campuslands-logo-vertical.svg" alt="Campuslands" className="logo-marca mx-auto h-12 w-auto" />

          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <GraduationCap className="h-4 w-4" />
            IA Academy · Campuslands
          </div>

          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Encuesta de Satisfacción y Calidad
          </h1>

          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            {formacion?.nombre || 'Formación en Inteligencia Artificial'}
            {sesion?.nombre ? ` · ${sesion.nombre}` : ''}
          </p>

          {/* Barra de progreso */}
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

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="space-y-4">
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

          {/* Datos Opcionales del Estudiante */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-3">
            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Tus Datos (Opcional / Anónimo si lo prefieres)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor={idNombre} className="text-[11px]">Nombre Completo</Label>
                <Input
                  id={idNombre}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej: Laura Morales"
                  className="h-8 text-xs mt-1 bg-background"
                />
              </div>
              <div>
                <Label htmlFor={idDocumento} className="text-[11px]">Documento / Cédula</Label>
                <Input
                  id={idDocumento}
                  value={documento}
                  onChange={(e) => setDocumento(e.target.value)}
                  placeholder="Ej: 1098765432"
                  className="h-8 text-xs mt-1 bg-background"
                />
              </div>
              <div>
                <Label htmlFor={idCorreo} className="text-[11px]">Correo Electrónico</Label>
                <Input
                  id={idCorreo}
                  type="email"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  placeholder="Ej: laura@empresa.com"
                  className="h-8 text-xs mt-1 bg-background"
                />
              </div>
            </div>
          </div>

          {/* Botón de Enviar */}
          <div className="pt-2">
            <Button
              type="submit"
              disabled={isSubmitting || answeredCount < 5}
              className="w-full h-11 text-sm font-semibold shadow-md gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Enviando encuesta...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Enviar Evaluación
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
