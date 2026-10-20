import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useSmoothScroll } from '@/hooks/useSmoothScroll';
import { ArrowDown, ArrowUp, LockKeyhole, LockOpen, MoreVertical, Search, Settings2, ShieldCheck, Trash2, X } from 'lucide-react';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  useMensajesOrbit, enviarMensajeOrbit, borrarConversacionOrbit, resolverAccionOrbit,
} from '../data/orbitChatStore';
import type { MensajeOrbit } from '../data/orbitChatData';
import { etiquetaDia, formatoHora } from '../data/formatoChat';
import { AuraAsistente } from '../components/chat/AuraAsistente';
import { BurbujaEscribiendo, BurbujaMensaje } from '../components/chat/BurbujasChat';
import { DURACION_SALIDA_MS, MAX_ESCALONADOS, PASO_SALIDA_MS } from '../components/chat/constantesChat';
import { EstadoVacioOrbit } from '../components/chat/EstadoVacioOrbit';
import { SeparadorDia } from '../components/chat/SeparadorDia';
import { ContenedorOrbit } from '../components/ContenedorOrbit';
import { RegistroCelularOrbit } from '../components/RegistroCelularOrbit';
import { NOMBRE_AGENTE_ORBIT, areasDeOrbit, cargoDeOrbit, placeholderOrbit } from '../data/orbitData';
import { usePerfilOrbit } from '../data/orbitStore';
import { cerrarSesionPrivada, useWhatsAppLogin, type CanalSesion, type EstadoSesion } from '../data/whatsappLoginStore';
import { DialogoSesionPrivada } from '../components/DialogoSesionPrivada';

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

const ALTO_MAX_COMPOSER = 140;

/** Para buscar sin importar tildes ni mayúsculas. */
const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Orbit, el asistente general: una sola conversación continua por persona (no un inbox de varios chats) y un solo apartado para todas las
 * áreas. Lo que cambia es la información que cada persona puede pedirle: sus áreas salen de sus roles, y quien supervisa todas (CEO, DEV,
 * Coordinador de Operaciones) las consulta todas. Eso lo decide el SERVIDOR (functions/asistenteAreas/orbit.js): aquí solo se muestra. El
 * mismo asistente responde igual por la web y por WhatsApp. */
