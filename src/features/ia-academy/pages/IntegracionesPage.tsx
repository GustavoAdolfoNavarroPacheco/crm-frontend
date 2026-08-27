import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plug, Network } from 'lucide-react';
import { toast } from 'sonner';

export default function IntegracionesPage() {
  const navigate = useNavigate();

  const handleOutlookConnect = () => {
    toast.success('Outlook Calendar', {
      description: 'Sincronización activa con Outlook Calendar.',
    });
  };

  const handleGenerateMcpToken = async () => {
    const fakeToken = `apex_mcp_live_${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`;
    try {
      await navigator.clipboard.writeText(fakeToken);
      toast.success('Token permanente generado', {
        description: 'El token MCP se ha copiado a tu portapapeles exitosamente.',
      });
    } catch {
      toast.info('Token permanente generado', {
        description: `Token: ${fakeToken}`,
      });
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-7xl">
      {/* Botón de retroceso circular */}
      <div>
        <button
          type="button"
          onClick={() => navigate('/calendario')}
          aria-label="Volver al calendario"
          title="Volver al calendario"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      {/* Encabezado */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Integraciones</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Conecta Apex con tus herramientas externas.
        </p>
      </div>

      {/* Tarjetas de Integración */}
      <div className="flex flex-col gap-4">
        {/* Tarjeta 1: Outlook Calendar */}
        <div className="rounded-lg border border-border bg-card/60 p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-foreground">Outlook Calendar</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Sincroniza eventos del calendario para automatizar sesiones y recordatorios.
          </p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Estado:</span>
            <span className="inline-flex items-center rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
              Conectado
            </span>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={handleOutlookConnect}
              className="rounded-md border border-border bg-background/50 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:bg-accent"
            >
              Conectar Outlook
            </button>
          </div>
        </div>

        {/* Tarjeta 2: Model Context Protocol (MCP) */}
        <div className="rounded-lg border border-border bg-card/60 p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-foreground">
              Model Context Protocol (MCP) - Conexión de IA
            </h2>
          </div>
          <div className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
            <p>
              Genera un token de acceso permanente para conectar tu asistente de IA (como Claude Desktop o Codex) con la base de datos de Apex usando lenguaje natural.
            </p>
            <p>
              El MCP de Apex permite que tu IA de confianza gestione formaciones, sesiones, CRM, participantes, asistencias y pagos mediante comandos de voz o texto sencillos.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={handleGenerateMcpToken}
              className="rounded-md border border-border bg-background/50 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:bg-accent"
            >
              Generar Token Permanente MCP
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
