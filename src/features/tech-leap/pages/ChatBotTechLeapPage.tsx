import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useSmoothScroll } from '@/hooks/useSmoothScroll';
import {
  AlertTriangle, ArrowDown, ArrowUp, Ban, Bot, CalendarClock, Check, CheckCircle2, Clock, Copy, ListChecks, Loader2, Sparkles, Trash2, TrendingUp, User, UserSearch, Zap,
  type LucideIcon,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  useMensajesChatbotTechLeap, enviarMensajeChatbotTechLeap, borrarConversacionChatbotTechLeap,
  resolverAccionChatbotTechLeap,
} from '../data/chatbotTechLeapStore';
import { PREGUNTAS_SUGERIDAS_CHATBOT_TECH_LEAP, type AccionChatbotTechLeap, type MensajeChatbotTechLeap } from '../data/chatbotTechLeapData';

/** Mensaje que el propio usuario acaba de enviar, mostrado optimistamente mientras el servidor
 * lo confirma — sin esto, el mensaje solo aparecería tras el viaje completo (Cloud Function +
 * Firestore + listener), sintiéndose lento. Se descarta apenas la respuesta real ya está en el
 * historial de Firestore (ver `realCoincidente` más abajo). */
interface MensajePendiente {
  texto: string;
  creadoEn: number;
  /** Ids que ya existían al enviar — el mensaje "real" que lo reemplaza es el primero NUEVO con el mismo texto. */
  idsAntes: Set<string>;
}

/** Ícono de cada pregunta sugerida, en el mismo orden que PREGUNTAS_SUGERIDAS_CHATBOT_TECH_LEAP. */
const ICONOS_SUGERENCIAS: LucideIcon[] = [TrendingUp, UserSearch, CalendarClock, ListChecks];
const ALTO_MAX_COMPOSER = 140;
/** Escalonado de la animación de salida al vaciar el chat: del último mensaje al primero. */
const PASO_SALIDA_MS = 45;
const MAX_ESCALONADOS = 10;
const DURACION_SALIDA_MS = 520;

const formatoHora = (fecha: Date) => fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });

