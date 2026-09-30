import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plug,
  Network,
  CalendarCheck,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  PowerOff,
  ShieldCheck,
  Video,
  FlaskConical,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  useOutlookIntegration,
  conectarOutlook,
  desconectarOutlook,
  toggleAutoSync,
  crearEventoPrueba,
} from '../data/microsoftGraphService';

export default function IntegracionesPage() {
  const navigate = useNavigate();
  const outlook = useOutlookIntegration();

  const [isConnecting, setIsConnecting] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ message: string; link: string; eventId: string } | null>(null);

  // MCP Token demo state
  const [mcpToken, setMcpToken] = useState<string | null>(null);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const handleOutlookConnect = async () => {
    try {
      setIsConnecting(true);
      await conectarOutlook({
        email: 'ia.academy@campuslands.com',
        nombre: 'IA Academy - Campuslands',
      });
      toast.success('Conexión simulada activada', {
        description: 'Modo de demostración: no se autenticó ninguna cuenta real de Microsoft 365.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al conectar con Outlook', { description: message });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleOutlookDisconnect = async () => {
    try {
      await desconectarOutlook();
      toast.info('Outlook desconectado', {
        description: 'La sincronización automática de sesiones ha sido pausada.',
      });
      setTestResult(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al desconectar', { description: message });
    }
  };

  const handleToggleAutoSync = async (checked: boolean) => {
    try {
      await toggleAutoSync(checked);
      toast.success(checked ? 'Sincronización automática activada' : 'Sincronización automática pausada');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      toast.error('Error al cambiar configuración', { description: message });
    }
  };

  const handleTestEvent = async () => {
    try {
      setIsTesting(true);
      setTestResult(null);
      const res = await crearEventoPrueba();
      setTestResult(res);
      toast.success('Evento de prueba simulado', {
        description: 'Modo de demostración: no se creó ningún evento real en Outlook ni Teams.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo crear el evento.';
      toast.error('Error al crear evento de prueba', { description: message });
    } finally {
      setIsTesting(false);
    }
  };

  const handleGenerateMcpToken = () => {
    const fakeToken = `apex_mcp_live_${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`;
    setMcpToken(fakeToken);
    toast.success('Token MCP permanente generado', {
      description: 'Copia el token para configurar tu asistente de IA en lenguaje natural.',
    });
  };

  const handleCopyMcpToken = async () => {
    if (!mcpToken) return;
    try {
      await navigator.clipboard.writeText(mcpToken);
      setCopiedMcp(true);
      toast.success('Token copiado al portapapeles');
      setTimeout(() => setCopiedMcp(false), 2000);
    } catch {
      toast.info('Token generado', { description: mcpToken });
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-5xl">
      {/* Botón de retroceso circular */}
      <div>
        <button
          type="button"
          onClick={() => navigate('/ia-academy/calendario')}
          aria-label="Volver al calendario"
          title="Volver al calendario"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      {/* Encabezado */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Integraciones y Servicios</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Conecta el CRM con Microsoft 365, Outlook Calendar y herramientas externas de automatización.
        </p>
      </div>

      {/* Tarjetas de Integración */}
      <div className="flex flex-col gap-4">
        {/* Tarjeta 1: Outlook Calendar & Microsoft Teams */}
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <Plug className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-foreground">Microsoft 365 / Outlook Calendar</h2>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      outlook.conectado
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-border bg-muted text-muted-foreground'
                    }`}
                  >
                    {outlook.conectado ? 'Conectado' : 'No conectado'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Sincronización de sesiones, agenda de trainers y salas de Microsoft Teams.
                </p>
              </div>
            </div>

            {outlook.conectado && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-1.5 text-xs">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-muted-foreground">Cuenta:</span>
                <strong className="text-foreground">{outlook.emailConectado}</strong>
              </div>
            )}
          </div>

          {outlook.modoSimulado && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
              <FlaskConical className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-amber-800 dark:text-amber-300">
                <strong>Modo de demostración.</strong> Esta integración todavía no está conectada a una cuenta real de
                Microsoft 365 — "conectar" y los eventos de prueba son simulados: no se crea ninguna sesión, evento ni
                enlace de Teams reales.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-xs text-muted-foreground">
            <div className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/20 p-3">
              <CalendarCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-foreground">Agenda y Bloqueos</p>
                <p className="text-[11px] leading-relaxed">
                  Las sesiones creadas o editadas en el CRM se agendarían automáticamente en el Outlook del trainer asignado.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/20 p-3">
              <Video className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-foreground">Reuniones de Microsoft Teams</p>
                <p className="text-[11px] leading-relaxed">
                  Las sesiones virtuales generarían automáticamente un enlace seguro de Teams para alumnos y trainers.
                </p>
              </div>
            </div>
          </div>

          {/* Opciones y acciones */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
            <div className="flex items-center gap-3">
              <Switch
                id="auto-sync"
                checked={outlook.autoSync && outlook.conectado}
                disabled={!outlook.conectado}
                onCheckedChange={handleToggleAutoSync}
              />
              <Label htmlFor="auto-sync" className="cursor-pointer text-xs font-medium text-foreground">
                Sincronización automática de sesiones al crear o modificar
              </Label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {outlook.conectado ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isTesting}
                    onClick={handleTestEvent}
                    className="h-8 gap-1.5 text-xs shadow-sm"
                  >
                    {isTesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarCheck className="h-3.5 w-3.5 text-primary" />}
                    Crear evento de prueba
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleOutlookDisconnect}
                    className="h-8 gap-1.5 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <PowerOff className="h-3.5 w-3.5" />
                    Desconectar
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  disabled={isConnecting}
                  onClick={handleOutlookConnect}
                  className="h-8 gap-1.5 text-xs shadow-sm"
                >
                  {isConnecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plug className="h-3.5 w-3.5" />}
                  Conectar Outlook
                </Button>
              )}
            </div>
          </div>

          {/* Resultado de evento de prueba (simulado — nunca es un enlace real de Microsoft) */}
          {testResult && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs space-y-1.5 animate-in fade-in">
              <p className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" />
                {testResult.message}
              </p>
              <p className="text-muted-foreground">
                ID simulado: <code className="font-mono text-[11px]">{testResult.eventId}</code> — no corresponde a un
                evento real en Outlook ni Teams, así que no genera un enlace al que se pueda entrar.
              </p>
            </div>
          )}
        </div>

        {/* Tarjeta 2: Model Context Protocol (MCP) */}
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
              <Network className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Model Context Protocol (MCP) - Conexión de IA</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Permite a asistentes de Inteligencia Artificial (como Claude Desktop o Codex) consultar métricas y agenda mediante lenguaje natural.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            <FlaskConical className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-amber-800 dark:text-amber-300">
              <strong>Modo de demostración.</strong> El token generado abajo no está conectado a ningún servidor MCP
              real todavía — sirve para previsualizar cómo se vería, no para autenticar un asistente de IA.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleGenerateMcpToken}
                className="h-8 gap-1.5 text-xs shadow-sm"
              >
                <RefreshCw className="h-3.5 w-3.5 text-primary" />
                Generar Token MCP
              </Button>
            </div>

            {mcpToken && (
              <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-xs animate-in fade-in">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">Token de acceso generado:</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyMcpToken}
                    className="h-7 gap-1 px-2 text-xs"
                  >
                    {copiedMcp ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedMcp ? 'Copiado' : 'Copiar'}
                  </Button>
                </div>
                <pre className="overflow-x-auto rounded border border-border bg-background p-2 font-mono text-[11px] text-foreground select-all">
                  {mcpToken}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