export default function OrbitPage() {
  const { currentUser, roles } = useAuth();
  const email = currentUser?.email?.toLowerCase();
  const mensajes = useMensajesOrbit(email);
  const perfil = usePerfilOrbit(email);
  const nombreAgente = perfil.preferencias.nombreAgente || NOMBRE_AGENTE_ORBIT;
  const areas = useMemo(() => areasDeOrbit(roles), [roles]);
  const cargo = useMemo(() => cargoDeOrbit(roles), [roles]);
  // Todas las áreas de Orbit pueden proponer cambios que solo se hacen al pulsar Confirmar.
  const conCambios = areas.length > 0;
  // Sin número de WhatsApp registrado no se puede enviar: en su lugar sale el registro. Mientras llegan los datos no se muestra nada (sin parpadeo).
  const sinNumero = !perfil.cargando && !perfil.tieneCelular;
  // Sesión Segura (solo consultas) o Sesión Privada (también crea, edita y elimina; se cierra a los 20 minutos sin escribir).
  const login = useWhatsAppLogin();
  const sesionPrivada = login.sesionWebActiva;
  const minutosRestantes = login.expiraEnWeb ? Math.max(1, Math.ceil((login.expiraEnWeb - login.ahora) / 60_000)) : 0;
  /** Ventana para iniciar la Sesión Privada. `reenviar` es el mensaje que la pedía: se envía de nuevo al entrar. */
  const [buscando, setBuscando] = useState(false);
  const buscadorRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (buscando) buscadorRef.current?.focus(); }, [buscando]);
  const [consulta, setConsulta] = useState('');
  const [dialogoSesion, setDialogoSesion] = useState<{ canal: CanalSesion; reenviar?: string } | null>(null);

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

  // El enlace que manda el bot por WhatsApp (/orbit?sesion=whatsapp) abre aquí la ventana para iniciar la Sesión Privada de WhatsApp.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('sesion') === 'whatsapp') setDialogoSesion({ canal: 'whatsapp' });
  }, []);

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
    if (!pregunta || enviando || !perfil.tieneCelular) return;
    setTexto('');
    setPendiente({ texto: pregunta, creadoEn: Date.now(), idsAntes: new Set(mensajes.map((m) => m.id)) });
    setEnviando(true);
    try {
      const envio = await enviarMensajeOrbit(pregunta);
      // La respuesta trae la sesión en que quedó la persona; si el cambio pedido exige la Sesión Privada, se abre la ventana.
      if (envio?.sesion) login.aplicarSesionWeb(envio.sesion);
      if (envio?.requiereSesion) {
        void login.refrescar();
        setDialogoSesion({ canal: 'web', reenviar: pregunta });
      }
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
        borrarConversacionOrbit(),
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
  const handleAccion = async (m: MensajeOrbit, decision: 'confirmar' | 'cancelar') => {
    if (!m.accion || resolviendoId) return;
    setResolviendoId(m.id);
    try {
      const r = await resolverAccionOrbit(m.id, decision);
      if (r.requiereSesion) {
        void login.refrescar();
        setDialogoSesion({ canal: 'web' });
      }
      if (r.estado === 'error' || r.estado === 'rechazada') toast.error('No se pudo completar la acción', { description: r.texto });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('No se pudo enviar tu respuesta', { description: message });
    } finally {
      setResolviendoId(null);
    }
  };

  const cerrarDialogoSesion = () => {
    if (dialogoSesion?.canal === 'whatsapp') window.history.replaceState(null, '', window.location.pathname);
    setDialogoSesion(null);
  };

  const sesionIniciada = (sesion: EstadoSesion) => {
    const dialogo = dialogoSesion;
    cerrarDialogoSesion();
    if (dialogo?.canal === 'whatsapp') {
      void login.refrescar();
      toast.success('Sesión Privada de WhatsApp activa', { description: 'Vuelve a WhatsApp: allí te aviso y ya puedes crear, editar y eliminar.' });
      return;
    }
    login.aplicarSesionWeb(sesion);
    toast.success('Sesión Privada iniciada', { description: 'Ya puedes crear, editar y eliminar. Se cierra tras 20 minutos sin escribir.' });
    if (dialogo?.reenviar) void handleEnviar(dialogo.reenviar);
  };

  const cerrarSesion = async () => {
    try {
      await cerrarSesionPrivada('web');
      await login.refrescar();
      toast.success('Sesión Privada cerrada', { description: 'Volviste a la Sesión Segura: solo consultas.' });
    } catch (err) {
      toast.error('No se pudo cerrar la sesión', { description: err instanceof Error ? err.message : 'Error desconocido' });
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
    const resultado: { dia: string; items: MensajeOrbit[] }[] = [];
    const buscado = normalizar(consulta.trim());
    const lista = buscado ? mensajes.filter((m) => normalizar(m.texto).includes(buscado)) : mensajes;
    lista.forEach((m) => {
      const dia = etiquetaDia(m.createdAt);
      const ultimo = resultado[resultado.length - 1];
      if (ultimo && ultimo.dia === dia) ultimo.items.push(m);
      else resultado.push({ dia, items: [m] });
    });
    return resultado;
  }, [mensajes, consulta]);

  const vacio = mensajes.length === 0 && !pendienteVisible;
  const resultadosBusqueda = grupos.reduce((total, g) => total + g.items.length, 0);
  const puedeEnviar = texto.trim().length > 0 && !enviando && !borrando && perfil.tieneCelular;

  return (
    <ContenedorOrbit perfil={perfil}>
      {(abrirAjustes, abrirWhatsAppLogin) => (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-primary/10">
      {/* Encabezado: fondo con resplandor suave y el "aura" del asistente */}
      <header className="relative shrink-0 overflow-hidden border-b border-border px-5 py-4">
        <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-20 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-24 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex items-center gap-3.5">
          <AuraAsistente activa={enviando || borrando} />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold leading-tight text-foreground">{nombreAgente}</h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {borrando ? 'Limpiando la conversación…' : enviando ? 'Consultando los datos…' : 'En línea'}
            </p>
          </div>
          {/* Tipo de sesión: Segura (solo consultas) o Privada (también crea, edita y elimina). En la Segura, un clic abre el inicio de la Privada. */}
          <button
            type="button"
            onClick={() => { if (!sesionPrivada) setDialogoSesion({ canal: 'web' }); }}
            aria-label={sesionPrivada ? 'Sesión Privada' : 'Sesión Segura'}
            title={sesionPrivada ? 'Sesión Privada: puedes crear, editar y eliminar' : 'Sesión Segura: solo consultas. Toca para iniciar una Sesión Privada'}
            className={cn(
              'flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-medium shadow-xs transition-all duration-200 focus-visible:outline-hidden focus-visible:ring-2 motion-reduce:transition-none',
              sesionPrivada
                ? 'cursor-default border-amber-500/40 bg-amber-500/10 text-amber-700 focus-visible:ring-amber-500/40 dark:text-amber-400'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:-translate-y-0.5 hover:bg-emerald-500/15 focus-visible:ring-emerald-500/40 active:translate-y-0 dark:text-emerald-400',
            )}
          >
            {sesionPrivada ? <LockKeyhole className="h-4 w-4" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
            <span className="hidden sm:inline">{sesionPrivada ? `Sesión Privada · ${minutosRestantes} min` : 'Sesión Segura'}</span>
          </button>
          {/* Los ajustes van al lado de la conversación en pantallas grandes; en las pequeñas se abren desde aquí. */}
          <button
            type="button"
            onClick={abrirAjustes}
            aria-label="Ajustes de Orbit"
            title="Ajustes de Orbit"
            className="flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-medium text-muted-foreground shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40 active:translate-y-0 active:scale-95 motion-reduce:transition-none lg:hidden"
          >
            <Settings2 className="h-4 w-4" />
            <span className="hidden sm:inline">Ajustes</span>
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Más opciones"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40 active:translate-y-0 active:scale-95 data-[state=open]:border-primary/40 data-[state=open]:text-primary motion-reduce:transition-none"
              >
                <MoreVertical className="h-4 w-4" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onSelect={() => setBuscando(true)} disabled={vacio} className="gap-2.5">
                <Search className="h-4 w-4" aria-hidden="true" /> Buscar
              </DropdownMenuItem>
              {sesionPrivada && (
                <DropdownMenuItem onSelect={() => { void cerrarSesion(); }} className="gap-2.5">
                  <LockOpen className="h-4 w-4" aria-hidden="true" /> Cerrar sesión privada
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onSelect={() => setConfirmarBorrado(true)}
                disabled={vacio || enviando || borrando}
                className="gap-2.5 text-destructive focus:bg-destructive/10 focus:text-destructive"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Eliminar chat
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* La barra de búsqueda se despliega y se pliega con suavidad (sin montarse y desmontarse de golpe). */}
      <div
        aria-hidden={!buscando}
        className={cn('grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out motion-reduce:transition-none', buscando ? 'grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0')}
      >
        <div className="overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-border bg-card px-5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={buscadorRef}
            tabIndex={buscando ? 0 : -1}
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { setBuscando(false); setConsulta(''); } }}
            placeholder="Buscar en la conversación…"
            aria-label="Buscar en la conversación"
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-hidden placeholder:text-muted-foreground"
          />
          {consulta.trim() && (
            <span role="status" className="shrink-0 text-xs text-muted-foreground">
              {resultadosBusqueda === 0 ? 'Sin resultados' : `${resultadosBusqueda} ${resultadosBusqueda === 1 ? 'resultado' : 'resultados'}`}
            </span>
          )}
          <button type="button" onClick={() => { setBuscando(false); setConsulta(''); }} aria-label="Cerrar búsqueda" className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        </div>
      </div>

      {/* Conversación */}
      <div className="relative flex-1 min-h-0">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto overscroll-contain px-4 py-5 md:px-6 bg-[radial-gradient(hsl(var(--border)/0.55)_1px,transparent_1px)] bg-size-[18px_18px]"
        >
          <div ref={contenidoRef} className="flex min-h-full flex-col">
          {vacio && sinNumero ? (
            <div className="flex flex-1 items-center justify-center py-6"><RegistroCelularOrbit nombreAgente={nombreAgente} /></div>
          ) : vacio ? (
            <EstadoVacioOrbit nombreAgente={nombreAgente} areas={areas} cargo={cargo} onElegir={(p) => handleEnviar(p)} />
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

      {/* Sin número de WhatsApp registrado no se puede escribir: con conversación, el registro ocupa el lugar del cuadro de mensaje; sin ella,
          ya está en el centro. */}
      {sinNumero ? (
        !vacio && (
          <div className="shrink-0 border-t border-border bg-card/80 px-4 py-3 backdrop-blur-sm md:px-6">
            <RegistroCelularOrbit nombreAgente={nombreAgente} variante="compacta" />
          </div>
        )
      ) : (
      <div className="shrink-0 border-t border-border bg-card/80 px-4 pb-3 pt-3 backdrop-blur-sm md:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end gap-2 rounded-2xl border border-border bg-card p-2 pl-4 shadow-lg shadow-primary/5 transition-all duration-200 focus-within:border-primary/50 focus-within:shadow-xl focus-within:shadow-primary/15 focus-within:ring-4 focus-within:ring-primary/10 motion-reduce:transition-none">
            <textarea
              ref={areaRef}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={handleTecla}
              rows={1}
              placeholder={placeholderOrbit(areas)}
              aria-label="Tu pregunta para Orbit"
              disabled={enviando}
              className="max-h-[140px] min-h-[36px] flex-1 resize-none bg-transparent py-2 text-sm leading-relaxed text-foreground outline-hidden placeholder:text-muted-foreground disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => handleEnviar()}
              disabled={!puedeEnviar}
              aria-label="Enviar pregunta"
              title="Enviar"
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary to-primary/70 text-primary-foreground shadow-md shadow-primary/30 transition-all duration-200 motion-reduce:transition-none',
                puedeEnviar ? 'hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/40 active:translate-y-0 active:scale-95' : 'cursor-not-allowed opacity-40 shadow-none',
              )}
            >
              <ArrowUp className="h-4.5 w-4.5" strokeWidth={2.5} />
            </button>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Enter para enviar · Shift + Enter para salto de línea{conCambios ? ' · Los cambios solo se hacen si pulsas Confirmar' : ''}
          </p>
        </div>
      </div>
      )}

      {dialogoSesion && (
        <DialogoSesionPrivada
          canal={dialogoSesion.canal}
          configurado={login.estado ? login.estado.configurado : null}
          usuarioSugerido={login.estado?.usuarioSugerido ?? ''}
          onCerrar={cerrarDialogoSesion}
          onAbrirAjustes={abrirWhatsAppLogin}
          onIniciada={sesionIniciada}
        />
      )}

      <ConfirmDialog
        open={confirmarBorrado}
        onOpenChange={setConfirmarBorrado}
        title="Eliminar conversación"
        description="Se borrarán todos los mensajes de este chat. Los datos de las áreas y tu chat de WhatsApp no se tocan. Esta acción no se puede deshacer."
        confirmLabel="Eliminar chat"
        destructive
        onConfirm={() => { void handleBorrar(); }}
      />
    </div>
      )}
    </ContenedorOrbit>
  );
}