/** "Hoy", "Ayer" o la fecha completa — separador entre días de la conversación. */
function etiquetaDia(fecha: Date): string {
  const inicio = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((inicio(new Date()) - inicio(fecha)) / 86_400_000);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** ChatBot del área Tech Leap: una sola conversación continua por persona (no un inbox de
 * varios chats, a diferencia de features/chatbot) — cada quien le pregunta al asistente sobre
 * SU propio trabajo del día a día, así que no hay nada que elegir entre "conversaciones". El
 * mismo asistente (techLeapAssistant.js) responde igual por la web y por WhatsApp. */
export default function ChatBotTechLeapPage() {
  const { currentUser } = useAuth();
  const email = currentUser?.email?.toLowerCase();
  const mensajes = useMensajesChatbotTechLeap(email);

  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [pendiente, setPendiente] = useState<MensajePendiente | null>(null);
  const [lejosDelFinal, setLejosDelFinal] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [resolviendoId, setResolviendoId] = useState<string | null>(null);
  // Scroll con inercia (Lenis) dentro del chat; el contenido se mide para que el límite crezca con cada mensaje.
  const { wrapperRef: scrollRef, contentRef: contenidoRef, lenisRef } = useSmoothScroll<HTMLDivElement, HTMLDivElement>();
  const areaRef = useRef<HTMLTextAreaElement>(null);

  // Relevo sin parpadeo: cuando Firestore trae el mensaje real (el primero NUEVO de usuario con el
  // mismo texto — se compara por id, no por hora, para no depender de que el reloj del navegador
  // coincida con el del servidor), el pendiente se oculta en ESE mismo render y el real toma su
  // lugar SIN volver a animar su entrada. Antes el mensaje aparecía, cargaba y volvía a aparecer.
  const adoptados = useRef<Set<string>>(new Set());
  const realCoincidente = pendiente
    ? mensajes.find((m) => m.rol === 'usuario' && !pendiente.idsAntes.has(m.id) && m.texto === pendiente.texto)
    : undefined;
  if (realCoincidente) adoptados.current.add(realCoincidente.id);
  const pendienteVisible = pendiente && !realCoincidente ? pendiente : null;

  useEffect(() => {
    if (realCoincidente) setPendiente(null);
  }, [realCoincidente]);

  const irAlFinal = useCallback((suave = true) => {
    const el = scrollRef.current;
    if (!el) return;
    const lenis = lenisRef.current;
    if (lenis) {
      lenis.resize(); // recalcula el límite con el mensaje que acaba de entrar
      lenis.scrollTo(el.scrollHeight, { duration: 0.9, immediate: !suave, easing: (t: number) => 1 - Math.pow(1 - t, 4) });
    } else {
      el.scrollTo({ top: el.scrollHeight, behavior: suave ? 'smooth' : 'auto' });
    }
  }, [scrollRef, lenisRef]);

  useEffect(() => { irAlFinal(); }, [mensajes, pendienteVisible, enviando, irAlFinal]);

  // El composer crece con el texto hasta un tope, y vuelve a su alto mínimo al vaciarse.
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, ALTO_MAX_COMPOSER)}px`;
  }, [texto]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setLejosDelFinal(el.scrollHeight - el.scrollTop - el.clientHeight > 160);
  };

  const handleEnviar = async (preguntaDirecta?: string) => {
    const pregunta = (preguntaDirecta ?? texto).trim();
    if (!pregunta || enviando) return;
    setTexto('');
    setPendiente({ texto: pregunta, creadoEn: Date.now(), idsAntes: new Set(mensajes.map((m) => m.id)) });
    setEnviando(true);
    try {
      await enviarMensajeChatbotTechLeap(pregunta);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo enviar el mensaje', { description: message });
      setPendiente(null);
      setTexto(pregunta); // Devuelve el texto al composer para no perder lo escrito.
    } finally {
      setEnviando(false);
      areaRef.current?.focus();
    }
  };

  // Vaciar el chat: primero los mensajes se van deslizando y desvaneciéndose (del último al
  // primero) y recién al terminar esa animación se da por borrado — así el usuario ve
  // desaparecer la conversación en vez de un corte seco. El listener de Firestore vacía la lista
  // solo y entra el estado inicial.
  const handleBorrar = async () => {
    setBorrando(true);
    const pausa = Math.min(mensajes.length, MAX_ESCALONADOS) * PASO_SALIDA_MS + DURACION_SALIDA_MS;
    try {
      await Promise.all([
        borrarConversacionChatbotTechLeap(),
        new Promise((resolver) => window.setTimeout(resolver, pausa)),
      ]);
      toast.success('Conversación eliminada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo eliminar la conversación', { description: message });
    } finally {
      setBorrando(false);
    }
  };

  // Confirmar o cancelar un cambio que propuso el asistente. La ejecución la hace el servidor (la
  // misma función que usa WhatsApp): aquí solo se envía la decisión y se avisa si no prosperó.
  // El resultado llega a la conversación por el listener, como un mensaje más del asistente.
  const handleAccion = async (m: MensajeChatbotTechLeap, decision: 'confirmar' | 'cancelar') => {
    if (!m.accion || resolviendoId) return;
    setResolviendoId(m.id);
    try {
      const r = await resolverAccionChatbotTechLeap(m.id, decision);
      if (r.estado === 'error' || r.estado === 'rechazada') toast.error('No se pudo completar la acción', { description: r.texto });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo enviar tu respuesta', { description: message });
    } finally {
      setResolviendoId(null);
    }
  };

  // Retraso de salida por mensaje: el más reciente sale primero.
  const retrasoSalida = useMemo(() => {
    const mapa = new Map<string, number>();
    [...mensajes].reverse().forEach((m, i) => mapa.set(m.id, Math.min(i, MAX_ESCALONADOS) * PASO_SALIDA_MS));
    return mapa;
  }, [mensajes]);

  const handleTecla = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleEnviar();
    }
  };

  // Mensajes agrupados por día, con el separador "Hoy / Ayer / fecha" entre ellos.
  const grupos = useMemo(() => {
    const resultado: { dia: string; items: MensajeChatbotTechLeap[] }[] = [];
    mensajes.forEach((m) => {
      const dia = etiquetaDia(m.createdAt);
      const ultimo = resultado[resultado.length - 1];
      if (ultimo && ultimo.dia === dia) ultimo.items.push(m);
      else resultado.push({ dia, items: [m] });
    });
    return resultado;
  }, [mensajes]);

  const vacio = mensajes.length === 0 && !pendienteVisible;
  const puedeEnviar = texto.trim().length > 0 && !enviando && !borrando;

  return (
    <div className="relative flex h-[calc(100vh-5.5rem)] md:h-[calc(100vh-6.5rem)] min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-primary/10">
      {/* Encabezado: fondo con resplandor suave y el "aura" del asistente */}
      <header className="relative shrink-0 overflow-hidden border-b border-border px-5 py-4">
        <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-20 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-24 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex items-center gap-3.5">
          <AuraAsistente activa={enviando || borrando} />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold leading-tight text-foreground">Asistente Tech Leap</h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {borrando ? 'Limpiando la conversación…' : enviando ? 'Consultando los datos del área…' : 'En línea · responde solo con datos reales del área'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmarBorrado(true)}
            disabled={vacio || enviando || borrando}
            aria-label="Eliminar conversación"
            title="Eliminar conversación"
            className="group/borrar flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-medium text-muted-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-destructive/40 hover:text-destructive hover:shadow-lg hover:shadow-destructive/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/40 active:translate-y-0 active:scale-95 disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-40 disabled:shadow-none motion-reduce:transition-none"
          >
            <Trash2 className="h-4 w-4 transition-transform duration-200 group-hover/borrar:-rotate-12 group-hover/borrar:scale-110 motion-reduce:transition-none" />
            <span className="hidden sm:inline">Eliminar chat</span>
          </button>
        </div>
      </header>

      {/* Conversación */}
      <div className="relative flex-1 min-h-0">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto overscroll-contain px-4 py-5 md:px-6 [background-image:radial-gradient(hsl(var(--border)/0.55)_1px,transparent_1px)] [background-size:18px_18px]"
        >
          <div ref={contenidoRef} className="flex min-h-full flex-col">
          {vacio ? (
            <EstadoVacio onElegir={(p) => handleEnviar(p)} />
          ) : (
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
              {grupos.map((grupo) => (
                <Fragment key={grupo.dia}>
                  <SeparadorDia etiqueta={grupo.dia} saliendo={borrando} />
                  {grupo.items.map((m, i) => (
                    <BurbujaMensaje key={m.id} rol={m.rol} texto={m.texto} hora={formatoHora(m.createdAt)} indice={i} saliendo={borrando} retrasoSalida={retrasoSalida.get(m.id) ?? 0} sinEntrada={adoptados.current.has(m.id)}
                      accion={m.accion} esUltimo={m.id === mensajes[mensajes.length - 1]?.id} resolviendo={resolviendoId === m.id} onAccion={(d) => handleAccion(m, d)} />
                  ))}
                </Fragment>
              ))}
              {pendienteVisible && <BurbujaMensaje rol="usuario" texto={pendienteVisible.texto} hora={formatoHora(new Date(pendienteVisible.creadoEn))} indice={0} pendiente />}
              {enviando && <BurbujaEscribiendo />}
            </div>
          )}
          </div>
        </div>

        {/* Volver al final: aparece solo cuando hay historial por debajo */}
        <button
          type="button"
          onClick={() => irAlFinal()}
          aria-label="Ir al último mensaje"
          className={cn(
            'absolute bottom-4 left-1/2 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:text-primary hover:shadow-xl motion-reduce:transition-none',
            lejosDelFinal ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
          )}
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      </div>

      {/* Composer flotante */}
      <div className="shrink-0 border-t border-border bg-card/80 px-4 pb-3 pt-3 backdrop-blur md:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end gap-2 rounded-2xl border border-border bg-card p-2 pl-4 shadow-lg shadow-primary/5 transition-all duration-200 focus-within:border-primary/50 focus-within:shadow-xl focus-within:shadow-primary/15 focus-within:ring-4 focus-within:ring-primary/10 motion-reduce:transition-none">
            <textarea
              ref={areaRef}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={handleTecla}
              rows={1}
              placeholder="Pregunta por una empresa, vacante, candidato o tarea…"
              aria-label="Tu pregunta para el asistente"
              disabled={enviando}
              className="max-h-[140px] min-h-[36px] flex-1 resize-none bg-transparent py-2 text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => handleEnviar()}
              disabled={!puedeEnviar}
              aria-label="Enviar pregunta"
              title="Enviar"
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-md shadow-primary/30 transition-all duration-200 motion-reduce:transition-none',
                puedeEnviar ? 'hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/40 active:translate-y-0 active:scale-95' : 'cursor-not-allowed opacity-40 shadow-none',
              )}
            >
              <ArrowUp className="h-4.5 w-4.5" strokeWidth={2.5} />
            </button>
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            Enter para enviar · Shift + Enter para salto de línea · Los cambios solo se hacen si pulsas Confirmar
          </p>
        </div>
      </div>

      <ConfirmDialog
        open={confirmarBorrado}
        onOpenChange={setConfirmarBorrado}
        title="Eliminar conversación"
        description="Se borrarán todos los mensajes de este chat. Los datos del área y tu chat de WhatsApp no se tocan. Esta acción no se puede deshacer."
        confirmLabel="Eliminar chat"
        destructive
        onConfirm={() => { void handleBorrar(); }}
      />
    </div>
  );
}

/** Avatar del asistente: anillo cónico que gira lento (más rápido mientras piensa) alrededor de
 * un núcleo con el ícono. Es la firma visual del apartado. */
function AuraAsistente({ activa, tamano = 'lg' }: { activa: boolean; tamano?: 'lg' | 'sm' }) {
  const lg = tamano === 'lg';
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center', lg ? 'h-12 w-12' : 'h-8 w-8')}>
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 rounded-full opacity-80 blur-md motion-reduce:animate-none animate-spin',
          '[background:conic-gradient(from_0deg,hsl(var(--primary)),hsl(var(--primary)/0.15),hsl(var(--primary)))]',
          activa ? '[animation-duration:1.4s]' : '[animation-duration:7s]',
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 rounded-full motion-reduce:animate-none animate-spin',
          '[background:conic-gradient(from_0deg,hsl(var(--primary)),hsl(var(--primary)/0.2),hsl(var(--primary)))]',
          activa ? '[animation-duration:1.4s]' : '[animation-duration:7s]',
        )}
      />
      <span className={cn('relative flex items-center justify-center rounded-full bg-card text-primary shadow-inner', lg ? 'h-[42px] w-[42px]' : 'h-[26px] w-[26px]')}>
        <Bot className={lg ? 'h-5 w-5' : 'h-3.5 w-3.5'} />
      </span>
    </span>
  );
}

function EstadoVacio({ onElegir }: { onElegir: (pregunta: string) => void }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-7 py-6 text-center">
      <div className="flex flex-col items-center gap-4 animate-in fade-in-0 zoom-in-95 duration-500 motion-reduce:animate-none">
        <span className="relative flex h-20 w-20 items-center justify-center">
          <span aria-hidden="true" className="absolute inset-0 animate-pulse rounded-full bg-primary/20 blur-2xl [animation-duration:3s] motion-reduce:animate-none" />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/60 text-primary-foreground shadow-xl shadow-primary/30 rotate-3">
            <Sparkles className="h-8 w-8 -rotate-3" />
          </span>
        </span>
        <div>
          <h3 className="text-lg font-semibold text-foreground">¿Qué quieres saber de Tech Leap?</h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            Consulto tus empresas, oportunidades, vacantes, candidatos y tareas. Si algo no está registrado, te lo digo — no invento datos.
          </p>
        </div>
      </div>

      <div className="grid w-full gap-3 sm:grid-cols-2">
        {PREGUNTAS_SUGERIDAS_CHATBOT_TECH_LEAP.map((pregunta, i) => {
          const Icono = ICONOS_SUGERENCIAS[i % ICONOS_SUGERENCIAS.length];
          return (
            <button
              key={pregunta}
              type="button"
              onClick={() => onElegir(pregunta)}
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:translate-y-0 animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards motion-reduce:animate-none motion-reduce:transition-none"
              style={{ animationDelay: `${150 + i * 70}ms` }}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
                <Icono className="h-4.5 w-4.5" />
              </span>
              <span className="text-sm font-medium leading-snug text-foreground">{pregunta}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SeparadorDia({ etiqueta, saliendo }: { etiqueta: string; saliendo: boolean }) {
  return (
    <div className={cn('flex items-center gap-3 py-1 transition-all duration-500 motion-reduce:transition-none', saliendo && 'scale-x-75 opacity-0')} role="separator" aria-label={etiqueta}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-border" />
      <span className="rounded-full border border-border bg-card px-3 py-0.5 text-[11px] font-medium text-muted-foreground shadow-sm">{etiqueta}</span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-border" />
    </div>
  );
}

/** Inline de las respuestas del asistente: **negrita** y "nombres entre comillas" (candidatos,
 * oportunidades, tareas…) que se resaltan como etiquetas para que se ubiquen de un vistazo.
 * DeepSeek suele responder en markdown; mostrar los asteriscos crudos se vería roto. */
function renderEnLinea(linea: string): ReactNode[] {
  return linea.split(/(\*\*[^*]+\*\*|"[^"]{2,60}"|“[^”]{2,60}”)/g).map((trozo, i) => {
    if (/^\*\*[^*]+\*\*$/.test(trozo)) return <strong key={i} className="font-semibold text-foreground">{trozo.slice(2, -2)}</strong>;
    if (/^("[^"]+"|“[^”]+”)$/.test(trozo)) {
      return (
        <span key={i} className="mx-px rounded-md bg-primary/10 px-1.5 py-0.5 text-[0.92em] font-medium text-primary ring-1 ring-inset ring-primary/15">
          {trozo.slice(1, -1)}
        </span>
      );
    }
    return <Fragment key={i}>{trozo}</Fragment>;
  });
}

type Bloque =
  | { tipo: 'titulo'; texto: string }
  | { tipo: 'parrafo'; texto: string }
  | { tipo: 'espacio' }
  | { tipo: 'vineta'; texto: string }
  | { tipo: 'numero'; n: string; texto: string }
  | { tipo: 'datos'; filas: { etiqueta: string; valor: string }[] };

/** Convierte el texto del asistente en bloques: títulos de sección, listas, filas "Etiqueta: valor"
 * (agrupadas en un panel) y párrafos. */
function analizarTexto(texto: string): Bloque[] {
  const bloques: Bloque[] = [];
  texto.split('\n').forEach((crudo) => {
    const linea = crudo.trimEnd();
    if (!linea.trim()) { bloques.push({ tipo: 'espacio' }); return; }

    const titulo = linea.match(/^\s*(?:#{1,4}\s+)?\*\*([^*]{2,60}?)\*\*:?\s*$/) || linea.match(/^\s*#{1,4}\s+(.{2,60}?):?\s*$/) || linea.match(/^\s*([^:.!?¿¡\d-][^:.!?]{1,50}):\s*$/);
    if (titulo) { bloques.push({ tipo: 'titulo', texto: titulo[1].trim() }); return; }

    const num = linea.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (num) { bloques.push({ tipo: 'numero', n: num[1], texto: num[2] }); return; }

    const viñeta = linea.match(/^\s*[-*•]\s+(.*)$/);
    const cuerpo = viñeta ? viñeta[1] : linea.trim();
    const kv = cuerpo.match(/^\*{0,2}([^:*"“]{2,30}?)\*{0,2}:\*{0,2}\s+(.+)$/);
    if (kv && kv[1].trim().split(/\s+/).length <= 4) {
      const fila = { etiqueta: kv[1].trim(), valor: kv[2].trim() };
      const previo = bloques[bloques.length - 1];
      if (previo && previo.tipo === 'datos') previo.filas.push(fila);
      else bloques.push({ tipo: 'datos', filas: [fila] });
      return;
    }
    bloques.push(viñeta ? { tipo: 'vineta', texto: viñeta[1] } : { tipo: 'parrafo', texto: linea.trim() });
  });
  // Espacios sobrantes al inicio/fin o repetidos.
  return bloques.filter((b, i, arr) => !(b.tipo === 'espacio' && (i === 0 || i === arr.length - 1 || arr[i - 1].tipo === 'espacio')));
}

/** Respuesta del asistente con jerarquía visual: títulos con acento, listas con viñetas y números
 * en insignia, y los datos "Etiqueta: valor" en un panel de filas — en vez de un bloque de texto. */
function ContenidoAsistente({ texto }: { texto: string }) {
  const bloques = analizarTexto(texto);
  return (
    <div className="flex flex-col gap-2">
      {bloques.map((b, i) => {
        switch (b.tipo) {
          case 'espacio':
            return <div key={i} className="h-0.5" />;
          case 'titulo':
            return (
              <div key={i} className="mt-1 flex items-center gap-2 first:mt-0">
                <span aria-hidden="true" className="h-3.5 w-1 rounded-full bg-gradient-to-b from-primary to-primary/30" />
                <h4 className="text-[13px] font-semibold tracking-tight text-foreground">{b.texto}</h4>
              </div>
            );
          case 'vineta':
            return (
              <div key={i} className="flex gap-2.5 pl-1">
                <span aria-hidden="true" className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-gradient-to-br from-primary to-primary/40 shadow-sm shadow-primary/30" />
                <span>{renderEnLinea(b.texto)}</span>
              </div>
            );
          case 'numero':
            return (
              <div key={i} className="flex gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary ring-1 ring-inset ring-primary/20">{b.n}</span>
                <span>{renderEnLinea(b.texto)}</span>
              </div>
            );
          case 'datos':
            return (
              <div key={i} className="overflow-hidden rounded-xl border border-border/70 bg-muted/40 shadow-inner">
                {b.filas.map((f, k) => (
                  <div key={k} className={cn('grid grid-cols-[minmax(0,9rem)_1fr] items-baseline gap-3 px-3 py-1.5', k > 0 && 'border-t border-border/60')}>
                    <span className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{f.etiqueta}</span>
                    <span className="min-w-0 break-words text-foreground">{renderEnLinea(f.valor)}</span>
                  </div>
                ))}
              </div>
            );
          default:
            return <p key={i}>{renderEnLinea(b.texto)}</p>;
        }
      })}
    </div>
  );
}

function BurbujaMensaje({ rol, texto, hora, indice, pendiente = false, saliendo = false, retrasoSalida = 0, sinEntrada = false, accion, esUltimo = false, resolviendo = false, onAccion }: {
  rol: 'usuario' | 'asistente'; texto: string; hora: string; indice: number; pendiente?: boolean; saliendo?: boolean; retrasoSalida?: number; sinEntrada?: boolean;
  accion?: AccionChatbotTechLeap; esUltimo?: boolean; resolviendo?: boolean; onAccion?: (decision: 'confirmar' | 'cancelar') => void;
}) {
  const esUsuario = rol === 'usuario';
  const [copiado, setCopiado] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1600);
    } catch {
      toast.error('No se pudo copiar el texto');
    }
  };

  return (
    <div
      data-reveal
      className={cn(
        'group/msg flex items-end gap-2.5',
        // Un mensaje que releva a su versión "pendiente" ya estaba en pantalla: no se re-anima.
        !sinEntrada && 'animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards duration-300 motion-reduce:animate-none',
        'transition-[opacity,transform,filter] ease-in motion-reduce:transition-none',
        esUsuario ? 'flex-row-reverse self-end' : 'self-start',
        // Salida al vaciar el chat: se desliza hacia su propio lado, se encoge y se desenfoca.
        saliendo && (esUsuario ? 'translate-x-16' : '-translate-x-16'),
        saliendo && 'scale-90 opacity-0 blur-sm',
      )}
      style={saliendo
        ? { transitionDuration: `${DURACION_SALIDA_MS}ms`, transitionDelay: `${retrasoSalida}ms` }
        : { animationDelay: `${Math.min(indice, 6) * 30}ms` }}
    >
      {esUsuario ? (
        <span className="mb-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/5 text-primary shadow-md shadow-primary/15 ring-2 ring-card">
          <User className="h-4 w-4" />
        </span>
      ) : (
        <span className="mb-5"><AuraAsistente activa={false} tamano="sm" /></span>
      )}
      <div className={cn('flex max-w-[min(640px,84%)] flex-col gap-1.5', esUsuario ? 'items-end' : 'items-start')}>
        <div
          className={cn(
            'relative overflow-hidden break-words text-sm leading-relaxed transition-all duration-300',
            esUsuario
              // Degradado con brillo superior y borde interior claro: efecto "cristal" sobre el azul.
              ? 'whitespace-pre-wrap rounded-2xl rounded-br-md bg-gradient-to-br from-primary via-primary to-primary/75 px-4 py-2.5 text-primary-foreground shadow-[0_10px_28px_-8px_hsl(var(--primary)/0.55)] ring-1 ring-inset ring-white/25 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-1/2 before:bg-gradient-to-b before:from-white/20 before:to-transparent'
              // Tarjeta con acento lateral, tinte azul en la esquina y sombra en dos capas.
              : cn(
                'rounded-2xl rounded-bl-md border bg-gradient-to-br from-card via-card to-primary/[0.07] py-3 pl-5 pr-4 text-foreground',
                'shadow-[0_1px_2px_hsl(var(--foreground)/0.05),0_12px_28px_-12px_hsl(var(--primary)/0.30)] group-hover/msg:shadow-[0_1px_2px_hsl(var(--foreground)/0.06),0_16px_34px_-12px_hsl(var(--primary)/0.42)]',
                accion?.peligrosa && accion.estado === 'pendiente' ? 'border-destructive/40' : 'border-border/70',
              ),
          )}
        >
          {!esUsuario && (
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b',
                accion?.peligrosa && accion.estado === 'pendiente' ? 'from-destructive to-destructive/30' : 'from-primary to-primary/25',
              )}
            />
          )}
          {!esUsuario && accion && accion.estado === 'pendiente' && esUltimo && (
            <div className={cn(
              'mb-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide',
              accion.peligrosa ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
            )}>
              {accion.peligrosa ? <AlertTriangle className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
              {accion.peligrosa ? 'Acción irreversible' : 'Acción por confirmar'}
            </div>
          )}
          {esUsuario ? <span className="relative">{texto}</span> : <ContenidoAsistente texto={texto} />}
        </div>
        {accion && !esUsuario && (
          <BarraAccion accion={accion} vigente={esUltimo} resolviendo={resolviendo} onAccion={onAccion} />
        )}
        <div className={cn('flex items-center gap-2 px-1 text-[11px] text-muted-foreground', esUsuario && 'flex-row-reverse')}>
          <span className="tabular-nums">{pendiente ? 'Enviando…' : hora}</span>
          {!esUsuario && (
            <button
              type="button"
              onClick={copiar}
              aria-label="Copiar respuesta"
              className="flex items-center gap-1 rounded-md px-1 py-0.5 opacity-0 transition-opacity duration-150 hover:text-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 group-hover/msg:opacity-100"
            >
              {copiado ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiado ? 'Copiado' : 'Copiar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function BurbujaEscribiendo() {
  return (
    <div className="flex items-end gap-2.5 self-start animate-in fade-in-0 slide-in-from-bottom-2 duration-300 motion-reduce:animate-none" role="status" aria-label="El asistente está escribiendo">
      <AuraAsistente activa tamano="sm" />
      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-border bg-card px-4 py-3.5 shadow-md shadow-foreground/5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-2 w-2 animate-bounce rounded-full bg-gradient-to-br from-primary to-primary/50 motion-reduce:animate-none"
            style={{ animationDelay: `${i * 140}ms`, animationDuration: '1s' }}
          />
        ))}
      </div>
    </div>
  );
}

/** Botones Confirmar / Cancelar bajo una propuesta del asistente. Solo la propuesta más reciente
 * está viva: si la conversación siguió, la anterior pasa a "Expirada" para no ejecutar por error
 * un cambio pedido hace rato. Ya resuelta, muestra cómo terminó. */
function BarraAccion({ accion, vigente, resolviendo, onAccion }: {
  accion: AccionChatbotTechLeap; vigente: boolean; resolviendo: boolean; onAccion?: (decision: 'confirmar' | 'cancelar') => void;
}) {
  const insignia = (icono: ReactNode, texto: string, clases: string) => (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium animate-in fade-in-0 zoom-in-95 duration-300 motion-reduce:animate-none', clases)}>
      {icono}{texto}
    </span>
  );

  if (accion.estado === 'confirmada') return insignia(<CheckCircle2 className="h-3.5 w-3.5" />, 'Confirmada', 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400');
  if (accion.estado === 'cancelada') return insignia(<Ban className="h-3.5 w-3.5" />, 'Cancelada', 'border-border bg-muted text-muted-foreground');
  if (accion.estado === 'ejecutando') return insignia(<Loader2 className="h-3.5 w-3.5 animate-spin" />, 'Ejecutando…', 'border-primary/30 bg-primary/10 text-primary');
  if (accion.estado === 'expirada') return insignia(<Clock className="h-3.5 w-3.5" />, 'Expirada', 'border-border bg-muted text-muted-foreground');
  if (accion.estado === 'error') return insignia(<Ban className="h-3.5 w-3.5" />, 'No se pudo completar', 'border-destructive/30 bg-destructive/10 text-destructive');
  if (!vigente) return insignia(<Clock className="h-3.5 w-3.5" />, 'Expirada', 'border-border bg-muted text-muted-foreground');

  return (
    <div className="flex flex-wrap items-center gap-2 animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards duration-300 motion-reduce:animate-none" style={{ animationDelay: '120ms' }}>
      <button
        type="button"
        onClick={() => onAccion?.('confirmar')}
        disabled={resolviendo}
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-br px-4 text-sm font-medium text-primary-foreground shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 active:scale-95 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none',
          accion.peligrosa
            ? 'from-destructive to-destructive/80 text-destructive-foreground shadow-destructive/30 hover:shadow-destructive/40'
            : 'from-primary to-primary/80 shadow-primary/30 hover:shadow-primary/40',
        )}
      >
        {resolviendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={2.5} />}
        Confirmar
      </button>
      <button
        type="button"
        onClick={() => onAccion?.('cancelar')}
        disabled={resolviendo}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-medium text-muted-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/30 hover:text-foreground hover:shadow-md active:translate-y-0 active:scale-95 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none"
      >
        Cancelar
      </button>
    </div>
  );
}
